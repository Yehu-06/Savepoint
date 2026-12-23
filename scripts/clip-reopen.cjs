const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { service, file } = require('../moments.cjs')
const base = fs.mkdtempSync(path.resolve('.prueba/reopen-'))
const helper = path.resolve('WindowClip.exe')
let db, svc
function open() {
  db = require('../store.cjs')(path.join(base, 'library.sqlite'))
  svc = service(db, { base, helper, notify() {}, update() {} })
}
function close() {
  svc.close()
  db.close()
}
async function run() {
  for (const dir of ['temporales', 'album', 'miniaturas'])
    fs.mkdirSync(path.join(base, dir))
  open()
  db.actions.game({ titulo: 'Prueba', info: {}, nombre: 'Partida' })
  db.start(1)
  for (let i = 0; i < 3; i++) {
    const row = db.moments.start(1, base)
    fs.copyFileSync('.prueba/clip-test.mp4', file(row, 'temporales'))
    await svc.ingest(row)
  }
  db.end(1)
  db.moments.finish(1)
  const rows = db.moments.pending(1)
  assert.equal(rows.length, 3)
  svc.draft(
    1,
    rows.map(({ id }) => ({
      id,
      selected: id !== 2,
      title: 'Prueba ' + id,
      note: 'Nota',
      favorite: id === 3,
    })),
  )
  close()
  open()
  await svc.recover()
  await svc.save(1)
  close()
  open()
  await svc.recover()
  assert.equal(fs.readdirSync(path.join(base, 'temporales')).length, 0)
  assert.equal(db.snapshot().memories.length, 2)
  const saved = svc.snapshot().clips
  assert.deepEqual(
    saved.map((c) => c.titulo),
    ['Prueba 1', 'Prueba 3'],
  )
  for (const c of saved) {
    const result = execFileSync(
      helper,
      ['probe', svc.media(c.id, false), path.join(base, 'check.jpg')],
      { encoding: 'utf8' },
    )
    assert.match(result, /VALID /)
    console.log(c.titulo, c.bytes, result.trim())
  }
}
run()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(close)
