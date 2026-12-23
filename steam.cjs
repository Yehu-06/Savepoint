const validIcon = (url) =>
  typeof url === 'string' &&
  /^https:\/\/(?:[a-z0-9-]+\.)*(?:steamstatic\.com|steamcontent\.com|akamaihd\.net|steamcommunity\.com)\/[a-zA-Z0-9_./-]+(?:\?[^\s"<>]*)?$/.test(
    url,
  )
    ? url
    : null
function steam(db, update, request = fetch, announce = () => {}) {
  const connections = new Map(),
    pending = new Set()
  let account,
    verified,
    epoch = 0
  async function api(method, params, key) {
    const url = new URL('https://api.steampowered.com/' + method + '/')
    url.search = new URLSearchParams(params)
    const res = await request(url, {
      headers: key ? { 'x-webapi-key': key } : {},
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok) throw Error('Steam no está disponible.')
    return res.json()
  }
  async function sync({ id, steamid, appid, key }) {
    if (pending.has(id)) return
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
    pending.add(id)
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
        !s?.success ||
        String(s.steamID) !== steamid ||
        !Array.isArray(s.achievements) ||
        !s.achievements.length
      )
        throw Error()
      const prev = new Map(old?.entries.map((x) => [x.code, x]))
      const codes = new Set(s.achievements.map((a) => a.apiname))
      if (
        codes.size !== s.achievements.length ||
        [...prev.keys()].some((x) => !codes.has(x))
      )
        throw Error()
      const refresh =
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
        const done = !!(a.achieved || prior?.done)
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
      if (generation !== epoch) throw Error()
      const before = new Set(db.ledger.won(id))
      const link = 'link-' + steamid + '-' + appid
      if (db.ledger.meta(link) && db.ledger.meta(link) !== id) throw Error()
      db.saveSteam(id, {
        steamid,
        appid,
        entries,
        date: Date.now(),
        schemaDate: refresh ? Date.now() : old.schemaDate,
      })
      db.ledger.set(link, id)
      connections.set(id, { steamid, appid, key })
      const fresh = old ? db.ledger.diff(id, before) : []
      if (fresh.length) announce(id, fresh)
      update(fresh.length ? 'Nuevos trofeos en Steam' : '')
    } catch {
      throw Error(
        'Steam no devolvió un catálogo completo. Comprueba la red, la privacidad, la clave y si el juego tiene logros. Se conserva tu progreso.',
      )
    } finally {
      pending.delete(id)
    }
  }
  async function connect(key) {
    if (!verified || typeof key !== 'string' || !/^[a-f0-9]{32}$/i.test(key))
      throw Error('Inicia sesión con Steam y comprueba la clave.')
    const generation = epoch,
      steamid = verified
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
    if (!list.size) throw Error('Biblioteca vacía.')
    const profile = {
      steamid,
      name: person.personaname,
      avatar: validIcon(person.avatarfull),
      date: Date.now(),
      count: list.size,
    }
    db.ledger.set('owned', [...list.values()])
    db.ledger.set('profile', profile)
    epoch++
    const linkEpoch = epoch
    connections.clear()
    account = { steamid, key }
    const linked = db
      .snapshot()
      .steam.filter((s) => s.datos.steamid === steamid)
    for (const s of linked)
      connections.set(s.juego, { ...account, appid: s.datos.appid })
    const refreshLinked = async () => {
      for (const s of linked) {
        if (
          epoch !== linkEpoch ||
          account?.steamid !== steamid ||
          db.preferences().offline
        )
          break
        if (connections.has(s.juego) && Date.now() - s.datos.date > 180000) {
          await sync({ id: s.juego }).catch(() => {})
          await new Promise((resolve) => setTimeout(resolve, 1500))
        }
      }
    }
    refreshLinked().catch(() => {})
    return profile
  }
  async function importGame(appid, target) {
    const owned = db.ledger.meta('owned')?.find((x) => x.id === appid)
    if (!owned) throw Error('Juego desconocido.')
    const state = db.snapshot()
    const linked = state.steam.find(
      (x) =>
        String(x.datos.appid) === String(appid) &&
        x.datos.steamid === db.ledger.meta('profile')?.steamid,
    )
    const game =
      state.games.find((g) => g.id === linked?.juego) ||
      state.games.find((g) => String(g.info.appid) === String(appid)) ||
      state.games.find(
        (g) => g.titulo.toLowerCase() === owned.name.toLowerCase(),
      )
    if (target && game && game.id !== target)
      throw Error('Ya existe una ficha para este juego.')
    const id =
      target ||
      game?.id ||
      db.actions.game({
        titulo: owned.name,
        nombre: 'Mi primera partida',
        info: {
          appid,
          ref: 's' + appid,
          tienda: 'Steam',
          estado: 'Pendiente de jugar',
        },
      })
    if (account)
      await sync({ id, appid }).catch(() =>
        update(
          'Se guardó la ficha, pero Steam no proporcionó un catálogo completo.',
        ),
      )
    return id
  }
  return {
    sync,
    connect,
    importGame,
    login: async (open) => {
      const id = await require('./openid.cjs').login(open)
      verified = id
      return id
    },
    logout() {
      epoch++
      connections.clear()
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
