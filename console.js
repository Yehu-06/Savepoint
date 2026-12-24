let soundContext,
  searchSerial = 0,
  debounceId,
  spotlightId,
  featuredSet = [],
  catalogTarget,
  catalogRows = [],
  previousQuery = ''
const monogram = () =>
  `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 2 54 32 32 62 10 32Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M32 12 Q34 30 55 32 Q34 34 32 52 Q30 34 9 32 Q30 30 32 12Z" fill="currentColor"/><ellipse cx="32" cy="32" rx="31" ry="10" transform="rotate(-32 32 32)" fill="none" stroke="currentColor" stroke-width="2"/></svg>`
function showClock() {
  const t = $('#systemTime')
  if (t)
    t.textContent = new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    })
}
function coverColor(g) {
  const tint = g?.info.tint
  const valid =
    Array.isArray(tint) &&
    tint.length === 3 &&
    tint.every((x) => Number.isInteger(x) && x >= 0 && x < 256)
  return valid ? 'rgb(' + tint.join(',') + ')' : '#89f4db'
}
function atmosphere(g) {
  document.body.style.setProperty('--glow', coverColor(g))
}
function chapter() {
  if (['awards', 'album', 'ranks', 'stats', 'people'].includes(page)) return
  if (page === 'history' || (page === 'music' && score.tab !== 'local')) return
  const content = {
    music: [
      'La música de tus mundos',
      'Escucha tu colección mientras recorres la biblioteca.',
    ],
  }[page]
  if (!content) return
  const banner = document.createElement('div')
  banner.className = 'chapter'
  const symbol = pages[page][1]
  banner.innerHTML =
    '<div><small>SAVEPOINT &nbsp; / &nbsp; ' +
    esc(pages[page][0]) +
    '</small><h2>' +
    esc(content[0]) +
    '</h2><p>' +
    esc(content[1]) +
    '</p></div><div class="sigil">' +
    icon(symbol) +
    '<i></i><i></i><i></i></div>' +
    glints()
  $('#content').prepend(banner)
}
function chromeUI() {
  chapter()
  const current =
    page === 'game'
      ? game(gameId)
      : page === 'home'
        ? game(spotlightId) ||
          game(pathFor(data.sessions[0]?.aventura)?.juego) ||
          data.games[0]
        : null
  atmosphere(current)
  document
    .querySelectorAll('aside button')
    .forEach((button) =>
      button.setAttribute('aria-label', button.title || 'Ajustes'),
    )
  document.body.dataset.page = page
  syncMotion()
  $('#locationGem').innerHTML = sign('place') + sign('memory')
  $('aside [data-act=settings]').classList.toggle(
    'selected',
    page === 'settings',
  )
  if (page === 'home') $('#bar h2').textContent = 'Savepoint'
  $('#bar .actions').insertAdjacentHTML(
    'afterbegin',
    steamButton() +
      btn(
        'mute',
        data.prefs.mute ? 'Activar sonido' : 'Silenciar Savepoint',
        data.prefs.mute ? 'volume-x' : 'volume-2',
        '',
        'mini',
      ) +
      '<time id="systemTime"></time>',
  )
  showClock()
}
function glints() {
  return (
    '<div class="glints" aria-hidden="true">' +
    Array.from({ length: 15 }, () => '<i></i>').join('') +
    '</div>'
  )
}
function backdrop(g, a) {
  const m = a && memories(a.id).find((x) => x.imagen)
  const steamHero = g?.info.appid && !data.prefs.offline && !active()
  if (m && ((!g.fondo && !steamHero) || data.prefs.personal))
    return photo('memory', m.id, 'back')
  if (g?.fondo) return photo('backdrop', g.id, 'back')
  if (steamHero) return photo('steamhero', g.id, 'back')
  if (!g?.imagen && g?.info.appid && !data.prefs.offline)
    return (
      photo('steamart', g.id, 'back softened') +
      photo('steamart', g.id, 'floating')
    )
  if (g?.imagen)
    return (
      photo('game', g.id, 'back softened') + photo('game', g.id, 'floating')
    )
  return '<img class="back" src="assets/odyssey.png" alt="">'
}
function playButton(g, mini = false) {
  if (active()) return ''
  const ready = g.install === 'installed'
  if (mini)
    return ready
      ? btn('playGame', 'Jugar a ' + g.titulo, 'play', g.id, 'mini launchTile')
      : ''
  if (ready) return btn('playGame', 'Jugar', 'play', g.id, 'primary')
  if (g.install === 'checking') return '<small>Comprobando instalación…</small>'
  return btn(
    'launchSetup',
    g.install === 'review'
      ? 'Revisar instalación'
      : g.install === 'missing'
        ? 'No instalado · Configurar'
        : 'Configurar inicio',
    'settings',
    g.id,
    'ghost',
  )
}
function front(g, a, home, fromHome = false) {
  const playing = active()
  const action = !g
    ? btn('add', 'Buscar un juego', 'search', '', 'primary') +
      btn('manual', 'Añadir a mano', 'plus', '', 'ghost')
    : home
      ? btn('openPath', 'Abrir aventura', 'play', a.id, 'primary') +
        playButton(g)
      : playing
        ? playing.aventura === a.id
          ? btn('stop', 'Terminar sesión', 'square', a.id, 'primary')
          : btn(
              'openPath',
              'Ver sesión activa',
              'clock-3',
              playing.aventura,
              'primary',
            )
        : playButton(g) +
          btn('start', 'Registrar sesión', 'clock-3', a.id, 'ghost')
  if (g && !home) {
    const elapsed = pathTime(a.id)
    return `<header class="scene gameScene ${fromHome ? 'homeScene homeDetail' : 'expedition'}${g.titulo.length > 44 ? ' longName' : ''}"><div class="${fromHome ? 'homeArt' : 'sky'}">${backdrop(g, a)}${fromHome ? '' : arcArt()}</div>${fromHome ? glints() : ''}
    <section><small>${sign('place')}${esc(g.info.estado || 'Mi aventura')}</small><h1>${esc(g.titulo)}</h1>
    <div class="pathName">${btn('journeys', a.nombre, 'chevron-down', g.id, 'link')}${elapsed ? ' · ' + duration(elapsed) : ''}</div>
    <div class="actions">${action}${btn('moreGame', 'Más acciones', 'chevron-down', '', 'mini')}</div></section></header>`
  }
  const details = g
    ? [g.info.year, g.info.genero, g.info.tienda]
        .filter(Boolean)
        .map(esc)
        .join('   ·   ')
    : ''
  return `<header class="scene homeScene ${g ? 'gameScene' : 'welcome'}"><div class="homeArt">${backdrop(g, a)}</div>${glints()}
 <section><small>${monogram()} ${g ? (home ? 'EN TU BIBLIOTECA' : esc(g.info.estado || 'Mi aventura')) : 'TU HISTORIA COMO JUGADOR'}</small>
 <h1>${g ? esc(g.titulo) : 'Tu próxima<br><em>aventura.</em>'}</h1>
 <div class="spec">${details}</div>
 <p>${g ? esc(a.nombre) + (pathCount(a.id) ? '  ·  ' + duration(pathTime(a.id)) : '') + (memories(a.id)[0]?.nota ? ' — ' + esc(memories(a.id)[0].nota.slice(0, 120)) : '') : 'Encuentra un juego y guarda tu propia historia.'}</p>
 <div class="actions">${action}${g ? btn('music', 'Banda sonora', 'music', g.id, 'ghost') : ''}</div></section></header>`
}
function coverArt(g) {
  if (g.imagen) return photo('game', g.id, 'back')
  if (g.info.appid && !data.prefs.offline)
    return photo('steamart', g.id, 'back')
  return starChart(g)
}
function poster(g, options = {}) {
  const { home = false, picked = false, insight, badge = '', elapsed } = options
  const time = elapsed ?? gameTime(g)
  const label = insight
    ? g.info.estado === 'Pendiente de jugar'
      ? ''
      : g.info.estado
    : g.info.estado || 'Mi biblioteca'
  const hours = insight ? '' : time ? ' · ≈ ' + duration(time) : ''
  return `<button class="tile${picked ? ' picked' : ''}" data-act="open" ${home ? 'data-home aria-current="' + (spotlightId === g.id) + '"' : ''} data-id="${g.id}">
 <div class="thumb" data-sleeve="${coverColor(g)}">${coverArt(g)}${g.info.fav ? icon('heart') : ''}${badge}${insight ? '<span class="insight">' + esc(insight) + '</span>' : ''}</div>
 ${insight ? '<span class="cut"></span>' : ''}<strong>${esc(g.titulo)}</strong><div class="muted">${esc(label)}${hours}</div></button>`
}
function rail(title, items) {
  return (
    heading(
      title,
      `<div class="actions">${btn('left', 'Anterior', 'chevron-left', '', 'mini')}${btn('right', 'Siguiente', 'chevron-right', '', 'mini')}</div>`,
    ) + `<div class="rail">${items}</div>`
  )
}
function suggestion(item, i) {
  return `<button class="tile" data-act="featured" data-id="${i}"><div class="thumb"><b>${esc(item.name)}</b><img class="back" src="album://preview/${item.ref}" alt=""></div><strong>${esc(item.name)}</strong></button>`
}
function landing() {
  const games = data.games
  const latest =
    pathFor(
      active()?.aventura ||
        data.sessions[0]?.aventura ||
        data.memories[0]?.aventura,
    ) || data.paths[0]
  const g = game(spotlightId) || game(latest?.juego)
  spotlightId = g?.id
  const a = g && preferred(g)
  const today = local(Date.now()).slice(5, 10)
  const anniversaries = data.memories.filter(
    (m) =>
      local(m.fecha).slice(5, 10) === today &&
      new Date(m.fecha).getFullYear() < new Date().getFullYear(),
  )
  const tiles =
    games
      .slice(
        Math.max(0, games.indexOf(g) - 30),
        Math.max(0, games.indexOf(g) - 30) + 60,
      )
      .map((g) => poster(g, { home: true }))
      .join('') +
    (games.length > 60
      ? btn('library', 'Ver los ' + games.length + ' juegos', 'gamepad-2')
      : '') +
    `<button class="tile plusCard" data-act="add"><div class="thumb">${icon('plus')}Añadir juego</div></button>`
  return (
    front(g, a, true) +
    inbox(true) +
    capsuleShelf(true) +
    (g
      ? rail('Mis juegos', tiles)
      : data.prefs.offline
        ? empty(
            'Catálogo en línea desactivado',
            'Puedes añadir un juego a mano o activar el catálogo en Ajustes.',
          )
        : rail('Explora el catálogo', featuredSet.map(suggestion).join(''))) +
    (data.memories.length && localStorage.getItem('diary') !== 'off'
      ? '<div class="homeDiary">' +
        lastEntry(pathFor(data.memories[0].aventura)) +
        '</div>'
      : '') +
    (games.length && localStorage.getItem('summary') !== 'off'
      ? metrics([
          ['gamepad-2', 'Juegos', games.length],
          ['layers', 'Aventuras', data.paths.length],
          [
            'clock-3',
            'Tiempo jugado',
            duration(games.reduce((t, g) => t + gameTime(g), 0)),
          ],
          ['images', 'Recuerdos', data.memoryCount],
        ])
      : '') +
    (anniversaries.length
      ? heading('Tal día como hoy') + album(anniversaries.slice(0, 3))
      : '') +
    (data.memories.length > 1
      ? heading(
          'Últimos recuerdos',
          btn('album', 'Ver todos', 'chevron-right', '', 'link'),
        ) + album(data.memories.slice(1, 4))
      : '')
  )
}
function highlight(item) {
  if (!item?.isConnected || !$('.rail') || page !== 'home' || $('dialog').open)
    return
  const g = game(item.dataset.id)
  if (!g || spotlightId === g.id) return
  spotlightId = g.id
  atmosphere(g)
  const a = preferred(g)
  const scene = $('.homeScene')
  const template = document.createElement('template')
  template.innerHTML = front(g, a, true)
  const next = template.content
  const title = scene.querySelector('h1')
  for (const field of ['h1', '.spec', 'p'])
    scene.querySelector(field).textContent =
      next.querySelector(field).textContent
  for (const button of scene.querySelectorAll('.actions button')) {
    const match = next.querySelector('[data-act="' + button.dataset.act + '"]')
    if (match) button.dataset.id = match.dataset.id
  }
  $('.rail [data-home][aria-current=true]')?.setAttribute(
    'aria-current',
    'false',
  )
  item.setAttribute('aria-current', 'true')
  title.getAnimations().forEach((effect) => effect.cancel())
  if (animated())
    title.animate([{ translate: '0 5px' }, { translate: '0 0' }], {
      duration: 160,
      easing: 'ease-out',
    })
  changeArt(scene, next.querySelector('.homeArt'), g)
}
const artRequests = new WeakMap()
async function changeArt(scene, layer, g, initial = false) {
  if (!initial) document.adoptNode(layer)
  artRequests.set(scene, layer)
  const requested = layer
  const valid = () => requested === artRequests.get(scene) && scene.isConnected
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await Promise.all(
        [...layer.querySelectorAll('img')].map((img) => {
          img.loading = 'eager'
          return img.decode()
        }),
      )
      break
    } catch {
      if (!valid() || attempt === 2) return
      if (initial) {
        layer = document.createElement('div')
        layer.className = 'homeArt'
        initial = false
      }
      layer.innerHTML =
        attempt === 0
          ? coverArt(g)
          : '<img class="back" src="assets/odyssey.png" alt="">'
      layer.querySelector('b')?.remove()
      layer.querySelector('img')?.classList.toggle('softened', attempt === 0)
    }
  }
  if (!valid() || initial) return
  const layers = scene.querySelectorAll('.homeArt')
  const current = layers[layers.length - 1]
  current.getAnimations().forEach((a) => a.cancel())
  for (const previous of layers) if (previous !== current) previous.remove()
  current.after(layer)
  if (!animated()) return current.remove()
  const fade = layer.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 220,
    easing: 'ease-out',
  })
  fade.onfinish = () => current.remove()
}
function searchModal(target, term = '') {
  if (data.prefs.offline) return editGame(target)
  catalogTarget = target
  previousQuery = term
  modal(
    target ? 'Buscar imágenes' : 'Añadir juego',
    `<div class="lookup">${icon('search')}<input id="lookup" autocomplete="off" maxlength="100" placeholder="Escribe el nombre de un juego…" aria-label="Buscar juego" value="${esc(term)}" autofocus><kbd>↵</kbd></div>
 <small>Steam y Wikipedia · Selección Xbox · Otras plataformas mediante alta manual</small><div id="catalogResults" aria-live="polite"></div><div class="catalogFooter">${btn('manual', target ? 'Volver a la ficha' : 'Añadir a mano', 'pencil', '', 'link')}<span>Steam · Wikipedia · Xbox</span></div>`,
  )
  $('#lookup').focus()
  $('#lookup').select()
  searchNow(term)
}
function existing(row) {
  return data.games.find(
    (g) =>
      g.info.ref === row.ref ||
      (row.appid && String(g.info.appid) === String(row.appid)),
  )
}
async function searchNow(q) {
  const serial = ++searchSerial
  const list = $('#catalogResults')
  if (!list || !$('dialog').open) return
  catalogRows = []
  list.innerHTML = '<p class="busy">Consultando catálogo…</p>'
  try {
    const { items, offline } = await call('search', { query: q })
    if (serial !== searchSerial || !list.isConnected) return
    catalogRows = items
    if (!items.length) {
      list.innerHTML = empty(
        offline ? 'Catálogos no disponibles' : 'No encontramos ese título',
        'Prueba con menos palabras o añádelo a mano.',
      )
      return
    }
    const render = (offset = 0, kind = '') => {
      const visible = items
        .map((row, i) => ({ ...row, i }))
        .filter((row) => !kind || (row.kind || 'Sin clasificar') === kind)
      list.innerHTML =
        '<select aria-label="Tipo de resultado"><option value="">Todos los tipos</option>' +
        [...new Set(items.map((x) => x.kind || 'Sin clasificar'))]
          .map(
            (x) =>
              '<option ' +
              (x === kind ? 'selected' : '') +
              '>' +
              esc(x) +
              '</option>',
          )
          .join('') +
        '</select>' +
        `<small>${q.trim().length < 2 ? 'SELECCIÓN SAVEPOINT' : 'RESULTADOS'} · ${items.length}</small>` +
        visible
          .slice(offset, offset + 16)
          .map(
            (row) =>
              `<button type="button" class="hit" data-act="result" data-id="${row.i}"><div><img src="album://preview/${row.ref}" alt="" loading="lazy"></div><span><strong>${esc(row.name)}</strong><time>${esc([row.source, row.year].filter(Boolean).join(' · '))}</time></span>${existing(row) ? '<small>EN BIBLIOTECA</small>' : ''}${icon('chevron-right')}</button>`,
          )
          .join('')
      list.querySelector('select').onchange = (e) => render(0, e.target.value)
      for (const delta of [-16, 16])
        if (offset + delta >= 0 && offset + delta < visible.length) {
          const b = document.createElement('button')
          b.type = 'button'
          b.textContent = delta < 0 ? 'Anterior' : 'Siguiente'
          b.onclick = () => render(offset + delta, kind)
          list.append(b)
        }
    }
    render()
  } catch {
    if (list.isConnected)
      list.innerHTML = empty(
        'No se pudo consultar el catálogo',
        'Puedes añadir un juego a mano.',
      )
  }
}
async function chooseCatalog(row, target) {
  if (!row) return
  const owned = existing(row)
  if (owned && !target) {
    $('dialog').close()
    return action('open', owned.id)
  }
  const serial = ++searchSerial
  clearTimeout(debounceId)
  modal(
    row.name,
    '<div class="pending"><p class="busy">Preparando la ficha y las imágenes…</p></div>',
  )
  let d
  try {
    d = await call('details', { ref: row.ref })
  } catch {
    d = row
  }
  if (serial !== searchSerial || !$('dialog').open) return
  const { poster, hero, name, genre, ...meta } = d
  const preview = `<div class="catalogPreview">${hero ? `<img class="panorama" src="${hero}" alt="">` : ''}
 ${poster ? `<img class="boxArt" src="${poster}" alt="Portada">` : monogram()}
 <div><small>${esc([d.source, d.year].filter(Boolean).join(' · '))}</small><h2>${esc(name)}</h2>${esc([d.studio, genre].filter(Boolean).join(' · '))}</div></div>`
  modal(
    target ? 'Actualizar imágenes' : 'Nueva aventura',
    preview +
      (!poster
        ? '<p>No se pudo descargar la portada. Podrás añadirla desde Editar juego.</p>'
        : '') +
      (target
        ? `<p>Se actualizarán las imágenes disponibles de <strong>${esc(target.titulo)}</strong>. Mantendrás tu diario y tus partidas.</p>`
        : input('titulo', 'Nombre del juego', name.slice(0, 100), 'required') +
          `<div class="columns">${select('estado', 'Estado', statuses, statuses[0])}${input('tienda', 'Tienda o plataforma', d.source === 'Steam' ? 'Steam' : '')}</div>` +
          input(
            'nombre',
            'Primera aventura',
            'Mi primera partida',
            'required',
          )) +
      `<details><summary>Más información</summary><p>${esc(d.description || 'Sin descripción disponible.')}</p>${input('genero', 'Género', target?.info.genero || genre || '')}</details>`,
    async (f) => {
      const info = {
        ...target?.info,
        ...meta,
        ref: d.ref,
        appid: d.appid,
        source: d.source,
        genero: f.genero,
      }
      if (target && !poster && !hero)
        throw Error('No hay imágenes nuevas. Se conserva la ficha anterior.')
      if (!target) Object.assign(info, { estado: f.estado, tienda: f.tienda })
      const id = await call('game', {
        id: target?.id,
        titulo: target?.titulo || f.titulo,
        nombre: f.nombre,
        info: target ? target.info : info,
        artRef: d.ref,
        foto: poster,
        fondo: hero || undefined,
      })
      data = await call('state')
      spotlightId = id
      if (!target) visit(id)
      notify(target ? 'Ficha actualizada' : 'Juego añadido a tu biblioteca')
    },
    btn('backSearch', 'Volver', 'arrow-left', '', 'link'),
  )
  $('footer [type=submit]').textContent = target
    ? 'Actualizar'
    : 'Añadir a biblioteca'
}
document.addEventListener('input', (event) => {
  if (event.target.id !== 'lookup') return
  previousQuery = event.target.value
  ++searchSerial
  catalogRows = []
  clearTimeout(debounceId)
  $('#catalogResults').innerHTML = '<p class="busy">Buscando…</p>'
  debounceId = setTimeout(() => searchNow(previousQuery), 340)
})
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || !data) return
  if (e.ctrlKey && e.key.toLowerCase() === 'k' && !$('dialog').open) {
    e.preventDefault()
    searchModal()
    return
  }
  const el = e.target
  if (el.id === 'lookup' || el.closest('.hit')) {
    const hits = Array.from(document.querySelectorAll('.hit'))
    if (e.key === 'Enter' && el.id === 'lookup') {
      e.preventDefault()
      hits[0]?.click()
    }
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      const index = hits.indexOf(el) + (e.key === 'ArrowDown' ? 1 : -1)
      if (index < 0) $('#lookup').focus()
      else hits[index]?.focus()
    }
    return
  }
  const row = el.closest('.rail,.tiles,nav')
  if (!row || !e.key.startsWith('Arrow')) return
  const items = Array.from(row.querySelectorAll('button'))
  let delta = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1
  if (row.matches('.tiles') && ['ArrowUp', 'ArrowDown'].includes(e.key))
    delta *= getComputedStyle(row).gridTemplateColumns.split(' ').length
  const next = items[items.indexOf(el) + delta]
  if (next) {
    e.preventDefault()
    next.focus()
  }
})
let hoverTimer
document.addEventListener('pointerdown', (e) => {
  const item = e.target.closest('.rail [data-home]')
  if (!item || e.button !== 0) return
  clearTimeout(hoverTimer)
  highlight(item)
})
document.addEventListener('keydown', () => clearTimeout(hoverTimer), true)
document.addEventListener('pointerover', (e) => {
  const item = e.target.closest('.rail .tile[data-act=open]')
  if (!item || item.contains(e.relatedTarget)) return
  clearTimeout(hoverTimer)
  hoverTimer = setTimeout(() => {
    if (item.matches(':hover')) highlight(item)
  }, 220)
})
document.addEventListener('focusin', (e) =>
  highlight(e.target.closest('.rail .tile[data-act=open]')),
)
document.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (
    button &&
    !button.dataset.music &&
    !['mute', 'gallery'].includes(button.dataset.act) &&
    !button.matches('.tile[data-act=open][data-home]') &&
    !button.closest('.showcase') &&
    !button.closest('#intro')
  )
    tone(
      ['open', 'openPath', 'chooseAdventure'].includes(button.dataset.act)
        ? 'voyage'
        : button.type === 'submit'
          ? 'save'
          : button.dataset.act === 'cancel'
            ? 'close'
            : 'open',
    )
})
document.addEventListener(
  'error',
  (e) => {
    if (e.target.matches?.('img[src^="album://preview/"]'))
      e.target.hidden = true
  },
  true,
)
