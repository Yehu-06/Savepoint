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
        done = !!(old?.done || item.done),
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
        done ? old?.at || item.at || null : null,
      )
    }
    retain(id, stats)
    eclipse(id, 'Steam')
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
    return !code || meta('release-' + code)?.count === 0
  }
  function complete(id) {
    const source = official(id) ? 'steam' : 'local'
    const counts = one(
      'SELECT count(*) n,sum(done) done FROM medals WHERE juego=? AND source=?',
      id,
      source,
    )
    return (
      counts.n > 0 &&
      counts.n === counts.done &&
      (source === 'steam' || localAllowed(id))
    )
  }
  function check(id) {
    if (official(id) || !localAllowed(id)) return
    const entries = all(
      "SELECT code,name,done,at FROM medals WHERE juego=? AND source='local'",
      id,
    )
    if (!entries.length || !entries.every((x) => x.done)) return
    retain(id, { entries, date: now() })
    eclipse(id, 'Savepoint')
  }
  function detect(id, events = [], adventure = null) {
    if (official(id)) return
    const goals = all(
      "SELECT id,detector FROM medals WHERE juego=? AND source='local' AND done=0",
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
        (g.detector?.startsWith('minecraft:') && events.includes(g.detector))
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
    const goals = generate(g.title, description, edition, reference).filter(
      (x) => !selected || selected.includes(x.code),
    )
    if (goals.length < 3 || (selected && goals.length !== selected.length))
      throw Error('Selecciona al menos tres retos distintos del borrador.')
    transaction(() => {
      if (existing) {
        if (
          !goals[0]?.code.startsWith('knox-') ||
          one(
            "SELECT 1 FROM medals WHERE juego=? AND (source='award' OR code LIKE 'knox-%')",
            id,
          )
        )
          return
        run(
          "DELETE FROM medals WHERE juego=? AND source='local' AND done=0 AND favorite=0 AND reference!='Editado por ti'",
          id,
        )
      } else
        run('INSERT INTO collections(juego,edition) VALUES(?,?)', id, edition)
      for (const x of goals)
        run(
          `INSERT INTO medals(juego,source,code,name,description,tier,method,detector,reference) VALUES(?,'local',?,?,?,?,?,?,?)`,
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
        "SELECT count(*) n,sum(done) completed FROM medals WHERE juego=? AND source='local'",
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
    importSteam,
    official,
    complete,
    list: () =>
      all(
        'SELECT id,juego,source,code,name,description,icon,tier,pct,done,at,method,reference,favorite,adventure,note,difficulty,picture IS NOT NULL AS picture,clip IS NOT NULL AS clip FROM medals ORDER BY at DESC,id DESC',
      ),
    collections: () =>
      all('SELECT juego,edition,file IS NOT NULL AS linked FROM collections'),
    source: (id) => one('SELECT file FROM collections WHERE juego=?', id)?.file,
    attach(id, file) {
      if (
        !one(
          "SELECT 1 FROM medals WHERE juego=? AND detector LIKE 'minecraft:%'",
          id,
        )
      )
        throw Error('Elige una vitrina de Minecraft.')
      run('UPDATE collections SET file=? WHERE juego=?', file, id)
      run(
        "UPDATE medals SET method=? WHERE juego=? AND detector LIKE 'minecraft:%' AND done=0",
        file ? 'auto' : 'manual',
        id,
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
