let focusGame, journeyTimer, transitionSource
const mapTrail = []
function preferred(g) {
  const live = pathFor(active()?.aventura)
  return (
    (live?.juego === g.id ? live : null) ||
    pathFor(g.elegida) ||
    pathFor(
      data.sessions.find((s) => pathFor(s.aventura).juego === g.id)?.aventura,
    ) ||
    paths(g.id)[0]
  )
}
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)')
function motionMode() {
  return data.prefs.motion || (data.prefs.still ? 'reduced' : 'system')
}
function motionAllowed() {
  return (
    motionMode() === 'full' ||
    (motionMode() === 'system' && !systemMotion.matches)
  )
}
function feedback() {
  return (
    motionAllowed() && !document.hidden && (!active() || document.hasFocus())
  )
}
function animated() {
  return motionAllowed() && !active() && !document.hidden
}
function syncMotion() {
  document.body.classList.toggle('still', !motionAllowed())
  document.body.classList.toggle('resting', !!active() || !document.hasFocus())
  SavepointMotion.sync(animated(), document.hasFocus())
  if (!animated()) {
    cancelFlight()
    if (!$('#intro').hidden && (!motionAllowed() || active()))
      dismissIntro(true)
  }
}
for (const type of ['focus', 'blur', 'visibilitychange'])
  window.addEventListener(type, () => {
    if (data) syncMotion()
  })
systemMotion.addEventListener('change', () => {
  if (!data) return
  syncMotion()
  if (page === 'settings') draw()
})
function motionSettings() {
  const reason = active()
    ? 'Movimiento limitado mientras juegas. Se pausan los fondos y se conserva la respuesta breve de los controles si está activada.'
    : animated()
      ? 'Animaciones activadas en Savepoint.'
      : 'Movimiento reducido en Savepoint.'
  return (
    select(
      'motion',
      'Animaciones de Savepoint',
      [
        ['full', 'Activadas'],
        ['system', 'Seguir a Windows'],
        ['reduced', 'Reducir el movimiento'],
      ],
      motionMode(),
    ) +
    '<p>' +
    reason +
    ' Windows solicita ' +
    (systemMotion.matches ? 'movimiento reducido' : 'animaciones normales') +
    '.</p>'
  )
}
let transient = []
function cancelFlight() {
  for (const effect of transient) effect.cancel()
  transient = []
  $('#travel')?.remove()
  $('#previousView')?.remove()
  clearExpansion?.()
}
function fly(
  el,
  frames,
  duration,
  delay = 0,
  easing = 'cubic-bezier(.18,.8,.24,1)',
) {
  if (!el) return
  const animation = el.animate(frames, {
    duration,
    delay,
    fill: 'backwards',
    easing,
  })
  animation.finished
    .catch(() => {})
    .finally(() => {
      const index = transient.indexOf(animation)
      if (index >= 0) transient.splice(index, 1)
    })
  transient.push(animation)
  return animation
}
function coverSource(item, returning = false) {
  if (!animated() || !item) return null
  const hit = item.querySelector('.thumb')
  const image = hit?.querySelector('img.back')
  if (!image || (!image.naturalWidth && !returning) || image.hidden) return null
  const box = hit.getBoundingClientRect()
  if (
    !box.width ||
    box.right <= 0 ||
    box.left >= innerWidth ||
    box.bottom <= 0 ||
    box.top >= innerHeight
  )
    return null
  return { ...box.toJSON(), content: image.outerHTML }
}
let clearExpansion
// Keep only visible rows of the outgoing view. Never duplicate a playing media element.
function captureView() {
  const view = document.createElement('div')
  view.id = 'previousView'
  view.inert = true
  view.setAttribute('aria-hidden', 'true')
  for (const node of [$('#bar'), $('#content')]) {
    const rect = node.getBoundingClientRect()
    const block = document.createElement('div')
    block.className = node.id === 'bar' ? 'previousBar' : 'previousContent'
    Object.assign(block.style, {
      left: rect.left + 'px',
      top: rect.top + 'px',
      width: rect.width + 'px',
    })
    freezeRows(node, block, rect)
    view.append(block)
  }
  function freezeRows(node, block, rect) {
    for (const child of node.children) {
      const bounds = child.getBoundingClientRect()
      if (bounds.top > innerHeight) break
      if (bounds.bottom < 0) continue
      const group = child.matches('#results,.bookcase')
      const copy = child.cloneNode(!group)
      if (group) freezeRows(child, copy, bounds)
      Object.assign(copy.style, {
        position: 'absolute',
        margin: '0',
        left: bounds.left - rect.left + 'px',
        top: bounds.top - rect.top + 'px',
        width: bounds.width + 'px',
        height: bounds.height + 'px',
      })
      block.append(copy)
    }
  }
  for (const el of view.querySelectorAll('video,audio,.rbLight,iframe'))
    el.remove()
  for (const el of view.querySelectorAll('[id]')) {
    if (el.id === 'search') el.classList.add('previousSearch')
    el.removeAttribute('id')
  }
  for (const el of view.querySelectorAll('[data-act]'))
    el.removeAttribute('data-act')
  for (const el of view.querySelectorAll(
    '.tile[data-id="' + gameId + '"] .thumb',
  ))
    if (page !== 'game') el.style.visibility = 'hidden'
  const rail = $('#content .rail')
  return { view, x: rail?.scrollLeft || 0 }
}
function sceneFrame() {
  const hero = $('.scene')
  if (!hero) return null
  const box = hero.getBoundingClientRect()
  if (box.bottom < 90) return null
  const art = hero.cloneNode(false)
  const sky =
    hero.querySelector('.sky') || [...hero.querySelectorAll('.homeArt')].pop()
  if (!sky) return null
  const copy = sky.cloneNode(true)
  for (const image of copy.querySelectorAll('img')) {
    image.loading = 'eager'
    image.style.opacity = ''
  }
  copy.querySelector('.placeholder')?.remove()
  art.append(copy)
  return { box, art }
}
function expandScene(cover, scene, previous, reverse) {
  const { box, art } = scene
  const { view, x } = previous
  const layer = document.createElement('div')
  layer.id = 'travel'
  layer.inert = true
  layer.setAttribute('aria-hidden', 'true')
  const poster = document.createElement('div')
  poster.className = 'transitionPoster'
  poster.innerHTML = cover.content
  poster.querySelector('img').loading = 'eager'
  const rim = document.createElement('div')
  rim.className = 'transitionRim'
  layer.append(art, poster, rim)
  if (reverse) view.style.background = 'transparent'
  document.body.append(view, layer)
  const rail = view.querySelector('.rail')
  if (rail) rail.scrollLeft = x
  const anchorX = box.left + box.width * 0.59,
    anchorY = box.top + box.height * 0.33
  const cx = cover.left + cover.width / 2,
    cy = cover.top + cover.height * 0.41
  Object.assign(art.style, {
    left: box.left + 'px',
    top: box.top + 'px',
    width: box.width + 'px',
    height: box.height + 'px',
    transformOrigin: '59% 33%',
  })
  Object.assign(poster.style, {
    left: cover.left + 'px',
    top: cover.top + 'px',
    width: cover.width + 'px',
    height: cover.height + 'px',
    transformOrigin: '50% 41%',
  })
  view.style.transformOrigin = cx + 'px ' + cy + 'px'
  const smooth = (x) => {
    x = Math.max(0, Math.min(1, x))
    return x * x * (3 - 2 * x)
  }
  const mix = (a, b, f) => a + (b - a) * f
  const clips = [],
    images = [],
    posters = [],
    edges = []
  // Sample the timing of the supplied canvas once. Chromium interpolates the keyframes.
  const length = 655
  for (let i = 0; i <= 48; i++) {
    const t = (length * i) / 48
    const u = Math.max(0, Math.min(1, (t - 62) / 555))
    const f = 1 - (1 - u) ** 4 * (1 + 4 * u)
    const k = 1 - 0.044 * smooth(t / 82) * (1 - smooth((t - 75) / 115))
    const left = mix(cx - (cover.width * k) / 2, box.left, f)
    const top = mix(cover.top + (cover.height * (1 - k)) / 2, box.top, f)
    const w = mix(cover.width * k, box.width, f),
      h = mix(cover.height * k, box.height, f)
    const radius = 10 * (1 - f) + 12 * Math.sin(Math.PI * f)
    const inset = [top, innerWidth - left - w, innerHeight - top - h, left]
      .map((n) => n.toFixed(2) + 'px')
      .join(' ')
    clips.push({ clipPath: 'inset(' + inset + ' round ' + radius + 'px)' })
    const transform = (dx, dy, s) =>
      'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')'
    images.push({
      transform: transform(
        (cx - anchorX) * (1 - f),
        (cy - anchorY) * (1 - f),
        1 + 0.38 * (1 - f),
      ),
    })
    posters.push({
      transform: transform(
        (anchorX - cx) * f,
        (anchorY - cy) * f,
        k * (1 + f * 0.39),
      ),
      opacity: 1 - smooth((t - 76) / 195),
    })
    edges.push({
      inset,
      borderRadius: radius + 'px',
      opacity: 1 - smooth((t - 60) / 125),
    })
  }
  const rate = reverse ? 1.34 : 1
  const track = (
    el,
    frames,
    start = 0,
    duration = length,
    easing = 'linear',
  ) => {
    if (!el) return
    const a = fly(
      el,
      frames,
      duration / rate,
      (reverse ? length - start - duration : start) / rate,
      easing,
    )
    a.effect.updateTiming({
      direction: reverse ? 'reverse' : 'normal',
      fill: 'both',
    })
    return a
  }
  const end = track(layer, clips)
  const solid = poster.firstElementChild.cloneNode(true)
  poster.append(solid)
  track(solid, [{ opacity: 1 }, { opacity: 0 }], 64, 90)
  track(art, images)
  track(poster, posters)
  track(rim, edges)
  const retreat = [
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'translateY(16px) scale(.971)' },
  ]
  const shelf = reverse ? $('main') : view
  const detail = reverse ? view : $('main')
  const local = []
  const run = (el, ...args) => {
    const a = track(el, ...args)
    if (a) local.push(a)
  }
  run(shelf, retreat, 115, 229, 'ease-in-out')
  if (reverse) run(view, [{ opacity: 0 }, { opacity: 1 }], 254, 68)
  const enter = (selector, delay, y) =>
    run(
      detail.querySelector(selector),
      [
        { opacity: 0, translate: '0 ' + y + 'px' },
        { opacity: 1, translate: '0 0' },
      ],
      delay,
      290,
      'cubic-bezier(.22,.72,.26,1)',
    )
  enter(reverse ? '.previousBar' : '#bar', 285, 6)
  enter('.scene section', 288, 18)
  enter('.tabs', 305, 19)
  enter('.tabBody', 354, 25)
  run(detail.querySelector('.scene'), [{ opacity: 0 }, { opacity: 1 }], 290, 60)
  track(layer, [{ opacity: 1 }, { opacity: 0 }], 315, 120)
  const cleanup = () => {
    if (clearExpansion !== cleanup) return
    clearExpansion = null
    layer.remove()
    view.remove()
    for (const a of local) a.cancel()
  }
  clearExpansion = cleanup
  end.onfinish = end.oncancel = cleanup
}
function revealMenu(kind, prior) {
  cancelFlight()
  alignRail(prior)
  const source = transitionSource
  transitionSource = null
  if (!feedback()) return
  if (!animated()) {
    fly($('#content'), [{ opacity: 0.85 }, { opacity: 1 }], 125)
    return
  }
  SavepointMotion.navigation(kind)
  const rise = [
    { opacity: 0, transform: 'translateY(10px)' },
    { opacity: 1, transform: 'none' },
  ]
  if (kind === 'game' || kind === 'homeDetail') {
    const home = kind === 'homeDetail'
    const hero = $('.scene')
    const scene = source && sceneFrame()
    if (scene && source.previous) {
      expandScene(source, scene, source.previous, false)
      return
    }
    if (!home) {
      fly(
        hero,
        [
          {
            clipPath: source
              ? 'polygon(65% 0,100% 0,100% 100%,36% 100%)'
              : 'polygon(0 0,97% 0,94% 100%,0 100%)',
          },
          { clipPath: 'polygon(0 0,100% 0,100% 100%,0 100%)' },
        ],
        source ? 440 : 185,
      )
      fly(hero.querySelector('section'), rise, 240, source ? 170 : 0)
    } else {
      fly(hero.querySelector('.pathName'), rise, 205, 40)
    }
    fly($('.tabs'), rise, 210, home ? 55 : 85)
    fly($('.tabBody'), rise, 275, home ? 105 : 180)
  } else if (kind === 'tab') {
    return
  } else if (kind === 'return') {
    if (source?.cover && source.scene)
      expandScene(source.cover, source.scene, source.previous, true)
    else fly($('#content'), [{ opacity: 0.6 }, { opacity: 1 }], 150)
  } else {
    fly($('#content'), rise, 220)
    fly($('#content .grid:not(.filmGrid), #content .vSteps'), rise, 230, 40)
  }
}
function burst(parent, x, y) {
  if (!animated()) return
  const petals = document.createElement('div')
  petals.className = 'petals'
  petals.setAttribute('aria-hidden', 'true')
  parent.append(petals)
  for (let i = 0; i < 24; i++) {
    const star = document.createElement('i')
    petals.append(star)
    const theta = i * 2.39996
    const radius = 60 + Math.random() * 240
    const dx = Math.cos(theta) * radius,
      dy = Math.sin(theta) * radius * 0.62
    star.style.left = x + 'px'
    star.style.top = y + 'px'
    star.animate(
      [
        { transform: 'translate(0,0) scale(.3)', opacity: 0 },
        { opacity: 0.94, offset: 0.12 },
        {
          transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.2)',
          opacity: 0,
        },
      ],
      {
        duration: 550 + Math.random() * 460,
        fill: 'both',
        easing: 'cubic-bezier(.14,.62,.34,1)',
      },
    )
  }
  setTimeout(() => petals.remove(), 1100)
}
function chooseJourney() {
  const g = game(gameId)
  const list = paths(gameId)
  const rows = list
    .map((a) => {
      const pic = memories(a.id).find((m) => m.imagen)
      const info = a.info
      const image = pic
        ? photo('memory', pic.id, 'journeyImage')
        : g.fondo
          ? photo('backdrop', g.id, 'journeyImage')
          : '<img class="journeyImage" alt="" src="assets/odyssey.png">'
      const last = sessions(a.id)[0]
      return `<article class="journeyCard ${a.id === pathId ? 'here' : ''}">
    <button class="journeyOpen" type="button" data-act="chooseAdventure" data-id="${a.id}">${image}
    <span><small>${last ? when(last.inicio) : 'NUEVA AVENTURA'}${a.id === pathId ? ' · ACTUAL' : ''}</small>
    <strong>${esc(a.nombre)}</strong><span>${esc([info.personaje, info.clase, info.estado].filter(Boolean).join(' · '))}</span>
    <time>${duration(pathTime(a.id))} · ${memories(a.id).length} recuerdos</time></span>${icon('chevron-right')}</button>
    ${btn('pinJourney', g.elegida === a.id ? 'Quitar como predeterminada' : 'Fijar para el registro automático', 'pin', a.id, g.elegida === a.id ? 'on' : 'link')}
    </article>`
    })
    .join('')
  modal(
    'Mis aventuras',
    `<p>${esc(g.titulo)} · Selecciona la que quieras abrir. El alfiler indica dónde se guardará la próxima sesión automática.</p><div class="journeyChoices">${rows}</div>${btn('addPath', 'Otra aventura', 'plus', g.id)}<p>Sin una aventura fijada se retoma la última jugada. Cambiar la selección no altera una sesión en curso.</p>`,
  )
}
function influenceMap() {
  const edges = cards('vinculo').filter(
    (e) => game(e.juego) && game(e.datos.destino),
  )
  if (!data.games.length)
    return empty(
      'Tu mapa empieza en la biblioteca',
      'Añade dos juegos para contar cómo te llevó uno al otro.',
    )
  const center = game(focusGame) || game(edges[0]?.juego) || data.games[0]
  focusGame = center.id
  const left = edges.filter((x) => +x.datos.destino === center.id)
  const right = edges.filter((x) => x.juego === center.id)
  const levels = Math.max(2, left.length, right.length)
  const height = levels * 118 + 60
  function side(set, from) {
    const links = [],
      nodes = []
    set.forEach((e, i) => {
      const g = game(from ? e.juego : e.datos.destino)
      const y = height / 2 + (i - (set.length - 1) / 2) * 118
      const d = from
        ? `M280 ${y} C380 ${y},360 ${height / 2},442 ${height / 2}`
        : `M558 ${height / 2} C640 ${height / 2},620 ${y},720 ${y}`
      links.push(`<path pathLength="1" d="${d}" marker-end="url(#pointer)"/>`)
      nodes.push(
        `<div class="branch">${btn('focusMap', g.titulo, '', g.id, 'jump')}${btn('card', e.datos.nombre, 'pencil', e.id, 'reason')}</div>`,
      )
    })
    return {
      links: links.join(''),
      nodes:
        nodes.join('') ||
        '<span class="vacant">' +
          (from ? 'Sin influencias registradas' : 'Sin destinos registrados') +
          '</span>',
    }
  }
  const before = side(left, true),
    after = side(right, false)
  return `<div class="row heading">${mapTrail.length ? btn('mapBack', 'Volver', 'arrow-left') : ''}<select aria-label="Centrar mapa en" id="mapCenter">${options(
    data.games.map((g) => [g.id, g.titulo]),
    center.id,
  )}</select>${btn('new-vinculo', edges.length ? 'Añadir influencia' : '¿Qué juego te llevó hasta aquí?', 'plus', center.id, 'primary')}</div>
 <div class="atlas"><div class="directions"><small>ME TRAJO AQUÍ</small><small>ME LLEVÓ A</small></div>
 <div class="mapField">
 <svg viewBox="0 0 1000 ${height}" width="100%" height="${height}" preserveAspectRatio="none" aria-hidden="true">
 <defs><marker id="pointer" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><polygon points="0,0 10,5 0,10" fill="#99ffe6"/></marker></defs>
 ${before.links}${after.links}</svg>
 <div class="branches">${before.nodes}</div>
 <button class="nucleus" type="button" title="Abrir juego" data-act="open" data-id="${center.id}">${center.imagen ? photo('game', center.id) : monogram()}<strong>${esc(center.titulo)}</strong></button>
 <div class="branches">${after.nodes}</div></div>
 <p>Selecciona un título para recorrer sus vínculos o el motivo para editarlo.</p></div>
 ${edges.length ? '<details class="linksList"><summary>Lista de influencias</summary>' + cardGrid(edges) + '</details>' : ''}
 ${heading('Mi vida jugando')}${album(data.memories)}`
}
function writeLetter(adv) {
  const a = pathFor(adv)
  const suggestions = memories(adv).filter((m) => m.imagen)
  const date = new Date()
  date.setFullYear(date.getFullYear() + 1)
  modal(
    'Carta a mi yo del futuro',
    `<p>${esc(game(a.juego).titulo)} · ${esc(a.nombre)}</p>` +
      area('carta', '¿Qué quieres recordar cuando vuelvas aquí?') +
      input(
        'fecha',
        'Abrir a partir de',
        local(+date).slice(0, 16),
        'type="datetime-local" required',
      ) +
      (suggestions.length
        ? select('recuerdo', 'Incluir una copia de una foto', [
            ['', 'Solo la carta'],
            ...suggestions.map((m) => [
              m.id,
              when(m.fecha) +
                ' · ' +
                local(m.fecha).slice(11, 16) +
                ' ' +
                m.nota.slice(0, 42),
            ]),
          ]) + '<div id="letterPhoto"></div>'
        : '') +
      '<p>La carta quedará oculta en Savepoint hasta esa fecha. Se guarda en tu biblioteca local sin cifrar. La copia de la foto se conserva aunque borres el recuerdo original.</p>',
    async (f) => {
      await call('seal', {
        aventura: adv,
        fecha: +new Date(f.fecha),
        carta: f.carta,
        recuerdo: +f.recuerdo || null,
      })
      notify('Cápsula guardada en Recuerdos')
    },
  )
  $('form textarea').required = true
  $('footer button[type=submit]').textContent = 'Sellar cápsula'
  const picker = $('#letterPhoto') && $('form select')
  if (picker)
    picker.onchange = () =>
      ($('#letterPhoto').innerHTML = picker.value
        ? photo('memory', +picker.value, 'full')
        : '')
}
function capsuleShelf(dueOnly = false) {
  const rows = data.capsules.filter(
    (c) => !dueOnly || (!c.abierta && c.fecha <= Date.now()),
  )
  if (!rows.length) return ''
  return (
    heading(dueOnly ? 'Tienes correo del pasado' : 'Cápsulas del tiempo') +
    grid(rows, (c) => {
      const a = pathFor(c.aventura),
        g = game(a.juego),
        due = c.fecha <= Date.now() || c.abierta
      return `<article class="capsuleItem ${due ? 'ripe' : ''}">${icon(c.abierta ? 'mail-open' : due ? 'mail' : 'hourglass')}<small>${c.abierta ? 'ABIERTA' : due ? 'LISTA PARA ABRIR' : 'SELLADA'}</small><h3>${esc(g.titulo)}</h3><div>${esc(a.nombre)}</div><p>${when(c.fecha)} · ${local(c.fecha).slice(11, 16)}</p>${due ? btn('reveal', c.abierta ? 'Volver a leer' : 'Abrir carta', 'mail-open', c.id, 'primary') : btn('openPath', 'Ver aventura', 'chevron-right', a.id, 'link')}</article>`
    })
  )
}
async function openLetter(id) {
  const first = !by(data.capsules, id)?.abierta
  const letter = await call('reveal', { id })
  await refresh()
  const a = pathFor(letter.aventura)
  modal(
    'Desde el pasado',
    `<article class="letter${first ? ' unfold' : ''}"><small>${when(letter.creada)} · ${esc(game(a.juego).titulo)}</small><h2>${esc(a.nombre)}</h2>${letter.foto ? `<img class="full" src="${letter.foto}" alt="Foto de la cápsula">` : ''}<p>${esc(letter.carta)}</p>${monogram()}</article>`,
  )
  tone('save')
  const box = $('.letter')
  burst(box, box.clientWidth / 2, 80)
}
function planCapsule() {
  clearTimeout(journeyTimer)
  const next = data.capsules.find((c) => !c.abierta && c.fecha > Date.now())
  if (!next) return
  journeyTimer = setTimeout(
    () => {
      if (Date.now() >= next.fecha) {
        if (page === 'home' || page === 'album') draw()
        notify('Tienes una carta del pasado en Recuerdos')
      }
      planCapsule()
    },
    Math.min(2147483000, Math.max(10, next.fecha - Date.now() + 30)),
  )
}

let historyMap = false,
  storyGame = 0,
  storyType = '',
  storyLimit = 60,
  castGame = 0
function gamePicker(id, selected) {
  return (
    '<select aria-label="Filtrar por juego" id="' +
    id +
    '">' +
    options(
      [
        [0, 'Todos los juegos'],
        ...data.games
          .map((g) => [g.id, g.titulo])
          .sort((a, b) => a[1].localeCompare(b[1])),
      ],
      selected,
    ) +
    '</select>'
  )
}
function storyView() {
  const switcher = btn(
    'showMap',
    historyMap ? 'Cronología' : 'Influencias',
    historyMap ? 'arrow-left' : 'network',
  )
  if (historyMap) return heading('Influencias', switcher) + influenceMap()
  const labels = {
    session: 'Sesiones',
    memory: 'Recuerdos',
    medal: 'Logros',
    letter: 'Cartas',
  }
  const toolbar = heading(
    'Cronología',
    '<div class="actions">' +
      gamePicker('storyGame', storyGame) +
      '<select id="storyType" aria-label="Filtrar por tipo">' +
      options(
        [['', 'Toda la actividad'], ...Object.entries(labels)],
        storyType,
      ) +
      '</select>' +
      switcher +
      '</div>',
  )
  const events = []
  const games = new Map(data.games.map((g) => [g.id, g]))
  const adventures = new Map(data.paths.map((a) => [a.id, a]))
  const consumed = new Map()
  function add(kind, row, date, title, action) {
    const a = adventures.get(row.aventura || row.adventure),
      g = games.get(row.juego || a?.juego)
    if (
      !g ||
      !date ||
      (storyGame && g.id !== storyGame) ||
      (storyType && kind !== storyType)
    )
      return
    // Sessions, memories and medals already arrive ordered by descending timestamp.
    if (kind !== 'letter' && (consumed.get(kind) || 0) > storyLimit) return
    consumed.set(kind, (consumed.get(kind) || 0) + 1)
    events.push({ kind, row, date, title, action, a, g })
  }
  for (const s of data.events || data.sessions)
    add(
      'session',
      s,
      s.inicio,
      s.fin ? 'Partida de ' + duration(s.fin - s.inicio) : 'Jugando ahora',
      'openPath',
    )
  for (const m of data.memories)
    add(
      'memory',
      m,
      m.fecha,
      m.nota || 'Captura guardada',
      m.imagen ? 'zoom' : 'editNote',
    )
  if (!data.prefs.quiet)
    for (const m of data.medals)
      if (m.done) add('medal', m, m.at, 'Logro · ' + m.name, 'gallery')
  for (const c of data.capsules)
    if (c.abierta) add('letter', c, c.abierta, 'Carta del pasado', 'reveal')
  if (!events.length)
    return (
      toolbar +
      empty(
        'Sin actividad para mostrar',
        'Aquí verás tus sesiones, recuerdos, logros con fecha y cartas abiertas.',
      )
    )
  events.sort((a, b) => b.date - a.date)
  let last = '',
    html = ''
  const fmt = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  for (const { kind, row, date, title, action, a, g } of events.slice(
    0,
    storyLimit,
  )) {
    const day = fmt.format(date)
    if (day !== last) {
      last = day
      html += '<h3>' + esc(day) + '</h3>'
    }
    const id = kind === 'medal' ? g.id : kind === 'session' ? a.id : row.id
    const image =
      kind === 'memory' && row.imagen ? photo('memory', row.id) : coverArt(g)
    html +=
      '<button class="storyEvent" data-act="' +
      action +
      '" data-id="' +
      id +
      '"><time>' +
      local(date).slice(11, 16) +
      '</time><span class="storyImage">' +
      image +
      '</span><span><b>' +
      esc(g.titulo) +
      '</b><small>' +
      esc(a?.nombre || labels[kind]) +
      '</small><span>' +
      esc(title) +
      '</span></span>' +
      icon('chevron-right') +
      '</button>'
  }
  return (
    toolbar +
    '<section class="storyLine">' +
    html +
    (events.length > storyLimit
      ? btn('moreStory', 'Ver anteriores', 'chevron-right')
      : '') +
    '</section>'
  )
}
function characterView() {
  if (!data.games.length)
    return empty(
      'Tu primer personaje',
      'Añade un juego a tu biblioteca para empezar.',
    )
  if (!game(castGame)) castGame = 0
  const toolbar = heading(
    'Personajes y partidas',
    '<div class="actions">' +
      gamePicker('castGame', castGame) +
      btn(
        'new-personaje',
        'Añadir personaje',
        'plus',
        castGame || '',
        'primary',
      ) +
      '</div>',
  )
  const players = data.paths.filter(
    (a) =>
      (!castGame || castGame === a.juego) &&
      (a.info.personaje || a.info.clase || a.info.build),
  )
  const cast = cards('personaje', castGame).sort(
    (a, b) => Number(!!b.datos.destacado) - Number(!!a.datos.destacado),
  )
  const render = (a, player) => {
    const g = game(a.juego),
      d = player ? a.info : a.datos
    const image = player ? memories(a.id).find((m) => m.imagen) : null
    const art =
      player && image
        ? photo('memory', image.id)
        : a.imagen
          ? photo('card', a.id)
          : coverArt(g)
    const name = player ? d.personaje || a.nombre : d.nombre
    const detail = player
      ? [d.clase, d.estado, d.dificultad]
      : [d.rol, d.origen]
    const build = player ? d.build : d.equipo
    const note = player ? d.volver || d.detalles : d.comentario
    return (
      '<article class="castEntry"><div class="castArt">' +
      art +
      '</div><div class="pad"><small>' +
      esc(g.titulo) +
      (player ? ' · ' + esc(a.nombre) : d.destacado ? ' ★' : '') +
      '</small><h3>' +
      esc(name) +
      '</h3><div class="muted">' +
      esc(detail.filter(Boolean).join(' · ')) +
      '</div>' +
      (build ? '<p><b>Equipo</b> · ' + esc(build) + '</p>' : '') +
      (note ? '<p>' + esc(note) + '</p>' : '') +
      (d.decision
        ? '<details><summary>Decisiones</summary><p>' +
          esc(d.decision) +
          '</p></details>'
        : '') +
      '<div class="actions">' +
      (player
        ? btn('openPath', 'Abrir partida', 'gamepad-2', a.id)
        : btn('open', 'Ver juego', 'gamepad-2', g.id)) +
      btn(player ? 'editPath' : 'card', 'Editar', 'pencil', a.id) +
      '</div></div></article>'
    )
  }
  return (
    toolbar +
    '<div class="castGroups"><section>' +
    heading(
      'Mis protagonistas',
      btn('choosePlayer', 'Elegir partida', 'gamepad-2'),
    ) +
    (players.length
      ? grid(players, (a) => render(a, true), 'castGrid')
      : empty(
          '¿Con quién juegas?',
          'Edita una aventura y guarda su personaje, clase o equipo para tenerlos aquí.',
        )) +
    '</section><section>' +
    heading('Personajes que recuerdo') +
    (cast.length
      ? grid(cast, (c) => render(c, false), 'castGrid')
      : empty(
          'Guarda a alguien que te marcó',
          'Añade su retrato, su papel en la historia y las decisiones que compartiste.',
        )) +
    '</section></div>'
  )
}
