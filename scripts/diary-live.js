;(async () => {
  await ready
  async function waitFor(fn, seconds, label) {
    for (let i = 0; i < seconds * 5; i++) {
      if (fn()) return
      await new Promise((r) => setTimeout(r, 200))
    }
    throw Error(label)
  }
  await action('library')
  await waitFor(
    () => document.querySelector('.bookcase [data-act="playGame"]'),
    10,
    'No hay botón Jugar',
  )
  const start = Date.now()
  document.querySelector('.bookcase [data-act="playGame"]').click()
  await waitFor(asyncState, 10, 'No se inició la sesión')
  function asyncState() {
    return active()?.auto
  }
  console.log('Inicio', Date.now() - start)
  await waitFor(
    () => $('dialog').open && ($('form').elements.animo || reviewState),
    90,
    'Diario ausente',
  )
  if (reviewState) {
    console.log('Revisando clips', reviewState.list.length)
    await action('mc-star', reviewState.current.id)
    await action('mc-save')
    if (!kept().length) throw Error('No se guardó el clip')
    console.log('Vídeo verificado')
  } else console.log('Sin vídeo', JSON.stringify(data.moments.issues))
  const s = data.sessions[0]
  if (data.sessions.length !== 1 || !s.fin || s.fin - s.inicio < 25000)
    throw Error('Sesión incorrecta')
  console.log('Duración', s.fin - s.inicio)
  $('form').elements.nota.value = 'Prueba de cierre'
  $('form').elements.animo.value = 'Genial'
  $('form').requestSubmit()
  await waitFor(
    () =>
      data.memories.some((x) => x.sesion === s.id && x.nota.includes('Genial')),
    5,
    'Sin recuerdo',
  )
  console.log('Diario verificado')
})()
