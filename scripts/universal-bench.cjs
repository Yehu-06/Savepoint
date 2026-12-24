const open = require('../store.cjs')
for (let n of [100, 1000]) {
  let db = open(':memory:')
  const games = Array.from({ length: n }, (_, i) => ({
      id: 9000000 + i,
      name: 'Juego-' + i,
      minutes: 20,
    })),
    profile = { steamid: '12345678901234567' }
  const jobs = db.reconcileSteam(profile, games)
  let time = () => performance.now()
  function measure() {
    for (const mode of [
      'full',
      'compact',
      'navigation',
      'summary',
      'cold',
      'warm',
    ]) {
      let t = [],
        b = [],
        z = []
      for (let i = 0; i < 6; i++) {
        // Force a new projection for cold reads without altering any fixture rows.
        if (mode === 'cold') db.ledger.set('removedGames', [])
        let start = time(),
          s = ['cold', 'warm'].includes(mode)
            ? db.navigation()
            : mode === 'summary'
              ? db.overview()
              : db.snapshot(mode !== 'full', mode === 'navigation')
        t.push(time() - start)
        let a = time()
        b.push(Buffer.byteLength(JSON.stringify(s)))
        z.push(time() - a)
      }
      console.log(
        mode,
        n,
        jobs.length,
        Math.round(t.slice(1).sort((a, b) => a - b)[2] * 10) / 10,
        b[5],
        z.slice(1).sort((a, b) => a - b)[2],
      )
    }
  }
  measure()
  for (let j of jobs) {
    db.start(j.id)
    db.end(j.id)
    db.saveSteam(j.id, {
      ...profile,
      catalog: Array.from({ length: 20 }, (_, i) => 'goal' + i),
      appid: j.appid,
      date: 5,
      entries: Array.from({ length: 20 }, (_, i) => ({
        code: 'goal' + i,
        name: 'Meta ' + i,
        description: 'Objetivo de prueba',
        done: i < 5,
      })),
    })
  }
  measure()
  db.close()
}
