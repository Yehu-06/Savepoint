const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
const { planner, service, file } = require('./moments.cjs')
const open = require('./store.cjs')
function fixture(t) {
  const base = fs.mkdtempSync(
    path.join(require('node:os').tmpdir(), 'sp-moments-'),
  )
  for (const dir of ['temporales', 'album', 'miniaturas'])
    fs.mkdirSync(path.join(base, dir))
  const dbFile = path.join(base, 'clips.sqlite')
  let time = Date.now(),
    db,
    svc,
    m
  const load = () => {
    db = open(dbFile, () => time)
    m = db.moments
    svc = service(db, {
      base,
      helper: 'unused',
      notify: () => {},
      update: () => {},
      probeOverride: async (r) => 'VALID 17000',
    })
  }
  load()
  db.actions.game({ titulo: 'Juego', nombre: 'Original', info: {} })
  db.start(1)
  const add = () => {
    const row = m.start(db.active().id, base)
    fs.writeFileSync(file(row, 'temporales'), 'video')
    fs.writeFileSync(file(row, 'miniaturas'), 'thumb')
    m.accept(row.id, 17000, 5, 5, () => 0.35)
    time += 80000
    return row
  }
  const close = () => {
    svc.close()
    db.close()
  }
  const end = () => {
    const id = db.active().id
    db.end(1)
    m.finish(id)
    time += 30000
  }
  t.after(close)
  return {
    base,
    get db() {
      return db
    },
    get svc() {
      return svc
    },
    get m() {
      return m
    },
    add,
    end,
    advance: (n) => (time += n),
    reopen: async () => {
      close()
      load()
      await svc.recover()
    },
  }
}
function choices(rows, n) {
  return rows.map(({ id }, i) => ({
    id,
    selected: i < n,
    title: 'Título ' + i,
    note: 'Nota ' + i,
    favorite: i === 0,
  }))
}
test('Reloj estable y pausado fuera de foco, sin compensar esperas', () => {
  const p = planner(() => 0)
  for (let n = 0; n < 6; n++) assert.equal(p.tick(1000, true), 0)
  for (let n = 0; n < 900; n++) assert.equal(p.tick(1000, false), 0)
  assert.equal(p.tick(120000, true), 0)
  for (let n = 0; n < 5; n++) assert.equal(p.tick(1000, true), 0)
  assert.equal(p.tick(1000, true), 16000)
  const gaps = []
  let last = 0
  for (let n = 1; n < 12000; n++)
    if (p.tick(1000, true)) {
      gaps.push(n - last)
      last = n
    }
  assert.equal(gaps[0], 90)
  assert.equal(gaps.at(-1), 240)
})
test('25 fragmentos conservan primero, último y cuatro intermedios sin duplicados', (t) => {
  const x = fixture(t)
  for (let i = 0; i < 25; i++) x.add()
  x.end()
  const ids = x.m.pending(1).map((r) => r.id)
  assert.equal(ids.length, 6)
  assert.equal(new Set(ids).size, 6)
  assert.equal(ids[0], 1)
  assert.equal(ids.at(-1), 25)
  assert.throws(() => x.m.draft(1, choices(x.m.pending(1), 4)))
  assert.deepEqual(
    x.m.pending(1).map((r) => r.id),
    ids,
  )
})
test('Borrador reiniciado, otra sesión, fallo de archivo, doble clic, reasignación y persistencia', async (t) => {
  const x = fixture(t)
  for (let i = 0; i < 6; i++) x.add()
  x.end()
  const rows = x.m.pending(1)
  x.m.draft(1, choices(rows, 2))
  await x.reopen()
  assert.equal(x.m.pending(1)[1].nota, 'Nota 1')
  x.db.start(1)
  x.add()
  x.end()
  const missing = file(rows[1], 'temporales')
  fs.unlinkSync(missing)
  await assert.rejects(x.svc.save(1))
  assert.equal(x.m.pending(1).length, 6)
  assert.equal(x.db.snapshot().memories.length, 0)
  fs.writeFileSync(missing, 'video')
  const saving = x.svc.save(1)
  await assert.rejects(x.svc.save(1))
  await saving
  assert.equal(x.m.pending(2).length, 1)
  await assert.rejects(x.svc.save(1))
  await x.reopen()
  const saved = x.db.snapshot().memories
  assert.equal(saved.length, 2)
  assert.equal(saved[1].fecha, rows[0].fecha)
  assert.equal(saved[1].favorito, 1)
  assert.equal(fs.existsSync(file(rows[0], 'temporales')), false)
  assert.equal(fs.readFileSync(x.svc.media(rows[0].id, false), 'utf8'), 'video')
  const a = x.db.actions.adventure({ juego: 1, nombre: 'Segunda', info: {} })
  x.db.actions.session({ ...x.m.session(1), aventura: a })
  assert.ok(x.db.snapshot().memories.every((r) => r.aventura === a))
  assert.equal(x.db.snapshot().sessions.length, 2)
})
test('Caducidad protege revisión abierta y guardados', async (t) => {
  const x = fixture(t)
  x.add()
  x.end()
  x.m.draft(1, choices(x.m.pending(1), 1))
  await x.svc.save(1)
  x.db.start(1)
  x.add()
  x.end()
  x.svc.review(2, true)
  x.advance(49 * 3600000)
  x.svc.expire()
  assert.equal(x.m.pending(2).length, 1)
  x.svc.review(2, false)
  x.m.settings({ expire: false })
  x.svc.expire()
  assert.equal(x.m.pending(2).length, 1)
  x.m.settings({ expire: true })
  x.svc.expire()
  assert.equal(x.m.pending(2).length, 0)
  assert.ok(fs.existsSync(x.svc.media(1, false)))
})
test('Guardado interrumpido se puede repetir sin duplicar', async (t) => {
  const x = fixture(t)
  const r = x.add()
  x.end()
  x.m.draft(1, choices(x.m.pending(1), 1))
  x.m.run("UPDATE momentos SET estado='saving'")
  fs.linkSync(file(r, 'temporales'), file(r, 'album'))
  x.advance(49 * 3600000)
  await x.reopen()
  await x.svc.save(1)
  assert.equal(x.db.snapshot().memories.length, 1)
})

test('D07 B06 dos cierres pendientes, reapertura y traslado de diario con vídeo', async (t) => {
  const x = fixture(t)
  for (let i = 0; i < 2; i++) {
    if (i) x.db.start(1)
    x.add()
    x.end()
  }
  x.svc.review(1, true)
  await x.reopen()
  for (const id of [1, 2]) assert.equal(x.m.pending(id).length, 1)
  x.m.draft(1, choices(x.m.pending(1), 1))
  await x.svc.save(1)
  x.db.actions.journal({
    id: 1,
    nota: 'Texto',
    animo: 'Bien',
    foto: 'data:image/jpeg;base64,YQ==',
  })
  const aventura = x.db.actions.adventure({
    juego: 1,
    nombre: 'Segunda',
    info: {},
  })
  x.db.actions.session({ ...x.m.session(1), aventura })
  await x.reopen()
  const state = x.db.snapshot()
  assert.equal(state.memories.length, 2)
  assert.ok(state.memories.every((m) => m.aventura === aventura))
  assert.equal(state.sessions.find((x) => x.id === 1).animo, 'Bien')
  assert.equal(x.m.pending(2).length, 1)
})

test('Un clip interrumpido vuelve a sortear la espera solo con foco estable', () => {
  const p = planner(() => 0)
  for (let n = 0; n < 9; n++) assert.equal(p.tick(1000, true), 0)
  assert.equal(p.tick(1000, true), 16000)
  p.interrupted()
  for (let n = 0; n < 50; n++) assert.equal(p.tick(1000, false), 0)
  for (let n = 0; n < 9; n++) assert.equal(p.tick(1000, true), 0)
  assert.equal(p.tick(1000, true), 16000)
  for (let n = 0; n < 89; n++) assert.equal(p.tick(1000, true), 0)
  assert.equal(p.tick(1000, true), 16000)
})
