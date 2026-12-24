const { DatabaseSync } = require('node:sqlite')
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
  const version = one('PRAGMA user_version').user_version
  if (version > 1)
    throw Error('Esta biblioteca requiere una versión más reciente.')
  if (
    version === 1 &&
    file !== ':memory:' &&
    (!one("SELECT 1 FROM sqlite_master WHERE name='discovery'") ||
      !one("SELECT 1 FROM sqlite_master WHERE name='fotos_sesion'"))
  ) {
    const dest =
      file +
      (one("SELECT 1 FROM sqlite_master WHERE name='discovery'")
        ? '.antes-automatico-'
        : '.antes-descubrir-') +
      now() +
      '.sqlite'
    backup(dest)
    const copy = new DatabaseSync(dest, { readOnly: true })
    try {
      if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok')
        throw Error(
          'No se pudo verificar la copia previa a actualizar la biblioteca.',
        )
    } finally {
      copy.close()
    }
  }
  if (version === 0) {
    if (
      file !== ':memory:' &&
      one("SELECT name FROM sqlite_master WHERE name='juegos'")
    ) {
      backup(file + '.antes-0.2-' + now() + '.sqlite')
    }
    transaction(() => {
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
    })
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
  for (const s of all(
    'SELECT juego,datos FROM steam WHERE juego NOT IN (SELECT juego FROM eclipses)',
  ))
    retain(s.juego, JSON.parse(s.datos))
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
  function snapshot() {
    const state = {
      medals: ledger.list(),
      collections: ledger.collections(),
      steamProfile: ledger.meta('profile'),
      rooms: unpack(all('SELECT * FROM vitrinas'), 'datos'),
      eclipses: all(
        'SELECT juego,fecha,cantidad,horas_ms,ultimo FROM eclipses LEFT JOIN historia_eclipse USING(juego)',
      ),
      reveals: all('SELECT * FROM revelaciones'),
      capsules: all(
        'SELECT id,aventura,creada,fecha,abierta,foto IS NOT NULL AS imagen FROM capsulas ORDER BY fecha,id',
      ),
      games: unpack(
        all(
          'SELECT id,titulo,info,(SELECT aventura FROM elegidas WHERE juego=juegos.id) AS elegida,portada IS NOT NULL AS imagen,exe,EXISTS(SELECT 1 FROM fondos WHERE juego=juegos.id) AS fondo FROM juegos ORDER BY id DESC',
        ),
      ),
      paths: unpack(all('SELECT * FROM aventuras ORDER BY id DESC')),
      sessions: all('SELECT * FROM sesiones ORDER BY inicio DESC'),
      memories: all(
        'SELECT id,aventura,fecha,nota,favorito,foto IS NOT NULL AS imagen,sesion FROM recuerdos LEFT JOIN fotos_sesion ON recuerdo=id ORDER BY fecha DESC,id DESC',
      ),
      cards: unpack(
        all(
          'SELECT id,tipo,juego,datos,foto IS NOT NULL AS imagen FROM fichas ORDER BY id DESC',
        ),
        'datos',
      ),
      steam: unpack(all('SELECT juego,datos FROM steam'), 'datos'),
      echoes: unpack(all('SELECT * FROM ecos ORDER BY recuerdo DESC'), 'datos'),
      favorites: unpack(
        all('SELECT * FROM favoritas ORDER BY rowid DESC'),
        'datos',
      ),
      prefs: preferences(),
    }
    const albumMap = ledger.meta('theme-albums') || {}
    const groupMap = new Map()
    const ids = new Map(state.steam.map((s) => [s.juego, s.datos.appid]))
    for (const g of state.games) {
      g.themeAlbum = albumMap[g.id]
      const code = String(ids.get(g.id) || g.info.appid || '')
      if (!code) continue
      const cached = ledger.meta('release-' + code)
      const groups = cached
        ? new Map(cached.groups)
        : require('./generated/achievement-groups.cjs').releaseGroups(code)
      g.hasOfficial = (cached?.count || groups.size) > 0
      groupMap.set(g.id, groups)
    }
    for (const m of state.medals)
      if (m.source === 'steam') m.release = groupMap.get(m.juego)?.get(m.code)
    const unlocked = new Set(
      state.medals
        .filter(
          (m) =>
            m.source === 'award' &&
            m.tier === 'eclipse' &&
            ledger.complete(m.juego),
        )
        .map((m) => m.juego),
    )
    state.medals = state.medals.filter(
      (m) => m.source !== 'award' || unlocked.has(m.juego),
    )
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
    game({ id, titulo, info, foto, nombre, fondo }) {
      return transaction(() => {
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
        if (foto !== undefined)
          run('UPDATE juegos SET portada=? WHERE id=?', photo(foto), id)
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
    journal({ id, nota, foto, photos = [] }) {
      const s = one(
        'SELECT aventura,fin FROM sesiones WHERE id=? AND fin IS NOT NULL',
        id,
      )
      if (!s) throw Error('Sesión no disponible.')
      if (!nota.trim() && !foto) return
      transaction(() => {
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
    discovery: require('./discover.cjs').storage({ db, run, one, all, unpack }),
    ledger,
    backup,
    exportCopy: (dest) =>
      require('./generated/export.cjs').exportCopy(db, dest),
    active,
    start,
    end,
    snapshot,
    preferences,
    lastAdventure(id) {
      return one(
        'SELECT s.aventura FROM sesiones s JOIN aventuras a ON a.id=s.aventura WHERE a.juego=? ORDER BY s.inicio DESC LIMIT 1',
        id,
      )?.aventura
    },
    cacheHero(id, appid, bytes) {
      run(
        "INSERT OR IGNORE INTO fondos(juego,foto) SELECT id,? FROM juegos WHERE id=? AND json_extract(info,'$.appid')=?",
        photo('data:image/jpeg;base64,' + bytes.toString('base64')),
        id,
        appid,
      )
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
      const hidden = removedIds()
      const local = unpack(
        all(
          `SELECT j.id,j.titulo,j.info,json_extract(s.datos,'$.steamid') AS steamid,json_extract(s.datos,'$.appid') AS linked FROM juegos j LEFT JOIN steam s ON s.juego=j.id`,
        ),
      )
      const matches = require('./generated/steam-library.cjs').plan(
        owned,
        local,
        profile.steamid,
      )
      const rows = new Map(local.map((g) => [g.id, g]))
      return transaction(() => {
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
        ledger.set('owned', owned)
        ledger.set('profile', profile)
        return jobs
      })
    },
    steamData(id) {
      return JSON.parse(
        one('SELECT datos FROM steam WHERE juego=?', id)?.datos || 'null',
      )
    },
    saveSteam(id, value) {
      transaction(() => {
        ledger.importSteam(id, value)
        run(
          'INSERT OR REPLACE INTO steam VALUES(?,?)',
          id,
          JSON.stringify(value),
        )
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
    link(id, exe) {
      run('UPDATE juegos SET exe=? WHERE id=?', exe, id)
    },
    links() {
      const hidden = removedIds()
      return all(
        `SELECT id,exe,(SELECT aventura FROM elegidas WHERE juego=juegos.id) AS elegida,
          (SELECT max(id) FROM aventuras WHERE juego=juegos.id) AS aventura FROM juegos WHERE exe IS NOT NULL`,
      ).filter((g) => !hidden.has(g.id))
    },
    song(juego, ruta, nombre) {
      run(
        "INSERT INTO fichas(tipo,juego,datos,ruta) VALUES('cancion',?,?,?)",
        juego,
        json({ nombre }),
        ruta,
      )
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
