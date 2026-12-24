;(async () => {
  await ready
  const check = (ok, message) => {
    if (!ok) throw Error(message)
  }
  check(data.games.length === 1000, 'biblioteca')
  const bytes = (x) => new TextEncoder().encode(JSON.stringify(x)).length
  check(
    !data.medals.length &&
      !data.moments.clips.length &&
      data.sessions.length === 1000,
    'Resumen inicial',
  )
  check(
    game(2).sessionCount === 121 && game(2).progress.won === 5,
    'Agrupación inicial',
  )
  let revision = data.revision
  async function measure(label, params) {
    const t = performance.now()
    const { data: state, error } = await bridge.call('state', {
      revision,
      ...params,
    })
    if (error) throw Error(error)
    console.log(
      label,
      Math.round(performance.now() - t),
      'ms',
      bytes(state),
      'bytes',
    )
    revision = state.revision
    return state
  }
  const opened = await measure('Abrir juego', { id: 2, view: 'game' })
  check(
    opened.sessions.changes.length === 0 &&
      opened.medals.changes.length === 20 &&
      opened.medals.changes.every((m) => m.juego === 2) &&
      opened.moments.clips.changes.length === 40 &&
      opened.moments.clips.changes.every((c) => c.juego === 2),
    'Datos ajenos al abrir juego',
  )
  check(await call('trialProgress', 6), 'Desbloqueo de prueba')
  const update = await measure('Desbloqueo', { id: 2, view: 'game' })
  check(
    update.steam.order === null &&
      update.games.order === null &&
      update.games.changes.length === 1 &&
      update.games.changes[0].progress.won === 6 &&
      update.medals.changes.length === 1 &&
      !update.sessions.changes.length &&
      !update.moments.clips,
    'Solo cambia el logro obtenido y su resumen',
  )
  const second = await measure('Cambiar juego', { id: 3, view: 'game' })
  check(
    second.moments.clips.changes.length === 40 &&
      second.moments.clips.changes.every((c) => c.juego === 3) &&
      second.medals.changes.every((m) => m.juego === 3),
    'Aislamiento de fichas',
  )
  await refresh()
  await action('open', 2)
  await action('tab-times')
  check(
    sessionWindow.rows.length === 50 && sessionWindow.more,
    'Primera página de sesiones',
  )
  await action('nextSessions', 50)
  await action('nextSessions', 100)
  check(
    sessionWindow.rows.length === 121 &&
      !sessionWindow.more &&
      new Set(sessionWindow.rows.map((s) => s.id)).size === 121,
    'Páginas de sesiones sin duplicados',
  )
  await action('home')
  check(!data.moments.clips.length, 'Liberar clips al salir')
  const tick = () =>
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  for (let i = 0; i < 3; i++) {
    const a = performance.now()
    const delta = await bridge.call('state', {
      revision: data.revision,
      view: data.view,
      summary: true,
    })
    console.log(
      'IPC y consulta sin cambios',
      Math.round(performance.now() - a),
      JSON.stringify(delta.data).length,
    )
    console.log(
      'delta',
      delta.data.sessions?.changes?.length,
      delta.data.medals?.changes?.length,
      !!delta.data.moments,
      data.revision,
      delta.data.revision,
    )
    check(
      !delta.data.sessions.changes.length &&
        !delta.data.medals.changes.length &&
        !delta.data.moments.clips,
      'Cambios ajenos',
    )
    await refresh()
    const b = performance.now()
    await action('library')
    console.log('Preparar DOM', Math.round(performance.now() - b))
    await tick()
    const tiles = document.querySelectorAll('.bookcase .tile').length
    console.log(
      'Biblioteca hasta segundo frame',
      Math.round(performance.now() - b),
      'tarjetas',
      tiles,
      'nodos',
      document.querySelectorAll('*').length,
      'heap',
      performance.memory.usedJSHeapSize,
    )
    check(tiles > 0 && tiles <= 60, 'Ventana')
    const next = $('[data-act=libraryPage]')
    await action('libraryPage', Number(next.dataset.id))
    check(document.activeElement.closest('.bookcase'), 'foco')
    await action('history')
    await tick()
    console.log('Cronología', document.querySelectorAll('.storyEvent').length)
  }
  await action('awards')
  check(
    data.hall.achieved === 5001 && data.archive.count === 20980,
    'Totales completos',
  )
  check(
    data.medals.length <= 12 && data.archive.rows.length === 40,
    'Paginación global',
  )
  await action('pr-more')
  check(
    new Set(data.archive.rows.map((r) => r.id)).size === 80,
    'Segunda página global',
  )
  await refresh()
  check(
    data.archive.rows.length === 80,
    'Conservar la página tras una actualización',
  )
  await action('pr-state-1')
  await tick()
  check(
    data.archive.count === 5001 && data.archive.rows.every((m) => m.done),
    'Filtro global',
  )
  for (const id of [2, 1]) {
    const start = performance.now()
    const rows = await call('medalDetails', { id })
    check(rows.length > 0 && rows.every((m) => m.juego === id), 'Detalle ajeno')
    console.log(
      'Ficha',
      id,
      Math.round(performance.now() - start),
      'ms',
      new TextEncoder().encode(JSON.stringify(rows)).length,
      'bytes',
    )
  }
  await openGame(1, paths(1)[0].id)
  await tick()
  await action('moreGame')
  check(
    $('#contextPanel [data-act=gameContent]'),
    'Acceso a DLC desde la ficha',
  )
  closeContext()
  await action('gameContent', 1)
  check(
    document.querySelectorAll('.dlcRow').length === 40,
    'DLC disponibles sin conexión',
  )
  $('.dlcPanel [data-more]').click()
  check(document.querySelectorAll('.dlcRow').length === 45, 'Paginación DLC')
  const searchDlc = $('.dlcPanel input')
  searchDlc.value = 'Contenido 42'
  searchDlc.dispatchEvent(new Event('input'))
  check(
    document.querySelectorAll('.dlcRow').length === 1,
    'Filtro de contenidos',
  )
  $('.dlcRow button').click()
  for (let n = 0; n < 40 && !$('.dlcRow [aria-pressed=true]'); n++) await tick()
  check($('.dlcRow [aria-pressed=true]'), 'DLC marcado')
  $('dialog').close()
  await action('gameContent', 1)
  check($('.dlcPanel [aria-pressed=true]'), 'DLC conservado')
  await bridge.call('snapshot', 'dlc')
  $('dialog').close()
  console.log('DLC · filtro, marca y reapertura verificados')
  await action('gallery', 1)
  await tick()
  check(trophies(1).length === 1000, 'catálogo')
  check(document.querySelectorAll('.releaseGroup').length === 6, 'grupos')
  check(
    $('.contentBreakdown').textContent.includes('970 de 1000 clasificados'),
    'Cobertura por contenido',
  )
  await action('pr-content-0')
  check(
    document.querySelectorAll('.releaseGroup .vItem').length === 40,
    'Solo juego base',
  )
  await action('pr-state-1')
  check(
    document.querySelectorAll('.releaseGroup .vItem').length === 1,
    'Contenido y estado combinados',
  )
  await action('pr-reset')
  await action('pr-content-5')
  check(
    document.querySelectorAll('.releaseGroup').length === 1 &&
      $('.releaseGroup summary').textContent.includes('30'),
    'Sin clasificar',
  )
  $('.contentBreakdown details').open = true
  $('.contentBreakdown').scrollIntoView()
  await bridge.call('snapshot', 'achievementContent')
  await action('pr-reset')
  for (let i = 0; i < 26; i++) {
    const next = $('[data-act=pr-nextGroup]')
    if (!next) break
    await action('pr-nextGroup', Number(next.dataset.id))
  }
  check(
    document.querySelectorAll('.releaseGroup .vItem').length === 1000,
    'acceso al último logro',
  )
  console.log('Grupos y paginación verificados')
  go('choose')
  await action('todayNew')
  for (let n = 0; n < 40 && !$('.todayNext'); n++) await tick()
  check(
    $('.todayNext')?.textContent.includes('Valoraste bien una sesión'),
    'Motivo personal en Jugar hoy',
  )
  check($('.todayPick h2')?.textContent === 'Cumbres', 'Primera recomendación')
  await discoverAction('next')
  check(
    $('.todayPick h2')?.textContent === 'Faros',
    'Alternar estudios sin cambiar la primera propuesta',
  )
  await discoverAction('next')
  check($('.todayPick h2')?.textContent === 'Islas', 'No perder propuestas')
  await discoverAction('open', 8200002)
  check(
    $('.dsInsight')?.textContent.includes('Valoraste bien una sesión'),
    'Motivo en la ficha',
  )
  $('dialog').close()
  console.log('Diario y variedad de propuestas verificados')
  data.prefs.offline = false
  searchModal()
  await searchNow('Книга')
  check(
    document.querySelectorAll('.hit').length === 16,
    'resultados de la primera página',
  )
  $('#catalogResults button:not(.hit)').click()
  check($('.hit').dataset.id === '16', 'acceso al resultado 17')
  const selectType = $('#catalogResults select')
  selectType.value = 'DLC'
  selectType.dispatchEvent(new Event('change'))
  check($('.hit').dataset.id === '19', 'filtro por tipo')
  check($('dialog').textContent.includes('alta manual'), 'Cobertura visible')
  await action('manual')
  const form = $('form')
  form.elements.titulo.value = 'Producto sin proveedor'
  form.elements.tienda.value = 'Consola independiente'
  form.elements.horas.value = '4'
  form.requestSubmit()
  for (
    let i = 0;
    i < 100 && !data.games.some((g) => g.titulo === 'Producto sin proveedor');
    i++
  )
    await new Promise((r) => setTimeout(r, 25))
  const manual = data.games.find((g) => g.titulo === 'Producto sin proveedor')
  check(
    manual?.info.tienda === 'Consola independiente' && !manual.info.appid,
    'Alta manual',
  )
  const hour = 3600000
  check(gameTime(manual) === 4 * hour, 'Tiempo manual')
  const estimate = (minutes) =>
    gameTime({
      ...manual,
      diaryMs: hour,
      info: { ...manual.info, steamMinutes: minutes },
    })
  check(
    estimate(120) === 5 * hour && estimate(360) === 6 * hour,
    'Solapamiento agregado',
  )
  const sorted = [...data.games].sort((a, b) => gameTime(b) - gameTime(a))
  check(sorted[0] === manual, 'Orden de tiempo')
  for (const g of data.games.slice(0, 10)) {
    const paths = new Set(
      data.paths.filter((p) => p.juego === g.id).map((p) => p.id),
    )
    const expected = data.sessions
      .filter((s) => paths.has(s.aventura) && s.fin != null)
      .reduce((sum, s) => sum + s.fin - s.inicio, 0)
    check(g.diaryMs === expected, 'Diario agrupado')
  }
  console.log('Alta manual, orden y tiempo estimado verificados')
  console.log('Búsqueda, homónimos y filtros verificados')
})()
