let focusGame, journeyTimer, transitionSource, welcomeFrame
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
  return data.prefs.motion || (data.prefs.still ? 'reduced' : 'full')
}
function animated() {
  return (
    !active() &&
    (motionMode() === 'full' ||
      (motionMode() === 'system' && !systemMotion.matches))
  )
}
function syncMotion() {
  const reduced = !animated()
  document.body.classList.toggle('still', reduced)
  if (reduced) {
    if (!$('#intro').hidden) dismissIntro()
    document.getAnimations().forEach((animation) => animation.cancel())
  }
}
systemMotion.addEventListener('change', () => {
  if (!data) return
  syncMotion()
  if (page === 'settings') draw()
})
function motionSettings() {
  const reason = active()
    ? 'Movimiento reducido mientras se registra una sesión de juego.'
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
function revealMenu(kind, prior) {
  if (!animated()) return
  const target = $('#content')
  const enter = kind === 'game'
  const tabSwitch = kind === 'tab'
  const content = tabSwitch
    ? target.querySelector('.tabs')?.nextElementSibling
    : target
  if (!content) return
  const origin =
    transitionSource && performance.now() - transitionSource.time < 550
      ? transitionSource
      : null
  const easing = 'cubic-bezier(.16,.88,.26,1)'
  const current = $('aside button.selected')
  if (current && prior) {
    const dy = prior.top - current.getBoundingClientRect().top
    if (dy)
      current.animate(
        [
          { transform: 'translateY(' + dy + 'px)' },
          { transform: 'translateY(0)' },
        ],
        { pseudoElement: '::before', duration: 420, easing },
      )
  }
  if (enter) {
    const hero = target.querySelector('.scene')
    const rect = hero.getBoundingClientRect()
    const x = origin
      ? Math.max(0, Math.min(rect.width, origin.x - rect.left))
      : rect.width * 0.5
    const y = origin
      ? Math.max(0, Math.min(rect.height, origin.y - rect.top))
      : rect.height * 0.5
    hero.animate(
      [
        { clipPath: 'circle(1% at ' + x + 'px ' + y + 'px)' },
        { clipPath: 'circle(145% at ' + x + 'px ' + y + 'px)' },
      ],
      { duration: 760, easing },
    )
    const banner = hero.querySelector('.back')
    banner?.animate(
      [
        { transform: 'scale(1.11)', filter: 'brightness(.5)' },
        { transform: 'scale(1)', filter: 'brightness(1)' },
      ],
      { duration: 960, easing },
    )
    hero.querySelectorAll('section > *').forEach((part, i) =>
      part.animate(
        [
          { opacity: 0, transform: 'translateY(13px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 460, delay: 100 + i * 48, easing, fill: 'backwards' },
      ),
    )
    burst(hero, x, y)
    const label = hero.querySelector('section small')
    if (label && pathFor(pathId)) {
      const a = pathFor(pathId)
      const title = document.createElement('span')
      title.className = 'orbitCaption'
      title.textContent = '✦   ' + a.nombre
      hero.append(title)
      const flight = title.animate(
        [
          { opacity: 0, transform: 'translateX(26px)' },
          { opacity: 1, transform: 'none', offset: 0.19 },
          { opacity: 1, transform: 'none', offset: 0.73 },
          { opacity: 0, transform: 'translateY(-9px)' },
        ],
        { duration: 1880, delay: 90, fill: 'both' },
      )
      flight.onfinish = () => title.remove()
    }
  } else {
    content.animate(
      [
        {
          opacity: 0.25,
          transform:
            tabSwitch || kind === 'home'
              ? 'translateY(12px)'
              : 'translateX(19px)',
        },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 370, easing },
    )
  }
  if (tabSwitch) return
  const targets = target.querySelectorAll(
    '.tile,.metric,.grid > article,.line,.tabs button,.branch,.pathAction,.capsuleItem',
  )
  Array.from(targets)
    .slice(0, 14)
    .forEach((el, i) => {
      el.animate(
        [
          { opacity: 0, transform: 'translateY(16px) scale(.976)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 415,
          delay: (enter ? 140 : 32) + i * 28,
          fill: 'backwards',
          easing,
        },
      )
    })
  const selected = $('nav button.selected .icon')
  selected?.animate(
    [
      { transform: 'scale(.7) rotate(-17deg)' },
      { transform: 'scale(1.17) rotate(6deg)' },
      { transform: 'none' },
    ],
    { duration: 390 },
  )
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
document.addEventListener(
  'click',
  (e) => {
    const hit = e.target.closest('button')
    if (!hit) return
    const box = hit.getBoundingClientRect()
    transitionSource = {
      time: performance.now(),
      x: e.detail ? e.clientX : box.left + box.width / 2,
      y: e.detail ? e.clientY : box.top + box.height / 2,
    }
  },
  true,
)
function adventureToolbar(g, a) {
  const label =
    g.elegida === a.id
      ? 'Fijada para el registro automático'
      : 'Elegir aventura'
  return `<div class="row heading adventureBar">${btn('journeys', a.nombre, 'layers', g.id, 'pathAction')}
 <div class="actions">${g.elegida === a.id ? '<small>' + esc(label) + '</small>' : ''}${btn('letter', 'Cápsula del tiempo', 'mail', a.id)}${btn('addPath', 'Otra aventura', 'plus', g.id)}</div></div>`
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
    `<p>${esc(g.titulo)} · Selecciona la que quieras abrir. El alfiler indica dónde se guardará la próxima sesión automática.</p><div class="journeyChoices">${rows}</div><p>Sin una aventura fijada se retoma la última jugada. Cambiar la selección no altera una sesión en curso.</p>`,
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
  return `<div class="row heading"><select aria-label="Centrar mapa en" id="mapCenter">${options(
    data.games.map((g) => [g.id, g.titulo]),
    center.id,
  )}</select>${btn('new-vinculo', 'Añadir influencia', 'plus', center.id, 'primary')}</div>
 <div class="atlas"><div class="directions"><small>ME TRAJO AQUÍ</small><small>ME LLEVÓ A</small></div>
 <div class="mapField">
 <svg viewBox="0 0 1000 ${height}" width="100%" height="${height}" preserveAspectRatio="none" aria-hidden="true">
 <defs><marker id="pointer" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><polygon points="0,0 10,5 0,10" fill="#99ffe6"/></marker></defs>
 ${before.links}${after.links}</svg>
 <div class="branches">${before.nodes}</div>
 <button class="nucleus" type="button" title="Abrir juego" data-act="open" data-id="${center.id}">${center.imagen ? photo('game', center.id) : monogram()}<strong>${esc(center.titulo)}</strong></button>
 <div class="branches">${after.nodes}</div></div>
 <p>Selecciona un título para recorrer sus vínculos o el motivo para editarlo.</p></div>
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
  const letter = await call('reveal', { id })
  await refresh()
  const a = pathFor(letter.aventura)
  modal(
    'Desde el pasado',
    `<article class="letter"><small>${when(letter.creada)} · ${esc(game(a.juego).titulo)}</small><h2>${esc(a.nombre)}</h2>${letter.foto ? `<img class="full" src="${letter.foto}" alt="Foto de la cápsula">` : ''}<p>${esc(letter.carta)}</p>${monogram()}</article>`,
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
