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
    135,
    'Diario ausente',
  )
  let selected
  if (reviewState) {
    selected = reviewState.current.id
    console.log('Revisando clips', reviewState.list.length)
    await action('mc-star', reviewState.current.id)
    await action('mc-save')
    if (!kept().some((c) => c.id === selected && c.sesion === 1))
      throw Error('No se guardó el clip')
    const thumb = document.querySelector(
      '.journalStrip img[src="album://still/' + selected + '"]',
    )
    if (!thumb) throw Error('Falta el clip en el diario')
    await thumb.decode()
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
  if (selected) {
    await waitFor(() => !$('dialog').open, 5, 'No se cerró el diario')
    await momentAction('album')
    await momentAction('play', selected)
    const player = $('#filmPlayer')
    await waitFor(
      () => player.currentTime > 0.15 && player.videoWidth > 0,
      10,
      'El vídeo del álbum no se reproduce',
    )
    if (!(player.duration >= 15 && player.duration <= 30))
      throw Error('Duración de vídeo incorrecta')
    console.log(
      'Vídeo reproducido desde el álbum',
      player.duration,
      player.videoWidth,
      player.videoHeight,
    )
    $('dialog').close()
  }
})()
