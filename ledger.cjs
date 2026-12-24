const reader = require('./advances.cjs')
const { rarity, generate } = require('./generated/medals.cjs')
module.exports = function ledger({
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
}) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS medals(
 id INTEGER PRIMARY KEY, juego INTEGER NOT NULL REFERENCES juegos, source TEXT NOT NULL,code TEXT NOT NULL,
 name TEXT NOT NULL,description TEXT DEFAULT '',icon TEXT,tier TEXT,pct REAL,done INTEGER DEFAULT 0,at INTEGER,
 method TEXT, detector TEXT, reference TEXT, favorite INTEGER DEFAULT 0, adventure INTEGER REFERENCES aventuras,
 note TEXT,difficulty TEXT,picture TEXT,clip TEXT, UNIQUE(juego,source,code));
 CREATE TABLE IF NOT EXISTS collections(juego INTEGER PRIMARY KEY REFERENCES juegos,edition TEXT,file TEXT);
 CREATE TABLE IF NOT EXISTS medal_cache(url TEXT PRIMARY KEY,bytes BLOB,mime TEXT,created INTEGER);
 CREATE TABLE IF NOT EXISTS trophy_meta(k TEXT PRIMARY KEY, value TEXT);
 CREATE TABLE IF NOT EXISTS goal_flags(medal INTEGER PRIMARY KEY REFERENCES medals ON DELETE CASCADE,edited INTEGER DEFAULT 0,archived INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS medals_order ON medals(done,at);
 `)
  const read = (id) =>
    one(
      'SELECT id,juego,source,code,name,tier,done,method,detector FROM medals WHERE id=?',
      id,
    )
  const meta = (k) =>
    JSON.parse(
      one('SELECT value FROM trophy_meta WHERE k=?', k)?.value || 'null',
    )
  function set(k, v) {
    run('INSERT OR REPLACE INTO trophy_meta VALUES(?,?)', k, JSON.stringify(v))
  }
  const game = (id) => {
    const row = one('SELECT titulo,info FROM juegos WHERE id=?', id)
    if (!row) throw Error('Juego desconocido')
    return { title: row.titulo, info: JSON.parse(row.info) }
  }
  function special(id, tier, at, source) {
    return run(
      "INSERT OR IGNORE INTO medals(juego,source,code,name,tier,done,at,method,reference) VALUES(?,'award',?,?,?,1,?,?,?)",
      id,
      tier,
      tier === 'plus' ? 'Eclipse Plus' : 'Eclipse',
      tier,
      at,
      source === 'Steam' ? 'steam' : source === 'Savepoint' ? 'auto' : 'manual',
      source,
    )
  }
  function eclipse(id, source) {
    const history = one('SELECT fecha FROM eclipses WHERE juego=?', id)
    if (history) special(id, 'eclipse', history.fecha, source)
  }
  function importSteam(id, stats) {
    const existing = new Map(
      all(
        "SELECT code,done,at,tier,pct FROM medals WHERE juego=? AND source='steam'",
        id,
      ).map((x) => [x.code, x]),
    )
    const insert =
      db.prepare(`INSERT INTO medals(juego,source,code,name,description,icon,tier,pct,done,at,method,reference) VALUES(?,'steam',?,?,?,?,?,?,?,?, 'steam','Steam')
 ON CONFLICT(juego,source,code) DO UPDATE SET name=excluded.name,description=excluded.description,icon=excluded.icon,tier=excluded.tier,pct=excluded.pct,done=excluded.done,at=excluded.at`)
    for (const item of stats.entries) {
      const old = existing.get(item.code),
        done = !!item.done,
        pct =
          old?.done && old.tier
            ? old.pct
            : rarity(item.percent)
              ? item.percent
              : (old?.pct ?? null)
      insert.run(
        id,
        item.code,
        item.name || item.code,
        item.description || '',
        item.icon || null,
        old?.done && old.tier ? old.tier : rarity(pct),
        pct,
        +done,
        old?.at || (done ? item.at || null : null),
      )
    }
    if (stats.catalog && complete(id)) {
      retain(id, stats)
      eclipse(id, 'Steam')
    }
  }
  if (!meta('version'))
    transaction(() => {
      for (const s of all('SELECT juego,datos FROM steam')) {
        const stats = JSON.parse(s.datos)
        importSteam(s.juego, stats)
        if (stats.appid && stats.steamid)
          set('link-' + stats.steamid + '-' + stats.appid, s.juego)
      }
      for (const g of all('SELECT id,info FROM juegos')) {
        eclipse(g.id, 'Steam')
        if (
          JSON.parse(g.info).cien ||
          one(
            "SELECT 1 FROM revelaciones WHERE juego=? AND origen='personal'",
            g.id,
          )
        )
          special(
            g.id,
            'eclipse',
            one(
              "SELECT fecha FROM revelaciones WHERE juego=? AND origen='personal'",
              g.id,
            )?.fecha || null,
            'Legado personal',
          )
      }
      set('version', 1)
    })
  const official = (id) =>
    !!one("SELECT 1 FROM medals WHERE juego=? AND source='steam'", id)
  function localAllowed(id) {
    const code = String(game(id).info.appid || '')
    return !code || meta('release-' + code)?.status === 'absent'
  }
  function complete(id) {
    const source = official(id) ? 'steam' : 'local'
    if (source === 'steam') {
      const cat = meta('catalog-' + id)
      if (!cat || meta('review-' + id)) return false
      const needed = JSON.parse(cat.version)
      const done = new Set(
        all(
          "SELECT code FROM medals WHERE juego=? AND source='steam' AND done=1",
          id,
        ).map((x) => x.code),
      )
      return needed.length > 0 && needed.every((code) => done.has(code))
    }
    const counts = one(
      'SELECT count(*) n,sum(done) done FROM medals WHERE juego=? AND source=? AND id NOT IN (SELECT medal FROM goal_flags WHERE archived=1)',
      id,
      source,
    )
    if (!counts.n || counts.n !== counts.done) return false
    if (localAllowed(id)) return true
    const prior = meta('release-' + game(id).info.appid)
    return (
      prior?.status === 'pending' &&
      !!prior.absenceSource &&
      !!one(
        "SELECT 1 FROM medals WHERE juego=? AND source='award' AND tier='eclipse' AND reference='Savepoint'",
        id,
      )
    )
  }
  function check(id) {
    if (official(id) || !localAllowed(id)) return
    const entries = all(
      "SELECT code,name,done,at FROM medals WHERE juego=? AND source='local' AND id NOT IN (SELECT medal FROM goal_flags WHERE archived=1)",
      id,
    )
    if (!entries.length || !entries.every((x) => x.done)) return
    retain(id, { entries, date: now() })
    eclipse(id, 'Savepoint')
  }
  function detect(id, events = [], adventure = null) {
    if (official(id)) return
    const goals = all(
      "SELECT id,detector FROM medals WHERE juego=? AND source='local' AND done=0 AND id NOT IN (SELECT medal FROM goal_flags WHERE archived=1)",
      id,
    )
    if (!goals.length) return check(id)
    const memory = one(
      'SELECT r.aventura FROM recuerdos r JOIN aventuras a ON a.id=r.aventura WHERE a.juego=? ORDER BY r.id DESC LIMIT 1',
      id,
    )
    for (const g of goals) {
      if (
        g.detector === 'chapters' &&
        memory &&
        one(
          "SELECT count(DISTINCT date(r.fecha/1000,'unixepoch','localtime')) n FROM recuerdos r JOIN aventuras a ON a.id=r.aventura WHERE a.juego=?",
          id,
        ).n >= 3
      )
        run(
          "UPDATE medals SET done=1,at=?,adventure=?,method='auto' WHERE id=? AND done=0",
          now(),
          memory.aventura,
          g.id,
        )
      if (g.detector === 'intent' && memory)
        run(
          "UPDATE medals SET method='semi' WHERE id=? AND method!='semi'",
          g.id,
        )
      if (
        (g.detector === 'journal' && memory) ||
        (reader.supports(g.detector) && events.includes(g.detector))
      )
        run(
          "UPDATE medals SET done=1,at=?,adventure=?,method='auto' WHERE id=? AND done=0",
          now(),
          g.detector === 'journal' ? memory.aventura : adventure,
          g.id,
        )
    }
    check(id)
  }
  function create(
    id,
    edition,
    description,
    reference,
    upgrade = false,
    selected,
  ) {
    const g = game(id)
    const existing = one('SELECT 1 FROM collections WHERE juego=?', id)
    if (official(id) || (existing && !upgrade)) return
    const goals = generate(
      g.title,
      description,
      edition,
      reference,
      String(g.info.appid || ''),
    ).filter((x) => !selected || selected.includes(x.code))
    if (goals.length < 3 || (selected && goals.length !== selected.length))
      throw Error('Selecciona al menos tres retos distintos del borrador.')
    transaction(() => {
      if (existing) {
        if (one("SELECT 1 FROM medals WHERE juego=? AND source='award'", id))
          return
        const current = all(
          "SELECT id,code,done,favorite,reference,edited,archived FROM medals LEFT JOIN goal_flags ON medal=id WHERE juego=? AND source='local'",
          id,
        )
        const codes = new Set(goals.map((x) => x.code))
        const delta = current.filter(
          (x) =>
            !codes.has(x.code) &&
            !x.archived &&
            !x.done &&
            !x.favorite &&
            !x.edited &&
            x.reference !== 'Editado por ti',
        )
        const added = goals
          .filter((x) => !current.some((c) => c.code === x.code && !c.archived))
          .map((x) => x.code)
        if (!added.length && !delta.length) return
        set('upgrade-' + id, {
          at: now(),
          delta: delta.map((x) => x.id),
          added,
          version: 2,
        })
        for (const x of delta)
          run(
            'INSERT OR REPLACE INTO goal_flags(medal,archived) VALUES(?,1)',
            x.id,
          )
        for (const x of current)
          if (codes.has(x.code))
            run('UPDATE goal_flags SET archived=0 WHERE medal=?', x.id)
      } else
        run('INSERT INTO collections(juego,edition) VALUES(?,?)', id, edition)
      for (const x of goals)
        run(
          `INSERT OR IGNORE INTO medals(juego,source,code,name,description,tier,method,detector,reference) VALUES(?,'local',?,?,?,?,?,?,?)`,
          id,
          x.code,
          x.name,
          x.description,
          x.tier,
          ['journal', 'chapters'].includes(x.detector) ? 'auto' : 'manual',
          x.detector,
          x.reference,
        )
      detect(id)
    })
  }
  function edit(p, clip) {
    const x = read(p.id)
    if (!x) throw Error('Trofeo inexistente')
    if (p.op === 'star')
      return void run('UPDATE medals SET favorite=1-favorite WHERE id=?', x.id)
    if (x.source !== 'local' || official(x.juego))
      throw Error('Este catálogo es de solo lectura.')
    if (p.op === 'edit') {
      const tier = x.done ? x.tier : p.tier
      if (!['bronze', 'silver', 'gold'].includes(tier))
        throw Error('Categoría incorrecta')
      run(
        'INSERT INTO goal_flags(medal,edited) VALUES(?,1) ON CONFLICT(medal) DO UPDATE SET edited=1',
        x.id,
      )
      return void run(
        "UPDATE medals SET name=?,description=?,tier=?,detector='manual',reference='Editado por ti',method=CASE WHEN done THEN method ELSE 'manual' END WHERE id=?",
        text(p.name),
        text(p.description, 4000),
        tier,
        x.id,
      )
    }
    if (x.done) throw Error('El trofeo ya se ha registrado.')
    if (p.op === 'remove') {
      const counts = one(
        "SELECT count(*) n,sum(done) completed FROM medals WHERE juego=? AND source='local' AND id NOT IN (SELECT medal FROM goal_flags WHERE archived=1)",
        x.juego,
      )
      if (counts.n <= 3 || counts.n - counts.completed === 1)
        throw Error(
          'Edita este reto para sustituirlo. Conserva tres objetivos y al menos uno pendiente.',
        )
      run('DELETE FROM medals WHERE id=?', x.id)
      return
    }
    if (p.op !== 'confirm' || x.method === 'auto')
      throw Error('Confirmación no permitida.')
    if (
      p.adventure &&
      !one(
        'SELECT id FROM aventuras WHERE id=? AND juego=?',
        p.adventure,
        x.juego,
      )
    )
      throw Error('Elige una partida de este juego.')
    if (
      p.difficulty &&
      !['Fácil', 'Media', 'Difícil', 'Extrema'].includes(p.difficulty)
    )
      throw Error('Dificultad inválida')
    const at = p.at ? date(p.at) : now()
    if (at < 0 || at > now()) throw Error('Elige una fecha pasada.')
    run(
      'UPDATE medals SET done=1,at=?,adventure=?,note=?,difficulty=?,picture=?,clip=? WHERE id=?',
      at,
      p.adventure || null,
      String(p.note || '').slice(0, 4000),
      p.difficulty || null,
      photo(p.foto),
      clip || null,
      x.id,
    )
    check(x.juego)
  }
  return {
    meta,
    set,
    game,
    create,
    undo(id) {
      const u = meta('upgrade-' + id)
      if (!u || official(id)) throw Error('Revisión no disponible')
      transaction(() => {
        for (const key of u.delta)
          run('UPDATE goal_flags SET archived=0 WHERE medal=?', key)
        for (const code of u.added)
          run(
            "INSERT OR IGNORE INTO goal_flags(medal,archived) SELECT id,1 FROM medals WHERE juego=? AND source='local' AND code=? AND done=0 AND favorite=0",
            id,
            code,
          )
        set('upgrade-' + id, null)
      })
    },
    importSteam,
    official,
    complete,
    // Group active codes in SQLite. Retired codes remain in medals for historical dates.
    progress(ids) {
      const scope = ids ? ' WHERE j.id IN (SELECT value FROM json_each(?))' : ''
      return all(
        `WITH products AS MATERIALIZED (
        SELECT j.id,json_extract(t.value,'$.version') codes FROM juegos j
        LEFT JOIN steam s ON s.juego=j.id LEFT JOIN trophy_meta t ON t.k='catalog-'||s.juego ${scope}
      ), goals AS (
        SELECT m.juego,m.source,m.done FROM products p CROSS JOIN medals m ON m.juego=p.id
        WHERE (m.source='local' OR (p.codes IS NULL AND m.source='steam'))
          AND NOT EXISTS(SELECT 1 FROM goal_flags f WHERE f.medal=m.id AND f.archived=1)
        UNION ALL
        SELECT m.juego,m.source,m.done FROM products p CROSS JOIN json_each(p.codes) c
        CROSS JOIN medals m ON m.juego=p.id AND m.source='steam' AND m.code=c.value
        WHERE NOT EXISTS(SELECT 1 FROM goal_flags f WHERE f.medal=m.id AND f.archived=1)
      ) SELECT juego,source,count(*) n,sum(done) done FROM goals GROUP BY juego,source`,
        ...(ids ? [JSON.stringify(ids)] : []),
      )
    },
    compact: (ids, awardsOnly = false) => {
      const q = db.prepare(
        "SELECT id,juego,source,code,name,tier,done,at,pct,favorite,method,CASE WHEN source='award' THEN reference END FROM medals WHERE id NOT IN (SELECT medal FROM goal_flags WHERE archived=1)" +
          (awardsOnly ? " AND source='award'" : '') +
          (ids ? ' AND juego IN (SELECT value FROM json_each(?))' : '') +
          ' ORDER BY at DESC,id DESC',
      )
      q.setReturnArrays(true)
      return q
        .all(...(ids ? [JSON.stringify(ids)] : []))
        .map(
          ([
            id,
            juego,
            source,
            code,
            name,
            tier,
            done,
            at,
            pct,
            favorite,
            method,
            reference,
          ]) => ({
            id,
            juego,
            source,
            code,
            name,
            tier,
            done,
            at,
            pct,
            favorite,
            method,
            reference: reference || undefined,
          }),
        )
    },
    list: (id) =>
      all(
        'SELECT id,juego,source,code,name,description,icon,tier,pct,done,at,method,reference,favorite,adventure,note,difficulty,picture IS NOT NULL AS picture,clip IS NOT NULL AS clip FROM medals WHERE id NOT IN (SELECT medal FROM goal_flags WHERE archived=1)' +
          (id ? ' AND juego=?' : '') +
          ' ORDER BY at DESC,id DESC',
        ...(id ? [id] : []),
      ),
    collections: () =>
      all(
        'SELECT juego,edition,file IS NOT NULL AS linked,EXISTS(SELECT 1 FROM medals m WHERE m.juego=collections.juego AND detector LIKE ?) compatible FROM collections',
        reader.prefix + '%',
      ),
    source: (id) => one('SELECT file FROM collections WHERE juego=?', id)?.file,
    attach(id, file) {
      if (
        !one(
          'SELECT 1 FROM medals WHERE juego=? AND detector LIKE ?',
          id,
          reader.prefix + '%',
        )
      )
        throw Error('Esta colección no admite el lector de avances.')
      run('UPDATE collections SET file=? WHERE juego=?', file, id)
      run(
        'UPDATE medals SET method=? WHERE juego=? AND detector LIKE ? AND done=0',
        file ? 'auto' : 'manual',
        id,
        reader.prefix + '%',
      )
    },
    detect: (...args) => transaction(() => detect(...args)),
    edit: (p, clip) => transaction(() => edit(p, clip)),
    icon: (id) => one('SELECT icon FROM medals WHERE id=?', id)?.icon,
    cached: (url) => one('SELECT bytes,mime FROM medal_cache WHERE url=?', url),
    cache(url, bytes, mime) {
      run(
        'INSERT OR REPLACE INTO medal_cache VALUES(?,?,?,?)',
        url,
        bytes,
        mime,
        now(),
      )
      run(
        'DELETE FROM medal_cache WHERE url IN (SELECT url FROM medal_cache ORDER BY created DESC,rowid DESC LIMIT -1 OFFSET 512)',
      )
    },
    media: (id) => one('SELECT clip FROM medals WHERE id=?', id)?.clip,
    plus(id) {
      game(id)
      if (
        !complete(id) ||
        !one("SELECT 1 FROM medals WHERE juego=? AND tier='eclipse'", id)
      )
        throw Error('Primero consigue el Eclipse.')
      special(id, 'plus', now(), 'Personal')
    },
    reveal(id, tier) {
      if (
        !complete(id) ||
        !['eclipse', 'plus'].includes(tier) ||
        !one('SELECT 1 FROM medals WHERE juego=? AND tier=?', id, tier)
      )
        throw Error('Esta pieza sigue bloqueada.')
      run('INSERT OR IGNORE INTO revelaciones VALUES(?,?,?)', id, tier, now())
    },
    won: (id) =>
      all('SELECT id FROM medals WHERE juego=? AND done=1', id).map(
        (x) => x.id,
      ),
    diff: (id, before) =>
      all(
        'SELECT id,name,tier,icon,method FROM medals WHERE juego=? AND done=1 ORDER BY id',
        id,
      ).filter((x) => !before.has(x.id)),
    read,
  }
}
