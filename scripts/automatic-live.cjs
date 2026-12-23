const { execFileSync } = require('node:child_process')
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function main() {
  const root = fs.mkdtempSync(path.resolve('.prueba/auto-'))
  const exe = path.join(root, 'Target.exe')
  execFileSync(
    path.join(
      process.env.SystemRoot,
      'Microsoft.NET/Framework64/v4.0.30319/csc.exe',
    ),
    [
      '/nologo',
      '/target:winexe',
      '/out:' + exe,
      path.resolve('scripts/ClipTarget.cs'),
    ],
  )
  const db = require('../store.cjs')(path.join(root, 'test.sqlite'))
  db.actions.game({
    titulo: 'Prueba',
    info: { capturas: '15' },
    nombre: 'Ruta',
  })
  db.link(1, exe)
  const photo = require('../capture.cjs')(
    db,
    path.resolve('WindowPhoto.exe'),
    console.log,
  )
  const clips = require('../moments.cjs').service(db, {
    base: root,
    helper: path.resolve('WindowClip.exe'),
    notify: () => {},
    update: () => {},
  })
  clips.permit(1, true)
  clips.settings({ enabled: true, replay: 15 })
  const { tracker, monitor } = require('../generated/tracker.cjs')
  const watcher = tracker(db, () => {
    console.log('active', !!db.active())
    clips.sync()
  })
  process.env.TEST_AUTOMATIC = '1'
  if (process.argv.includes('--without-focus')) process.env.TEST_SWITCH = '1'
  await require('../generated/launchers.cjs').play(
    { mode: 'local', code: '' },
    exe,
    async () => {},
  )
  const stop = monitor(
    [],
    watcher.sample,
    () => console.log('monitor failed'),
    [root + path.sep],
  )
  try {
    for (let i = 0; i < 64 && !clips.snapshot().recording; i++) await wait(250)
    assert.ok(db.active()?.auto)
    console.log('issue', clips.snapshot().problem)
    await photo(true)
    console.log(
      'photo',
      db.photoSize(),
      'recording',
      clips.snapshot().recording,
    )
    await wait(11500)
    console.log('buffer', db.moments.all('SELECT estado,ms FROM momentos'))
    let result
    try {
      result = await clips.replay()
    } catch (e) {
      console.log(e.message)
    }
    console.log(
      'saved',
      result,
      fs.readFileSync(path.join(root, 'focus.log'), 'utf8'),
    )
    for (let i = 0; i < 45 && db.active(); i++) await wait(1000)
    assert.equal(db.active(), undefined)
    const state = db.snapshot()
    assert.equal(state.sessions.length, 1)
    console.log('session ms', state.sessions[0].fin - state.sessions[0].inicio)
    if (process.argv.includes('--without-focus')) {
      assert.equal(db.photoSize(), 0)
      assert.equal(result, undefined)
      assert.equal(clips.snapshot().clips.length, 0)
      assert.ok(
        !fs
          .readFileSync(path.join(root, 'focus.log'), 'utf8')
          .includes('foreground=True'),
      )
      return
    }
    assert.ok(
      state.memories.some((m) => m.imagen && m.sesion === state.sessions[0].id),
    )
    assert.ok(
      db.photoSize() > 0 &&
        clips
          .snapshot()
          .clips.some(
            (r) => r.estado === 'saved' && r.sesion === state.sessions[0].id,
          ),
    )
  } finally {
    stop()
    clips.close()
    db.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
