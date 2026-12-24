const { DatabaseSync } = require('node:sqlite')
const reader = require('./advances.cjs')
const { existsSync } = require('node:fs')

function open(file, now = Date.now) {
  const db = new DatabaseSync(file)
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  const one = (sql, ...args) => db.prepare(sql).get(...args)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function backup(dest) {
    if (existsSync(dest)) throw Error('Elige un nombre de archivo nuevo.')
    db.prepare('VACUUM INTO ?').run(dest)
  }
  function identity(info, link = {}) {
    const code = link?.appid || info.appid
    if (code && /^[1-9]\d{0,10}$/.test(String(code)))
      return ['steam', String(code), link?.steamid || info.steamOwner || null]
    if (/^x[A-Z0-9]{8,20}$/i.test(info.ref || ''))
      return ['xbox', info.ref.slice(1).toUpperCase(), null]
  }
  const version = one('PRAGMA user_version').user_version
  const table = (name) =>
    one("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", name)
  function verify(conn) {
    if (
      conn.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
      conn.prepare('PRAGMA foreign_key_check').get()
    )
      throw Error('Revisa la integridad y los enlaces de la biblioteca.')
  }
  try {
    if (version > 2)
      throw Error('Esta biblioteca requiere una versión más reciente.')
    if (version < 2 || !table('fotos_sesion')) {
      if (file !== ':memory:' && table('juegos')) {
        const dest =
          file +
          (version ? '.antes-automatico-' : '.antes-0.2-') +
          now() +
          '.sqlite'
        backup(dest)
        const copy = new DatabaseSync(dest, { readOnly: true })
        try {
          verify(copy)
          for (const name of [
            'juegos',
            'aventuras',
            'sesiones',
            'recuerdos',
            'steam',
            'medals',
            'momentos',
          ]) {
            if (!table(name)) continue
            const sql = 'SELECT COUNT(*) n FROM ' + name
            if (one(sql).n !== copy.prepare(sql).get().n)
              throw Error('Copia incompleta.')
          }
        } finally {
          copy.close()
        }
      }
      db.exec('PRAGMA foreign_keys=OFF; BEGIN IMMEDIATE')
    }
    if (version === 0) {
      db.exec(`
       CREATE TABLE IF NOT EXISTS juegos(id INTEGER PRIMARY KEY, titulo TEXT UNIQUE COLLATE NOCASE);
       CREATE TABLE IF NOT EXISTS aventuras(id INTEGER PRIMARY KEY, juego INTEGER REFERENCES juegos,
         nombre TEXT, UNIQUE(juego,nombre));
       CREATE TABLE IF NOT EXISTS recuerdos(id INTEGER PRIMARY KEY, aventura INTEGER REFERENCES aventuras,
         fecha INTEGER, nota TEXT, foto TEXT);
       CREATE TABLE IF NOT EXISTS sesiones(id INTEGER PRIMARY KEY, aventura INTEGER REFERENCES aventuras,
         inicio INTEGER, fin INTEGER);
       CREATE UNIQUE INDEX IF NOT EXISTS activa ON sesiones((1)) WHERE fin IS NULL;
       ALTER TABLE juegos ADD COLUMN info TEXT DEFAULT '{}';
       ALTER TABLE juegos ADD COLUMN portada TEXT;
       ALTER TABLE juegos ADD COLUMN exe TEXT;
       ALTER TABLE aventuras ADD COLUMN info TEXT DEFAULT '{}';
       ALTER TABLE sesiones ADD COLUMN auto INTEGER DEFAULT 0;
       ALTER TABLE sesiones ADD COLUMN pulso INTEGER;
       ALTER TABLE sesiones ADD COLUMN revisar INTEGER DEFAULT 0;
       ALTER TABLE recuerdos ADD COLUMN favorito INTEGER DEFAULT 0;
       CREATE TABLE fichas(id INTEGER PRIMARY KEY, tipo TEXT, juego INTEGER REFERENCES juegos, datos TEXT, foto TEXT, ruta TEXT);
       CREATE TABLE opciones(id INTEGER PRIMARY KEY, datos TEXT);
       CREATE INDEX por_aventura ON recuerdos(aventura,fecha);
       CREATE INDEX jugadas ON sesiones(aventura);
       PRAGMA user_version=1;
     `)
    }
    db.exec(
      'CREATE TABLE IF NOT EXISTS fondos(juego INTEGER PRIMARY KEY REFERENCES juegos, foto TEXT NOT NULL)',
    )
    db.exec(
      'CREATE TABLE IF NOT EXISTS favoritas(pista INTEGER, juego INTEGER REFERENCES juegos, datos TEXT, PRIMARY KEY(pista,juego))',
    )
    db.exec(
      'CREATE TABLE IF NOT EXISTS ecos(recuerdo INTEGER PRIMARY KEY REFERENCES recuerdos ON DELETE CASCADE, juego INTEGER REFERENCES juegos, datos TEXT)',
    )
    db.exec(`
    CREATE TABLE IF NOT EXISTS fotos_sesion(recuerdo INTEGER PRIMARY KEY REFERENCES recuerdos ON DELETE CASCADE,sesion INTEGER NOT NULL REFERENCES sesiones ON DELETE CASCADE);
    CREATE INDEX IF NOT EXISTS aventuras_por_juego ON aventuras(juego,id);
    CREATE TABLE IF NOT EXISTS elegidas(juego INTEGER PRIMARY KEY REFERENCES juegos, aventura INTEGER NOT NULL REFERENCES aventuras);
    CREATE TABLE IF NOT EXISTS capsulas(id INTEGER PRIMARY KEY, aventura INTEGER NOT NULL REFERENCES aventuras,
      creada INTEGER NOT NULL, fecha INTEGER NOT NULL, carta TEXT NOT NULL, foto TEXT, abierta INTEGER);
  `)
    db.exec(`CREATE TABLE IF NOT EXISTS steam(juego INTEGER PRIMARY KEY REFERENCES juegos, datos TEXT);
    CREATE TABLE IF NOT EXISTS vitrinas(juego INTEGER PRIMARY KEY REFERENCES juegos, datos TEXT);
    CREATE TABLE IF NOT EXISTS revelaciones(juego INTEGER REFERENCES juegos, origen TEXT, fecha INTEGER, PRIMARY KEY(juego,origen));
    CREATE TABLE IF NOT EXISTS historia_eclipse(juego INTEGER PRIMARY KEY REFERENCES juegos, horas_ms INTEGER, ultimo TEXT);
    CREATE TABLE IF NOT EXISTS eclipses(juego INTEGER PRIMARY KEY REFERENCES juegos, fecha INTEGER, cantidad INTEGER, conjunto TEXT);`)
    if (version < 2) {
      db.exec(`
        CREATE TABLE nuevos(id INTEGER PRIMARY KEY,titulo TEXT COLLATE NOCASE,info TEXT DEFAULT '{}',portada TEXT,exe TEXT);
        INSERT INTO nuevos SELECT id,titulo,info,portada,exe FROM juegos;
        DROP TABLE juegos;
        ALTER TABLE nuevos RENAME TO juegos;
        CREATE INDEX titulos ON juegos(titulo);
        CREATE TABLE productos(juego INTEGER PRIMARY KEY REFERENCES juegos, proveedor TEXT NOT NULL, externo TEXT NOT NULL, cuenta TEXT, UNIQUE(proveedor,externo));
        CREATE TABLE coincidencias(cuenta TEXT,appid TEXT, datos TEXT, decision TEXT, PRIMARY KEY(cuenta,appid));
        CREATE TABLE arte(juego INTEGER PRIMARY KEY REFERENCES juegos,ref TEXT,automatico INTEGER,fecha INTEGER,ancho INTEGER,alto INTEGER,version INTEGER DEFAULT 1);
        CREATE TABLE diario(sesion INTEGER PRIMARY KEY REFERENCES sesiones,animo TEXT);
        CREATE TABLE json_versions(entidad TEXT PRIMARY KEY,version INTEGER NOT NULL);
        INSERT INTO json_versions VALUES('juegos.info',2),('steam.datos',2),('trophy_meta.release',2);
        CREATE TABLE IF NOT EXISTS goal_flags(medal INTEGER PRIMARY KEY REFERENCES medals ON DELETE CASCADE,edited INTEGER DEFAULT 0,archived INTEGER DEFAULT 0);
        CREATE INDEX sesiones_inicio ON sesiones(inicio DESC);
        CREATE INDEX fotos_por_sesion ON fotos_sesion(sesion);
        PRAGMA user_version=2;
      `)
      for (const row of all(
        'SELECT j.id,j.info,s.datos FROM juegos j LEFT JOIN steam s ON j.id=s.juego ORDER BY s.datos IS NULL,j.id',
      )) {
        const info = JSON.parse(row.info || '{}') || {},
          link = JSON.parse(row.datos || '{}') || {}
        const product = identity(info, link)
        if (product)
          run(
            'INSERT OR IGNORE INTO productos VALUES(?,?,?,?)',
            row.id,
            ...product,
          )
        if (link.appid && String(info.appid) !== String(link.appid)) {
          run(
            'UPDATE juegos SET info=? WHERE id=?',
            JSON.stringify({
              ...info,
              legacyProduct: info.appid,
              appid: link.appid,
            }),
            row.id,
          )
        }
      }
    }
    if (db.isTransaction) {
      verify(db)
      db.exec('COMMIT; PRAGMA foreign_keys=ON')
    }
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    db.close()
    throw Error(
      'Actualización cancelada. Conserva la biblioteca y revisa la copia previa. ' +
        error.message,
    )
  }
  function retain(id, stats) {
    if (stats.entries?.length && stats.entries.every((x) => x.done)) {
      const award = run(
        'INSERT OR IGNORE INTO eclipses VALUES(?,?,?,?)',
        id,
        Math.max(...stats.entries.map((x) => Number(x.at) || 0)) ||
          stats.date ||
          now(),
        stats.entries.length,
        JSON.stringify(stats.entries.map((x) => x.code)),
      )
      if (award.changes) {
        const ms =
          one(
            'SELECT sum(max(0,coalesce(fin,?,inicio)-inicio)) AS ms FROM sesiones JOIN aventuras ON aventuras.id=sesiones.aventura WHERE aventuras.juego=?',
            now(),
            id,
          ).ms || 0
        const prior = Number(
          JSON.parse(one('SELECT info FROM juegos WHERE id=?', id).info)
            .horas || 0,
        )
        const last = stats.entries
          .filter((x) => x.at)
          .sort((a, b) => b.at - a.at)[0]
        run(
          'INSERT OR IGNORE INTO historia_eclipse VALUES(?,?,?)',
          id,
          ms + prior * 3600000,
          last?.name || null,
        )
      }
    }
  }
  // Tras un apagado solo cuenta el intervalo observado.
  run(
    'UPDATE sesiones SET fin=max(inicio,coalesce(pulso,inicio)),revisar=1 WHERE fin IS NULL',
  )
  const text = (s, n = 100) => {
    if (typeof s !== 'string' || !s.trim() || s.length > n)
      throw Error('Revisa los campos obligatorios.')
    return s.trim()
  }
  function json(obj) {
    const value = JSON.stringify(obj)
    if (!obj || typeof obj !== 'object' || value.length > 24000)
      throw Error('Ficha inválida')
    return value
  }
  function photo(s) {
    if (!s) return null
    if (
      typeof s !== 'string' ||
      s.length > 5000000 ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)
    )
      throw Error('La imagen es demasiado grande o no es válida.')
    return s
  }
  function date(n) {
    if (
      !Number.isSafeInteger(n) ||
      Math.abs(n) > 8640000000000000 ||
      n > now() + 60000
    )
      throw Error('Comprueba la fecha.')
    return n
  }
  const ledger = require('./ledger.cjs')({
    db,
    one,
    run,
    all,
    transaction,
    now,
    text,
    photo,
    date,
    retain,
  })
  function adventure(game, name, info = {}) {
    return run(
      'INSERT INTO aventuras(juego,nombre,info) VALUES(?,?,?)',
      game,
      text(name),
      json(info),
    ).lastInsertRowid
  }

  const moments = require('./moments.cjs').library({
    db,
    one,
    run,
    all,
    transaction,
    now,
  })
  const active = () => one('SELECT * FROM sesiones WHERE fin IS NULL')
  function start(id, auto = false) {
    const t = now()
    run(
      'INSERT INTO sesiones(aventura,inicio,pulso,auto) VALUES(?,?,?,?)',
      id,
      t,
      t,
      +auto,
    )
  }
  function end(id) {
    run(
      'UPDATE sesiones SET fin=max(inicio,?) WHERE aventura=? AND fin IS NULL',
      now(),
      id,
    )
  }
  const unpack = (rows, key = 'info') =>
    rows.map((r) => ({ ...r, [key]: JSON.parse(r[key]) }))
  function preferences() {
    return JSON.parse(
      one('SELECT datos FROM opciones WHERE id=1')?.datos || '{}',
    )
  }
  const removedIds = () => new Set(ledger.meta('removedGames') || [])
  let inspectionReady = false
  function prepareInspections() {
    if (inspectionReady) return
    // Keep only scheduling fields in memory. Loading the evidence JSON on every tick
    // would scale with the number of achievements, not the number of games.
    db.exec(`
      CREATE TEMP TABLE group_due(code TEXT PRIMARY KEY, rev INTEGER, due INTEGER);
      INSERT INTO group_due SELECT substr(k,9),json_extract(value,'$.revision'),json_extract(value,'$.next')
        FROM trophy_meta WHERE k GLOB 'release-*';
      CREATE TEMP TRIGGER group_insert AFTER INSERT ON main.trophy_meta WHEN new.k GLOB 'release-*'
      BEGIN
        INSERT OR REPLACE INTO group_due VALUES(substr(new.k,9),json_extract(new.value,'$.revision'),json_extract(new.value,'$.next'));
      END;
      CREATE TEMP TRIGGER group_update AFTER UPDATE ON main.trophy_meta WHEN new.k GLOB 'release-*'
      BEGIN
        INSERT OR REPLACE INTO group_due VALUES(substr(new.k,9),json_extract(new.value,'$.revision'),json_extract(new.value,'$.next'));
      END;
      CREATE TEMP TRIGGER group_delete AFTER DELETE ON main.trophy_meta WHEN old.k GLOB 'release-*'
      BEGIN DELETE FROM group_due WHERE code=substr(old.k,9); END;
    `)
    inspectionReady = true
  }
  function decorateMedal(m, manual, groups) {
    if (m.source !== 'steam' && m.source !== 'local') return
    m.classification =
      manual || (m.source === 'steam' ? groups?.get(m.code) : undefined)
    m.release =
      m.classification?.label ||
      (m.source === 'steam' ? 'Sin clasificar' : undefined)
  }
  function groupsFor(code, cached) {
    const fixed = require('./generated/achievement-groups.cjs').releaseGroups(
      code,
    )
    const groups = new Map(
      [...fixed].map(([key, label]) => [
        key,
        { label, source: 'Guía local v1', confidence: 'revisada' },
      ]),
    )
    for (const row of cached?.evidence || []) {
      if (row.kind === 'Sin clasificar' && !row.psSet) continue
      groups.set(row.code, {
        ...row,
        at: row.at || cached.groupAt,
        prior: groups.get(row.code),
      })
    }

    return groups
  }
  function medalDetails(id) {
    if (removedIds().has(id)) return []
    const code = one(
      "SELECT externo FROM productos WHERE proveedor='steam' AND juego=?",
      id,
    )?.externo
    const groups = code
      ? groupsFor(code, ledger.meta('release-' + code))
      : new Map()
    const manual = new Map(
      all(
        "SELECT m.id,t.value FROM medals m JOIN trophy_meta t ON t.k='classification-'||m.id WHERE m.juego=?",
        id,
      ).map((r) => [r.id, JSON.parse(r.value)]),
    )
    const version = ledger.meta('catalog-' + id)?.version
    const active = version ? new Set(JSON.parse(version)) : null
    const rows = ledger
      .list(id)
      .filter((m) => m.source !== 'steam' || !active || active.has(m.code))
    for (const m of rows) decorateMedal(m, manual.get(m.id), groups)
    return rows
  }
  function sessionHead() {
    return all(`WITH head AS (
       SELECT aventura, count(*) sessionCount,sum(max(0,coalesce(fin-inicio,0))) elapsed,
       (SELECT id FROM sesiones latest WHERE latest.aventura=s.aventura ORDER BY inicio DESC,id DESC LIMIT 1) lastId
       FROM sesiones s GROUP BY aventura)
       SELECT s.id,s.aventura,s.inicio,s.fin,s.auto,s.revisar,h.elapsed,h.sessionCount
       FROM head h JOIN sesiones s ON s.id=h.lastId OR (s.aventura=h.aventura AND (s.fin IS NULL OR s.revisar=1 OR EXISTS(SELECT 1 FROM momentos m WHERE m.sesion=s.id AND m.estado='pending')))
       ORDER BY s.inicio DESC,s.id DESC`)
  }
  function memoryHead() {
    const hidden = JSON.stringify([...removedIds()])
    return all(
      `WITH visible AS (SELECT id FROM aventuras WHERE juego NOT IN (SELECT value FROM json_each(?))),
    latest AS (SELECT id FROM recuerdos WHERE aventura IN visible ORDER BY fecha DESC,id DESC LIMIT 4),
    anniversaries AS (SELECT id FROM recuerdos WHERE aventura IN visible AND strftime('%m-%d',fecha/1000,'unixepoch','localtime')=strftime('%m-%d','now','localtime') AND strftime('%Y',fecha/1000,'unixepoch','localtime')<strftime('%Y','now','localtime') ORDER BY fecha DESC,id DESC LIMIT 3),
    chosen AS (
      SELECT id FROM latest UNION SELECT id FROM anniversaries UNION
      SELECT (SELECT r.id FROM recuerdos r WHERE r.aventura=a.id ORDER BY fecha DESC,id DESC LIMIT 1) FROM visible a UNION
      SELECT (SELECT r.id FROM recuerdos r WHERE r.aventura=a.id AND foto IS NOT NULL ORDER BY fecha DESC,id DESC LIMIT 1) FROM visible a)
    SELECT id,aventura,fecha,nota,favorito,foto IS NOT NULL AS imagen,sesion FROM recuerdos LEFT JOIN fotos_sesion ON recuerdo=id WHERE id IN chosen ORDER BY fecha DESC,id DESC`,
      hidden,
    )
  }
  function surroundings(navigation) {
    const memo = navigation?.memo || ((_, fn) => fn())
    return {
      matches: memo('coincidencias', () =>
        all(
          'SELECT datos FROM coincidencias WHERE cuenta=? AND decision IS NULL',
          ledger.meta('profile')?.steamid || '',
        ).map((r) => JSON.parse(r.datos)),
      ),
      collections: memo('collections medals', () => ledger.collections()),
      steamProfile: ledger.meta('profile'),
      rooms: memo('vitrinas', () =>
        unpack(all('SELECT * FROM vitrinas'), 'datos'),
      ),
      eclipses: memo('eclipses historia_eclipse', () =>
        all(
          'SELECT juego,fecha,cantidad,horas_ms,ultimo FROM eclipses LEFT JOIN historia_eclipse USING(juego)',
        ),
      ),
      reveals: memo('revelaciones', () => all('SELECT * FROM revelaciones')),
      capsules: memo('capsulas', () =>
        all(
          'SELECT id,aventura,creada,fecha,abierta,foto IS NOT NULL AS imagen FROM capsulas ORDER BY fecha,id',
        ),
      ),
      paths: memo('aventuras', () =>
        unpack(all('SELECT * FROM aventuras ORDER BY id DESC')),
      ),
      sessions: memo('sesiones diario momentos', () =>
        navigation
          ? sessionHead()
          : all(
              'SELECT sesiones.*,animo FROM sesiones LEFT JOIN diario ON sesion=sesiones.id ORDER BY inicio DESC',
            ),
      ),
      memories: memo('recuerdos fotos_sesion aventuras day', () =>
        navigation
          ? memoryHead()
          : all(
              'SELECT id,aventura,fecha,nota,favorito,foto IS NOT NULL AS imagen,sesion FROM recuerdos LEFT JOIN fotos_sesion ON recuerdo=id ORDER BY fecha DESC,id DESC',
            ),
      ),
      cards: memo('fichas', () =>
        unpack(
          all(
            'SELECT id,tipo,juego,datos,foto IS NOT NULL AS imagen FROM fichas ORDER BY id DESC',
          ),
          'datos',
        ),
      ),
      echoes: memo('ecos', () =>
        unpack(all('SELECT * FROM ecos ORDER BY recuerdo DESC'), 'datos'),
      ),
      favorites: memo('favoritas', () =>
        unpack(all('SELECT * FROM favoritas ORDER BY rowid DESC'), 'datos'),
      ),
      prefs: memo('opciones', () => preferences()),
    }
  }
  function snapshot(compact = false, summary = false, detailId, navigation) {
    const ids = navigation?.ids
    const scoped = (sql, key, order = '') =>
      ids
        ? all(
            sql +
              ' WHERE ' +
              key +
              ' IN (SELECT value FROM json_each(?))' +
              order,
            JSON.stringify(ids),
          )
        : all(sql + order)
    const state = {
      ...surroundings(navigation),
      medals: summary ? ledger.compact(ids, !!navigation) : ledger.list(),
      games: unpack(
        scoped(
          'SELECT id,titulo,info,(SELECT aventura FROM elegidas WHERE juego=juegos.id) AS elegida,portada IS NOT NULL AS imagen,exe,EXISTS(SELECT 1 FROM fondos WHERE juego=juegos.id) AS fondo FROM juegos',
          'id',
          ' ORDER BY id DESC',
        ),
      ),
      steam: unpack(
        scoped(
          compact
            ? "SELECT juego,juego id,json_remove(datos,'$.entries','$.catalog') datos FROM steam"
            : 'SELECT juego,datos FROM steam',
          'juego',
          navigation ? ' ORDER BY juego DESC' : '',
        ),
        'datos',
      ),
    }
    if (summary && detailId) {
      const detail = new Map(ledger.list(detailId).map((m) => [m.id, m]))
      state.medals = state.medals.map((m) => detail.get(m.id) || m)
    }
    const albumMap = ledger.meta('theme-albums') || {}
    const groupMap = new Map()
    const metadata = new Map(
      (ids
        ? all(
            `WITH changed AS (SELECT value id FROM json_each(?)),
      refs AS (SELECT j.id, coalesce(json_extract(s.datos,'$.appid'),json_extract(j.info,'$.appid')) code,coalesce(json_extract(j.info,'$.steamOwner'),?) owner FROM changed c JOIN juegos j ON j.id=c.id LEFT JOIN steam s ON s.juego=j.id)
      SELECT k,value FROM trophy_meta WHERE k IN (
        SELECT 'review-'||id FROM refs UNION ALL SELECT 'catalog-'||id FROM refs UNION ALL SELECT 'upgrade-'||id FROM refs UNION ALL SELECT 'release-'||code FROM refs UNION ALL SELECT 'sync-'||owner||'-'||code FROM refs)`,
            JSON.stringify(ids),
            state.steamProfile?.steamid || '',
          )
        : all(
            "SELECT k,value FROM trophy_meta WHERE k GLOB 'review-*' OR k GLOB 'sync-*' OR k GLOB 'release-*' OR k GLOB 'catalog-*' OR k GLOB 'classification-*' OR k GLOB 'upgrade-*'",
          )
      ).map((x) => [x.k, JSON.parse(x.value)]),
    )
    const steamIds = new Map(state.steam.map((s) => [s.juego, s.datos.appid]))
    for (const g of state.games) {
      g.editions = reader.editions(g.titulo)
      g.themeAlbum = albumMap[g.id]
      g.canUndo = !!metadata.get('upgrade-' + g.id)
      const code = String(steamIds.get(g.id) || g.info.appid || '')
      g.review = metadata.get('review-' + g.id)
      g.sync = metadata.get(
        'sync-' +
          (g.info.steamOwner || state.steamProfile?.steamid) +
          '-' +
          code,
      )
      if (!code) continue
      const cached = metadata.get('release-' + code)
      const groups = groupsFor(code, cached)
      g.groupStatus =
        cached?.revision !==
        require('./generated/achievement-groups.cjs').revision
          ? 'pending'
          : cached.checked
            ? 'checked'
            : 'retry'
      g.hasOfficial =
        cached?.status === 'present' || groups.size > 0 || cached?.count > 0
      if (cached?.status) g.achievementStatus = cached.status
      if (cached?.at) g.achievementCheckedAt = cached.at
      g.achievementAbsenceSource =
        cached?.status === 'absent' ? cached.absenceSource : undefined
      groupMap.set(g.id, groups)
    }
    const activeCodes = new Map()
    for (const s of state.steam) {
      const version = metadata.get('catalog-' + s.juego)?.version
      if (version) activeCodes.set(s.juego, new Set(JSON.parse(version)))
      else if (s.datos.entries)
        activeCodes.set(s.juego, new Set(s.datos.entries.map((x) => x.code)))
    }
    state.medals = state.medals.filter(
      (m) =>
        m.source !== 'steam' ||
        !activeCodes.has(m.juego) ||
        activeCodes.get(m.juego).has(m.code),
    )
    for (const m of state.medals)
      if (!summary || m.juego === detailId)
        decorateMedal(
          m,
          metadata.get('classification-' + m.id),
          groupMap.get(m.juego),
        )
    const totals = new Map(),
      gamesById = new Map(state.games.map((g) => [g.id, g]))
    if (navigation) {
      for (const row of ledger.progress(ids)) {
        const g = gamesById.get(row.juego)
        if (!g) continue
        const hasSteam = row.source === 'steam'
        if (!g.progress || hasSteam)
          g.progress = {
            hasSteam,
            total: row.n,
            won: row.done,
            pct: Math.floor((1000 * row.done) / row.n) / 10,
          }
        if (hasSteam === activeCodes.has(row.juego)) totals.set(row.juego, row)
      }
    }
    for (const m of state.medals) {
      if (
        m.source === 'award' ||
        (activeCodes.has(m.juego) ? m.source !== 'steam' : m.source !== 'local')
      )
        continue
      const t = totals.get(m.juego) || { n: 0, done: 0 }
      t.n++
      t.done += Number(m.done)
      totals.set(m.juego, t)
    }
    function eligible(id) {
      const g = gamesById.get(id),
        t = totals.get(id)
      if (!t?.n || t.n !== t.done || g.review) return false
      if (activeCodes.has(id))
        return (
          !!metadata.get('catalog-' + id) && activeCodes.get(id).size === t.n
        )
      // This predicate only filters existing awards. A failed refresh must not hide a previously verified Eclipse.
      const verified = metadata.get('release-' + g.info.appid)
      return (
        !g.info.appid ||
        verified?.status === 'absent' ||
        (verified?.status === 'pending' && !!verified.absenceSource)
      )
    }
    const unlocked = new Set(
      state.medals
        .filter(
          (m) =>
            m.source === 'award' && m.tier === 'eclipse' && eligible(m.juego),
        )
        .map((m) => m.juego),
    )
    state.medals = state.medals.filter(
      (m) => m.source !== 'award' || unlocked.has(m.juego),
    )
    if (navigation) navigation.codes = activeCodes
    const launchers = ledger.meta('launchers') || {}
    for (const g of state.games) g.launch = launchers[g.id]
    const hidden = removedIds()
    state.removedGames = state.games
      .filter((g) => hidden.has(g.id))
      .map(({ id, titulo }) => ({ id, titulo }))
    if (!hidden.size) return state
    const paths = new Set(
      state.paths.filter((a) => hidden.has(a.juego)).map((a) => a.id),
    )
    const notes = new Set(
      state.memories.filter((m) => paths.has(m.aventura)).map((m) => m.id),
    )
    state.games = state.games.filter((g) => !hidden.has(g.id))
    for (const key of [
      'medals',
      'collections',
      'rooms',
      'eclipses',
      'reveals',
      'paths',
      'cards',
      'steam',
      'favorites',
      'echoes',
    ])
      state[key] = state[key].filter(
        (row) =>
          !hidden.has(row.juego) &&
          !notes.has(row.recuerdo) &&
          !(row.tipo === 'vinculo' && hidden.has(Number(row.datos.destino))),
      )
    for (const key of ['sessions', 'memories', 'capsules'])
      state[key] = state[key].filter((row) => !paths.has(row.aventura))
    return state
  }
  let navigation
  const actions = {
    state: snapshot,
    revealTrophy({ juego, origen }) {
      if (['plus', 'eclipse'].includes(origen))
        return ledger.reveal(juego, origen)
      const steam = one('SELECT juego FROM eclipses WHERE juego=?', juego)
      if (origen !== 'steam' || !steam || !ledger.complete(juego))
        throw Error('Esta pieza sigue bloqueada.')
      run(
        'INSERT OR IGNORE INTO revelaciones VALUES(?,?,?)',
        juego,
        origen,
        now(),
      )
    },
    exhibit({ juego, datos }) {
      if (
        datos.photo &&
        !one(
          'SELECT r.id FROM recuerdos r JOIN aventuras a ON a.id=r.aventura WHERE r.id=? AND a.juego=? AND r.foto IS NOT NULL',
          +datos.photo,
          juego,
        )
      )
        throw Error('Selecciona una foto del juego.')
      run('INSERT OR REPLACE INTO vitrinas VALUES(?,?)', juego, json(datos))
    },
    pin({ juego, aventura }) {
      if (aventura === null)
        return void run('DELETE FROM elegidas WHERE juego=?', juego)
      if (
        !one('SELECT id FROM aventuras WHERE id=? AND juego=?', aventura, juego)
      )
        throw Error('Esta aventura no pertenece a ese juego.')
      run(
        'INSERT OR REPLACE INTO elegidas(juego,aventura) VALUES(?,?)',
        juego,
        aventura,
      )
    },
    seal({ aventura, fecha, carta, recuerdo }) {
      if (
        !Number.isSafeInteger(fecha) ||
        fecha <= now() ||
        fecha > 8640000000000000
      )
        throw Error('Elige una fecha futura.')
      const pic = recuerdo
        ? one(
            'SELECT foto FROM recuerdos WHERE id=? AND aventura=? AND foto IS NOT NULL',
            recuerdo,
            aventura,
          )
        : null
      if (recuerdo && !pic) throw Error('Elige una imagen de esta aventura.')
      return run(
        'INSERT INTO capsulas(aventura,creada,fecha,carta,foto) VALUES(?,?,?,?,?)',
        aventura,
        now(),
        fecha,
        text(carta, 4000),
        pic?.foto || null,
      ).lastInsertRowid
    },
    reveal({ id }) {
      const letter = one(
        'SELECT * FROM capsulas WHERE id=? AND (fecha<=? OR abierta IS NOT NULL)',
        id,
        now(),
      )
      if (!letter) throw Error('Esta cápsula aún está cerrada.')
      run(
        'UPDATE capsulas SET abierta=coalesce(abierta,?) WHERE id=?',
        now(),
        id,
      )
      return letter
    },
    echo({ juego, recuerdo, track }) {
      if (
        !one(
          'SELECT r.id FROM recuerdos r JOIN aventuras a ON a.id=r.aventura WHERE r.id=? AND a.juego=?',
          recuerdo,
          juego,
        )
      )
        throw Error('Elige un recuerdo del mismo juego.')
      if (!track) {
        run('DELETE FROM ecos WHERE recuerdo=?', recuerdo)
        return
      }
      if (!Number.isSafeInteger(track.id) || track.id < 1)
        throw Error('Canción no válida')
      const { id, title, artist, album, duration, available } = track
      run(
        'INSERT OR REPLACE INTO ecos(recuerdo,juego,datos) VALUES(?,?,?)',
        recuerdo,
        juego,
        json({ id, title, artist, album, duration, available }),
      )
    },
    songFavorite({ juego, track }) {
      if (
        !Number.isSafeInteger(track.id) ||
        track.id < 1 ||
        !Number.isSafeInteger(juego)
      )
        throw Error('Selecciona un juego')
      if (
        !run('DELETE FROM favoritas WHERE pista=? AND juego=?', track.id, juego)
          .changes
      ) {
        const { id, title, artist, album, duration, available } = track
        run(
          'INSERT INTO favoritas(pista,juego,datos) VALUES(?,?,?)',
          id,
          juego,
          json({ id, title, artist, album, duration, available }),
        )
      }
    },
    manualGoals({ id, names }) {
      if (
        !Array.isArray(names) ||
        names.length !== 3 ||
        new Set(names.map((x) => text(x))).size !== 3 ||
        ledger.official(id)
      )
        throw Error('Indica tres objetivos distintos.')
      transaction(() => {
        run("INSERT INTO collections(juego,edition) VALUES(?,'Manual')", id)
        for (const [i, n] of names.entries())
          run(
            "INSERT INTO medals(juego,source,code,name,tier,method,detector,reference) VALUES(?,'local',?,?,'bronze','manual','manual','Personal')",
            id,
            'manual-' + i,
            text(n),
          )
      })
    },
    undoGoals({ id }) {
      ledger.undo(id)
    },
    classify({ id, kind, name }) {
      const m = ledger.read(id)
      if (
        !m ||
        !['steam', 'local'].includes(m.source) ||
        (kind &&
          !require('./generated/achievement-groups.cjs').kinds.includes(kind))
      )
        throw Error('Clasificación inválida')
      const label = name ? text(name, 120) : ''
      ledger.set(
        'classification-' + id,
        kind
          ? {
              kind,
              name: label,
              label: kind + (label ? ' · ' + label : ''),
              source: 'Personal',
              confidence: 'manual',
              at: now(),
            }
          : null,
      )
    },
    resolveMatch({ id, choice, target }) {
      const owner = ledger.meta('profile')?.steamid
      if (!owner || !['confirm', 'ignore', 'separate'].includes(choice))
        throw Error('Decisión inválida')
      const match = one(
        'SELECT datos FROM coincidencias WHERE decision IS NULL AND cuenta=? AND appid=?',
        owner,
        String(id),
      )
      if (!match) throw Error('Coincidencia caducada')
      if (removedIds().has(target)) throw Error('Ficha retirada')
      transaction(() => {
        const { game, ids } = JSON.parse(match.datos)
        if (choice !== 'ignore') {
          let local = target
          if (choice === 'confirm') {
            if (
              !ids.includes(target) ||
              removedIds().has(target) ||
              one('SELECT 1 FROM productos WHERE juego=?', target)
            )
              throw Error('Vínculo incompatible')
            const info = ledger.game(target).info
            run(
              'UPDATE juegos SET info=? WHERE id=?',
              json({
                ...info,
                appid: id,
                steamOwner: owner,
                steamMinutes: game.minutes,
              }),
              target,
            )
          } else {
            local = run(
              'INSERT INTO juegos(titulo,info) VALUES(?,?)',
              game.name,
              json({
                appid: id,
                steamOwner: owner,
                steamMinutes: game.minutes,
                tienda: 'Steam',
                steamImported: true,
              }),
            ).lastInsertRowid
            adventure(local, 'Mi primera partida')
          }
          run(
            "INSERT INTO productos VALUES(?,'steam',?,?)",
            local,
            String(id),
            owner,
          )
        }
        run(
          'UPDATE coincidencias SET decision=? WHERE cuenta=? AND appid=?',
          choice,
          owner,
          String(id),
        )
      })
    },
    game({ id, titulo, info, foto, nombre, fondo, artRef }) {
      return transaction(() => {
        if (id) {
          const original = ledger.game(id)
          if (artRef) {
            info = original.info
            titulo = original.title
          } else if (original.info.appid)
            info = {
              ...info,
              appid: original.info.appid,
              steamOwner: original.info.steamOwner,
              steamImported: original.info.steamImported,
            }
        }
        if (id) {
          run(
            'UPDATE juegos SET titulo=?,info=? WHERE id=?',
            text(titulo),
            json(info),
            id,
          )
        } else {
          id = run(
            'INSERT INTO juegos(titulo,info) VALUES(?,?)',
            text(titulo),
            json(info),
          ).lastInsertRowid
          adventure(id, nombre)
        }
        const product = identity(info)
        if (product && !one('SELECT 1 FROM productos WHERE juego=?', id))
          run('INSERT INTO productos VALUES(?,?,?,?)', id, ...product)
        if (artRef && typeof artRef === 'string') {
          const pending = !fondo && /^s[1-9]\d{0,9}$/.test(artRef)
          run(
            'INSERT OR REPLACE INTO arte(juego,ref,automatico,fecha) VALUES(?,?,?,?)',
            id,
            artRef.slice(0, 120),
            pending ? 2 : 0,
            now(),
          )
        } else if (fondo)
          run(
            "INSERT OR REPLACE INTO arte(juego,ref,automatico,fecha) VALUES(?,'manual',0,?)",
            id,
            now(),
          )
        if (foto !== undefined) {
          run('DELETE FROM trophy_meta WHERE k=?', 'autoCover-' + id)
          run('UPDATE juegos SET portada=? WHERE id=?', photo(foto), id)
        }
        if (fondo === null) run('DELETE FROM fondos WHERE juego=?', id)
        else if (fondo)
          run(
            'INSERT OR REPLACE INTO fondos(juego,foto) VALUES(?,?)',
            id,
            photo(fondo),
          )
        return id
      })
    },
    adventure({ id, juego, nombre, info }) {
      if (!id) return adventure(juego, nombre, info)
      run(
        'UPDATE aventuras SET nombre=?,info=? WHERE id=?',
        text(nombre),
        json(info),
        id,
      )
      return id
    },
    journal({ id, nota, foto, photos = [], animo }) {
      const s = one(
        'SELECT aventura,fin FROM sesiones WHERE id=? AND fin IS NOT NULL',
        id,
      )
      if (!s) throw Error('Sesión no disponible.')
      if (!nota.trim() && !foto) return
      transaction(() => {
        if (animo)
          run('INSERT OR REPLACE INTO diario VALUES(?,?)', id, text(animo, 60))
        for (const [index, image] of [foto, ...photos].entries()) {
          actions.memory({
            aventura: s.aventura,
            fecha: s.fin,
            nota: index ? '' : nota,
            foto: image,
          })
          run('INSERT INTO fotos_sesion VALUES(last_insert_rowid(),?)', id)
        }
      })
      return s.aventura
    },
    memory({ id, aventura, fecha, nota, foto }) {
      if (id && one('SELECT id FROM momentos WHERE recuerdo=?', id))
        throw Error('Edita el clip desde el álbum.')
      const old = id && one('SELECT foto FROM recuerdos WHERE id=?', id)
      const pic = foto === undefined ? old?.foto || null : photo(foto)
      const note = pic && !nota.trim() ? '' : text(nota, 4000)
      if (id)
        run(
          'UPDATE recuerdos SET fecha=?,nota=?,foto=? WHERE id=?',
          date(fecha),
          note,
          pic,
          id,
        )
      else
        run(
          'INSERT INTO recuerdos(aventura,fecha,nota,foto) VALUES(?,?,?,?)',
          aventura,
          date(fecha),
          note,
          pic,
        )
    },
    favorite({ id }) {
      run('UPDATE recuerdos SET favorito=1-favorito WHERE id=?', id)
    },
    start({ id }) {
      start(id)
    },
    end({ id }) {
      end(id)
    },
    session({ id, aventura, inicio, fin }) {
      if (date(fin) < date(inicio))
        throw Error('El final debe ser posterior al inicio.')
      const row = one(
        'SELECT * FROM sesiones WHERE id=? AND fin IS NOT NULL',
        id,
      )
      if (
        !row ||
        !one(
          'SELECT 1 FROM aventuras WHERE id=? AND juego=(SELECT juego FROM aventuras WHERE id=?)',
          aventura,
          row.aventura,
        )
      )
        throw Error('Aventura incompatible')
      if (
        one(
          'SELECT id FROM sesiones WHERE id<>? AND inicio<? AND coalesce(fin,?)>?',
          id,
          fin,
          now(),
          inicio,
        )
      )
        throw Error('El intervalo se solapa con otra sesión.')
      if (
        one(
          "SELECT id FROM momentos WHERE sesion=? AND estado IN ('pending','saved','saving') AND (fecha<? OR fecha>?)",
          id,
          inicio,
          fin,
        )
      )
        throw Error('La sesión debe incluir los momentos grabados.')
      transaction(() => {
        run(
          'UPDATE sesiones SET inicio=?,fin=?,aventura=?,revisar=0 WHERE id=?',
          inicio,
          fin,
          aventura,
          id,
        )
        run(
          'UPDATE recuerdos SET aventura=? WHERE id IN (SELECT recuerdo FROM momentos WHERE sesion=? UNION SELECT recuerdo FROM fotos_sesion WHERE sesion=?)',
          aventura,
          id,
          id,
        )
      })
    },
    card({ id, tipo, juego, datos, foto }) {
      if (!['personaje', 'logro', 'reto', 'vinculo', 'cancion'].includes(tipo))
        throw Error('Tipo inválido')
      text(datos.nombre, 200)
      if (
        tipo === 'vinculo' &&
        (!one('SELECT id FROM juegos WHERE id=?', Number(datos.destino)) ||
          Number(datos.destino) === juego)
      )
        throw Error('Elige otro juego')
      if (id) {
        run(
          'UPDATE fichas SET datos=? WHERE id=? AND tipo=?',
          json(datos),
          id,
          tipo,
        )
        if (foto !== undefined)
          run('UPDATE fichas SET foto=? WHERE id=?', photo(foto), id)
      } else {
        if (tipo === 'cancion') throw Error('Elige un archivo de audio')
        run(
          'INSERT INTO fichas(tipo,juego,datos,foto) VALUES(?,?,?,?)',
          tipo,
          juego,
          json(datos),
          photo(foto),
        )
      }
    },
    remove({ id, kind }) {
      const table = { memory: 'recuerdos', card: 'fichas' }[kind]
      if (typeof table !== 'string') throw Error('Acción no permitida')
      if (
        kind === 'memory' &&
        one('SELECT id FROM momentos WHERE recuerdo=?', id)
      )
        throw Error('Los clips guardados se conservan en el álbum.')
      run('DELETE FROM ' + table + ' WHERE id=?', id)
    },
    prefs(obj) {
      run('INSERT OR REPLACE INTO opciones VALUES(1,?)', json(obj))
    },
  }
  return {
    actions,
    moments,
    discovery: require('./discover.cjs').storage({
      db,
      run,
      one,
      all,
      unpack,
      removedIds,
    }),
    ledger,
    backup,
    portable: (dir, limit) =>
      require('./generated/export.cjs').portable(db, dir, limit),
    exportCopy: (dest) =>
      require('./generated/export.cjs').exportCopy(db, dest),
    active,
    start,
    end,
    snapshot,
    navigation(options) {
      navigation ??= require('./navigation.cjs')(
        db,
        snapshot,
        medalDetails,
        ledger,
      )
      return navigation(options)
    },
    archivePage(options) {
      navigation ??= require('./navigation.cjs')(
        db,
        snapshot,
        medalDetails,
        ledger,
      )
      const page = navigation.archive(options)
      const extra = new Map(
        this.medalPage(page.rows.map((r) => r.id)).map((m) => [m.id, m]),
      )
      return {
        ...page,
        rows: page.rows.map((m) => ({ ...m, ...extra.get(m.id) })),
      }
    },
    medalPage(ids) {
      const hidden = removedIds()
      const rows = all(
        "SELECT m.id,m.juego,m.source,m.code,m.description,m.icon,m.method,m.reference,m.adventure,m.note,m.difficulty,m.picture IS NOT NULL picture,m.clip IS NOT NULL clip,p.externo,t.value manual FROM medals m LEFT JOIN productos p ON p.juego=m.juego AND p.proveedor='steam' LEFT JOIN trophy_meta t ON t.k='classification-'||m.id WHERE m.id IN (SELECT value FROM json_each(?))",
        JSON.stringify(ids),
      ).filter((m) => !hidden.has(m.juego))
      const groups = new Map()
      return rows.map(({ externo, manual, ...m }) => {
        if (m.source === 'steam' && externo && !groups.has(externo))
          groups.set(
            externo,
            groupsFor(externo, ledger.meta('release-' + externo)),
          )
        decorateMedal(m, manual && JSON.parse(manual), groups.get(externo))
        return m
      })
    },
    overview() {
      const hidden = removedIds()
      return all(`WITH time AS (SELECT a.juego,sum(max(0,s.fin-s.inicio)) ms FROM aventuras a JOIN sesiones s ON s.aventura=a.id GROUP BY a.juego),
        counts AS (SELECT m.juego,count(*) total,sum(done) done FROM medals m LEFT JOIN goal_flags f ON f.medal=m.id WHERE source!='award' AND coalesce(f.archived,0)=0 AND (source='steam' OR NOT EXISTS(SELECT 1 FROM steam WHERE juego=m.juego)) GROUP BY m.juego)
        SELECT j.id,j.titulo,j.info,j.portada IS NOT NULL imagen,ms,total,done FROM juegos j LEFT JOIN time ON time.juego=j.id LEFT JOIN counts ON counts.juego=j.id`).filter(
        (g) => !hidden.has(g.id),
      )
    },
    medalDetails,
    sessionPage(id, time, before) {
      const path = one('SELECT juego FROM aventuras WHERE id=?', id)
      if (!path || removedIds().has(path.juego)) return []
      return all(
        'SELECT id,aventura,inicio,fin,auto,revisar FROM sesiones WHERE aventura=? AND (inicio,id)<(?,?) ORDER BY inicio DESC,id DESC LIMIT 51',
        id,
        time ?? Number.MAX_SAFE_INTEGER,
        before ?? Number.MAX_SAFE_INTEGER,
      )
    },
    historyPage(id, before) {
      if (removedIds().has(id)) return []
      return all(
        'SELECT s.* FROM sesiones s JOIN aventuras a ON s.aventura=a.id WHERE a.juego=? AND s.id<? ORDER BY s.id DESC LIMIT 50',
        id,
        before || Number.MAX_SAFE_INTEGER,
      )
    },
    preferences,
    lastAdventure(id) {
      return one(
        'SELECT s.aventura FROM sesiones s JOIN aventuras a ON a.id=s.aventura WHERE a.juego=? ORDER BY s.inicio DESC LIMIT 1',
        id,
      )?.aventura
    },
    nextInspection(id = null) {
      prepareInspections()
      return one(
        "SELECT p.juego,p.externo FROM productos p LEFT JOIN group_due t ON t.code=p.externo WHERE p.proveedor='steam' AND (? IS NULL OR p.juego=?) AND (coalesce(t.rev,0)<>? OR coalesce(t.due,0)<=?) AND p.juego NOT IN (SELECT value FROM json_each(?)) ORDER BY coalesce(t.due,0),p.juego LIMIT 1",
        id,
        id,
        require('./generated/achievement-groups.cjs').revision,
        now(),
        JSON.stringify([...removedIds()]),
      )
    },
    recordGroups(code, data) {
      const key = 'release-' + code,
        old = ledger.meta(key) || {}
      const fresh = data?.evidence?.length > 0 || data?.checked
      const valid = data?.status === 'present' || data?.status === 'absent'
      const evidence = new Map(
        (data?.checked ? [] : old.evidence || [])
          .filter((x) => x.kind !== 'Sin clasificar' || x.psSet)
          .map((x) => [x.code, x]),
      )
      for (const rejected of data?.rejected || []) evidence.delete(rejected)
      for (const row of data?.evidence || []) {
        const oldRow = evidence.get(row.code)
        if (data.retry && row.psSet && oldRow && !oldRow.psSet) continue
        evidence.set(row.code, { ...row, at: now() })
      }
      ledger.set(key, {
        ...old,
        ...(valid ? data : {}),
        revision: require('./generated/achievement-groups.cjs').revision,
        checked: !!data?.checked,
        absenceSource:
          data?.status === 'absent'
            ? data.absenceSource
            : !valid
              ? old.absenceSource
              : undefined,
        status: valid ? data.status : 'pending',
        count: valid ? data.count : (old.count ?? null),
        evidence: [...evidence.values()],
        groupAt: fresh ? now() : old.groupAt,
        at: valid ? now() : old.at,
        next:
          now() +
          (data?.remaining
            ? 3600000
            : !data?.retry && (fresh || data?.status === 'absent')
              ? 86400000
              : 3600000),
      })
    },
    artRequest() {
      const hidden = JSON.stringify([...removedIds()])
      return (
        one(
          `SELECT juego,ref FROM arte
        WHERE (automatico=2 AND fecha<=? OR automatico=1 AND fecha<?)
        AND juego NOT IN (SELECT value FROM json_each(?))
        ORDER BY automatico DESC,fecha,juego LIMIT 1`,
          now(),
          now() - 604800000,
          hidden,
        ) ||
        one(
          `SELECT p.juego,'s'||p.externo ref FROM productos p JOIN juegos j ON j.id=p.juego
        WHERE p.proveedor='steam' AND NOT EXISTS(SELECT 1 FROM arte WHERE juego=p.juego)
        AND NOT EXISTS(SELECT 1 FROM fondos WHERE juego=p.juego)
        AND p.juego NOT IN (SELECT value FROM json_each(?))
        AND json_extract(j.info,'$.steamImported')=1
        ORDER BY p.juego DESC LIMIT 1`,
          hidden,
        )
      )
    },
    deferArt(id, ref) {
      if (
        ref &&
        ref === 's' + ledger.game(id).info.appid &&
        !one('SELECT 1 FROM fondos WHERE juego=?', id)
      )
        run(
          'INSERT OR IGNORE INTO arte(juego,ref,automatico,fecha) VALUES(?,?,2,?)',
          id,
          ref,
          now(),
        )
      run(
        'UPDATE arte SET fecha=? - CASE WHEN automatico=1 THEN 604800000 ELSE 0 END WHERE juego=? AND automatico>0 AND (? IS NULL OR ref=?)',
        now() + 3600000,
        id,
        ref ?? null,
        ref ?? null,
      )
    },
    coverDue(id) {
      const tag = ledger.meta('autoCover-' + id)
      return tag
        ? tag.at < now() - 604800000
        : !!one('SELECT 1 FROM juegos WHERE id=? AND portada IS NULL', id)
    },
    cacheCover(id, appid, bytes, size) {
      if (
        removedIds().has(id) ||
        String(ledger.game(id).info.appid) !== String(appid) ||
        !this.coverDue(id)
      )
        return
      const tag = ledger.meta('autoCover-' + id)
      if (
        tag?.portrait &&
        (size.width >= size.height || size.width < tag.width)
      )
        return
      const data = photo('data:image/jpeg;base64,' + bytes.toString('base64'))
      transaction(() => {
        run('UPDATE juegos SET portada=? WHERE id=?', data, id)
        ledger.set('autoCover-' + id, {
          at: now(),
          length: data.length,
          portrait: size.width < size.height,
          width: size.width,
        })
        const older =
          all(`SELECT k,sum(json_extract(value,'$.length')) OVER (ORDER BY json_extract(value,'$.at') DESC,k DESC) n
           FROM trophy_meta WHERE k GLOB 'autoCover-*'`)
        for (const row of older)
          if (row.n > 96 * 1024 * 1024) {
            run(
              'UPDATE juegos SET portada=NULL WHERE id=?',
              Number(row.k.slice(10)),
            )
            run('DELETE FROM trophy_meta WHERE k=?', row.k)
          }
      })
    },
    heroProduct(id) {
      const selected = one(
        'SELECT ref FROM arte WHERE juego=? AND automatico>0',
        id,
      )
      return Number(
        selected ? selected.ref.slice(1) : ledger.game(id).info.appid,
      )
    },
    artDue(id) {
      const a = one('SELECT * FROM arte WHERE juego=?', id)
      return a?.automatico && a.fecha < now() - 604800000
    },
    cacheHero(id, appid, bytes, size = {}) {
      if (removedIds().has(id)) return
      const selection = one(
        'SELECT ref,automatico,ancho FROM arte WHERE juego=?',
        id,
      )
      if (
        selection
          ? !selection.automatico || selection.ref !== 's' + appid
          : String(ledger.game(id).info.appid) !== String(appid) ||
            one('SELECT 1 FROM fondos WHERE juego=?', id)
      )
        return
      if (
        selection?.automatico === 1 &&
        size.width &&
        selection.ancho > size.width &&
        one('SELECT 1 FROM fondos WHERE juego=?', id)
      ) {
        run('UPDATE arte SET fecha=? WHERE juego=?', now(), id)
        return
      }
      transaction(() => {
        run(
          'INSERT OR REPLACE INTO fondos VALUES(?,?)',
          id,
          photo('data:image/jpeg;base64,' + bytes.toString('base64')),
        )
        run(
          'INSERT OR REPLACE INTO arte VALUES(?,?,1,?,?,?,1)',
          id,
          's' + appid,
          now(),
          size.width || null,
          size.height || null,
        )
        const older = all(
          'SELECT juego,sum(octet_length(foto)) OVER (ORDER BY fecha DESC,juego DESC) n FROM fondos JOIN arte USING(juego) WHERE automatico=1',
        )
        for (const row of older)
          if (row.n > 128 * 1024 * 1024) {
            run('DELETE FROM fondos WHERE juego=?', row.juego)
            run('UPDATE arte SET fecha=? WHERE juego=?', now(), row.juego)
          }
      })
    },
    removed(id) {
      return removedIds().has(id)
    },
    setRemoved(id, value) {
      if (!one('SELECT id FROM juegos WHERE id=?', id))
        throw Error('Juego inexistente')
      if (
        value &&
        one(
          'SELECT 1 FROM aventuras JOIN sesiones ON sesiones.aventura=aventuras.id WHERE aventuras.juego=? AND sesiones.fin IS NULL',
          id,
        )
      )
        throw Error('Termina la sesión antes de borrar este juego.')
      const ids = removedIds()
      if (value) ids.add(id)
      else ids.delete(id)
      ledger.set('removedGames', [...ids])
    },
    reconcileSteam(profile, owned) {
      const current = ledger.meta('profile')
      if (current?.steamid && current.steamid !== profile.steamid) return []
      const hidden = removedIds()
      const local = unpack(
        all(
          `SELECT j.id,j.titulo,j.info,json_extract(s.datos,'$.steamid') AS steamid,json_extract(s.datos,'$.appid') AS linked FROM juegos j LEFT JOIN steam s ON s.juego=j.id`,
        ),
      )
      const ignored = new Set(
        all(
          "SELECT appid FROM coincidencias WHERE cuenta=? AND decision='ignore'",
          profile.steamid,
        ).map((x) => x.appid),
      )
      return transaction(() => {
        const matches = require('./generated/steam-library.cjs').plan(
          [
            ...new Map(
              owned
                .filter((x) => !ignored.has(String(x.id)))
                .map((x) => [x.id, x]),
            ).values(),
          ],
          local,
          profile.steamid,
          (game, rows) => {
            if (rows.some((r) => hidden.has(r.id))) return
            const ids = rows
              .filter(
                (r) =>
                  !r.linked &&
                  !r.info.appid &&
                  !r.info.steamOwner &&
                  !identity(r.info),
              )
              .map((r) => r.id)
            if (!ids.length) return null
            run(
              'INSERT OR IGNORE INTO coincidencias(cuenta,appid,datos) VALUES(?,?,?)',
              profile.steamid,
              String(game.id),
              JSON.stringify({ game, ids }),
            )
          },
        )
        const rows = new Map(local.map((g) => [g.id, g]))
        const jobs = []
        for (const { game, local: id, title } of matches) {
          if (hidden.has(id)) continue
          const old = rows.get(id)
          const data = {
            ...old?.info,
            appid: game.id,
            steamOwner: profile.steamid,
            steamMinutes: game.minutes,
          }
          if (old) {
            if (
              old.info.appid !== data.appid ||
              old.info.steamOwner !== data.steamOwner ||
              old.info.steamMinutes !== data.steamMinutes
            )
              run('UPDATE juegos SET info=? WHERE id=?', json(data), id)
            jobs.push({ id, appid: String(game.id) })
          } else {
            const info = {
              ...data,
              ref: 's' + game.id,
              tienda: 'Steam',
              estado: game.minutes ? 'Jugando' : 'Pendiente de jugar',
              steamImported: true,
            }
            const added = run(
              'INSERT OR IGNORE INTO juegos(titulo,info) VALUES(?,?)',
              title,
              json(info),
            )
            if (!added.changes) continue
            adventure(added.lastInsertRowid, 'Mi primera partida')
            jobs.push({ id: added.lastInsertRowid, appid: String(game.id) })
          }
        }
        for (const job of jobs)
          run(
            "INSERT INTO productos VALUES(?,'steam',?,?) ON CONFLICT(juego) DO UPDATE SET cuenta=excluded.cuenta WHERE externo=excluded.externo AND cuenta IS NOT excluded.cuenta",
            job.id,
            job.appid,
            profile.steamid,
          )
        ledger.set('owned', owned)
        ledger.set('profile', profile)
        return jobs
      })
    },
    steamProduct(id) {
      if (removedIds().has(id)) return
      return one(
        "SELECT externo FROM productos WHERE proveedor='steam' AND juego=?",
        id,
      )?.externo
    },
    markContent(id, extra, marked) {
      const code = this.steamProduct(id)
      if (!code) throw Error('Juego no disponible.')
      const key = 'dlc-personal-' + code
      const marks = new Set(ledger.meta(key) || [])
      if (marked) {
        if (
          !ledger
            .meta('dlc-' + code)
            ?.items?.some((x) => x.id === String(extra))
        )
          throw Error('Contenido ajeno a este juego.')
        marks.add(String(extra))
      } else marks.delete(String(extra))
      ledger.set(key, [...marks])
    },
    steamData(id) {
      return JSON.parse(
        one('SELECT datos FROM steam WHERE juego=?', id)?.datos || 'null',
      )
    },
    saveSteam(id, value) {
      const { appid, steamid, entries, catalog } = value
      const prior = this.steamData(id)
      const product = one('SELECT * FROM productos WHERE juego=?', id)
      if (
        !/^\d{17}$/.test(steamid) ||
        !/^\d+$/.test(appid) ||
        (product &&
          (product.proveedor !== 'steam' ||
            product.externo !== String(appid) ||
            (product.cuenta && product.cuenta !== steamid))) ||
        (prior?.steamid && prior.steamid !== steamid)
      )
        return false
      const codes = entries.map((e) => e.code).sort()
      const version = JSON.stringify(codes)
      if (
        !catalog?.length ||
        new Set(codes).size !== codes.length ||
        catalog.some((x) => typeof x !== 'string' || !x) ||
        entries.some((e) => typeof e.done !== 'boolean') ||
        JSON.stringify([...catalog].sort()) !== version
      )
        return false
      const key = 'review-' + id
      const before = new Map(prior?.entries.map((x) => [x.code, x]))
      const retired = [...before.keys()].filter((x) => !codes.includes(x))
      const resets = entries
        .filter((x) => !x.done && before.get(x.code)?.done)
        .map((x) => x.code)
        .sort()
      const change = JSON.stringify([steamid, appid, version, resets])
      if (
        (retired.length || resets.length) &&
        ledger.meta(key)?.change !== change
      ) {
        ledger.set(key, { change, retired, resets, at: now() })
        return false
      }
      return transaction(() => {
        for (const entry of entries)
          entry.at = before.get(entry.code)?.at || entry.at || null
        if (!product)
          run(
            "INSERT INTO productos VALUES(?,'steam',?,?)",
            id,
            String(appid),
            steamid,
          )
        else run('UPDATE productos SET cuenta=? WHERE juego=?', steamid, id)
        ledger.set(key, null)
        if (ledger.meta('catalog-' + id)?.version !== version)
          ledger.set('release-' + appid, {
            ...ledger.meta('release-' + appid),
            status: 'present',
            absenceSource: undefined,
            count: codes.length,
            checked: false,
            next: 0,
          })
        ledger.set('catalog-' + id, {
          version,
          steamid,
          appid: String(appid),
          at: value.date || now(),
        })
        ledger.importSteam(id, value)
        run(
          'INSERT OR REPLACE INTO steam VALUES(?,?)',
          id,
          JSON.stringify(value),
        )
        return true
      })
    },
    target(id) {
      const row = one(
        'SELECT juegos.id,exe,juegos.info FROM juegos JOIN aventuras ON aventuras.juego=juegos.id WHERE aventuras.id=?',
        id,
      )
      return row && { ...row, info: JSON.parse(row.info) }
    },
    photoSize() {
      return one(
        'SELECT coalesce(sum(length(CAST(foto AS BLOB))),0)+(SELECT coalesce(sum(length(CAST(picture AS BLOB))),0) FROM medals WHERE picture IS NOT NULL) AS bytes FROM recuerdos',
      ).bytes
    },
    lastPhoto(id) {
      return one(
        'SELECT foto FROM recuerdos WHERE aventura=? AND foto IS NOT NULL ORDER BY id DESC LIMIT 1',
        id,
      )?.foto
    },
    unconfirmed(id) {
      run(
        'UPDATE sesiones SET fin=inicio,revisar=1 WHERE id=? AND auto=1 AND fin IS NULL',
        id,
      )
    },
    pulse() {
      run('UPDATE sesiones SET pulso=? WHERE fin IS NULL', now())
    },
    savePhoto(session, entry) {
      transaction(() => {
        if (active()?.id !== session) throw Error('Sesión finalizada.')
        actions.memory(entry)
        run('INSERT INTO fotos_sesion VALUES(last_insert_rowid(),?)', session)
      })
    },
    launchPath(id) {
      return (
        one('SELECT aventura FROM elegidas WHERE juego=?', id)?.aventura ??
        this.lastAdventure(id) ??
        one('SELECT max(id) AS id FROM aventuras WHERE juego=?', id)?.id
      )
    },
    registrations() {
      const hidden = removedIds(),
        configs = ledger.meta('launchers') || {}
      return unpack(all('SELECT id,titulo,info,exe FROM juegos'))
        .filter((g) => !hidden.has(g.id))
        .map((g) => ({ ...g, launch: configs[g.id] }))
    },
    configure(id, launch) {
      ledger.game(id)
      ledger.set('launchers', { ...ledger.meta('launchers'), [id]: launch })
    },
    changeInstallation(id, next) {
      if (this.active())
        throw Error('Termina la sesión antes de cambiar de instalación.')
      transaction(() => {
        this.moments.permit(id, false)
        this.link(id, null)
        this.configure(id, next)
      })
    },
    link(id, exe, learn = false) {
      const key = 'paths-' + id
      const prior = one('SELECT exe FROM juegos WHERE id=?', id)?.exe
      if (learn && prior && prior !== exe)
        ledger.set(
          key,
          [...new Set([prior, ...(ledger.meta(key) || [])])].slice(0, 8),
        )
      if (!learn && ledger.meta(key)) ledger.set(key, [])
      run('UPDATE juegos SET exe=? WHERE id=?', exe, id)
    },
    links() {
      const hidden = removedIds()
      const extras = new Map(
        all("SELECT k,value FROM trophy_meta WHERE k GLOB 'paths-*'").map(
          (x) => [x.k, JSON.parse(x.value)],
        ),
      )
      return all(
        `SELECT id,exe,(SELECT aventura FROM elegidas WHERE juego=juegos.id) AS elegida,
          (SELECT max(id) FROM aventuras WHERE juego=juegos.id) AS aventura FROM juegos WHERE exe IS NOT NULL`,
      )
        .filter((g) => !hidden.has(g.id))
        .flatMap((g) => [
          g,
          ...(extras.get('paths-' + g.id) || [])
            .filter((x) => x !== g.exe)
            .map((exe) => ({ ...g, exe })),
        ])
    },
    song(juego, ruta, nombre) {
      run(
        "INSERT INTO fichas(tipo,juego,datos,ruta) VALUES('cancion',?,?,?)",
        juego,
        json({ nombre }),
        ruta,
      )
    },
    songs(id) {
      return all(
        "SELECT id,ruta,json_extract(datos,'$.nombre') nombre FROM fichas WHERE tipo='cancion' AND juego=? AND ruta IS NOT NULL",
        id,
      )
    },
    localPreference(id) {
      return one(
        "SELECT json_extract(datos,'$.localSong') song FROM vitrinas WHERE juego=?",
        id,
      )?.song
    },
    track(id) {
      return one("SELECT ruta FROM fichas WHERE id=? AND tipo='cancion'", id)
        ?.ruta
    },
    image(kind, id) {
      const sql = {
        medal: 'SELECT id,picture AS foto FROM medals',
        backdrop: 'SELECT juego AS id,foto FROM fondos',
        game: 'SELECT portada AS foto FROM juegos',
        memory: 'SELECT foto FROM recuerdos',
        card: 'SELECT foto FROM fichas',
      }[kind]
      if (typeof sql === 'string') return one(sql + ' WHERE id=?', id)?.foto
    },
    close() {
      db.close()
    },
  }
}
module.exports = open
