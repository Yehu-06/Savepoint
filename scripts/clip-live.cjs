const { spawn, execFileSync } = require('node:child_process'),
  path = require('node:path'),
  fs = require('node:fs')
const interrupt = process.argv.includes('--interrupt')
const root = fs.mkdtempSync(path.resolve('.prueba/movie-'))
const target = path.join(root, 'Target.exe')
execFileSync(
  path.join(
    process.env.SystemRoot,
    'Microsoft.NET/Framework64/v4.0.30319/csc.exe',
  ),
  [
    '/nologo',
    '/target:winexe',
    '/out:' + target,
    path.resolve('scripts/ClipTarget.cs'),
  ],
)
const db = require('../store.cjs')(path.join(root, 'test.sqlite'))
db.actions.game({ titulo: 'Prueba', info: {}, nombre: 'Ruta' })
db.link(1, target)
const helper = path.resolve('WindowClip.exe')
const svc = require('../moments.cjs').service(db, {
  base: root,
  helper,
  random: () => 0,
  notify: (id) => console.log('closed', id),
  update: () => {},
})
const { monitor, tracker } = require('../generated/tracker.cjs')
const watcher = tracker(db, () => {
  console.log('session', db.active())
  svc.sync()
})
const proc = spawn(target, [], {
  cwd: root,
  windowsHide: false,
  env: {
    ...process.env,
    TEST_CLIP_LIVE: '1',
    TEST_INTERRUPT: interrupt ? '1' : '0',
    TEST_DIARY: '0',
    TEST_SWITCH: '0',
  },
})
let interrupted, firstAt
const observe = setInterval(() => {
  if (!interrupt || interrupted) return
  const row = db.moments.one("SELECT * FROM momentos WHERE estado='recording'")
  if (!row) return
  firstAt ??= Date.now()
  if (Date.now() - firstAt >= 4000) {
    interrupted = row
    fs.writeFileSync(path.join(root, 'interrupt.flag'), 'pause')
    console.log('Interrupción programada', row.id)
  }
}, 250)
proc.stdout.pipe(process.stdout)
const end = monitor(db.links(), watcher.sample, () =>
  console.log('monitor failed'),
)
const start = Date.now()
const status = setInterval(
  () =>
    console.log(
      'phase',
      Math.round((Date.now() - start) / 1000),
      svc.snapshot().recording,
      svc.snapshot().problem,
    ),
  5000,
)
setTimeout(() => {
  svc.permit(1, true)
  svc.settings({ enabled: true })
}, 250)
setTimeout(
  () => {
    clearInterval(status)
    clearInterval(observe)
    end()
    const { clips, issues } = svc.snapshot()
    console.log('captured', clips, issues, root)
    const ok =
      !db.active() &&
      clips.length === 1 &&
      clips[0].estado === 'pending' &&
      clips[0].ms >= 15000 &&
      clips[0].ms <= 30000 &&
      (!interrupt ||
        (interrupted &&
          clips[0].id > interrupted.id &&
          !db.moments.get(interrupted.id) &&
          !fs.existsSync(
            require('../moments.cjs').file(interrupted, 'temporales'),
          )))
    svc.close()
    db.close()
    process.exitCode = ok ? 0 : 1
  },
  interrupt ? 63000 : 46000,
)
