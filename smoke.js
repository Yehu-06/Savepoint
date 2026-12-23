;(async () => {
  await ready
  console.log(
    'Windows reduced motion: ' +
      matchMedia('(prefers-reduced-motion: reduce)').matches +
      ' / animation enabled: ' +
      animated(),
  )
  const assert = (test, msg) => {
    if (!test) throw Error(msg)
  }
  const snap = async (name) => {
    await Promise.all(
      Array.from(document.images)
        .filter((x) => x.getBoundingClientRect().top < innerHeight)
        .map((x) => x.decode().catch(() => {})),
    )
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    )
    return bridge.call('snapshot', name)
  }
  if (await call('museumTest')) {
    assert(typeof Exhibit === 'undefined', 'Motor 3D diferido')
    await call('prefs', { offline: true })
    for (const [i, titulo] of [
      'Cyberpunk 2077',
      'Diablo IV',
      'Persona 3 Reload',
      'Baldur’s Gate 3',
    ].entries()) {
      const id = await call('game', {
        titulo,
        info: { cien: i !== 0 },
        nombre: [
          'Mi primera V',
          'Nigromante',
          'Mi primera partida',
          'La senda del bardo',
        ][i],
      })
      await call('card', {
        juego: id,
        tipo: 'reto',
        datos: {
          hecho: true,
          nombre: [
            'Solo con katanas',
            'Sin morir',
            'Todos los vínculos',
            'El último dado',
          ][i],
          comentario: 'El reto que más me costó superar.',
        },
      })
    }
    await call('trialProgress', 56)
    await refresh()
    await action('gallery', 1)
    assert($('.tier3 .vault') && !$('.world') && !$('.relic canvas'), '56/57')
    await snap('locked')
    await action('gallery', 2)
    await action('gallery', 1)
    assert(!$('.world'), 'Sin filtraciones')
    await call('trialProgress', 57)
    await refresh()
    await snap('pending')
    await action('roomSpin')
    await action('awards')
    await refresh()
    if (animated()) assert(!data.reveals.length, 'Interrumpida')
    await action('awards')
    await snap('museum')
    for (const [i, key] of ['neon', 'ember', 'luna', 'archive'].entries()) {
      await action('gallery', i + 1)
      assert($('.hall-' + key), 'Sala ' + key)
      await action('roomSpin')
      if (i) await action('roomSkip')
      else {
        await snap('neonFX')
        await new Promise((r) => setTimeout(r, 1890))
        await snap('finalFX')
        for (let j = 0; j < 320 && !$('.world'); j++)
          await new Promise((r) => setTimeout(r, 25))
      }
      assert(data.reveals.length === i + 1, 'Trofeo guardado ' + key)
      await Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect.getTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => {})),
      )
      {
        for (let j = 0; j < 180 && !$('.stage.rendered'); j++)
          await new Promise((r) => setTimeout(r, 25))
        assert($('.stage.rendered .world'), 'GLB ' + key)
        assert(releaseModel.reset && !releaseModel.zoom, 'Controles 3D')
      }
      await snap(key)
      if (!i) {
        assert($('.world'), 'Eclipse visible')
        await action('roomExam')

        const view = $('.world')
        for (let turn = 0; turn < 5; turn++)
          view.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight' }),
          )
        await snap('exam')
        await action('roomReset')
        await action('roomExam')
        await action('roomPost')
        assert($('form img[alt=Postal]'), 'Postal')
        $('form').requestSubmit()
        for (let j = 0; j < 100 && !data.memories.length; j++)
          await new Promise((r) => setTimeout(r, 25))
        assert(data.memories.length === 1, 'Postal en diario')
        await action('roomSpin')
        await action('roomSkip')
        assert(data.reveals.length === 1, 'No duplicar')
        assert(!$('.stage img.hallBg'), 'Sin imagen de fondo')
      }
      console.log(key + ' ' + $('.stage').className)
    }
    for (const [key, titulo] of [
      ['silk', 'Hollow Knight: Silksong'],
      ['street', 'Grand Theft Auto V'],
    ]) {
      const id = await call('game', {
        titulo,
        info: { cien: true },
        nombre: 'Prueba',
      })
      await refresh()
      await action('gallery', id)
      await action('roomSpin')
      await new Promise((r) => setTimeout(r, 460))
      await snap(key + 'FX')
      await action('roomSkip')
      for (let i = 0; i < 180 && !$('.rendered'); i++)
        await new Promise((r) => setTimeout(r, 25))
      assert($('.rendered .world'), 'Modelo ' + titulo)
      await snap(key)
    }
    await action('gallery', 4)
    await action('roomEdit')
    assert(!$('form').elements.theme, 'Paleta automática')
    $('form').elements.epitaph.value = 'Mi aventura'
    $('form').elements.light.checked = true
    $('form').requestSubmit()
    for (let i = 0; i < 80 && $('form').inert; i++)
      await new Promise((r) => setTimeout(r, 25))
    assert(!$('dialog').open, 'Ajustes de vitrina guardados')
    assert($('.hall-archive .stage.light.flat'), 'cambio de estilo')
    await call('small')
    assert(
      $('.hallTitle p').textContent.includes('Mi aventura'),
      'Frase guardada',
    )
    await snap('light')
    assert(document.documentElement.scrollWidth <= innerWidth, 'desbordamiento')
    return
  }
  if (await call('motionTest')) {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const until = async (fn) => {
      for (let i = 0; i < 60; i++) {
        if (fn()) return
        await wait(25)
      }
      throw Error('Se agotó el tiempo: ' + fn)
    }
    await until(() => !$('#intro').hidden)
    const canvas = $('#intro canvas')
    await wait(120)
    const frame = canvas.toDataURL()
    await wait(45)
    console.log(
      JSON.stringify({
        hidden: document.hidden,
        frame: introFrame,
        length: frame.length,
        root: $('#intro').hidden,
      }),
    )
    await until(() => frame !== canvas.toDataURL())
    dismissIntro()
    await call('game', { titulo: 'Prueba', info: {}, nombre: 'Aventura' })
    await refresh()
    const moves = async (el, property) => {
      const first = getComputedStyle(el)[property]
      await until(() => getComputedStyle(el)[property] !== first)
      const second = getComputedStyle(el)[property]
      assert(first !== second, 'Sin movimiento: ' + property + ' = ' + first)
      console.log(property + ' en movimiento')
    }
    go('library')
    await moves($('#content'), 'transform')
    visit(1)
    await moves($('.scene'), 'clipPath')
    await moves($('.glints i'), 'transform')
    go('settings')
    const change = async (mode) => {
      const select = $('[name=motion]')
      select.value = mode
      select.dispatchEvent(new Event('change', { bubbles: true }))
      await until(() => data.prefs.motion === mode)
    }
    await change('system')
    assert(animated() === !systemMotion.matches, 'No se respeta el sistema')
    await change('reduced')
    assert(
      !animated() && document.body.classList.contains('still'),
      'No se reduce',
    )
    await change('full')
    assert(animated(), 'No se reactivan los efectos')
    visit(1)
    await moves($('.scene'), 'clipPath')
    await action('start', 1)
    assert(!animated(), 'Sesión activa')
    await call('end', { id: 1 })
    await refresh()
    assert(animated(), 'No se recupera el movimiento tras jugar')
    return
  }
  if (await call('journeyTest')) {
    const art = await call('details', { ref: 's1091500' })
    const names = [
      'Cyberpunk 2077',
      'Deus Ex',
      'The Witcher 3',
      'Baldur’s Gate 3',
      'Mass Effect',
    ]
    for (const [i, titulo] of names.entries()) {
      await call('game', {
        titulo,
        nombre: i ? 'Mi partida' : 'Mi primera V',
        info: { genero: 'Rol', estado: 'Jugando' },
        foto: i ? undefined : art.poster,
        fondo: i ? undefined : art.hero,
      })
    }
    for (const [juego, destino, nombre] of [
      [2, 1, 'Futuros posibles'],
      [5, 1, 'Decisiones y compañeros'],
      [1, 3, 'El mismo estudio'],
      [1, 4, 'Otra forma de jugar'],
    ]) {
      await call('card', { juego, tipo: 'vinculo', datos: { destino, nombre } })
    }
    const alt = await call('adventure', {
      juego: 1,
      nombre: 'Netrunner',
      info: { personaje: 'V', clase: 'Corpo', estado: 'En curso' },
    })
    await refresh()
    visit(1, 1)
    await action('journeys')
    await action('pinJourney', alt)
    assert(game(1).elegida === alt, 'preferencia')
    await snap('paths')
    await action('chooseAdventure', 1)
    assert(pathId === 1, 'abrir otra partida')
    visit(1)
    assert(pathId === alt, 'abrir la partida fijada')
    await action('history')
    await action('focusMap', 1)
    assert(document.querySelectorAll('.branch').length === 4, 'mapa')
    await snap('atlas')
    await action('focusMap', 3)
    assert(document.querySelectorAll('.branch').length === 1, 'cambio de nodo')
    await action('focusMap', 1)
    const carta =
      'La primera vez que vi Night City desde la carretera me paré un rato. Si has vuelto a leer esto, espero que aún recuerdes aquella canción.'
    const id = await call('seal', {
      aventura: 1,
      fecha: Date.now() + 1400,
      carta,
    })
    await call('seal', {
      aventura: alt,
      fecha: Date.now() + 31536000000,
      carta: 'Otra historia',
    })
    await refresh()
    await call('small')
    await snap('atlasSmall')
    await new Promise((resolve) => setTimeout(resolve, 800))
    await action('album')
    await snap('capsules')
    await action('reveal', id)
    assert($('.letter').innerText.includes('Night City'), 'carta abierta')
    await snap('letter')
    return
  }
  if (await call('soundTest')) {
    const until = async (condition) => {
      for (let i = 0; i < 220; i++) {
        if (condition()) return
        await new Promise((resolve) => setTimeout(resolve, 70))
      }
      throw Error(
        String(condition) + ' ' + score.error + ' ' + $('#toast').textContent,
      )
    }
    showIntro(true)
    await new Promise((resolve) => setTimeout(resolve, 1130))
    await snap('intro')
    dismissIntro()
    const art = await call('details', { ref: 's1091500' })
    const id = await call('game', {
      titulo: 'Cyberpunk 2077',
      nombre: 'Mi primera V',
      info: { genero: art.genre, year: art.year, tint: art.tint },
      foto: art.poster,
      fondo: art.hero,
    })
    await refresh()
    visit(id)
    await snap('echo')
    await action('music', id)
    await until(() => score.album && score.tracks.length > 0)
    assert(score.album.title.includes('Cyberpunk'), 'álbum incorrecto')
    previewAudio.muted = true
    await musicAction('first')
    await until(() => previewAudio.currentTime > 0.4)
    assert(previewAudio.duration > 1, 'sin duración de audio')
    console.log(
      'Reproducción real de muestra de ' + previewAudio.duration + ' s',
    )
    await snap('soundtrack')
    await musicAction('heart', score.tracks[0].id)
    assert(data.favorites.length === 1, 'favorito')
    await call('memory', {
      aventura: 1,
      fecha: Date.now(),
      nota: 'Luces en la autopista',
    })
    await refresh()
    await musicAction('attach', score.tracks[0].id)
    assert($('select[name=recuerdo]'), 'selector de recuerdos')
    $('form').requestSubmit()
    await until(() => !$('dialog').open && data.echoes.length === 1)
    await musicAction('next')
    await until(() => previewAudio.currentTime > 0.25)
    await musicAction('toggle')
    assert(previewAudio.paused, 'pausa')
    await musicAction('saved')
    assert(document.querySelectorAll('.song').length === 1, 'favoritas')
    assert($('.echoLink'), 'vínculo musical')
    stopSample()
    await musicAction('online')
    await call('small')
    await loadMusic(
      id,
      'Cyberpunk 2077',
      score.albums.find((x) => x.title.includes('Radio'))?.id,
    )
    await snap('songs')
    const second = await call('game', {
      titulo: 'Diablo IV',
      info: {},
      nombre: 'Prueba de audio',
    })
    const silkId = await call('game', {
      titulo: 'Hollow Knight: Silksong',
      info: {},
      nombre: 'Seda',
    })
    await refresh()
    go('home')
    cardAudio.muted = true
    const card = (i) =>
      document.querySelector('.rail [data-home][data-id="' + i + '"]')
    function hover(i) {
      card(i).dispatchEvent(
        new PointerEvent('pointerover', {
          bubbles: true,
          pointerType: 'mouse',
        }),
      )
    }
    hover(id)
    await until(
      () =>
        cardAudio.src.endsWith('/1144909952') && cardAudio.currentTime > 0.25,
    )
    hover(second)
    hover(id)
    hover(second)
    await until(
      () =>
        cardAudio.src.endsWith('/3337002451') && cardAudio.currentTime > 0.25,
    )
    card(second).dispatchEvent(
      new PointerEvent('pointerout', { bubbles: true }),
    )
    assert(
      cardAudio.paused && !cardAudio.hasAttribute('src'),
      'Silencio al salir',
    )
    hover(silkId)
    await until(() => cardAudio.currentTime > 0.25)
    card(silkId).click()
    assert(cardAudio.paused && page === 'game', 'Clic detiene muestra')
    await until(() => clickVoice?.currentTime > 0.03)
    console.log('Voz de clic reproducida')
    await action('gallery', id)
    assert(
      !$('.showcase [data-act=roomListen]') &&
        cardAudio.paused &&
        previewAudio.paused,
      'Vitrina sin música',
    )
    assert(document.documentElement.scrollWidth <= innerWidth, 'desbordamiento')
    return
  }
  const live = await call('liveTest')
  if (live) {
    await snap('home')
    const waitFor = async (check) => {
      for (let i = 0; i < 180; i++) {
        if (check()) return
        await new Promise((resolve) => setTimeout(resolve, 70))
      }
      throw Error(
        'Tiempo agotado: ' + check + ' ' + $('dialog').innerText.slice(0, 200),
      )
    }
    await action('add')
    const box = $('#lookup')
    box.value = 'Persona 3'
    box.dispatchEvent(new Event('input', { bubbles: true }))
    await waitFor(() => $('.hit strong')?.textContent.includes('Persona 3'))
    await snap('search')
    const reload = catalogRows.findIndex((x) => x.ref === 's2161700')
    assert(reload >= 0, 'Persona 3 Reload no disponible')
    for (let i = 0; i <= reload; i++)
      document.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
      )
    assert(
      document.activeElement.dataset.id === String(reload),
      'navegación por teclado',
    )
    document.activeElement.click()
    await waitFor(() => $('.boxArt'))
    await snap('preview')
    $('form').requestSubmit()
    await waitFor(() => !$('dialog').open && page === 'game')
    assert(game(1).imagen && game(1).fondo, 'imágenes locales')
    await $('.scene .back').decode()
    await snap('detail')
    await action('add')
    await searchNow('Minecraft')
    console.log(catalogRows[0]?.name)
    await action('result', 0)
    await waitFor(() => $('.boxArt'))
    $('form').requestSubmit()
    await waitFor(() => !$('dialog').open && data.games.length === 2)
    assert(game(2).titulo === 'Minecraft', 'Xbox')
    for (const n of [0, 2, 3, 4, 5]) {
      console.log(featuredSet[n].name)
      await action('featured', n)
      await waitFor(() => $('.boxArt'))
      $('form').requestSubmit()
      await waitFor(() => !$('dialog').open)
    }
    await action('library')
    await snap('library')
    await call('small')
    await action('home')
    await snap('small')
    assert(document.documentElement.scrollWidth <= innerWidth, 'desbordamiento')
    return
  }
  await call('prefs', { offline: true })
  await refresh()
  await action('manual')
  const set = (name, value) => ($('form').elements[name].value = value)
  set('titulo', 'Juego de ensayo')
  const send = async () => {
    $('form').requestSubmit()
    for (let i = 0; i < 100 && $('dialog').open; i++)
      await new Promise((r) => setTimeout(r, 20))
    assert(!$('dialog').open, $('#error').textContent || 'formulario abierto')
    await refresh()
  }
  await send()
  assert(gameId === 1, 'creación')
  await action('start', pathId)
  await action('stop', pathId)
  set('nota', 'Mi primer recuerdo')
  const canvas = document.createElement('canvas')
  const transfer = new DataTransfer()
  transfer.items.add(
    new File(
      [await new Promise((resolve) => canvas.toBlob(resolve))],
      'prueba.png',
      { type: 'image/png' },
    ),
  )
  $('form').elements.foto.files = transfer.files
  await send()
  await $('.photo img').decode()
  assert(data.memories.length === 1, 'recuerdo')
  await action('addPath')
  set('nombre', 'Otra partida')
  await send()
  assert(!$('.photo'), 'aventuras mezcladas')
  await action('new-personaje', 1)
  set('nombre', 'Personaje de prueba')
  await send()
  await action('openPath', 1)
  for (const key of ['profile', 'extras', 'times', 'diary'])
    await action('tab-' + key)
  await action('film', 1)
  assert($('#frame img'), 'presentación')
  await action('cancel')
  await action('manual')
  set('titulo', 'Otra historia')
  await send()
  await action('new-vinculo', 1)
  set('nombre', 'Inspiración')
  await send()
  assert(
    data.cards.some((c) => c.tipo === 'vinculo'),
    'influencia',
  )
  await action('ranks')
  await action('duel')
  await action('vote', 1)
  assert(game(1).info.votos === 1, 'duelo')
  await action('stats')
  assert($('.calendar').children.length === 91, 'calendario')
  await action('steam', 1)
  assert($('input[type=password]'), 'conexión opcional')
  await action('cancel')
  for (const key of [...Object.keys(pages), 'settings']) {
    await action(key)
    assert($('#content').innerText.trim(), key)
    assert(
      document.documentElement.scrollWidth <= innerWidth,
      key +
        ' desborda: ' +
        document.documentElement.scrollWidth +
        ' / ' +
        innerWidth +
        ' ' +
        Array.from(document.querySelectorAll('body *'))
          .filter(
            (el) =>
              el.getBoundingClientRect().right > innerWidth &&
              !el.closest('.rail'),
          )
          .slice(0, 7)
          .map((el) => el.className || el.tagName)
          .join(','),
    )
  }
})()
