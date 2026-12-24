const fs = require('node:fs'),
  path = require('node:path')
const { randomUUID } = require('node:crypto')
const { spawn } = require('node:child_process')
const MB = 1024 ** 2,
  ttl = 48 * 3600000,
  reserve = 40 * MB
const attempt = (fn, fallback) => {
  try {
    return fn()
  } catch {
    return fallback
  }
}
function planner(random = Math.random) {
  const between = (a, b) => Math.floor(a + random() * (b - a + 1)) * 1000
  let age = 0,
    wait = between(8, 24),
    stable = 0
  return {
    interrupted() {
      stable = 0
      wait = between(8, 24)
    },
    tick(elapsed, valid) {
      if (!valid || elapsed > 2200) {
        stable = 0
        return 0
      }
      stable += elapsed
      if (stable < 3000) return 0
      age += elapsed
      wait -= elapsed
      if (wait > 0) return 0
      wait = age < 1200000 ? between(90, 210) : between(240, 480)
      return between(16, 29)
    },
  }
}
// The previous latest item enters a four-place reservoir. The first is fixed.
function evict(rows, number, random = Math.random) {
  if (rows.length < 6) return null
  const slot = Math.floor(random() * (number - 2))
  return rows[slot < 4 ? slot + 1 : 5].id
}
function library({ db, one, run, all, transaction, now }) {
  db.exec(`CREATE TABLE IF NOT EXISTS clip_config(id INTEGER PRIMARY KEY,config TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS clip_games(juego INTEGER PRIMARY KEY REFERENCES juegos,exe TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS clip_runs(sesion INTEGER PRIMARY KEY REFERENCES sesiones,seen INTEGER DEFAULT 0,closed INTEGER,issue TEXT);
 CREATE TABLE IF NOT EXISTS momentos(id INTEGER PRIMARY KEY AUTOINCREMENT,sesion INTEGER NOT NULL REFERENCES sesiones,estado TEXT NOT NULL,
  base TEXT NOT NULL,token TEXT NOT NULL UNIQUE,fecha INTEGER NOT NULL,ms INTEGER DEFAULT 0,bytes INTEGER DEFAULT 0,thumb INTEGER DEFAULT 0,
  elegido INTEGER DEFAULT 0,titulo TEXT DEFAULT '',nota TEXT DEFAULT '',favorito INTEGER DEFAULT 0,recuerdo INTEGER UNIQUE REFERENCES recuerdos);
 CREATE INDEX IF NOT EXISTS momentoSesion ON momentos(sesion,estado);`)
  const get = (id) => one('SELECT * FROM momentos WHERE id=?', id)
  const config = () => ({
    enabled: false,
    limit: 1024,
    expire: true,
    ...JSON.parse(
      one('SELECT config FROM clip_config WHERE id=1')?.config || '{}',
    ),
  })
  const settings = (patch) =>
    run(
      'INSERT OR REPLACE INTO clip_config VALUES(1,?)',
      JSON.stringify({ ...config(), ...patch }),
    )
  const approved = (id) =>
    one('SELECT exe FROM clip_games WHERE juego=?', id)?.exe
  function permit(id, value) {
    const game = one('SELECT exe FROM juegos WHERE id=?', id)
    if (value && !game?.exe)
      throw Error('Vincula el ejecutable del juego antes de activar los clips.')
    if (value)
      run('INSERT OR REPLACE INTO clip_games VALUES(?,?)', id, game.exe)
    else run('DELETE FROM clip_games WHERE juego=?', id)
  }
  const session = (id) =>
    one(
      'SELECT s.*,a.juego,j.titulo FROM sesiones s JOIN aventuras a ON s.aventura=a.id JOIN juegos j ON j.id=a.juego WHERE s.id=?',
      id,
    )
  const pending = (id) =>
    all(
      "SELECT * FROM momentos WHERE sesion=? AND estado='pending' ORDER BY fecha,id",
      id,
    )
  const issue = (id, text) =>
    run(
      'INSERT INTO clip_runs(sesion,issue)VALUES(?,?) ON CONFLICT(sesion) DO UPDATE SET issue=excluded.issue',
      id,
      text,
    )
  const start = (id, base) =>
    transaction(() => {
      if (
        session(id)?.fin != null ||
        one('SELECT closed FROM clip_runs WHERE sesion=?', id)?.closed
      )
        throw Error('Sesión cerrada')
      run('INSERT OR IGNORE INTO clip_runs(sesion)VALUES(?)', id)
      return get(
        run(
          "INSERT INTO momentos(sesion,base,token,fecha,estado)VALUES(?,?,?,?,'recording')",
          id,
          base,
          randomUUID(),
          now(),
        ).lastInsertRowid,
      )
    })
  const discard = (id) =>
    run(
      "UPDATE momentos SET estado='discarded' WHERE id=? AND estado IN ('recording','pending','buffer')",
      id,
    )
  function accept(id, ms, bytes, thumb, random) {
    return transaction(() => {
      const row = get(id)
      if (
        row?.estado !== 'recording' ||
        ms < 15000 ||
        ms > 30000 ||
        !bytes ||
        !thumb
      )
        throw Error('Fragmento inválido')
      const info = one('SELECT * FROM clip_runs WHERE sesion=?', row.sesion)
      if (info.closed) throw Error('Revisión ya presentada')
      const victim = evict(pending(row.sesion), info.seen + 1, random)
      run(
        "UPDATE momentos SET ms=?,bytes=?,thumb=?,estado='pending' WHERE id=?",
        ms,
        bytes,
        thumb,
        id,
      )
      run(
        'UPDATE clip_runs SET seen=seen+1,issue=NULL WHERE sesion=?',
        row.sesion,
      )
      if (victim) discard(victim)
    })
  }
  function finish(id) {
    const s = session(id)
    if (
      !s?.fin ||
      one("SELECT id FROM momentos WHERE sesion=? AND estado='recording'", id)
    )
      return false
    return (
      !!run(
        'UPDATE clip_runs SET closed=? WHERE sesion=? AND closed IS NULL',
        s.fin,
        id,
      ).changes && pending(id).length > 0
    )
  }
  function draft(id, rows) {
    const clips = pending(id)
    if (
      !session(id)?.fin ||
      !clips.length ||
      rows.length !== clips.length ||
      new Set(rows.map((r) => r.id)).size !== rows.length ||
      rows.some((r) => !clips.find((c) => c.id === r.id))
    )
      throw Error('La revisión ha cambiado.')
    if (rows.filter((r) => r.selected).length > 3)
      throw Error('Ya has elegido tres. Quita uno para cambiarlo.')
    transaction(() => {
      for (const r of rows)
        run(
          'UPDATE momentos SET elegido=?,titulo=?,nota=?,favorito=? WHERE id=?',
          +r.selected,
          r.title,
          r.note,
          +r.favorite,
          r.id,
        )
    })
  }
  const snapshot = (scope) => ({
    approved: all(
      'SELECT juego FROM clip_games JOIN juegos ON juegos.id=clip_games.juego AND juegos.exe=clip_games.exe',
    ).map((r) => r.juego),
    clips: all(
      `SELECT m.id,m.sesion,m.estado,m.fecha,m.ms,m.bytes,m.elegido,m.titulo,m.nota,m.recuerdo,coalesce(r.favorito,m.favorito) favorito,
    s.aventura,a.juego,s.inicio,c.closed FROM momentos m JOIN sesiones s ON s.id=m.sesion JOIN aventuras a ON a.id=s.aventura JOIN clip_runs c ON c.sesion=s.id
    LEFT JOIN recuerdos r ON r.id=m.recuerdo WHERE (c.closed IS NOT NULL OR m.estado='saved') AND m.estado IN ('pending','saving','saved') ${scope ? "AND (m.estado!='saved' OR a.juego=? OR m.recuerdo IN (SELECT value FROM json_each(?)))" : ''} ORDER BY m.fecha,m.id`,
      ...(scope ? [scope.id ?? null, JSON.stringify(scope.memories)] : []),
    ),
    issues: all('SELECT sesion,issue FROM clip_runs WHERE issue IS NOT NULL'),
    usage: one(
      "SELECT coalesce(sum(CASE WHEN estado='saved' THEN bytes ELSE 0 END),0) saved,coalesce(sum(CASE WHEN estado!='saved' THEN bytes ELSE 0 END),0) temp,coalesce(sum(thumb),0) thumbs FROM momentos",
    ),
  })
  return {
    config,
    settings,
    approved,
    permit,
    get,
    session,
    pending,
    issue,
    start,
    discard,
    accept,
    finish,
    draft,
    snapshot,
    all,
    run,
    one,
    transaction,
    now,
  }
}
function file(row, type) {
  if (!/^[a-f0-9-]{36}$/.test(row.token) || !path.isAbsolute(row.base))
    throw Error('Ruta inválida')
  return path.join(
    row.base,
    type,
    row.token + (type === 'miniaturas' ? '.jpg' : '.mp4'),
  )
}
function runChild(helper, args, timeout, onLine = () => {}) {
  const proc = spawn(helper, args, {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore'],
  })
  let output = ''
  proc.stdin.on('error', () => {})
  proc.stdout.on('data', (b) => {
    output += b
    onLine(output)
  })
  const result = new Promise((resolve) => {
    const timer = setTimeout(() => proc.kill(), timeout)
    proc.on('error', () => {
      clearTimeout(timer)
      resolve('')
    })
    proc.on('close', (code) => {
      clearTimeout(timer)
      resolve(code === 0 ? output : '')
    })
  })
  return { proc, result }
}
function service(
  store,
  {
    base,
    helper,
    notify,
    update,
    random = Math.random,
    onClip = () => {},
    probeOverride,
    planFactory = planner,
  },
) {
  const m = store.moments
  let current,
    worker,
    busy,
    closed = false,
    locked = false,
    failed = 0,
    last = Date.now(),
    backoff = 0,
    problem = ''
  const tasks = new Set(),
    review = new Set()
  const cfg = () => ({ base, ...m.config() })
  const free = (dir) =>
    attempt(() => {
      const s = fs.statfsSync(dir)
      return s.bavail * s.bsize
    }, 0)
  const temp = () =>
    m.one(
      "SELECT coalesce(sum(bytes+thumb),0) n FROM momentos WHERE estado!='saved'",
    ).n
  let storedMedia
  function snapshot(scope) {
    const prefs = cfg()
    return {
      ...(scope && storedMedia?.key === scope.key
        ? storedMedia.value
        : (storedMedia = { key: scope?.key, value: m.snapshot(scope?.filter) })
            .value),
      ...prefs,
      free: free(
        fs.existsSync(prefs.base) ? prefs.base : path.dirname(prefs.base),
      ),
      problem,
      recording: !!busy,
      paused: locked,
    }
  }
  function clean(sessionId = 0) {
    for (const row of m.all(
      "SELECT * FROM momentos WHERE estado='discarded' OR (estado='saved' AND (? IS NULL OR sesion=?))",
      sessionId,
      sessionId,
    )) {
      if (!fs.existsSync(row.base)) continue
      const kinds =
        row.estado === 'saved' || fs.existsSync(file(row, 'album'))
          ? ['temporales']
          : ['temporales', 'miniaturas']
      if (
        kinds.every((kind) =>
          attempt(() => {
            const f = file(row, kind)
            if (fs.existsSync(f)) fs.unlinkSync(f)
            return true
          }, false),
        ) &&
        row.estado === 'discarded'
      )
        m.run("DELETE FROM momentos WHERE id=? AND estado='discarded'", row.id)
    }
  }
  function expire() {
    if (closed) return
    if (cfg().expire)
      for (const { sesion } of m.all(
        "SELECT DISTINCT m.sesion FROM momentos m JOIN clip_runs c ON c.sesion=m.sesion WHERE m.estado='pending' AND c.closed<=?",
        m.now() - ttl,
      )) {
        if (!tasks.has(sesion) && !review.has(sesion))
          m.run(
            "UPDATE momentos SET estado='discarded' WHERE sesion=? AND estado='pending'",
            sesion,
          )
      }
    clean()
  }
  async function probe(row, kind = 'temporales') {
    const f = file(row, kind),
      thumb = file(row, 'miniaturas')
    const bytes = fs.statSync(f).size
    if (!bytes || bytes > reserve) throw Error('Tamaño de vídeo inválido.')
    const output = probeOverride
      ? await probeOverride(row, kind)
      : await runChild(helper, ['probe', f, thumb], 15000).result
    const ms = Number(/VALID (\d+)/.exec(output)?.[1])
    if (!Number.isFinite(ms) || ms < 15000 || ms > 30000)
      throw Error('No se pudo validar el vídeo. Se conserva la revisión.')
    return { ms, bytes, thumb: fs.statSync(thumb).size }
  }
  async function save(id) {
    if (tasks.has(id)) throw Error('Ya se está guardando.')
    const selected = m.pending(id).filter((r) => r.elegido)
    if (
      !selected.length ||
      selected.length > 3 ||
      !m.session(id)?.fin ||
      m.one("SELECT id FROM momentos WHERE sesion=? AND estado='saved'", id)
    )
      throw Error('Elige entre uno y tres clips.')
    const created = []
    tasks.add(id)
    try {
      m.run(
        "UPDATE momentos SET estado='saving' WHERE sesion=? AND estado='pending' AND elegido=1",
        id,
      )
      for (const row of selected) {
        const from = file(row, 'temporales'),
          to = file(row, 'album')
        if (!fs.existsSync(to)) {
          try {
            await fs.promises.link(from, to)
          } catch {
            await fs.promises.copyFile(from, to, fs.constants.COPYFILE_EXCL)
          }
          created.push(row)
        }
        const check = await probe(row, 'album')
        if (check.bytes !== row.bytes || check.ms !== row.ms)
          throw Error('El vídeo guardado no coincide.')
      }
      if (closed) return
      const s = m.session(id)
      m.transaction(() => {
        for (const row of selected) {
          const title =
            row.titulo.trim() ||
            s.titulo +
              ' · ' +
              new Date(row.fecha).toLocaleTimeString('es-ES', {
                hour: '2-digit',
                minute: '2-digit',
              })
          const memory = m.run(
            'INSERT INTO recuerdos(aventura,fecha,nota,favorito) VALUES(?,?,?,?)',
            s.aventura,
            row.fecha,
            row.nota,
            row.favorito,
          ).lastInsertRowid
          m.run(
            "UPDATE momentos SET estado='saved',titulo=?,recuerdo=? WHERE id=?",
            title,
            memory,
            row.id,
          )
        }
        m.run(
          "UPDATE momentos SET estado='discarded' WHERE sesion=? AND estado='pending'",
          id,
        )
      })
      clean(id)
      review.delete(id)
    } catch (e) {
      if (!closed) {
        m.run(
          "UPDATE momentos SET estado='pending' WHERE sesion=? AND estado='saving'",
          id,
        )
        for (const r of created)
          if (fs.existsSync(file(r, 'temporales')))
            attempt(() => fs.unlinkSync(file(r, 'album')))
      }
      throw e
    } finally {
      tasks.delete(id)
    }
  }
  function finish(id) {
    if (m.finish(id)) {
      if (!store.active()) notify(id)
      else update()
    }
  }
  async function ingest(row) {
    try {
      const { ms, bytes, thumb } = await probe(row)
      if (!closed && m.get(row.id)?.estado === 'recording') {
        m.accept(row.id, ms, bytes, thumb, random)
        return true
      }
    } catch (e) {
      if (closed) return
      if (m.get(row.id)?.estado !== 'recording') return
      if (fs.existsSync(row.base)) {
        m.discard(row.id)
        m.issue(
          row.sesion,
          'El fragmento no llegó a 15 segundos o no se pudo reproducir.',
        )
      } else
        m.issue(
          row.sesion,
          'Conecta el disco de clips para recuperar los vídeos.',
        )
    }
  }
  async function recover() {
    for (const row of m.all("SELECT * FROM momentos WHERE estado='render'"))
      attempt(() => fs.unlinkSync(file(row, 'album')))
    m.run(
      "UPDATE momentos SET estado='discarded' WHERE estado IN ('buffer','render')",
    )
    m.transaction(() => {
      m.run(
        "UPDATE clip_runs SET closed=? WHERE sesion IN (SELECT sesion FROM momentos WHERE estado='saving')",
        m.now(),
      )
      m.run("UPDATE momentos SET estado='pending' WHERE estado='saving'")
    })
    for (const r of m.all(
      "SELECT * FROM momentos WHERE estado='recording' ORDER BY id",
    )) {
      if (closed) return
      await ingest(r)
    }
    if (closed) return
    for (const r of m.all('SELECT sesion FROM clip_runs WHERE closed IS NULL'))
      m.finish(r.sesion)
    clean(null)
    expire()
  }
  function fail(id, msg) {
    if (closed) return
    m.issue(id, msg)
    problem = msg
    backoff = Date.now() + Math.min(300000, 30000 * ++failed)
  }
  function watch(state) {
    const child = spawn(helper, ['watch', state.exe], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    })
    worker = child
    child.stdin.on('error', () => {})
    let text = ''
    child.stdout.on('data', (chunk) => {
      if (current !== state || worker !== child) return
      text += chunk
      const lines = text.split(/\r?\n/)
      text = lines.pop()
      for (const value of lines) {
        state.plan.tick(0, false)
        state.window = /^\d+:\d+$/.test(value) ? value : null
        if (state.window && !state.seenWindow && !state.duration) {
          state.seenWindow = true
          m.issue(
            state.id,
            'No hubo tiempo suficiente para completar un clip de 15 segundos en primer plano.',
          )
        }
      }
    })
    child.once('error', () => {})
    child.once('close', () => {
      if (worker === child && !closed) {
        worker = null
        state.window = null
        fail(
          state.id,
          'No se pudo comprobar la ventana. Comprueba el grabador de Windows.',
        )
      }
    })
  }
  let rendering
  function release(state) {
    if (!state) return
    for (const row of state.ring.splice(0)) if (!row.held) m.discard(row.id)
    clean()
  }
  async function replay() {
    const state = current
    if (!state?.duration || locked || closed)
      throw Error(
        'Activa la repetición en los ajustes de clips y autoriza el juego.',
      )
    if (rendering) throw Error('Ya se está guardando un clip.')
    const prefs = cfg()
    if (free(prefs.base) < (160 + state.duration) * MB)
      throw Error('Espacio insuficiente para el clip.')
    const token = { id: state.id }
    rendering = token
    const sources = state.ring.slice()
    for (const r of sources) r.held = true
    const activeRecord = busy?.state === state ? busy : null
    let row
    try {
      if (!sources.length && !activeRecord)
        throw Error('El búfer todavía está vacío.')
      row = m.start(state.id, prefs.base)
      m.run("UPDATE momentos SET estado='render' WHERE id=?", row.id)
      if (activeRecord) {
        activeRecord.keep = true
        if (activeRecord.proc.stdin.writable)
          activeRecord.proc.stdin.end('finish\n')
        const r = await activeRecord.ready
        if (r) sources.push(r)
      }
      if (closed) return
      if (!sources.length || locked || token.cancel)
        throw Error('No hay suficiente vídeo de la ventana autorizada.')
      const dest = file(row, 'album'),
        thumb = file(row, 'miniaturas')
      const task = runChild(
        helper,
        [
          'merge',
          dest,
          thumb,
          String(state.duration * 1000),
          ...sources.map((r) => file(r, 'temporales')),
        ],
        90000,
      )
      token.proc = task.proc
      const out = await task.result
      if (closed) return
      const ms = Number(/VALID (\d+)/.exec(out)?.[1])
      if (!ms || token.cancel)
        throw Error(
          'No se pudo guardar la repetición. Comprueba el foco y la duración.',
        )
      const bytes = fs.statSync(dest).size,
        thumbSize = fs.statSync(thumb).size
      const session = m.session(state.id)
      const date = Math.max(session.inicio, row.fecha - ms)
      m.transaction(() => {
        const memory = m.run(
          "INSERT INTO recuerdos(aventura,fecha,nota,favorito) VALUES(?,?,'',0)",
          session.aventura,
          date,
        ).lastInsertRowid
        m.run(
          "UPDATE momentos SET estado='saved',fecha=?,titulo=?,ms=?,bytes=?,thumb=?,recuerdo=? WHERE id=?",
          date,
          session.titulo + ' · Repetición',
          ms,
          bytes,
          thumbSize,
          memory,
          row.id,
        )
        m.run('UPDATE clip_runs SET issue=NULL WHERE sesion=?', state.id)
      })
      row = null
      onClip(session.aventura)
      update()
      return ms
    } finally {
      rendering = null
      if (!closed) {
        if (row) {
          attempt(() => fs.unlinkSync(file(row, 'album')))
          m.run("UPDATE momentos SET estado='discarded' WHERE id=?", row.id)
        }
        for (const source of sources) {
          source.held = false
          if (!state.ring.includes(source)) m.discard(source.id)
        }
        clean()
      }
    }
  }
  async function record(state, duration) {
    const { id, exe } = state
    let row, resolveReady, captured
    try {
      const prefs = cfg()
      if (!fs.existsSync(path.dirname(prefs.base)))
        throw Error('No se encuentra la carpeta de clips.')
      for (const type of ['temporales', 'miniaturas', 'album'])
        fs.mkdirSync(path.join(prefs.base, type), { recursive: true })
      if (
        temp() + reserve > prefs.limit * MB ||
        free(prefs.base) < reserve + 100 * MB
      )
        throw Error(
          'Grabación en pausa por falta de espacio. Revisa los clips pendientes.',
        )
      row = m.start(id, prefs.base)
      if (state.duration)
        m.run("UPDATE momentos SET estado='buffer' WHERE id=?", row.id)
      const f = file(row, 'temporales')
      const task = runChild(
        helper,
        ['record', exe, f, String(duration), state.window],
        duration + 12000,
        (out) => {
          const stamp = Number(/START (\d+)/.exec(out)?.[1])
          if (!closed && stamp)
            m.run('UPDATE momentos SET fecha=? WHERE id=?', stamp, row.id)
        },
      )
      busy = {
        ...task,
        id,
        row,
        state,
        ready: new Promise((resolve) => {
          resolveReady = resolve
        }),
      }
      const out = await task.result
      if (closed) return
      if (state.duration) {
        if (!out || busy.cancel || (!busy.keep && state !== current)) {
          m.discard(row.id)
          if (
            !out &&
            !busy.cancel &&
            state === current &&
            state.window &&
            !busy.keep
          )
            fail(
              id,
              'No se pudo grabar la ventana. Se reintentará automáticamente.',
            )
        } else {
          row.bytes = fs.statSync(f).size
          row.ms =
            (Math.max(1, Number(/FRAMES (\d+)/.exec(out)?.[1]) || 0) * 1000) /
            30
          row.held = busy.keep
          m.run(
            'UPDATE momentos SET bytes=?,ms=? WHERE id=?',
            row.bytes,
            Math.round(row.ms),
            row.id,
          )
          captured = row
          if (current === state) {
            state.ring.push(row)
            let span = state.ring.reduce((n, r) => n + r.ms, 0)
            while (
              state.ring.length > 24 ||
              span - state.ring[0].ms >= state.duration * 1000
            ) {
              const oldest = state.ring.shift()
              span -= oldest.ms
              if (!oldest.held) m.discard(oldest.id)
            }
          }
          failed = 0
          problem = ''
        }
      } else if (!out || busy.cancel) {
        m.discard(row.id)
        if (busy.cancel || current !== state) return
        state.plan.interrupted?.()
        fail(
          id,
          'Fragmento interrumpido o ventana incompatible. Comprueba el foco y el modo ventana.',
        )
      } else {
        const accepted = await ingest(row)
        if (current !== state) return
        if (!accepted) {
          state.plan.interrupted?.()
          return
        }
        failed = 0
        problem = ''
      }
    } catch (e) {
      if (closed) return
      if (row) m.discard(row.id)
      if (current !== state) return
      if (!state.duration) state.plan.interrupted?.()
      fail(
        id,
        e.code ? 'No se puede escribir en la carpeta de clips.' : e.message,
      )
    } finally {
      resolveReady?.(captured)
      busy = null
      if (!closed) {
        clean()
        finish(id)
        if (
          state.duration &&
          current === state &&
          state.window &&
          Date.now() >= backoff
        )
          setImmediate(() => {
            if (!closed && !busy && state === current && state.window)
              record(state, 10000)
          })
      }
    }
  }
  function cancel() {
    if (busy) {
      busy.cancel = true
      m.discard(busy.row.id)
      busy.proc.kill()
    }
  }
  function sync() {
    if (closed) return
    const s = store.active(),
      target = s && store.target(s.aventura)
    const permitted =
      !locked &&
      cfg().enabled &&
      target?.exe &&
      m.approved(target.id) === target.exe
    if (
      current &&
      (!permitted ||
        s?.id !== current.id ||
        target.exe !== current.exe ||
        current.duration !== (cfg().replay || 0) ||
        current.base !== cfg().base)
    ) {
      const old = current
      current = null
      release(old)
      worker?.kill()
      worker = null
      if (busy?.id === old.id) {
        if (s?.id === old.id || locked || !cfg().enabled) cancel()
        else if (busy.proc.stdin.writable) busy.proc.stdin.end('finish\n')
      }
      if (!busy || busy.id !== old.id) finish(old.id)
    }
    if (!s || !current) {
      for (const row of m.all(
        'SELECT c.sesion FROM clip_runs c JOIN sesiones s ON s.id=c.sesion WHERE c.closed IS NULL AND s.fin IS NOT NULL',
      ))
        finish(row.sesion)
    }
    if (permitted && !current) {
      current = {
        id: s.id,
        exe: target.exe,
        plan: planFactory(random),
        ring: [],
        duration: cfg().replay || 0,
        base: cfg().base,
      }
      m.issue(
        s.id,
        current.duration
          ? null
          : 'Windows no reconoció la ventana en primer plano. Comprueba el .exe en Ficha y prueba el modo ventana sin bordes.',
      )
      backoff = 0
      failed = 0
      problem = ''
      last = Date.now()
      watch(current)
    }
  }
  function tick() {
    const t = Date.now(),
      delta = t - last
    last = t
    if (!current || busy || t < backoff) return
    if (!worker) {
      watch(current)
      return
    }
    const duration = current.duration
      ? current.window
        ? 10000
        : 0
      : current.plan.tick(delta, !!current.window)
    if (duration) record(current, duration)
  }
  const interval = setInterval(tick, 1000),
    sweep = setInterval(expire, 60000)
  function media(id, thumb) {
    const r = m.get(id)
    if (!r || !['pending', 'saved', 'saving'].includes(r.estado)) return
    return file(
      r,
      thumb ? 'miniaturas' : r.estado === 'saved' ? 'album' : 'temporales',
    )
  }
  return {
    sync,
    finishing: (id) => (busy?.id === id ? busy.ready : Promise.resolve()),
    replay,
    snapshot,
    media,
    recover,
    save,
    expire,
    ingest,
    lock(value) {
      locked = value
      if (value) {
        cancel()
        if (rendering) {
          rendering.cancel = true
          rendering.proc?.kill()
        }
      }
      sync()
    },
    settings(patch) {
      m.settings(patch)
      sync()
    },
    permit(id, value) {
      m.permit(id, value)
      sync()
    },
    review(id, value) {
      if (value) review.add(id)
      else review.delete(id)
    },
    draft(id, rows) {
      if (tasks.has(id)) throw Error('Guardado en curso.')
      m.draft(id, rows)
    },
    discard(id) {
      if (tasks.has(id) || !m.session(id)?.fin) throw Error('Sesión ocupada.')
      m.run(
        "UPDATE momentos SET estado='discarded' WHERE sesion=? AND estado='pending'",
        id,
      )
      review.delete(id)
      clean()
    },
    edit(id, p) {
      const row = m.get(id)
      if (!row?.recuerdo || row.estado !== 'saved' || !p.title.trim())
        throw Error('Escribe un título.')
      m.transaction(() => {
        m.run(
          'UPDATE momentos SET titulo=?,nota=? WHERE id=?',
          p.title,
          p.note,
          id,
        )
        m.run(
          'UPDATE recuerdos SET nota=?,favorito=? WHERE id=?',
          p.note,
          +p.favorite,
          row.recuerdo,
        )
      })
    },
    close() {
      closed = true
      clearInterval(interval)
      clearInterval(sweep)
      worker?.kill()
      busy?.proc.kill()
      rendering?.proc?.kill()
      release(current)
    },
  }
}
module.exports = { library, service, planner, evict, file }
