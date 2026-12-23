const db = require('../store.cjs')(':memory:')
for (let i = 1; i <= 1000; i++) {
  db.actions.game({ titulo: 'Juego ' + i, info: {}, nombre: 'Partida' })
  db.link(i, i + '.exe')
}
for (const run of [
  () => db.links(),
  () => db.snapshot(),
  () => db.preferences?.() ?? db.snapshot().prefs,
]) {
  run()
  const t = performance.now()
  for (let i = 0; i < 20; i++) run()
  console.log(run.toString(), (performance.now() - t) / 20)
}
db.close()
