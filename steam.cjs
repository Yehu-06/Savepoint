const validIcon = (url) =>
  typeof url === 'string' &&
  /^https:\/\/(?:[a-z0-9-]+\.)*(?:steamstatic\.com|steamcontent\.com|akamaihd\.net|steamcommunity\.com)\/[a-zA-Z0-9_./-]+(?:\?[^\s"<>]*)?$/.test(
    url,
  )
    ? url
    : null
function steam(db, update, request = fetch, announce = () => {}, options = {}) {
  const { vault, delay = 1500, login = require('./openid.cjs').login } = options
  let queue = [],
    report = null,
    working,
    remembered = false,
    restoring = false
  let timer,
    checking = false,
    lastCheck = 0,
    draining = false
  const stopQueue = () => {
    clearInterval(timer)
    draining = false
    epoch++
    queue = []
    connections.clear()
    report = null
    working?.abort()
    working = undefined
  }
  function drain(token) {
    if (draining) return
    draining = true
    runQueue(token)
      .catch((e) => {
        if (token === epoch && e.name !== 'AbortError')
          update('No se pudo completar la sincronización de Steam.')
      })
      .finally(() => {
        if (token === epoch) draining = false
      })
  }
  async function runQueue(token) {
    const signal = working.signal
    while (queue.length && token === epoch) {
      if (db.preferences().offline) {
        report.paused = true
        update('')
        return
      }
      const active = db.active()
      if (active) {
        const id = db.target(active.aventura)?.id
        const at = queue.findIndex((j) => j.id === id)
        if (at > 0) queue.unshift(...queue.splice(at, 1))
      }
      const job = queue.shift()
      try {
        const ok = await sync(job, true)
        if (token !== epoch) return
        if (ok === 'empty') report.empty.push(job.id)
        else if (ok) report.loaded++
        else report.unavailable++
      } catch {
        if (token !== epoch) return
        report.unavailable++
      }
      report.checked++
      if (account && (!queue.length || report.checked % 20 === 0))
        db.ledger.set(
          'queue-' + account.steamid,
          queue.map((j) => j.id),
        )
      if (
        !queue.length ||
        report.checked === 1 ||
        report.checked % 10 === 0 ||
        job.priority
      )
        update('')
      if (queue.length && delay)
        await require('node:timers/promises').setTimeout(delay, undefined, {
          signal,
        })
    }
  }
  function startQueue(profile, owned, force = false) {
    const jobs = db.reconcileSteam(profile, owned)
    const previous = db.ledger.meta('queue-' + profile.steamid) || []
    const rank = new Map(previous.map((id, i) => [id, i]))
    jobs.sort(
      (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity),
    )
    const token = epoch
    working = new AbortController()
    report = {
      total: jobs.length,
      checked: 0,
      loaded: 0,
      empty: [],
      unavailable: 0,
      skipped: owned.length - jobs.length,
      paused: false,
    }
    for (const job of jobs) {
      connections.set(job.id, { ...account, appid: job.appid })
      const prior = db.steamData(job.id)
      const checkpoint = db.ledger.meta(
        'sync-' + profile.steamid + '-' + job.appid,
      )
      if (
        !force &&
        ((checkpoint?.next > Date.now() && checkpoint.status === 'verified') ||
          (!checkpoint && prior?.catalog && Date.now() - prior.date < 180000))
      ) {
        report.checked++
        report.loaded++
      } else queue.push(job)
    }
    db.ledger.set(
      'queue-' + profile.steamid,
      queue.map((j) => j.id),
    )
    update('')
    drain(token)
    scheduleLibraryCheck()
  }
  function scheduleLibraryCheck() {
    clearInterval(timer)
    lastCheck = Date.now()
    timer = setInterval(() => checkLibrary().catch(() => {}), 90000)
    timer.unref()
  }
  async function checkLibrary(force = false) {
    if (
      !account ||
      restoring ||
      checking ||
      db.preferences().offline ||
      (!force && Date.now() - lastCheck < 30000)
    )
      return
    const token = epoch,
      { steamid, key } = account
    checking = true
    lastCheck = Date.now()
    try {
      if (!report) {
        await connect(key, remembered)
        return
      }
      const { response } = await api(
        'IPlayerService/GetOwnedGames/v1',
        { steamid, include_appinfo: 1, include_played_free_games: 1 },
        key,
      )
      if (
        token !== epoch ||
        db.preferences().offline ||
        !Array.isArray(response?.games) ||
        !response.games.length
      )
        return
      const list = libraryRows(response.games)
      if (!list.size) return
      const prior = new Map(
        (db.ledger.meta('owned') || []).map((g) => [g.id, g]),
      )
      const changed = [...list.values()].filter(
        (g) =>
          g.minutes !== prior.get(g.id)?.minutes ||
          g.name !== prior.get(g.id)?.name,
      )
      const due = [...list.keys()].filter(
        (id) =>
          (db.ledger.meta('sync-' + steamid + '-' + id)?.next || 0) <=
          Date.now(),
      )
      if (!force && !changed.length && !due.length && prior.size === list.size)
        return
      const profile = {
        ...db.ledger.meta('profile'),
        date: Date.now(),
        count: list.size,
      }
      const jobs = db.reconcileSteam(profile, [...list.values()])
      const queued = new Set(queue.map((job) => job.id))
      const changedIds = new Set(changed.map((g) => String(g.id)))
      for (const id of due) changedIds.add(String(id))
      for (const job of jobs) {
        if (connections.has(job.id) && !changedIds.has(job.appid)) continue
        connections.set(job.id, { steamid, key, appid: job.appid })
        if (pending.has(job.id) || queued.has(job.id)) continue
        queue.push(job)
        report.total++
      }
      report.skipped = list.size - jobs.length
      update('')
      drain(token)
    } finally {
      checking = false
    }
  }
  const connections = new Map(),
    pending = new Map()
  let account,
    verified,
    epoch = 0
  async function api(method, params, key) {
    const url = new URL('https://api.steampowered.com/' + method + '/')
    url.search = new URLSearchParams(params)
    const res = await request(url, {
      headers: key ? { 'x-webapi-key': key } : {},
      redirect: 'error',
      signal: working
        ? AbortSignal.any([working.signal, AbortSignal.timeout(12000)])
        : AbortSignal.timeout(12000),
    })
    if (!res.ok) throw Error('Steam no está disponible.')
    return res.json()
  }
  async function sync({ id, steamid, appid, key }, background = false) {
    if (pending.get(id) === epoch) return !!db.steamData(id)
    const generation = epoch
    const old = db.steamData(id)
    if (!key) {
      const creds = connections.get(id) || account
      if (!creds) throw Error('Conecta Steam para esta ejecución.')
      key = creds.key
      steamid = creds.steamid
      appid = String(
        appid ||
          creds.appid ||
          old?.appid ||
          db.ledger.game(id).info.appid ||
          '',
      )
    }
    if (
      typeof steamid !== 'string' ||
      !/^\d{17}$/.test(steamid) ||
      !/^\d{1,10}$/.test(appid) ||
      !/^[a-f0-9]{32}$/i.test(key)
    )
      throw Error('Comprueba el SteamID64, AppID y la clave web.')
    appid = String(appid)
    if (old && (old.steamid !== steamid || String(old.appid) !== appid))
      throw Error('Ya hay otra vinculación en esta ficha.')
    if (
      db.ledger.meta('link-' + steamid + '-' + appid) &&
      db.ledger.meta('link-' + steamid + '-' + appid) !== id
    )
      throw Error('Ya has vinculado ese juego.')
    const statusKey = 'sync-' + steamid + '-' + appid
    function mark(status) {
      if (epoch !== generation) return
      const attempts =
        status === 'verified'
          ? 0
          : Math.min(8, (db.ledger.meta(statusKey)?.attempts || 0) + 1)
      db.ledger.set(statusKey, {
        status,
        attempts,
        at: Date.now(),
        next:
          Date.now() +
          (attempts ? 30000 * 2 ** attempts : 86400000) +
          Math.floor(Math.random() * 30000),
      })
    }
    pending.set(id, generation)
    try {
      const stats = (name, v, args, k = key) =>
        api('ISteamUserStats/' + name + '/v' + v, args, k)
      const freshCache =
        old?.schemaDate && Date.now() - old.schemaDate < 86400000
      const { playerstats: s } = await stats('GetPlayerAchievements', 1, {
        steamid,
        appid,
        l: 'spanish',
      })
      if (
        background &&
        generation === epoch &&
        s?.success === true &&
        String(s.steamID) === steamid &&
        Array.isArray(s.achievements) &&
        s.achievements.length === 0 &&
        !old?.entries.length
      ) {
        mark('empty')
        return 'empty'
      }
      if (s?.success === false && /privat|privad/i.test(s.error || '')) {
        mark('private')
        if (background) return false
        throw Error('private')
      }
      if (
        !s?.success ||
        String(s.steamID) !== steamid ||
        !Array.isArray(s.achievements) ||
        !s.achievements.length
      )
        throw Error()
      if (generation !== epoch) return false
      const prev = new Map(old?.entries.map((x) => [x.code, x]))
      const codes = new Set(s.achievements.map((a) => a.apiname))
      if (codes.size !== s.achievements.length) throw Error()
      const refresh =
        [...prev.keys()].some((x) => !codes.has(x)) ||
        !old?.catalog ||
        s.achievements.some(
          (x) => x.achieved === 0 && prev.get(x.apiname)?.done,
        ) ||
        !freshCache ||
        codes.size !== prev.size ||
        s.achievements.some(
          (x) => x.achieved === 1 && !prev.get(x.apiname)?.done,
        )
      let schema = new Map(),
        percent = new Map()
      if (refresh) {
        const [details, global] = await Promise.all([
          stats('GetSchemaForGame', 2, { appid, l: 'spanish' }),
          stats(
            'GetGlobalAchievementPercentagesForApp',
            2,
            { gameid: appid },
            null,
          ).catch(() => null),
        ])
        const catalog = details.game?.availableGameStats?.achievements
        if (
          !Array.isArray(catalog) ||
          catalog.length !== codes.size ||
          new Set(catalog.map((x) => x.name)).size !== codes.size ||
          catalog.some((x) => !codes.has(x.name))
        )
          throw Error()
        schema = new Map(catalog.map((x) => [x.name, x]))
        for (const row of global?.achievementpercentages?.achievements || []) {
          if (
            (typeof row.percent === 'number' ||
              (typeof row.percent === 'string' && row.percent.trim())) &&
            Number(row.percent) >= 0 &&
            Number(row.percent) <= 100
          )
            percent.set(row.name, Number(row.percent))
        }
      }
      const entries = s.achievements.map((a) => {
        const code = a.apiname,
          prior = prev.get(code),
          def = schema.get(code)
        if (typeof code !== 'string' || !code || ![0, 1].includes(a.achieved))
          throw Error()
        const done = !!a.achieved
        const at = Number(a.unlocktime || 0) * 1000
        return {
          code,
          name: def?.displayName || a.name || prior?.name || code,
          description:
            def?.description || a.description || prior?.description || '',
          icon: validIcon(def?.icon) || prior?.icon || null,
          percent: percent.get(code) ?? prior?.percent ?? null,
          done,
          at:
            prior?.at ||
            (done &&
            Number.isSafeInteger(at) &&
            at > 0 &&
            at <= Date.now() + 60000
              ? at
              : 0),
        }
      })
      if (generation !== epoch || db.removed(id)) return false
      const before = new Set(db.ledger.won(id))
      const link = 'link-' + steamid + '-' + appid
      if (db.ledger.meta(link) && db.ledger.meta(link) !== id) throw Error()
      const accepted = db.saveSteam(id, {
        catalog: refresh ? [...schema.keys()] : old.catalog,
        steamid,
        appid,
        entries,
        date: Date.now(),
        schemaDate: refresh ? Date.now() : old.schemaDate,
      })
      if (!accepted) {
        mark('review')
        return false
      }
      mark('verified')
      db.ledger.set(link, id)
      connections.set(id, { steamid, appid, key })
      const fresh = old ? db.ledger.diff(id, before) : []
      if (fresh.length) announce(id, fresh)
      if (!background || fresh.length)
        update(fresh.length ? 'Nuevos trofeos en Steam' : '')
      return true
    } catch (e) {
      if (e.message !== 'private') mark('unavailable')
      throw Error(
        'Steam no devolvió un catálogo completo. Comprueba la red, la privacidad, la clave y si el juego tiene logros. Se conserva tu progreso.',
      )
    } finally {
      if (pending.get(id) === generation) pending.delete(id)
    }
  }
  function libraryRows(games) {
    const list = new Map()
    for (const g of games)
      if (
        Number.isSafeInteger(g.appid) &&
        g.appid > 0 &&
        typeof g.name === 'string'
      )
        list.set(g.appid, {
          id: g.appid,
          name: g.name,
          minutes: Math.max(0, Number(g.playtime_forever) || 0),
        })
    return list
  }
  async function connect(key, remember = false, force = false) {
    if (!verified || typeof key !== 'string' || !/^[a-f0-9]{32}$/i.test(key))
      throw Error('Inicia sesión con Steam y comprueba la clave.')
    const generation = epoch,
      steamid = verified
    const previous = db.ledger.meta('profile')
    if (previous?.steamid && previous.steamid !== steamid)
      throw Error(
        'Esta biblioteca pertenece a otro perfil de Steam. Inicia sesión con la cuenta vinculada.',
      )
    const [people, owned] = await Promise.all([
      api('ISteamUser/GetPlayerSummaries/v2', { steamids: steamid }, key),
      api(
        'IPlayerService/GetOwnedGames/v1',
        { steamid, include_appinfo: 1, include_played_free_games: 1 },
        key,
      ),
    ])
    const person = people.response?.players?.find((x) => x.steamid === steamid)
    const games = owned.response?.games
    if (
      generation !== epoch ||
      !person ||
      !Array.isArray(games) ||
      !games.length
    )
      throw Error(
        'Biblioteca no disponible. Revisa la clave y la privacidad de los juegos.',
      )
    const list = libraryRows(games)
    if (!list.size) throw Error('Biblioteca vacía.')
    const profile = {
      steamid,
      name: person.personaname,
      avatar: validIcon(person.avatarfull),
      date: Date.now(),
      count: list.size,
    }
    if (remember && vault) {
      try {
        await vault.save(steamid, key, () => generation === epoch)
      } catch {
        throw Error(
          'Windows no pudo guardar la sesión. Desmarca Recordar cuenta para continuar.',
        )
      }
    } else vault?.forget()
    if (generation !== epoch) return
    stopQueue()
    remembered = !!remember && !!vault
    account = { steamid, key }
    startQueue(profile, [...list.values()], force)
    return profile
  }
  async function restore() {
    const profile = db.ledger.meta('profile')
    if (!profile || !vault) return
    const generation = epoch
    restoring = true
    try {
      const key = await vault.load(profile.steamid)
      if (!key || epoch !== generation) return
      verified = profile.steamid
      account = { steamid: verified, key }
      remembered = true
      if (!db.preferences().offline) await connect(key, true)
      else update('')
    } catch {
      if (epoch === generation && account && !report) scheduleLibraryCheck()
      if (epoch === generation)
        update('Steam sin conexión. Se conserva la última sincronización.')
    } finally {
      restoring = false
    }
  }
  return {
    sync,
    connect,
    restore,
    checkLibrary,
    exclude(id) {
      connections.delete(id)
      queue = queue.filter((j) => j.id !== id)
      if (report) {
        report.empty = report.empty.filter((item) => item !== id)
        report.total = report.checked + queue.length + Number(pending.size > 0)
      }
    },
    status: () => ({ remembered, restoring, ...report }),
    prioritize(id) {
      const i = queue.findIndex((job) => job.id === id)
      if (i < 0) return
      const [job] = queue.splice(i, 1)
      queue.unshift({ ...job, priority: true })
    },
    refresh() {
      if (!account) throw Error('Inicia sesión con Steam.')
      verified = account.steamid
      return connect(account.key, remembered, true)
    },
    login: async (open) => {
      const token = epoch
      const id = await login(open)
      if (epoch !== token) throw Error('Se canceló el inicio de sesión.')
      verified = id
      return id
    },
    logout() {
      stopQueue()
      verified = account = undefined
      remembered = false
      vault?.forget()
    },
    stop() {
      stopQueue()
      verified = account = undefined
    },
    ids: () => Array.from(connections.keys()),
    online: () => !!account,
    disconnect(id) {
      if (pending.has(id)) throw Error('Espera al final de la sincronización.')
      connections.delete(id)
    },
    poll(id) {
      if (connections.has(id) && !db.preferences().offline)
        sync({ id }).catch(() =>
          update('No se pudo actualizar Steam. Conservamos el progreso.'),
        )
    },
  }
}
module.exports = steam
