// Connection-local invalidations participate in the writer's transaction. No personal
// data or revision counters are persisted outside the existing database.
module.exports = function navigation(db, snapshot, medalDetails, ledger) {
  const { filterMedals, medalMonth } = require('./medal-filter.js')
  let hall, featured, search
  function aggregate(rows) {
    const summary = {
      achieved: 0,
      awards: 0,
      unknown: 0,
      steam: 0,
      local: 0,
      tiers: {},
      periods: {},
    }
    const won = rows.filter((m) => m.done)
    for (const m of won) {
      if (m.source === 'award') summary.awards++
      else {
        summary.achieved++
        if (!m.tier) summary.unknown++
        if (m.source === 'steam') summary.steam++
        else summary.local++
      }
      if (m.tier) summary.tiers[m.tier] = (summary.tiers[m.tier] || 0) + 1
      if (m.at) {
        const month = medalMonth(m.at)
        for (const k of [month, month.slice(0, 4)])
          summary.periods[k] = (summary.periods[k] || 0) + 1
      }
    }
    const rare = won.filter((m) => m.pct != null).sort((a, b) => a.pct - b.pct)
    featured = [
      ...new Set([
        ...prior.medals,
        ...won.slice(0, 4),
        ...rare.slice(0, 4),
        ...won.filter((m) => m.favorite).slice(0, 4),
      ]),
    ].sort(compare)
    return summary
  }
  const sources = {
    juegos: 'id',
    medals: 'juego',
    steam: 'juego',
    elegidas: 'juego',
    fondos: 'juego',
    productos: 'juego',
    goal_flags: '(SELECT juego FROM medals WHERE id=@.medal)',
    trophy_meta: 'k',
    coincidencias: null,
    collections: null,
    vitrinas: null,
    eclipses: null,
    historia_eclipse: null,
    revelaciones: null,
    capsulas: null,
    aventuras: null,
    sesiones: null,
    recuerdos: null,
    fotos_sesion: null,
    fichas: null,
    ecos: null,
    favoritas: null,
    opciones: null,
    clip_games: null,
    clip_runs: null,
    momentos: null,
    diario: null,
  }
  db.exec(
    'CREATE TEMP TABLE dirty(source TEXT, key, PRIMARY KEY(source,key)) WITHOUT ROWID',
  )
  for (const [table, column] of Object.entries(sources)) {
    for (const op of ['INSERT', 'UPDATE', 'DELETE']) {
      const ref = op === 'DELETE' ? 'OLD' : 'NEW'
      const key = !column
        ? '0'
        : column.includes('@')
          ? column.replace('@', ref)
          : ref + '.' + column
      // UPSERT avoids an outer OR REPLACE overriding the trigger's conflict policy.
      const event =
        table === 'sesiones' && op === 'UPDATE'
          ? 'UPDATE OF aventura,inicio,fin,revisar,auto'
          : op
      db.exec(`CREATE TEMP TRIGGER dirty_${table}_${op} AFTER ${event} ON main.${table}
          BEGIN INSERT INTO dirty VALUES('${table}',coalesce(${key},0)) ON CONFLICT DO NOTHING; END`)
    }
  }
  const dirty = db.prepare('SELECT * FROM dirty'),
    clear = db.prepare('DELETE FROM dirty')
  const byApp = db.prepare(
    "SELECT juego FROM productos WHERE proveedor='steam' AND externo=?",
  )
  const byMedal = db.prepare('SELECT juego FROM medals WHERE id=?')
  const externalVersion = db.prepare('PRAGMA data_version')
  const cache = new Map(),
    buckets = new Map(),
    awards = new Map()
  let loaded = false
  const codes = new Map()
  function index(ids) {
    const visible = new Set(prior.games.map((g) => g.id))
    for (const row of ledger.compact(ids)) {
      if (
        !visible.has(row.juego) ||
        row.source === 'award' ||
        (row.source === 'steam' &&
          codes.has(row.juego) &&
          !codes.get(row.juego).has(row.code))
      )
        continue
      if (!buckets.has(row.juego)) buckets.set(row.juego, [])
      buckets.get(row.juego).push(row)
    }
    loaded = true
  }
  let day
  let prior,
    version,
    allMedals,
    detail,
    mediaVersion = 0,
    historyVersion = 0,
    archiveVersion = 0
  const compare = (a, b) => (b.at ?? -1) - (a.at ?? -1) || b.id - a.id
  function read({ id, view = 'summary', limit = 60, storyGame } = {}) {
    if (db.isTransaction)
      throw Error(
        'La lectura de navegación requiere una transacción confirmada.',
      )
    const stamp = externalVersion.get().data_version
    let reset = !prior || version !== stamp
    const tables = new Set(),
      games = new Set()
    for (const { source, key } of dirty.all()) {
      tables.add(source)
      if (source === 'trophy_meta') {
        const [prefix, number, product] = key.split('-')
        if (key === 'profile') {
          if (prior?.steamProfile?.steamid !== ledger.meta('profile')?.steamid)
            reset = true
        } else if (key === 'launchers' || key === 'theme-albums') {
          const config = ledger.meta(key) || {}
          const field = key === 'launchers' ? 'launch' : 'themeAlbum'
          for (const row of prior?.games || [])
            if (
              !require('node:util').isDeepStrictEqual(
                row[field],
                config[row.id],
              )
            )
              games.add(row.id)
        } else if (key === 'removedGames') reset = true
        else if (['catalog', 'upgrade', 'review'].includes(prefix))
          games.add(+number)
        else if (prefix === 'release' || prefix === 'sync') {
          const row = byApp.get(prefix === 'release' ? number : product)
          if (row) games.add(row.juego)
        } else if (prefix === 'classification') {
          const row = byMedal.get(+number)
          if (row) games.add(row.juego)
        }
      } else if (sources[source] && key) games.add(key)
    }
    const today = new Date().toDateString()
    if (today !== day) {
      day = today
      tables.add('day')
    }
    const touched = (...keys) => reset || keys.some((k) => tables.has(k))
    if (reset) {
      cache.clear()
      buckets.clear()
      awards.clear()
      codes.clear()
      loaded = false
    }
    if (touched('sesiones', 'aventuras', 'diario', 'momentos')) historyVersion++
    if (
      touched(
        'day',
        'momentos',
        'clip_games',
        'clip_runs',
        'recuerdos',
        'aventuras',
        'sesiones',
        'juegos',
      )
    )
      mediaVersion++
    const memo = (fields, fn) => {
      if (!cache.has(fields) || touched(...fields.split(' ')))
        cache.set(fields, fn())
      return cache.get(fields)
    }
    if (reset || tables.size) {
      const ids = reset ? undefined : [...games]
      const options = { ids, memo }
      const fresh = snapshot(true, true, undefined, options)
      for (const id of games) codes.delete(id)
      for (const [id, set] of options.codes) codes.set(id, set)
      if (!reset) {
        for (const key of ['games', 'steam', 'removedGames']) {
          const update = new Map(fresh[key].map((r) => [r.id, r]))
          const rows = games.size
            ? prior[key].filter((r) => !games.has(r.id))
            : []
          fresh[key] = games.size
            ? [...rows, ...update.values()].sort((a, b) => b.id - a.id)
            : prior[key]
        }
      }
      if (reset || games.size) {
        archiveVersion++
        allMedals = undefined
        hall = undefined
        search = undefined
        for (const game of games) {
          buckets.delete(game)
          awards.delete(game)
        }
        for (const row of fresh.medals) {
          if (row.source === 'award') {
            if (!awards.has(row.juego)) awards.set(row.juego, [])
            awards.get(row.juego).push(row)
          }
        }
        fresh.medals = [...awards.values()].flat().sort(compare)
        if (reset || games.has(detail?.id)) detail = undefined
      } else fresh.medals = prior.medals
      prior = fresh
      if (loaded && games.size) index(ids)
      clear.run()
      version = stamp
    }
    const out = { ...prior, mediaVersion, historyVersion }
    const hidden = JSON.stringify(prior.removedGames.map((g) => g.id))
    const counts = memo(
      'recuerdos aventuras',
      () =>
        db
          .prepare(
            'SELECT count(*) n FROM recuerdos r JOIN aventuras a ON a.id=r.aventura WHERE a.juego NOT IN(SELECT value FROM json_each(?))',
          )
          .get(hidden).n,
    )
    out.memoryCount = counts
    if (touched('recuerdos', 'aventuras', 'fotos_sesion', 'day'))
      cache.delete('diary')
    if (id || ['stats', 'album', 'music', 'history'].includes(view)) {
      const target = id || storyGame || null
      const count = view === 'history' ? limit + 1 : -1
      const key = [target, count].join('/')
      if (cache.get('diary')?.key !== key) {
        const condition = target
          ? 'a.juego=?'
          : 'a.juego NOT IN(SELECT value FROM json_each(?))'
        const rows =
          target && prior.removedGames.some((g) => g.id === target)
            ? []
            : db
                .prepare(
                  `SELECT r.id,r.aventura,r.fecha,r.nota,r.favorito,r.foto IS NOT NULL AS imagen,f.sesion FROM aventuras a JOIN recuerdos r ON a.id=r.aventura LEFT JOIN fotos_sesion f ON f.recuerdo=r.id WHERE ${condition} ORDER BY r.fecha DESC,r.id DESC LIMIT ?`,
                )
                .all(target ?? hidden, count)
        const seen = new Set(rows.map((r) => r.id))
        cache.set('diary', {
          key,
          rows: rows
            .concat(prior.memories.filter((r) => !seen.has(r.id)))
            .sort((a, b) => b.fecha - a.fecha || b.id - a.id),
        })
      }
      out.memories = cache.get('diary').rows
    }
    if (view === 'stats' || view === 'history') {
      const count = view === 'stats' ? -1 : Math.min(limit, 1000000) + 1
      const key = [historyVersion, count, storyGame || 0].join('/')
      const old = cache.get('timeline')
      if (old?.key !== key) {
        const rows = db
          .prepare(
            `SELECT s.id,s.aventura,s.inicio,s.fin,s.auto,s.revisar FROM sesiones s JOIN aventuras a ON s.aventura=a.id WHERE a.juego NOT IN(SELECT value FROM json_each(?)) AND (? IS NULL OR a.juego=?) ORDER BY inicio DESC,s.id DESC LIMIT ?`,
          )
          .all(hidden, storyGame ?? null, storyGame ?? null, count)
        cache.set('timeline', { key, rows })
      }
      out.events = cache.get('timeline').rows
    }
    if (view === 'awards' || view === 'history' || view === 'album') {
      if (!loaded) index()
      allMedals ??= [...buckets.values()]
        .flat()
        .concat(prior.medals)
        .sort(compare)
      if (view === 'awards') {
        hall ??= aggregate(allMedals)
        out.hall = hall
        out.archiveVersion = archiveVersion
        out.medals = featured
      } else {
        const recent = [],
          max = view === 'album' ? 20 : limit + 1
        let wonCount = 0
        for (const m of allMedals) {
          if (!m.done || (storyGame && m.juego !== storyGame)) continue
          wonCount++
          if (recent.length < max && (view === 'album' || m.at)) recent.push(m)
        }
        out.wonCount = wonCount
        out.medals = [...new Set([...recent, ...prior.medals])].sort(compare)
      }
    } else if (id) {
      if (detail?.id !== id) {
        const rows = medalDetails(id).filter((m) => m.source !== 'award')
        detail = { id, rows }
      }
      out.medals = [...prior.medals, ...detail.rows].sort(compare)
    }
    return out
  }
  read.archive = ({ filters, offset }) => {
    const { prefs } = read({ view: 'awards' })
    const key = JSON.stringify([filters, prefs.spoilers])
    if (search?.key !== key)
      search = { key, list: filterMedals(allMedals, filters, prefs.spoilers) }
    return {
      version: archiveVersion,
      count: search.list.length,
      rows: search.list.slice(offset, offset + 40),
    }
  }
  return read
}
