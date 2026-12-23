const { spawn, execFileSync } = require('node:child_process'),
  path = require('node:path'),
  fs = require('node:fs')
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
  planFactory: () => {
    const p = require('../moments.cjs').planner(() => 0)
    for (let n = 0; n < 45; n++) p.tick(1000, true)
    return p
  },
  notify: (id) => console.log('closed', id),
  update: () => {},
})
const { monitor, tracker } = require('../generated/tracker.cjs')
const watcher = tracker(db, () => {
  console.log('session', db.active())
  svc.sync()
})
const proc = spawn(target, [], { windowsHide: false })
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
}, 2500)
setTimeout(() => {
  clearInterval(status)
  end()
  const { clips, issues } = svc.snapshot()
  console.log('captured', clips, issues, root)
  svc.close()
  db.close()
  process.exitCode = clips.length === 1 ? 0 : 1
}, 41000)
