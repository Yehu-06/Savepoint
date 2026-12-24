// Geometría de la marca. Las vistas usan el mismo eje y los mismos tres trazos.
const marks = {
  place:
    '<path d="M32 2 54 32 32 62 10 32Z" fill="none" stroke="currentColor" stroke-width="5"/>',
  memory:
    '<path d="M32 2 Q35 29 62 32 Q35 35 32 62 Q29 35 2 32 Q29 29 32 2Z" fill="currentColor"/>',
  orbit:
    '<ellipse cx="32" cy="32" rx="31" ry="10" transform="rotate(-32 32 32)" fill="none" stroke="currentColor" stroke-width="3"/>',
}
function sign(name) {
  return (
    '<svg class="sign" viewBox="0 0 64 64" aria-hidden="true">' +
    marks[name] +
    '</svg>'
  )
}
function destination(key, label, image, selected) {
  const art =
    {
      library:
        '<g><path d="M3 3h7v18H3z"/><path d="m6.5 7 1.6 2.3-1.6 2.3-1.6-2.3z" fill="currentColor"/></g><path d="M13 5l5-1 4 16-5 1z"/>',
      album:
        '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 17 6-6 7 8M14 16l3-3 5 5"/><path d="m16 5 1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="currentColor"/>',
      history:
        '<ellipse cx="12" cy="12" rx="12" ry="4" transform="rotate(-32 12 12)"/><circle cx="7" cy="10" r="2" fill="currentColor"/><circle cx="17" cy="14" r="2" fill="currentColor"/>',
    }[key] || SavepointMotion.railArt[image]
  return (
    '<button data-act="' +
    key +
    '" title="' +
    label +
    '" aria-label="' +
    label +
    '" ' +
    (selected ? 'class="selected" aria-current="page"' : '') +
    '>' +
    (art
      ? '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">' +
        art +
        '</svg>'
      : icon(image)) +
    '<span>' +
    label +
    '</span></button>'
  )
}
function drawRail() {
  const wide = localStorage.getItem('wide') === '1'
  document.body.classList.toggle('wide', wide)
  $('.brand').innerHTML = monogram() + '<span>Savepoint</span>'
  $('nav').innerHTML = Object.entries(pages)
    .filter(([k]) => k !== 'awards' || !data.prefs.quiet)
    .map(
      ([k, [label, i]]) =>
        (['history', 'ranks'].includes(k) ? '<hr>' : '') +
        destination(
          k,
          label,
          i,
          page === k || (page === 'game' && k === 'library'),
        ),
    )
    .join('')
  $('#railToggle').setAttribute('aria-expanded', String(wide))
  $('#railToggle').title = wide ? 'Contraer menú' : 'Expandir menú'
  $('#railToggle').setAttribute('aria-label', $('#railToggle').title)
}
function alignRail(prior) {
  const el = $('aside .selected')
  const gem = $('#locationGem')
  gem.hidden = !el
  if (!el) return
  const y = el.getBoundingClientRect().top + el.offsetHeight / 2 - 9
  gem.style.top = y + 'px'
  if (prior && feedback())
    gem.animate(
      [
        {
          transform:
            'translateY(' + (prior.top + prior.height / 2 - 9 - y) + 'px)',
        },
        { transform: 'none' },
      ],
      { duration: 220, easing: 'ease-out' },
    )
}
window.addEventListener('resize', () => {
  alignRail()
  if (contextOrigin) placePanel($('#contextPanel'), contextOrigin)
})
let shelfId, shelfReturn, shelfTimer
const layout = () => localStorage.getItem('shelf') || 'covers'
function shelfFocus(g) {
  const a = preferred(g),
    m = memories(a.id)[0],
    note = m?.nota || a.info.volver
  return `<section class="feature${g.titulo.length > 44 ? ' longName' : ''}" data-focus="${g.id}"><div class="sky">${backdrop(g, a)}${arcArt()}</div>
 <div class="featureCopy"><div class="eyebrow">${sign('memory')}${note ? 'ÚLTIMA NOTA' : esc(g.info.estado || 'MI COLECCIÓN')}</div>
 <h1>${esc(g.titulo)}</h1>${note ? '<blockquote>“' + esc(note) + '”</blockquote>' : '<p>' + esc(a.nombre) + '</p>'}
 ${playButton(g)}${btn('open', note || gameTime(g) ? 'Volver a la aventura' : 'Abrir aventura', 'chevron-right', g.id, 'ghost')}</div></section>`
}
function arcArt() {
  return '<svg class="skyline" aria-hidden="true" viewBox="0 0 800 440" preserveAspectRatio="xMidYMid slice"><g transform="rotate(-32 400 220)" fill="none" stroke="currentColor"><ellipse cx="400" cy="220" rx="493" ry="159" opacity=".38"/><ellipse cx="400" cy="220" rx="518" ry="180" stroke-dasharray="1 9" opacity=".6"/></g><path fill="currentColor" d="M253 133q2 13 14 14-12 1-14 14-2-13-14-14 12-1 14-14"/></svg>'
}
function shelfView(list) {
  if (!data.games.length)
    return (
      '<section class="firstShelf">' +
      monogram() +
      '<h1>Tu primera <em>aventura</em></h1><p>Elige el primer juego que quieras recordar.</p>' +
      btn('add', 'Buscar un juego', 'search', '', 'primary') +
      '</section>'
    )
  const browsing = !(query || filter || onlyFav)
  const current =
    list.find((g) => g.id === shelfId) ||
    list.find((g) => g.id === pathFor(data.memories[0]?.aventura)?.juego) ||
    list[0]
  shelfId = current?.id
  const offset = Math.max(0, Math.floor(list.indexOf(current) / 60) * 60)
  const owners = new Map(data.paths.map((a) => [a.id, a.juego]))
  const times = new Map()
  for (const s of data.sessions) {
    const id = owners.get(s.aventura)
    if (id)
      times.set(
        id,
        (times.get(id) || 0) + (s.fin == null ? 0 : s.fin - s.inicio),
      )
  }
  const recent = Array.from(times.keys()).slice(0, 10).map(game).filter(Boolean)
  const folded = localStorage.getItem('folded') === '1'
  const hero =
    browsing && list.length <= 8 && layout() !== 'list'
      ? shelfFocus(current)
      : ''
  const railRow =
    browsing && recent.length && list.length > 8
      ? heading(
          'Seguir jugando',
          btn('fold', folded ? 'Mostrar' : 'Plegar', 'chevron-down'),
        ) +
        (folded
          ? ''
          : '<div class="rail">' + recent.map(poster).join('') + '</div>')
      : ''
  const grouped = new Map()
  for (const m of data.medals) {
    if (!grouped.has(m.juego)) grouped.set(m.juego, [])
    grouped.get(m.juego).push(m)
  }
  const tools = ['covers', 'dense', 'list']
    .map((k, i) =>
      btn(
        'shelf-' + k,
        ['Portadas', 'Compacta', 'Lista'][i],
        ['library', 'layers', 'list-ordered'][i],
        '',
        'mini ' + (layout() === k ? 'on' : ''),
      ),
    )
    .join('')
  return (
    hero +
    railRow +
    `<div class="shelfTools"><h2>${browsing ? 'Mi colección' : 'Resultados'} <span>${list.length}</span></h2>
 <select aria-label="Estado" id="filter">${options([['', 'Todos los estados'], ...statuses], filter)}</select>${btn('favs', 'Favoritos', 'heart', '', onlyFav ? 'on' : '')}<div>${tools}</div></div>` +
    (list.length
      ? grid(
          list.slice(offset, offset + 60),
          (g) => {
            const entries = grouped.get(g.id) || [],
              p = g.progress || progressOf(entries)
            const elapsed = gameTime(g)
            const hint = [
              elapsed
                ? duration(elapsed)
                : g.info.steamMinutes
                  ? duration(g.info.steamMinutes * 60000)
                  : '',
              p.total && !data.prefs.quiet ? p.pct + ' %' : '',
            ]
              .filter(Boolean)
              .join(' · ')
            const badge =
              entries.some((m) => m.done && m.tier === 'eclipse') &&
              !data.prefs.quiet
                ? '<span class="eBadge">✦ Eclipse</span>'
                : ''
            const tile = poster(g, {
              picked: g.id === shelfId,
              badge:
                badge +
                (g.install === 'missing'
                  ? '<small class="notInstalled">No instalado</small>'
                  : ''),
              elapsed,
              insight: hint || 'Empezar aventura',
            })
            return (
              '<div class="gameSlot">' + tile + playButton(g, true) + '</div>'
            )
          },
          'tiles bookcase ' + layout(),
        ) +
        (list.length > 60
          ? '<div class="actions">' +
            (offset
              ? btn(
                  'libraryPage',
                  'Anterior',
                  'arrow-left',
                  list[offset - 60].id,
                )
              : '') +
            '<span>' +
            (offset + 1) +
            '–' +
            Math.min(offset + 60, list.length) +
            ' / ' +
            list.length +
            '</span>' +
            (offset + 60 < list.length
              ? btn(
                  'libraryPage',
                  'Siguiente',
                  'arrow-right',
                  list[offset + 60].id,
                )
              : '') +
            '</div>'
          : '')
      : empty('Sin coincidencias', 'Cambia la búsqueda o los filtros.'))
  )
}
function pointShelf(item, delay) {
  if (!item || page !== 'library') return
  clearTimeout(shelfTimer)
  shelfTimer = setTimeout(() => {
    if (!item.isConnected || shelfId === +item.dataset.id) return
    $('.bookcase .picked')?.classList.remove('picked')
    item.classList.add('picked')
    shelfId = +item.dataset.id
    if ($('.feature')) {
      $('.feature').outerHTML = shelfFocus(game(shelfId))
      preparePanorama()
    }
  }, delay)
}
document.addEventListener('pointerover', (e) =>
  pointShelf(e.target.closest('.bookcase .tile'), 155),
)
document.addEventListener('pointerout', (e) => {
  const b = e.target.closest('.bookcase .tile')
  if (b && !b.contains(e.relatedTarget)) clearTimeout(shelfTimer)
})
document.addEventListener('focusin', (e) =>
  pointShelf(e.target.closest('.bookcase .tile'), 0),
)
function lastEntry(a) {
  const m = memories(a.id)[0],
    note = m?.nota || a.info.volver
  if (m && linkedClip(m.id))
    return (
      heading(
        'La última vez…',
        btn('editPath', 'Editar aventura', 'pencil', a.id, 'link'),
      ) +
      '<div class="latestClip">' +
      clipCard(linkedClip(m.id)) +
      '</div>'
    )
  return `<section class="lastEntry">${m?.imagen ? '<button class="photo" data-act="zoom" data-id="' + m.id + '">' + photo('memory', m.id) + '</button>' : ''}
 <div><div class="eyebrow">${sign('memory')}${m ? when(m.fecha) : 'DIARIO DE AVENTURA'}</div><h2>${m || note ? 'La última vez…' : 'Tu historia empieza aquí'}</h2>
 ${note ? '<blockquote>“' + esc(note) + '”</blockquote>' : m?.imagen ? '' : '<p>Guarda una foto o una pista para cuando vuelvas.</p>'}
 ${m ? echoLink(m.id) : ''}${m?.nota && a.info.volver ? '<p>' + esc(a.info.volver) + '</p>' : ''}
 ${fields(a.info, ['personaje', 'clase', 'dificultad', 'build', 'estado'])}${a.info.detalles ? '<p>' + esc(a.info.detalles) + '</p>' : ''}</div>
 ${page === 'home' ? btn('openPath', game(a.juego).titulo, 'arrow-up', a.id, 'link') : '<div class="entryTools">' + btn('editPath', 'Editar aventura', 'pencil', a.id, 'link') + (m ? '<div>' + btn('favorite', 'Favorito', 'heart', m.id, 'mini ' + (m.favorito ? 'on' : '')) + btn('editNote', 'Editar recuerdo', 'pencil', m.id, 'mini') + '</div>' : '') + '</div>'}</section>`
}
let contextOrigin
function closeContext(restore = false) {
  $('#contextPanel')?.remove()
  if (restore) contextOrigin?.focus({ preventScroll: true })
  contextOrigin = null
}
async function showDlc(id) {
  const g = game(id)
  if (!g) return
  modal(
    'DLC y expansiones',
    '<section class="dlcPanel"><p role="status">Consultando contenido de Steam…</p></section>',
  )
  const panel = $('.dlcPanel')
  try {
    const result = await call('gameContent', { id })
    if (!panel.isConnected || !$('dialog').open) return
    const { items, at } = result
    const installed = items.filter((x) => x.status === 'installed').length
    const personal = items.filter((x) => x.listed || x.marked).length
    const note = !at
      ? result.offline
        ? 'Sin catálogo en caché. Conéctate para consultar Steam.'
        : 'Steam no pudo confirmar el catálogo. Vuelve a intentarlo más tarde.'
      : Date.now() - at > 86400000
        ? 'Última consulta guardada · ' + new Date(at).toLocaleDateString('es')
        : items.length
          ? ''
          : 'Steam no enumera contenido adicional para este juego.'
    panel.innerHTML =
      '<small>STEAM · ' +
      esc(g.titulo) +
      '</small>' +
      (note ? '<p role="status">' + esc(note) + '</p>' : '') +
      (items.length
        ? '<h3>' +
          personal +
          ' en mi colección · ' +
          installed +
          ' con archivos detectados</h3><p>Steam no siempre indica qué DLC tienes. Puedes marcar los tuyos. Los archivos del equipo no confirman la compra.</p>' +
          (items.length > 8
            ? '<input type="search" aria-label="Buscar contenido" placeholder="Buscar entre ' +
              items.length +
              ' contenidos">'
            : '') +
          '<div class="dlcList"></div>'
        : '')
    if (!items.length) return
    const list = panel.querySelector('.dlcList')
    const search = panel.querySelector('input')
    let limit = 40
    function draw() {
      const query = search?.value.trim().toLowerCase() || ''
      const rows = items.filter((x) => x.name.toLowerCase().includes(query))
      list.innerHTML =
        rows
          .slice(0, limit)
          .map(
            (x) =>
              '<div class="dlcRow"><div><strong>' +
              esc(x.name) +
              '</strong><small>' +
              (x.status === 'installed'
                ? 'Archivos instalados'
                : x.status === 'disabled'
                  ? 'Desactivado en Steam'
                  : 'Instalación sin confirmar') +
              '</small></div>' +
              (x.listed
                ? '<small>Biblioteca Steam</small>'
                : !x.available && !x.marked
                  ? '<small>Registro local</small>'
                  : '<button type="button" aria-pressed="' +
                    x.marked +
                    '" data-extra="' +
                    x.id +
                    '">' +
                    (x.marked ? 'Lo tengo' : 'Marcar como mío') +
                    '</button>') +
              '</div>',
          )
          .join('') +
        (rows.length > limit
          ? '<button type="button" data-more>Ver más</button>'
          : '') +
        (rows.length ? '' : '<p>Sin coincidencias.</p>')
    }
    search?.addEventListener('input', () => {
      limit = 40
      draw()
    })
    list.onclick = async (event) => {
      const button = event.target.closest('button')
      if (!button) return
      if (button.hasAttribute('data-more')) {
        limit += 40
        draw()
        return
      }
      const item = items.find((x) => x.id === button.dataset.extra)
      if (!item || button.disabled) return
      button.disabled = true
      try {
        await call('markContent', {
          id,
          extra: Number(item.id),
          marked: !item.marked,
        })
        item.marked = !item.marked
        panel.querySelector('h3').textContent =
          items.filter((x) => x.listed || x.marked).length +
          ' en mi colección · ' +
          installed +
          ' con archivos detectados'
        draw()
        list
          .querySelector('[data-extra="' + item.id + '"]')
          ?.focus({ preventScroll: true })
      } catch (e) {
        button.disabled = false
        notify(e.message)
      }
    }
    draw()
  } catch (e) {
    panel.textContent = e.message
  }
}
function openContext() {
  const b = $('[data-act=moreGame]')
  if (contextOrigin) return closeContext(true)
  contextOrigin = b
  const panel = document.createElement('div')
  panel.id = 'contextPanel'
  panel.innerHTML =
    btn('music', 'Banda sonora', 'music', gameId) +
    (game(gameId)?.info?.appid ||
    (data.steam || []).some((s) => s.juego === gameId && s.datos?.appid)
      ? btn('gameContent', 'DLC y expansiones', 'layers', gameId)
      : '') +
    btn('letter', 'Cápsula del tiempo', 'mail', pathId) +
    '<hr>' +
    btn('editGame', 'Editar juego', 'pencil', gameId) +
    '<small>Datos comunes a todas las aventuras</small>' +
    btn('trashGame', 'Borrar juego', 'trash-2', gameId, 'danger')
  document.body.append(panel)
  placePanel(panel, b)
  panel.querySelector('button').focus({ preventScroll: true })
}
function placePanel(panel, b) {
  const r = b.getBoundingClientRect()
  panel.style.left =
    Math.max(8, Math.min(innerWidth - panel.offsetWidth - 16, r.left)) + 'px'
  const below = innerHeight - r.bottom - 16,
    above = r.top - 16
  panel.style.maxHeight = Math.max(below, above) + 'px'
  panel.style.top =
    (below >= panel.offsetHeight
      ? r.bottom + 8
      : r.top - panel.offsetHeight - 8) + 'px'
}
document.addEventListener('click', (e) => {
  if (contextOrigin && !contextOrigin.contains(e.target)) closeContext()
})
document.addEventListener(
  'keydown',
  (e) => {
    if (contextOrigin && e.key === 'Escape') {
      e.preventDefault()
      e.stopImmediatePropagation()
      closeContext(true)
    }
  },
  true,
)
window.addEventListener('scroll', () => closeContext(), { passive: true })

function markMemory(photo) {
  if (animated()) SavepointMotion.archive(sign('memory'), photo)
}
function journal() {
  const groups = new Map()
  for (const m of data.memories) {
    if (onlyFav && !m.favorito) continue
    const key = local(m.fecha).slice(0, 7)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(m)
  }
  if (!groups.size) return album([])
  return Array.from(groups.values(), (rows) => {
    const photoIndex = rows.findIndex((x) => x.imagen)
    if (photoIndex > 0) rows.unshift(...rows.splice(photoIndex, 1))
    const label = new Date(rows[0].fecha).toLocaleDateString('es-ES', {
      month: 'long',
      year: 'numeric',
    })
    return (
      '<section class="month"><h2>' +
      sign('memory') +
      esc(label) +
      '</h2>' +
      album(rows) +
      '</section>'
    )
  }).join('')
}

function preparePanorama() {
  const sky = $('.sky'),
    image = sky?.querySelector('img.back')
  if (!image || (image.complete && image.naturalWidth)) return
  const g = game(page === 'game' ? gameId : shelfId)
  if (!g || !/^album:\/\/(?:backdrop|steamhero)\//.test(image.src)) return
  const placeholder = document.createElement('img')
  placeholder.className = 'back placeholder'
  placeholder.src = g.imagen
    ? 'album://game/' + g.id
    : g.info.appid && !data.prefs.offline
      ? 'album://steamart/' + g.id
      : 'assets/odyssey.png'
  sky.prepend(placeholder)
  image.style.opacity = '0'
  image
    .decode()
    .then(() => {
      if (!sky.isConnected) return
      image.style.opacity = '1'
      placeholder.remove()
      if (animated())
        image.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 160 })
    })
    .catch(() => image.remove())
}

// Cartas celestes deterministas para juegos sin portada. Solo se interpolan números.
function starChart(g) {
  const seed = Array.from(g.titulo).reduce(
    (s, c) => Math.imul(s ^ c.codePointAt(0), 16777619) >>> 0,
    2166136261,
  )
  const rand = repeatable(seed)
  const pick = (n) => Math.floor(rand() * n)
  const hue = pick(360),
    moon = 38 + pick(124),
    y = 58 + pick(64),
    radius = 28 + pick(31)
  const dunes = Array.from({ length: 4 }, (_, i) => {
    const horizon = 161 + i * 22
    const points = Array.from(
      { length: 11 },
      (_, n) => n * 20 + ',' + (horizon + pick(39) - 19),
    ).join(' ')
    return (
      '<polygon fill="hsl(' +
      ((hue + 15 * i) % 360) +
      ',42%,' +
      (34 - i * 7) +
      '%)" points="0,300 ' +
      points +
      ' 200,300"/>'
    )
  }).join('')
  const dots = Array.from(
    { length: 30 },
    () => pick(200) + ' ' + pick(164) + 'h.5',
  ).join(' M')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 200 300">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#081326"/><stop offset=".65" stop-color="hsl(${hue},55%,55%)"/><stop offset="1" stop-color="#161931"/></linearGradient></defs>
 <rect width="200" height="300" fill="url(#sky)"/>
 <path stroke="white" opacity=".8" stroke-linecap="round" d="M${dots}"/>
 <circle cx="${moon}" cy="${y}" r="${radius}" fill="hsl(${(hue + 45) % 360},80%,83%)"/>
 <g fill="none" stroke="#fff" opacity=".65" transform="rotate(-32 ${moon} ${y})"><ellipse cx="${moon}" cy="${y}" rx="${radius * 2.7}" ry="${radius * 0.82}"/><circle cx="${moon}" cy="${y}" r="${radius + 7}" stroke-dasharray="1 4"/></g>
 ${dunes}<path fill="#fff" d="M100 178q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11"/></svg>`
  return (
    '<img class="back chart" loading="lazy" alt="" src="data:image/svg+xml,' +
    encodeURIComponent(svg) +
    '"><b>' +
    esc(g.titulo) +
    '</b>'
  )
}
