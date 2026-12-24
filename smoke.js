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
    if (['hover', 'listening', 'home', 'detail', 'library'].includes(name)) {
      const entrances = $('#content')
        .getAnimations({ subtree: true })
        .filter(
          (a) =>
            a.playState !== 'paused' &&
            a.effect.getComputedTiming().endTime <= 2000,
        )
      await Promise.allSettled(entrances.map((a) => a.finished))
    }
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
  if (await call('discoverTest')) {
    await call('game', {
      titulo: 'Hollow Knight',
      nombre: 'Mi aventura',
      info: {
        appid: 367520,
        nota: 10,
        fav: true,
        genero: 'Indie',
        estado: 'Historia completada',
      },
    })
    await refresh()
    go('discover')
    for (let i = 0; i < 240 && !$('.dsHero'); i++)
      await new Promise((r) => setTimeout(r, 200))
    assert($('.dsHero'), 'Descubrir ' + $('#discover')?.textContent)
    const id = Number($('.dsHero .dsOpen').dataset.id)
    await discoverAction('wish', id)
    assert(
      (await call('discover')).rows.find((r) => r.id === id).signal === 'wish',
      'Deseado',
    )
    assert(
      !(await call('discover')).rows.some((r) => r.id === 367520),
      'Excluir biblioteca',
    )
    await snap('discover')
    await discoverAction('open', id)
    assert($('.dsDeal'), 'Comparador')
    if (id === 1030300)
      assert(
        /€|Agotado/.test($('#instantQuote output').textContent),
        'precio de Silksong en vivo',
      )
    const matched = !!$('#instantQuote input').value
    await snap('offers')
    await discoverAction('unlinkIG', id)
    assert(
      $('#instantQuote output')?.textContent === 'Sin ficha vinculada',
      'Instant Gaming sin vincular',
    )
    await discoverAction('autoIG', id)
    if (matched)
      assert(
        $('#instantQuote input').value.startsWith(
          'https://www.instant-gaming.com/es/',
        ),
        'Recuperar consulta automática',
      )
    $('#instantQuote input').value = 'https://invalid.example/'
    await discoverAction('checkIG', id)
    assert(
      $('#instantQuote output').textContent.includes('ficha española'),
      'origen rechazado',
    )
    await discoverAction('unlinkIG', id)
    assert(
      document.querySelectorAll('.dsDeal').length === 1 && $('.dsExternal'),
      'Steam, ficha de Instant Gaming y búsquedas externas',
    )
    $('dialog').close()
    go('choose')
    assert($('.drawGame'), 'Biblioteca en Jugar hoy')
    await action('todayNew')
    for (let i = 0; i < 60 && !$('.todayPick .dsHero'); i++)
      await new Promise((r) => setTimeout(r, 100))
    assert($('.todayPick .dsHero'), 'Recomendaciones en Jugar hoy')
    await snap('today')
    await discoverAction('next')
    await action('todayLibrary')
    assert($('.drawGame'), 'Volver a la biblioteca')
    go('discover')
    await new Promise((r) => setTimeout(r, 300))
    await discoverAction('similar', id)
    assert(
      !(await call('discover', { focus: id })).rows.some((r) => r.id === id),
      'Sin repetición',
    )
    await discoverAction('reset')
    await discoverAction('hide', id)
    assert(!document.querySelector('.dsOpen[data-id="' + id + '"]'), 'Ocultar')
    await discoverAction('section', 8)
    assert(document.querySelector('.dsOpen[data-id="' + id + '"]'), 'Recuperar')
    await discoverAction('undo', id)
    await discoverAction('section', 0)
    await discoverAction('add', id)
    assert($('form [name=titulo]'), 'Ficha de alta')
    $('form').requestSubmit()
    for (let i = 0; i < 80 && page !== 'game'; i++)
      await new Promise((r) => setTimeout(r, 100))
    assert(
      page === 'game' &&
        !(await call('discover')).rows.some((r) => r.id === id),
      'Añadir y excluir',
    )
    return
  }
  if (await call('momentTest')) {
    await refresh()
    go('album')
    assert(pendingClips().length === 6, 'Seis candidatos')
    await snap('clipInbox')
    await momentAction('review', 1)
    for (const id of [1, 3, 5]) await momentAction('star', id)
    await momentAction('star', 4)
    assert($('#error').textContent.includes('tres'), 'Cuarto bloqueado')
    await momentAction('star', 3)
    await momentAction('watch', 1)
    $('#filmTitle').value = 'Mi primer clip'
    $('#filmTitle').dispatchEvent(new Event('input', { bubbles: true }))
    const v = $('#filmPlayer')
    await v.play()
    v.currentTime = 9
    await new Promise((resolve) => setTimeout(resolve, 550))
    console.log(
      'media',
      v.duration,
      v.currentTime,
      v.readyState,
      v.seekable.length,
      v.error?.message,
    )
    assert(v.currentTime >= 9 && v.duration >= 15, 'Lectura y búsqueda')
    v.pause()
    await snap('clipReview')
    await call('small')
    await snap('clipSmall')
    $('dialog').close()
    await new Promise((resolve) => setTimeout(resolve, 200))
    await refresh()
    await reviewSession(1)
    assert(reviewState.list.filter((c) => c.elegido).length === 2, 'Borrador')
    await momentAction('save')
    assert(
      kept().length === 2 && data.memories.length === 2,
      'Confirmación ' + $('#error')?.textContent,
    )
    assert(
      $('dialog').open &&
        $('form').elements.animo &&
        document.querySelectorAll('.journalStrip img').length === 2,
      'Diario tras la selección',
    )
    await snap('sessionDiary')
    $('dialog').close()
    await momentAction('album')
    assert(
      kept().some((c) => c.titulo === 'Mi primer clip'),
      'Título guardado',
    )
    await snap('clipAlbum')
    await momentAction('play', 1)
    await $('#filmPlayer').play()
    await snap('clipPlayer')
    $('dialog').close()
    visit(1)
    await action('tab-profile')
    assert(
      document.querySelectorAll('.filmGrid .clipCard').length === 2,
      'Ficha',
    )
    return
  }
  if (await call('museumTest')) {
    assert(typeof Exhibit === 'undefined', 'Carga diferida')
    await action('pr-account')
    assert($('dialog [data-act="pr-login"]'), 'Acceso a la cuenta global')
    await snap('account')
    await action('cancel')
    await call('prefs', { offline: true, mute: true, motion: 'full' })
    const titles = [
      'Cyberpunk 2077',
      'Minecraft: Java Edition',
      'Hollow Knight: Silksong',
      'Diablo IV',
      'Grand Theft Auto V',
      'Persona 3 Reload',
    ]
    for (const titulo of titles)
      await call('game', { titulo, nombre: 'Mi aventura', info: {} })
    await call('trialProgress', 56)
    await refresh()
    await action('gallery', 1)
    assert(
      $('.vStep.eclipse.veiled') &&
        document.querySelectorAll('.vStep').length === 5,
      'Podio bloqueado',
    )
    await snap('locked')
    await call('trialProgress', 57)
    await refresh()
    await action('roomSpin')
    assert($('.premiere'), 'Revelación')
    await snap('neonFX')
    await action('roomSkip')
    assert(data.reveals.length === 1, 'Revelación registrada')
    await action('roomPost')
    assert($('form img[alt=Postal]'), 'Postal')
    await action('cancel')
    await action('gallery', 2)
    await action('pr-generate', 2)
    await action('pr-preview', 2)
    assert(
      document.querySelectorAll('.goalOption').length === 6 &&
        !trophies(2).length,
      'borrador sin guardar',
    )
    await snap('proposal')
    const submit = async () => {
      $('form').requestSubmit()
      for (let j = 0; j < 180 && $('form').inert; j++)
        await new Promise((r) => setTimeout(r, 25))
      assert(!$('dialog').open, 'Formulario ' + $('#error')?.innerText)
    }
    await submit()
    assert(trophies(2).length === 6, 'Catálogo generado')
    await action('pr-tier-gold')
    assert($('.vItem') && !$('.vItem .bronze'), 'Filtro')
    await action('pr-reset')
    await snap('pending')
    await call('memory', {
      aventura: 2,
      fecha: Date.now(),
      nota: 'Mi recuerdo',
    })
    await refresh()
    assert(
      !trophies(2).some((x) => x.done),
      'El diario no desbloquea retos de juego',
    )
    for (let i = 1; i <= 2; i++)
      await call('memory', {
        aventura: 2,
        fecha: Date.now() - i * 86400000,
        nota: 'Día ' + i,
      })
    await refresh()
    const first = trophies(2).find((x) => !x.done)
    await action('pr-info', first.id)
    await action('pr-confirm', first.id)
    $('form').elements.note.value = 'Un momento especial'
    await submit()
    await action('pr-star', first.id)
    assert(by(data.medals, first.id).favorite, 'Favorito')
    for (const x of trophies(2).filter((x) => !x.done))
      await call('medal', { id: x.id, op: 'confirm' })
    await refresh()
    await action('roomSpin')
    await action('roomSkip')
    await action('pr-plus')
    $('form input[type=checkbox]').checked = true
    await submit()
    await action('pr-show-plus')
    assert($('.supernova'), 'Ceremonia Plus')
    await snap('finalFX')
    await action('roomSkip')
    window.scrollTo(0, 0)
    await snap('museum')
    await action('roomEdit')
    $('form').elements.epitaph.value = 'Mi aventura'
    $('form').elements.light.checked = true
    await submit()
    assert(
      $('.vaultPage').textContent.includes('Mi aventura'),
      'Personalización',
    )
    await action('awards')
    const counts = medalCounts(data.medals)
    assert(
      counts.achieved + counts.awards ===
        data.medals.filter((m) => m.done).length,
      'Suma de logros y distinciones',
    )
    if (counts.unknown) {
      await action('pr-tier-unknown')
      assert(filtered(data.medals).length === counts.unknown, 'Sin clasificar')
      await action('pr-reset')
      window.scrollTo(0, 0)
    }
    await snap('archive')
    await call('small')
    await action('gallery', 2)
    await snap('light')
    assert(document.documentElement.scrollWidth <= innerWidth, 'desbordamiento')
    for (const [j, key] of ['silk', 'ember', 'street', 'luna'].entries()) {
      const id = j + 3
      await action('gallery', id)
      await call('plus', { id })
      await refresh()
      await action('pr-show-plus')
      assert($('.premiere'), 'Revelación ' + key)
      await snap(key)
      await action('roomSkip')
    }
    return
  }
  if (await call('motionTest')) {
    assert(
      motionMode() === 'system' && animated() === !systemMotion.matches,
      'Preferencia inicial de Windows',
    )
    await call('prefs', { ...data.prefs, motion: 'full' })
    await refresh()
    showIntro(true)
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const until = async (fn) => {
      for (let i = 0; i < 120; i++) {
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
        frame: canvas.width,
        length: frame.length,
        root: $('#intro').hidden,
      }),
    )
    await until(() => frame !== canvas.toDataURL())
    await until(() => canvas.dataset.formed === 'true')
    assert(canvas.width > 0, 'Emblema dibujado')
    await until(() => $('#intro').hidden)
    assert(!$('#intro canvas'), 'Desmontar presentación')
    showIntro(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    assert(
      $('#intro').hidden && !$('#intro canvas') && !$('main').inert,
      'Saltar presentación',
    )
    showIntro(false, 'reduced')
    assert(
      $('#intro canvas')?.dataset.formed === 'true',
      'Marca fija en modo reducido',
    )
    await until(() => $('#intro').hidden)
    await call('game', { titulo: 'Prueba', info: {}, nombre: 'Aventura' })
    await refresh()
    const railIcons = [
      ...document.querySelectorAll('aside button[data-act] .icon'),
    ]
    assert(
      railIcons.length === Object.keys(pages).length + 2,
      'Iconos de la barra',
    )
    for (const glyph of railIcons) {
      const button = glyph.closest('button')
      button.dispatchEvent(
        new PointerEvent('pointerover', {
          bubbles: true,
          pointerType: 'mouse',
        }),
      )
      assert(
        glyph
          .getAnimations({ subtree: true })
          .some((a) => !(a instanceof CSSTransition)),
        'Gesto de ' + button.dataset.act,
      )
    }
    const homeCover = $('.rail [data-home] .thumb')
    homeCover.dispatchEvent(
      new PointerEvent('pointerover', {
        bubbles: true,
        pointerType: 'mouse',
        clientX: 42,
        clientY: 100,
      }),
    )
    await until(() => homeCover.style.getPropertyValue('--yaw'))
    assert(homeCover.querySelector('.rbSpot'), 'Reflejo de Inicio')
    homeCover.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }))
    assert(
      !homeCover.style.getPropertyValue('--yaw'),
      'Liberar portada de Inicio',
    )
    const moves = async (el, property) => {
      const first = getComputedStyle(el)[property]
      await until(() => getComputedStyle(el)[property] !== first)
      const second = getComputedStyle(el)[property]
      assert(first !== second, 'Sin movimiento: ' + property + ' = ' + first)
      console.log(property + ' en movimiento')
    }
    await until(() => homeCover.querySelector('img.back')?.naturalWidth)
    homeCover.closest('button').click()
    await moves($('#travel'), 'clipPath')
    assert(
      $('#travel .transitionPoster img') && $('#previousView')?.inert,
      'Expansión desde Inicio',
    )
    go('home')
    await until(() => !$('#travel'))
    assert(
      !$('#travel') &&
        !$('#previousView') &&
        document.activeElement.dataset.id === '1',
      'Interrumpir vuelo desde Inicio',
    )
    go('library')
    await moves($('#content'), 'transform')
    assert($('.bookcase .tile').getAnimations().length, 'Aparición de tarjeta')
    const thumb = $('.tiles .thumb')
    thumb.dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }),
    )
    await until(() => $('.rbSpot'))
    const rect = thumb.getBoundingClientRect()
    await wait(40)
    thumb.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: rect.left + 22,
        clientY: rect.top + 48,
      }),
    )
    await until(() => Number($('.spotlight-card__light')?.style.opacity) > 0)
    await until(() => thumb.style.getPropertyValue('--yaw'))
    assert(
      Math.abs(parseFloat(thumb.style.getPropertyValue('--yaw'))) <= 5,
      'Limitar giro',
    )
    thumb.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }))
    assert(!thumb.style.getPropertyValue('--yaw'), 'Liberar giro')
    assert(!$('.rbSpot'), 'Liberar el reflejo')
    $('.tiles [data-act=open]').click()
    await moves($('#travel'), 'clipPath')
    await moves($('#travel .scene'), 'transform')
    assert(
      $('#travel .transitionPoster').getAnimations().length,
      'Expansión desde Biblioteca',
    )
    await action('tab-profile')
    assert(!$('#travel'), 'Interrupción por pestaña')
    await moves($('.tabBody'), 'translate')
    modal('Prueba', '<div class="busy">Preparando biblioteca…</div>')
    await until(() => $('.busy .shiny-text'))
    await moves($('dialog'), 'scale')
    $('dialog').close()
    await until(() => !$('.shiny-text'))
    go('library')
    assert(document.activeElement.dataset.id === '1', 'Foco al volver')
    await until(() => !$('#travel'))
    query = 'Prue'
    draw()
    $('.bookcase .tile').click()
    go('library')
    assert(
      query === 'Prue' && document.activeElement.dataset.id === '1',
      'Volver con filtro y foco',
    )
    await until(() => !$('#travel'))
    $('.bookcase .tile').click()
    await until(() => !$('#travel'))
    note(1)
    const draft = $('form [name=nota]')
    draft.value = 'La primera noche'
    const submit = submitForm
    submitForm = async () => {
      throw Error('Fallo de prueba')
    }
    $('form').requestSubmit()
    await until(() => $('#error').textContent)
    assert(
      draft.value === 'La primera noche' &&
        $('dialog').open &&
        !$('#memoryStamp'),
      'Conservar borrador',
    )
    submitForm = submit
    $('form').requestSubmit()
    await until(() => $('#memoryStamp .spark'))
    assert(
      $('#toast [data-act=savedJournal]').textContent === 'Abrir álbum',
      'Acceso al álbum',
    )
    const spark = $('#memoryStamp .spark')
    const flight = spark.getAnimations()[0]
    flight.pause()
    flight.currentTime = flight.effect.getComputedTiming().endTime
    const end = spark.getBoundingClientRect()
    const albumIcon = $('nav [data-act=album] .icon').getBoundingClientRect()
    assert(
      Math.hypot(
        end.x + end.width / 2 - albumIcon.x - albumIcon.width / 2,
        end.y + end.height / 2 - albumIcon.y - albumIcon.height / 2,
      ) < 2,
      'La estrella debe alcanzar el icono del álbum',
    )
    await until(() => !$('#memoryStamp'))
    $('#toast [data-act=savedJournal]').click()
    assert(page === 'album' && !clipMode, 'Abrir el diario')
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
    const compass = $('nav [data-act=discover]')
    compass.dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }),
    )
    assert(
      !compass.getAnimations({ subtree: true }).length,
      'Menú con movimiento reducido',
    )
    markMemory()
    assert(!$('#memoryStamp'), 'Sin órbita al reducir')
    modal('Sin movimiento', '<div class="busy">Preparando biblioteca…</div>')
    await wait(50)
    assert(
      !$('.shiny-text,.aura,.rbSpot') && !$('dialog').getAnimations().length,
      'Sin efectos al reducir',
    )
    $('dialog').close()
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
    await call('memory', {
      aventura: alt,
      fecha: Date.now() - 40000,
      nota: 'Una noche en Night City',
      foto: art.hero,
    })
    await call('card', {
      juego: 1,
      tipo: 'personaje',
      datos: {
        nombre: 'Judy',
        rol: 'Compañera',
        comentario: 'La primera visita al lago',
      },
      foto: art.poster,
    })
    await refresh()
    await action('people')
    assert(
      document.querySelectorAll('.castEntry').length === 2,
      'personajes y partidas',
    )
    await snap('cast')
    await action('choosePlayer')
    await action('playerDetails')
    assert($('form [name=personaje]'), 'acceso al protagonista')
    $('dialog').close()
    await call('memory', {
      aventura: 1,
      fecha: Date.now() - 86400000,
      nota: 'El comienzo de la aventura',
    })
    await call('memory', {
      aventura: 2,
      fecha: Date.now() - 172800000,
      nota: 'Una decisión difícil',
    })
    await refresh()
    await action('history')
    assert(
      $('.storyEvent')?.innerText.includes('Una noche en Night City'),
      'línea temporal',
    )
    await snap('chronology')
    await action('showMap')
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
    $('dialog').close()
    visit(5)
    await action('trashGame', 5)
    await action('confirmTrash', 5)
    assert(page === 'library' && !game(5), 'juego retirado')
    await action('settings')
    assert($('[data-act=recoverGame]'), 'opción de restaurar')
    await action('recoverGame', 5)
    assert(game(5) && cards('vinculo').length === 4, 'restauración')
    const pz = await call('game', {
      titulo: 'Project Zomboid',
      nombre: 'Mi partida',
      info: {
        appid: 108600,
        steamOwner: '76561198000000000',
        steamImported: true,
      },
    })
    await refresh()
    visit(pz)
    const banner = $('.scene img[src^="album://steamhero/"]')
    assert(banner, 'panorámica importada')
    await banner.decode()
    assert(banner.naturalWidth > banner.naturalHeight, 'proporciones de banner')
    $('#toast').hidden = true
    await snap('importedHero')
    const cover = new Image()
    cover.src = 'album://steamart/' + pz
    await cover.decode()
    assert(
      cover.naturalHeight > cover.naturalWidth,
      'portada de Steam vertical',
    )
    await refresh()
    assert(game(pz).fondo, 'panorámica guardada')
    await call('prefs', { ...data.prefs, offline: true })
    assert(game(pz).imagen, 'portada guardada')
    const offlineCover = new Image()
    offlineCover.src = 'album://game/' + pz
    await offlineCover.decode()
    assert(
      offlineCover.naturalWidth === cover.naturalWidth,
      'portada sin conexión',
    )
    await action('gallery', pz)
    await action('pr-generate', pz)
    await action('pr-preview', pz)
    assert(
      document.querySelectorAll('.goalOption input:checked').length === 9,
      'eventos de Knox opcionales',
    )
    for (const box of document.querySelectorAll('.goalOption input'))
      box.checked = true
    $('form').requestSubmit()
    for (let i = 0; i < 80 && $('form').inert; i++)
      await new Promise((r) => setTimeout(r, 25))
    await refresh()
    assert(
      data.medals.filter((m) => m.juego === pz).length === 14,
      'retos de Knox',
    )
    $('#toast').hidden = true
    $('.vButtons')?.scrollIntoView()
    await snap('knox')
    return
  }
  if (await call('soundTest')) {
    const until = async (condition) => {
      for (let i = 0; i < 100; i++) {
        if (condition()) return
        await new Promise((r) => setTimeout(r, 50))
      }
      throw Error('Sin respuesta de audio simulado ' + condition)
    }
    // Fake the player clock and source. No audio or external request is made.
    let paused = true,
      sourceURL = '',
      started = 0
    Object.defineProperties(cardAudio, {
      hasAttribute: { value: (key) => key === 'src' && !!sourceURL },
      removeAttribute: {
        value: (key) => {
          if (key === 'src') sourceURL = ''
        },
      },
      paused: { get: () => paused },
      src: {
        get: () => sourceURL,
        set: (value) => {
          sourceURL = value
          cardAudio.dispatchEvent(new Event('loadstart'))
        },
      },
      currentTime: {
        get: () => (paused ? 0 : (performance.now() - started) / 1000),
      },
      play: {
        value: async () => {
          paused = false
          started = performance.now()
        },
      },
      pause: {
        value: () => {
          if (!paused) {
            paused = true
            cardAudio.dispatchEvent(new Event('pause'))
          }
        },
      },
    })
    await call('prefs', { ...data.prefs, mute: false, offline: true })
    const id = await call('game', {
      titulo: 'Futura Ñ',
      info: {},
      nombre: 'Ruta',
    })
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
    assert(!libraryTheme(game(id), data.cards), 'Ausencia de archivo')
    const audioIds = new Map()
    await call('trialTracks')
    await refresh()
    for (const juego of [id, second, silkId])
      audioIds.set(juego, cards('cancion', juego)[0].id)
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
        cardAudio.src.endsWith('/' + audioIds.get(id)) &&
        cardAudio.currentTime > 0.25,
    )
    hover(second)
    hover(id)
    hover(second)
    await until(
      () =>
        cardAudio.src.endsWith('/' + audioIds.get(second)) &&
        cardAudio.currentTime > 0.25,
    )
    card(second).dispatchEvent(
      new PointerEvent('pointerout', { bubbles: true }),
    )
    await until(() => cardAudio.paused)
    assert(
      cardAudio.paused && !cardAudio.hasAttribute('src'),
      'Silencio al salir',
    )
    hover(silkId)
    await until(() => cardAudio.currentTime > 0.25)
    assert(
      getComputedStyle(card(silkId).querySelector('.thumb'), '::after')
        .backgroundColor === 'rgba(0, 0, 0, 0)',
      'Portada sin velo',
    )
    card(silkId).scrollIntoView({ block: 'center', behavior: 'instant' })
    await snap('hover')
    const position = cardAudio.currentTime,
      source = cardAudio.src
    let interruptions = 0
    const interrupted = () => interruptions++
    cardAudio.addEventListener('pause', interrupted)
    cardAudio.addEventListener('loadstart', interrupted)
    card(silkId).click()
    assert(
      !cardAudio.paused && page === 'game' && $('#themeStop'),
      'Clic conserva muestra',
    )
    await action('tab-diary')
    await until(() => cardAudio.currentTime > position + 0.35)
    assert(!interruptions && source === cardAudio.src, 'Continúa sin recarga')
    cardAudio.removeEventListener('pause', interrupted)
    cardAudio.removeEventListener('loadstart', interrupted)
    await snap('listening')
    $('#themeStop').click()
    assert(cardAudio.paused && !$('#themeStop'), 'Detener desde la ficha')
    go('library')
    await action('open', second)
    await until(
      () =>
        cardAudio.src.endsWith('/' + audioIds.get(second)) &&
        cardAudio.currentTime > 0.2,
    )
    assert(cardAudio.loop && $('#themeStop'), 'Muestra en biblioteca')
    go('album')
    assert(cardAudio.paused, 'Sale del recuerdo')
    await action('openPath', preferred(game(id)).id)
    await until(
      () =>
        cardAudio.src.endsWith('/' + audioIds.get(id)) &&
        cardAudio.currentTime > 0.2,
    )
    assert(cardAudio.loop, 'Tema de aventura desde recuerdos')
    go('home')
    card(id).click()
    await until(
      () =>
        cardAudio.src.endsWith('/' + audioIds.get(id)) &&
        cardAudio.currentTime > 0.2,
    )
    console.log('Continuidad de música y entrada rápida verificadas')
    go('home')
    highlight(card(id))
    hover(id)
    await until(() => cardAudio.currentTime > 0.38 && cardAudio.volume > 0.25)
    const here = cardAudio.currentTime
    interruptions = 0
    cardAudio.addEventListener('pause', interrupted)
    cardAudio.addEventListener('loadstart', interrupted)
    card(id).dispatchEvent(
      new PointerEvent('pointerout', {
        bubbles: true,
        relatedTarget: $('.rail'),
      }),
    )
    await new Promise((resolve) => setTimeout(resolve, 240))
    $('.homeScene .primary').click()
    await until(() => cardAudio.currentTime > here + 0.8)
    assert(
      page === 'game' &&
        gameId === id &&
        cardAudio.loop &&
        !interruptions &&
        cardAudio.volume > 0.25 &&
        $('#themeStop'),
      'La cabecera conserva la música',
    )
    cardAudio.removeEventListener('pause', interrupted)
    cardAudio.removeEventListener('loadstart', interrupted)
    await action('mute')
    assert(cardAudio.paused, 'Silenciar música de ficha')
    await action('mute')
    await until(
      () => cardAudio.currentTime > 0.2 && !cardAudio.paused && $('#themeStop'),
    )
    console.log('Cabecera sin cortes y reactivación de audio verificadas')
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
  assert(document.querySelector('[data-act=launchSetup]'), 'Configurar inicio')
  await action('playGame', 1)
  set('mode', 'steam')
  set('code', '1234')
  await send()
  assert(game(1).launch.code === '1234', 'Identificador guardado')
  await call('configureLaunch', { id: 1, mode: 'local', code: '' })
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
  await action('pr-account')
  assert(
    $('dialog [data-act="pr-login"]') && !$('dialog input[type=password]'),
    'Cuenta global en Steam',
  )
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
