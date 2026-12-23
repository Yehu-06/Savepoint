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
  $('#leavingRail')?.remove()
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
function coverSource(item) {
  if (!animated() || !item) return null
  const hit = item.querySelector('.thumb')
  const image = hit?.querySelector('img.back')
  if (!image?.naturalWidth || image.hidden) return null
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
function travel(source, dest, reverse) {
  if (!source?.width || !dest?.width) return
  const layer = document.createElement('div')
  layer.id = 'travel'
  layer.setAttribute('aria-hidden', 'true')
  const cover = reverse ? dest : source
  const hero = reverse ? source : dest
  const size = Math.min(
    (hero.width * 0.87) / cover.width,
    (hero.height * 0.69) / cover.height,
  )
  const dx = hero.left + hero.width * 0.5 - cover.left - cover.width * 0.5
  const dy = hero.top + hero.height * 0.56 - cover.top - cover.height * 0.5
  const dir = dx < 0 ? -1 : 1
  Object.assign(layer.style, {
    top: cover.top + 'px',
    left: cover.left + 'px',
    width: cover.width + 'px',
    height: cover.height + 'px',
  })
  // Both arcs share the same ellipse. The far half passes behind the cover.
  const orbit = (side, path) =>
    '<svg class="flightArc ' +
    side +
    '" viewBox="0 0 200 300"><path pathLength="1" d="' +
    path +
    '"/></svg>'
  layer.innerHTML =
    orbit('far', 'M-44 226 C-94 146 196 -4 244 74') +
    '<div class="flightCover">' +
    source.content +
    '<i></i></div>' +
    orbit('near', 'M244 74 C294 154 4 304 -44 226') +
    sign('memory')
  if (reverse) layer.querySelector('b')?.remove()
  const image = layer.querySelector('img')
  if (image) image.loading = 'eager'
  document.body.append(layer)
  const pose = (x, y, s, tilt, roll) =>
    'perspective(1100px) translate3d(' +
    x +
    'px,' +
    y +
    'px,0) rotateY(' +
    tilt * dir +
    'deg) rotateZ(' +
    roll * dir +
    'deg) scale(' +
    s +
    ')'
  const start = {
    opacity: 1,
    transform: pose(0, 0, 1, 0, 0),
    easing: 'ease-in',
  }
  const finish = { opacity: 0, transform: pose(dx, dy, size * 1.09, 0, 0) }
  const middle = {
    opacity: 1,
    transform: pose(dx * 0.56, dy * 0.56 - 28, (1 + size) * 0.51, -17, -4),
  }
  const frames = reverse
    ? [finish, middle, start]
    : [
        start,
        {
          offset: 0.14,
          opacity: 1,
          transform: pose(dx * 0.055, dy * 0.055 - 12, 1.075, -7, -2),
        },
        { ...middle, offset: 0.36, easing: 'cubic-bezier(.27,.58,.47,1)' },
        { offset: 0.68, opacity: 1, transform: pose(dx, dy, size, 0, 0) },
        finish,
      ]
  const flight = fly(
    layer,
    frames,
    reverse ? 295 : 650,
    0,
    reverse ? 'ease-out' : 'linear',
  )
  if (!reverse) {
    fly(
      layer.querySelector('i'),
      [{ translate: '-110% 0' }, { translate: '110% 0' }],
      440,
      80,
      'ease-in-out',
    )
    for (const [index, path] of [
      ...layer.querySelectorAll('path[pathLength]'),
    ].entries()) {
      fly(
        path,
        [
          { strokeDashoffset: '1', opacity: 0 },
          { opacity: 1, offset: 0.23 },
          { strokeDashoffset: '0', opacity: 1, offset: 0.72 },
          { strokeDashoffset: '-.16', opacity: 0 },
        ],
        360,
        95 + index * 138,
        'ease-in-out',
      )
    }
    fly(
      layer.querySelector('.sign'),
      [
        { scale: '.1', opacity: 0 },
        { scale: '1', opacity: 1, offset: 0.45 },
        { scale: '.2', opacity: 0 },
      ],
      300,
      310,
      'ease-out',
    )
  }
  flight.onfinish = flight.oncancel = () => layer.remove()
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
    const dest = hero.getBoundingClientRect()
    if (source) {
      travel(
        source,
        {
          ...dest.toJSON(),
          width: dest.width * 0.36,
          left: dest.left + dest.width * 0.56,
        },
        false,
      )
      const panorama = [
        ...hero.querySelectorAll('.sky .back,.homeArt .back'),
      ].pop()
      fly(
        panorama,
        [{ scale: '1.01' }, { scale: '1.085', offset: 0.55 }, { scale: '1' }],
        800,
        0,
        'ease-in-out',
      )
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
    const item = $('.bookcase .picked .thumb')
    if (source && item) {
      travel(source, item.getBoundingClientRect(), true)
      fly(
        item,
        [{ opacity: 0 }, { opacity: 0, offset: 0.46 }, { opacity: 1 }],
        295,
      )
    } else fly($('#content'), [{ opacity: 0.6 }, { opacity: 1 }], 150)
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
    <time>${duration(total(sessions(a.id)))} · ${memories(a.id).length} recuerdos</time></span>${icon('chevron-right')}</button>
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
