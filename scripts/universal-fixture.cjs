module.exports = (db) => {
  const profile = { steamid: '12345678901234567' }
  db.actions.prefs({ offline: true, mute: true, skipIntro: true })
  const jobs = db.reconcileSteam(
    profile,
    Array.from({ length: 1000 }, (_, i) => ({
      id: 9000000 + i,
      name: 'Ensayo ' + i,
      minutes: 20,
    })),
  )
  for (const j of jobs) {
    db.start(j.id)
    db.end(j.id)
    const entries = Array.from({ length: j.id === 1 ? 1000 : 20 }, (_, i) => ({
      code: 'goal' + i,
      name: 'Objetivo ' + i,
      done: i < 5,
      at: i < 5 ? Date.now() : null,
    }))
    db.saveSteam(j.id, {
      ...profile,
      appid: j.appid,
      catalog: entries.map((x) => x.code),
      entries,
      date: Date.now(),
    })
  }
  for (let i = 0; i < 120; i++) {
    db.start(2)
    db.end(2)
  }
  for (const id of [2, 3]) {
    db.moments.run(
      'INSERT INTO clip_runs(sesion,closed) VALUES(?,?)',
      id,
      Date.now(),
    )
    for (let i = 0; i < 40; i++) {
      db.moments.run(
        "INSERT INTO momentos(sesion,estado,base,token,fecha,titulo) VALUES(?,'saved','',?,?,?)",
        id,
        require('node:crypto').randomUUID(),
        Date.now(),
        'Clip ' + id + ' / ' + i,
      )
    }
  }
  db.actions.journal({ id: 1, animo: 'Genial', nota: 'Genial' })
  for (const [id, name, studio] of [
    [9000000, 'Ensayo 0', 'Origen'],
    [8200001, 'Cumbres', 'Arco'],
    [8200002, 'Islas', 'Arco'],
    [8200003, 'Faros', 'Marea'],
  ]) {
    db.discovery.put({
      id,
      name,
      studio,
      genres: ['Exploración'],
      tags: [],
      offers: [],
      checked: Date.now(),
      rating: 90,
      reviews: 100,
    })
  }
  db.ledger.set('dlc-9000000', {
    at: Date.now(),
    appid: '9000000',
    items: Array.from({ length: 45 }, (_, i) => ({
      id: String(500000 + i),
      name: 'Contenido ' + i,
    })),
  })
  db.recordGroups('9000000', {
    status: 'present',
    count: 1000,
    checked: true,
    evidence: Array.from({ length: 970 }, (_, i) => {
      const kind = [
        'Juego base',
        'DLC',
        'Expansión',
        'Actualización',
        'Evento',
      ][i % 5]
      return {
        code: 'goal' + i,
        kind,
        label: kind,
        source: 'Ensayo local',
        confidence: 'simulada',
      }
    }),
  })
}
