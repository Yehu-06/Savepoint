const $ = (s) => document.querySelector(s)
const pages = {
  home: ['Inicio', 'house'],
  library: ['Biblioteca', 'library'],
  discover: ['Descubrir', 'compass'],
  album: ['Recuerdos', 'images'],
  history: ['Mi historia', 'network'],
  people: ['Personajes', 'users'],
  music: ['Banda sonora', 'music'],
  awards: ['Trofeos', 'trophy'],
  ranks: ['Rankings', 'list-ordered'],
  stats: ['Estadísticas', 'chart-no-axes-column'],
  choose: ['Jugar hoy', 'shuffle'],
}
const kinds = {
  personaje: 'Personaje',
  logro: 'Logro manual',
  reto: 'Reto personal',
  vinculo: 'Influencia',
  cancion: 'Canción',
}
const statuses = [
  'Pendiente de jugar',
  'Jugando',
  'En pausa',
  'Historia completada',
  'Rejugando',
  'Abandonado',
  'Pendiente de comprar',
]
const tiers = ['S+', 'S', 'A', 'B', 'C', 'D', 'F']
let data,
  page = 'home',
  gameId,
  pathId,
  tab = 'diary',
  filter = '',
  query = '',
  onlyFav = false,
  choice,
  toastTimer,
  submitForm
const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const icon = (name) =>
  name ? `<img class="icon" src="assets/icons/${name}.svg" alt="">` : ''
const btn = (action, label, image = '', id = '', cls = '') =>
  `<button type="button" class="${cls}" data-act="${action}" data-id="${id}" title="${esc(label)}">${icon(image)}${cls.includes('mini') ? '' : esc(label)}</button>`
const heading = (title, extra = '') =>
  `<div class="row heading"><h2>${esc(title)}</h2>${extra}</div>`
const empty = (title, body = '') =>
  `<div class="empty"><strong>${esc(title)}</strong><p>${esc(body)}</p></div>`
const grid = (items, f, cls = 'grid') =>
  `<div class="${cls}">${items.map(f).join('')}</div>`
const by = (list, id) => list.find((x) => x.id === Number(id))
const game = (id) => by(data.games, id)
const pathFor = (id) => by(data.paths, id)
const paths = (id) => data.paths.filter((a) => a.juego === id)
const cards = (kind, id) =>
  data.cards.filter((c) => c.tipo === kind && (!id || c.juego === id))
const active = () => data.sessions.find((s) => s.fin == null)
let sessionWindow
const sessionById = (id) =>
  (page === 'game' &&
    sessionWindow?.version === data.historyVersion &&
    by(sessionWindow.rows, id)) ||
  by(data.events || [], id) ||
  by(data.sessions, id)
const pathTime = (id) => data.head.find((s) => s.aventura === id)?.elapsed || 0
const pathCount = (id) =>
  data.head.find((s) => s.aventura === id)?.sessionCount || 0
async function readSessions(append = false) {
  const target = pathId,
    version = data.historyVersion
  const rows = append && sessionWindow?.id === target ? sessionWindow.rows : []
  const cursor = rows.at(-1)
  const slice = await call('sessionPage', {
    id: target,
    time: cursor?.inicio,
    before: cursor?.id,
  })
  if (target !== pathId || version !== data.historyVersion) return
  sessionWindow = {
    id: target,
    version,
    rows: rows.concat(slice.slice(0, 50)),
    more: slice.length > 50,
  }
}
const sessions = (id) => data.sessions.filter((s) => s.aventura === id)
const memories = (id) => data.memories.filter((m) => m.aventura === id)
const total = (list) =>
  list.reduce((sum, s) => sum + (s.fin == null ? 0 : s.fin - s.inicio), 0)
const gameTime = (g) =>
  Math.max(
    0,
    Number(g.info.steamMinutes || 0) * 60000,
    (g.diaryMs || 0) + Math.max(0, Number(g.info.horas || 0)) * 3600000,
  )
const when = (t) =>
  new Date(t).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
const local = (t) =>
  new Date(t - new Date(t).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 19)
const duration = (t) =>
  Math.floor(t / 3600000) + ' h ' + Math.floor((t / 60000) % 60) + ' min'
const clock = (t) =>
  [
    Math.floor(t / 3600000),
    Math.floor((t / 60000) % 60),
    Math.floor((t / 1000) % 60),
  ]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
const photo = (type, id, cls = '') =>
  `<img loading="lazy" class="${cls}" src="album://${type}/${id}" alt="">`
const fields = (obj, keys) =>
  keys
    .filter((k) => obj[k])
    .map((k) => `<span class="tag">${esc(obj[k])}</span>`)
    .join('')
const options = (items, selected) =>
  items
    .map((item) => {
      const [v, label] = Array.isArray(item) ? item : [item, item]
      return `<option value="${esc(v)}" ${String(v) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`
    })
    .join('')
function notify(message) {
  clearTimeout(toastTimer)
  $('#toast').hidden = false
  $('#toast').textContent = message
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 4200)
}
async function call(action, payload) {
  const prior = action === 'state' ? data : null
  const view =
    payload?.view ??
    (page === 'awards' && roomId
      ? 'summary'
      : ['awards', 'album', 'stats', 'history', 'game', 'music'].includes(page)
        ? page
        : 'summary')
  const detailId =
    payload?.id ??
    (page === 'awards' && view === 'summary'
      ? roomId
      : view === 'game'
        ? gameId
        : 0)
  const summary = view !== 'awards'
  const result = await bridge.call(
    action,
    action === 'state'
      ? {
          revision: prior?.revision,
          summary,
          id: detailId || undefined,
          view,
          limit:
            view === 'history'
              ? page === 'history'
                ? historyMap
                  ? 1000000
                  : storyLimit
                : 60
              : undefined,
          storyGame:
            view === 'history' && page === 'history'
              ? storyGame || undefined
              : undefined,
        }
      : payload,
  )
  if (result.error) throw Error(result.error)
  if (action === 'state') {
    const next = result.data
    next.view = view
    next.summary = summary
    next.detailId = detailId
    if (prior) {
      if (data?.revision > next.revision) return data
      for (const [key, value] of Object.entries(next)) {
        if (!Array.isArray(value?.changes) || !Array.isArray(prior[key]))
          continue
        if (!value.order && !value.changes.length) {
          next[key] = prior[key]
          continue
        }
        const rows = new Map(prior[key].map((x) => [x.id, x]))
        for (const row of value.changes) rows.set(row.id, row)
        next[key] = value.order
          ? value.order.map((id) => rows.get(id))
          : [...rows.values()]
      }
      if (next.moments.clips?.changes) {
        const clips = new Map(prior.moments.clips.map((c) => [c.id, c]))
        for (const c of next.moments.clips.changes) clips.set(c.id, c)
        next.moments.clips = next.moments.clips.order.map((id) => clips.get(id))
      }
      next.moments.clips ??= prior.moments.clips
    }
    next.head = next.sessions
    if (prior?.paths === next.paths && prior.sessions === next.sessions) {
      next.diary = prior.diary
    } else {
      const owners = new Map(next.paths.map((a) => [a.id, a.juego]))
      const seen = new Set()
      next.diary = new Map()
      for (const s of next.sessions) {
        if (seen.has(s.aventura)) continue
        seen.add(s.aventura)
        const id = owners.get(s.aventura)
        const entry = next.diary.get(id) || { diaryMs: 0, sessionCount: 0 }
        entry.diaryMs += s.elapsed
        entry.sessionCount += s.sessionCount
        next.diary.set(id, entry)
      }
    }
    if (next.games !== prior?.games || next.diary !== prior?.diary)
      next.games = next.games.map((g) => {
        const { diaryMs = 0, sessionCount = 0 } = next.diary.get(g.id) || {}
        return g.diaryMs === diaryMs && g.sessionCount === sessionCount
          ? g
          : { ...g, diaryMs, sessionCount }
      })
    if (view === 'awards') {
      const signature = JSON.stringify([filters, next.prefs.spoilers])
      next.archive =
        prior?.archive?.version === next.archiveVersion &&
        prior.archive.signature === signature
          ? prior.archive
          : {
              ...(await call('archivePage', { filters, offset: 0 })),
              signature,
            }
    }
    if (view === 'album')
      await enrichMedals(next.medals.filter((m) => m.done).slice(0, 20))
    if (data?.revision > next.revision) return data
  }
  return result.data
}
async function enrichMedals(rows) {
  const missing = rows.filter((m) => m.picture === undefined)
  for (let i = 0; i < missing.length; i += 40) {
    const part = missing.slice(i, i + 40)
    const details = await call('medalPage', { ids: part.map((m) => m.id) })
    const map = new Map(details.map((m) => [m.id, m]))
    for (const m of part) Object.assign(m, map.get(m.id))
  }
}
let queuedEclipse
function presentEarned() {
  if (
    queuedReview.size ||
    !queuedEclipse ||
    document.hidden ||
    active() ||
    !document.hasFocus() ||
    data.prefs.quiet ||
    $('dialog').open ||
    sceneStage
  )
    return
  const g = game(queuedEclipse)
  queuedEclipse = null
  if (g && !roomFor(g).seen && animated() && !roomPrefs(g).light) {
    roomId = g.id
    go('awards')
    refresh().catch((e) => notify(e.message))
  }
}
window.addEventListener('focus', presentEarned)
async function refresh() {
  const prior = data
  data = await call('state')
  if (
    page === 'game' &&
    tab === 'times' &&
    sessionWindow?.version !== data.historyVersion
  )
    await readSessions()
  if (!prior) for (const id of pendingReviews()) queuedReview.add(id)
  audio.muted = previewAudio.muted = !!data.prefs.mute
  if (prior) {
    const fresh = data.medals.find(
      (x) =>
        x.source === 'award' &&
        !prior.medals.some((y) => y.id === x.id) &&
        (x.reference !== 'Steam' ||
          prior.steam.some((s) => s.juego === x.juego)),
    )
    if (fresh) queuedEclipse = fresh.juego
  }
  draw()
  if ($('dialog').open && $('#accountStatus')) {
    $('#accountStatus').innerHTML = steamAccountPanel()
    steamRows()
  }
  presentEarned()
}
let homeReturn
let navigationRevision = 0
function go(next) {
  navigationRevision++
  const opening = page === 'home' && next === 'game' && homeReturn
  const returning = page === 'game' && next === 'home' && homeReturn
  const oldHeader = opening && $('.homeScene')
  cancelFlight()
  if (next !== 'game') homeReturn = null
  if (returning) spotlightId = returning.id
  const prior = $('aside button.selected')?.getBoundingClientRect()
  const back = next === 'library' && page === 'game' && shelfReturn
  if ((back || returning) && animated()) {
    const scene = sceneFrame()
    if (scene) transitionSource = { scene, previous: captureView() }
  } else if (next === 'game' && transitionSource)
    transitionSource.previous = captureView()
  if (next === 'history' && page !== 'history') {
    historyMap = false
    storyLimit = 60
    storyGame = 0
    storyType = ''
  }
  page = next
  filter = back?.filter || ''
  query = back?.query || ''
  onlyFav = back?.onlyFav || false
  if (next !== 'game') shelfReturn = null
  choice = null
  draw()
  window.scrollTo({ top: back?.y || returning?.y || 0, behavior: 'instant' })
  if (returning) {
    const target = $('.rail [data-home][data-id="' + returning.id + '"]')
    if (target) {
      target
        .closest('.rail')
        .scrollTo({ left: returning.x, behavior: 'instant' })
      target.focus({ preventScroll: true })
    }
  }
  if (oldHeader) {
    const scene = $('.scene')
    oldHeader
      .querySelector('section')
      .replaceWith(scene.querySelector('section'))
    oldHeader.classList.add('homeDetail')
    scene.replaceWith(oldHeader)
    revealMenu('homeDetail', prior)
    return
  }
  if ((back || returning) && transitionSource) {
    const target = back
      ? $('.bookcase [data-id="' + back.id + '"]')
      : $('.rail [data-home][data-id="' + returning.id + '"]')
    transitionSource.cover = coverSource(target, true)
  }
  if (back) {
    const target = $('.bookcase [data-id="' + back.id + '"]')
    if (!target) transitionSource = null
    ;(target || $('#search')).focus({ preventScroll: true })
  }
  revealMenu(back || returning ? 'return' : next, prior)
}
async function openGame(id, a) {
  // Keep the click gesture and the cover transition synchronous.
  visit(id, a)
  const ticket = navigationRevision
  const next = await call('state', { view: 'game', id })
  if (
    ticket !== navigationRevision ||
    page !== 'game' ||
    gameId !== id ||
    next.detailId !== id
  )
    return
  data = next
  if (tab === 'times') return
  const body = $('#content .tabBody')
  if (!body) return
  const template = document.createElement('template')
  template.innerHTML = detail()
  const fresh = template.content.querySelector('.tabBody')
  if (fresh && !body.isEqualNode(fresh)) body.replaceWith(fresh)
}
function visit(id, a) {
  carryPreview(id)
  transitionSource = null
  if (page === 'home') {
    const item = $('.rail [data-home][data-id="' + id + '"]')
    transitionSource = coverSource(item)
    if (item) highlight(item)
    homeReturn = item
      ? { id, x: item.closest('.rail').scrollLeft, y: scrollY }
      : null
  }
  if (page === 'library') {
    transitionSource = coverSource($('.bookcase .tile[data-id="' + id + '"]'))
    shelfId = id
    shelfReturn = { id, y: scrollY, query, filter, onlyFav }
  }
  if (data.steamOnline) call('prioritizeSteam', { id }).catch(() => {})
  gameId = id
  pathId = a || preferred(game(id)).id
  tab = 'diary'
  go('game')
  enterTheme(game(id))
}
const hero = front,
  tile = poster
function memory(m) {
  const clip = linkedClip(m.id)
  if (clip) return clipCard(clip)
  const a = pathFor(m.aventura)
  return `<article class="memory">${m.imagen ? `<button class="photo" data-act="zoom" data-id="${m.id}">${photo('memory', m.id)}</button>` : ''}
 <div class="pad"><div class="row"><button class="link" data-act="openPath" data-id="${a.id}">${esc(game(a.juego).titulo)} · ${esc(a.nombre)}</button>
 ${btn('favorite', 'Favorito', 'heart', m.id, 'mini ' + (m.favorito ? 'on' : ''))}</div>
 <p>${esc(m.nota)}</p>${echoLink(m.id)}<div class="row"><time>${when(m.fecha)} · ${local(m.fecha).slice(11, 16)}</time>${btn('editNote', 'Editar', 'pencil', m.id, 'mini')}</div></div></article>`
}
function album(list) {
  return list.length
    ? grid(list, memory, 'grid memories')
    : empty(
        'Sin recuerdos aquí',
        'Guarda una foto o una nota desde una aventura.',
      )
}
function metrics(items) {
  return grid(
    items,
    ([i, t, v]) =>
      `<article class="metric">${icon(i)}<div><span>${t}</span><strong>${esc(v)}</strong></div></article>`,
    'metrics',
  )
}
const home = landing
function libraryList() {
  const list = data.games.filter(
    (g) =>
      (!filter || g.info.estado === filter) &&
      (!onlyFav || g.info.fav) &&
      [g.titulo, g.info.coleccion, g.info.genero, g.info.tienda]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  return shelfView(list)
}
function library() {
  return '<div id="results">' + libraryList() + '</div>'
}
function steamPanel(id) {
  const stats = data.steam.find((x) => x.juego === id)?.datos
  const entries = trophies(id).filter((m) => m.source === 'steam')
  const done = entries.filter((x) => x.done)
  const summary = stats
    ? `<p>${done.length} de ${entries.length} · Actualizado el ${esc(new Date(stats.date).toLocaleString('es-ES'))}</p>
 <details><summary>Ver logros de la cuenta</summary>${entries.map((x) => `<p>${x.done ? '✓' : '○'} ${esc(x.done || !data.prefs.spoilers ? x.name : 'Logro oculto')} ${x.done && x.at ? ' · ' + when(x.at) : ''}</p>`).join('')}</details>`
    : ''
  return (
    heading('Logros de Steam') +
    `<article class="pad">${steamGameStatus(id)}${summary}</article>`
  )
}
function detail() {
  const g = game(gameId),
    a = pathFor(pathId),
    i = g.info
  const tabs = [
    ['diary', 'Aventura'],
    ['times', 'Sesiones'],
    ['profile', 'Ficha'],
    ['extras', 'Colecciones'],
  ]
  let content = ''
  if (tab === 'diary') {
    const entries = memories(a.id)
    const filmButton = entries.some((m) => m.imagen)
      ? btn('film', 'Revive tu aventura', 'play', a.id)
      : ''
    content =
      lastEntry(a) +
      (entries.length > 1
        ? heading('Recuerdos anteriores', filmButton) + album(entries.slice(1))
        : filmButton)
  } else if (tab === 'times') {
    content =
      heading('Historial de sesiones') +
      sessionRows(
        sessionWindow?.id === a.id ? sessionWindow.rows : sessions(a.id),
      )
  } else if (tab === 'profile') {
    content =
      heading(
        'Ficha del juego',
        '<div class="actions">' +
          btn('editGame', 'Editar juego', 'pencil', g.id) +
          btn('trashGame', 'Borrar juego', 'trash-2', g.id, 'danger') +
          '</div>',
      ) +
      `<article class="pad"><div class="actions">${fields(i, ['tienda', 'genero', 'coleccion', 'tier', 'compra'])}
   ${i.nota ? esc(i.nota) + '/10' : ''} ${i.precio ? esc(i.precio) + ' €' : ''} · ${duration(gameTime(g))} estimados · Diario ${duration(g.diaryMs)} · Steam ${duration((g.info.steamMinutes || 0) * 60000)} · Previas ${duration((g.info.horas || 0) * 3600000)}</div><p>${esc([i.studio, i.year].filter(Boolean).join(' · '))}</p><p>${esc(i.description)}</p><p>${esc(i.comentario)}</p><p>${esc(i.favoritos)}</p></article>` +
      heading('Seguimiento automático') +
      `<article class="pad"><p>${esc(g.exe || 'Elige el ejecutable del juego. Mientras Savepoint esté abierto, registrará el tiempo desde la detección hasta el cierre.')}</p>
   <p>${esc(g.launch?.folder || '')} · ${esc(g.platform.mode)}</p><div class="actions">${btn('launchSetup', 'Configurar inicio', 'settings', g.id)}${btn('chooseFolder', 'Carpeta del juego', 'folder-open', g.id)}${btn('link', 'Vincular .exe', 'link', g.id)}${g.exe ? btn('unlink', 'Desvincular', 'x', g.id) : ''}</div></article>` +
      gameClips(g) +
      (kept().some((c) => c.juego === g.id)
        ? heading('Clips de todas las aventuras') +
          clipGrid(kept().filter((c) => c.juego === g.id))
        : '') +
      heading('Comparar aventuras') +
      grid(
        paths(g.id),
        (p) =>
          `<article class="pad"><h3>${esc(p.nombre)}</h3><p>${duration(pathTime(p.id))} · ${memories(p.id).length} recuerdos</p>${fields(p.info, ['personaje', 'clase', 'build', 'estado'])}<p>${esc(p.info.detalles)}</p>${btn('openPath', 'Abrir', 'chevron-right', p.id)}</article>`,
      )
  } else {
    content =
      heading('Colecciones del juego') +
      `<div class="actions">${['personaje', 'vinculo', 'cancion', ...(data.prefs.quiet ? [] : ['logro', 'reto'])].map((t) => btn('new-' + t, kinds[t], 'plus', g.id)).join('')}</div>` +
      (data.prefs.quiet ? '' : steamPanel(g.id)) +
      cardGrid(
        data.cards.filter(
          (c) =>
            c.juego === g.id &&
            (!data.prefs.quiet || !['reto', 'logro'].includes(c.tipo)),
        ),
      )
  }
  return (
    hero(g, a, false, !!homeReturn) +
    `<div class="tabs">${tabs.map(([k, v]) => btn('tab-' + k, v, '', '', tab === k ? 'selected' : '')).join('')}${data.prefs.quiet ? '' : btn('gallery', 'Vitrina', 'trophy', g.id, 'goldTab')}</div>` +
    '<div class="tabBody">' +
    content +
    '</div>'
  )
}
function sessionRows(list, offset = 0) {
  return list.length
    ? list
        .slice(offset, offset + 50)
        .map(
          (
            s,
          ) => `<article class="row line"><div><strong>${esc(game(pathFor(s.aventura).juego).titulo)} · ${esc(pathFor(s.aventura).nombre)}</strong><p>${when(s.inicio)} · ${local(s.inicio).slice(11, 16)} · ${s.auto ? 'Automática' : 'Manual'} ${s.revisar ? ' · Revisar cierre inesperado' : ''}</p></div>
 ${sessionClips(s)}${s.fin == null ? 'En curso' : clock(s.fin - s.inicio) + btn('sessionDiary', 'Diario', 'images', s.id) + btn('session', 'Corregir', 'pencil', s.id)}</article>`,
        )
        .join('') +
        (list.length > offset + 50 || (page === 'game' && sessionWindow?.more)
          ? btn('nextSessions', 'Ver anteriores', 'chevron-right', offset + 50)
          : '')
    : empty('Todavía no hay sesiones')
}
function cardGrid(list) {
  return list.length
    ? grid(list, (c) => {
        const d = c.datos
        return `<article>${c.imagen ? photo('card', c.id, 'portrait') : ''}<div class="pad">
   <div class="row"><small>${kinds[c.tipo]}</small>${btn('card', 'Editar', 'pencil', c.id, 'mini')}</div>
   <h3>${esc(d.nombre)}</h3>
   ${btn('open', game(c.juego).titulo, '', c.juego, 'link')}
   ${c.tipo === 'vinculo' ? ' → ' + btn('open', game(d.destino)?.titulo, '', Number(d.destino), 'link') : ''}
   <p>${esc(d.comentario)}</p>${fields(d, ['rol', 'lista', 'fecha', 'rareza'])}
   ${d.destacado ? ' ★' : ''}${d.hecho ? ' ✓ Conseguido' : ''}
   ${c.tipo === 'cancion' ? btn('play', 'Escuchar', 'play', c.id) : ''}</div></article>`
      })
    : empty(
        'Aún no hay fichas',
        'Añade una desde Colecciones en la ficha de un juego.',
      )
}
function globalCards() {
  const types = {
    history: ['vinculo'],
    music: ['cancion'],
    people: ['personaje'],
  }[page]
  const list = data.cards.filter((c) => types.includes(c.tipo))
  const extra = data.games.length
    ? types.map((t) => btn('new-' + t, kinds[t], 'plus')).join('')
    : ''
  let top = ''
  if (page === 'history') top = heading('Juegos que te abrieron caminos', extra)
  if (page === 'music')
    top =
      heading('Tu música local', extra) +
      `<select id="filter">${options([['', 'Todas las listas'], ...new Set(list.map((c) => c.datos.lista).filter(Boolean))], filter)}</select>`
  if (page === 'people') top = heading('Álbum de personajes', extra)
  return (
    top +
    cardGrid(
      list
        .filter((c) => !filter || c.datos.lista === filter)
        .sort(
          (a, b) => Number(!!b.datos.destacado) - Number(!!a.datos.destacado),
        ),
    ) +
    (page === 'history'
      ? heading('Mi vida jugando') + album(data.memories)
      : '')
  )
}
let duelPair = []
function duel() {
  const pool = data.games.filter(
    (g) => g.info.estado !== 'Pendiente de comprar',
  )
  if (pool.length < 2) return notify('Añade dos juegos para compararlos.')
  const left = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]
  const right = pool[Math.floor(Math.random() * pool.length)]
  duelPair = [left, right]
  modal(
    '¿Cuál elegirías?',
    grid(
      duelPair,
      (g) => tile(g).replace('data-act="open"', 'data-act="vote"'),
      'columns',
    ) +
      '<p>Tu elección suma un voto al juego. La valoración y la tier list se mantienen.</p>',
  )
}
function ranks() {
  const ordered = data.games
    .filter((g) => g.info.nota)
    .sort((a, b) => Number(b.info.nota) - Number(a.info.nota))
  const votes = data.games
    .filter((g) => g.info.votos)
    .sort((a, b) => b.info.votos - a.info.votos)
  return (
    heading('Tier list', btn('duel', 'Duelo de juegos', 'shuffle')) +
    `<p>Arrastra una portada o usa Alt + ↑ y Alt + ↓ para cambiarla de categoría.</p>` +
    [...tiers, '']
      .map(
        (t) =>
          `<div class="tier" data-tier="${t}"><strong>${t || '—'}</strong>${data.games
            .filter((g) => (g.info.tier || '') === t)
            .map(
              (g) =>
                `<button draggable="true" data-act="editGame" data-id="${g.id}">${g.imagen ? photo('game', g.id) : ''}${esc(g.titulo)}</button>`,
            )
            .join('')}</div>`,
      )
      .join('') +
    (votes.length
      ? heading('Victorias en duelos') +
        votes
          .map(
            (g) =>
              `<article class="row line">${esc(g.titulo)}<strong>${g.info.votos}</strong></article>`,
          )
          .join('')
      : '') +
    heading('Por valoración') +
    ordered
      .map(
        (g, i) =>
          `<article class="row line">${i + 1}. ${btn('open', g.titulo, '', g.id, 'link')}<strong>${esc(g.info.nota)} / 10</strong></article>`,
      )
      .join('')
  )
}
function calendar() {
  const days = new Map()
  for (const s of data.events || data.sessions) {
    if (s.fin == null) continue
    let start = s.inicio
    while (start < s.fin) {
      const key = local(start).slice(0, 10)
      const midnight = new Date(start)
      midnight.setHours(24, 0, 0, 0)
      const end = Math.min(+midnight, s.fin)
      days.set(key, (days.get(key) || 0) + end - start)
      start = end
    }
  }
  const date = new Date()
  const year = date.getFullYear()
  const key = local(+date)
  let week = 0,
    month = 0,
    annual = 0
  const cells = []
  for (let i = 0; i < 91; i++) {
    const k = local(+date).slice(0, 10)
    const t = days.get(k) || 0
    if (i < 7) week += t
    cells.unshift(
      `<button title="${when(+date)} · ${duration(t)}" data-act="day" data-id="${+date}" class="level${t === 0 ? 0 : t < 3600000 ? 1 : t < 10800000 ? 2 : 3}" aria-label="${k}"></button>`,
    )
    date.setDate(date.getDate() - 1)
  }
  for (const [k, t] of days) {
    if (k.startsWith(key.slice(0, 7))) month += t
    if (k.startsWith(String(year))) annual += t
  }
  return (
    heading('Actividad · últimos 91 días') +
    `<article class="pad"><div class="calendar">${cells.join('')}</div>
 <p>Últimos 7 días · ${duration(week)}     Este mes · ${duration(month)}     ${year} · ${duration(annual)}</p></article>`
  )
}
function showDay(id) {
  const start = new Date(id)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  const items = (data.events || data.sessions).filter(
    (s) => s.inicio < +end && (s.fin ?? Date.now()) > +start,
  )
  const notes = data.memories.filter((m) => m.fecha >= +start && m.fecha < +end)
  modal(
    when(id),
    items
      .map(
        (s) =>
          `<p>${esc(game(pathFor(s.aventura).juego).titulo)} · ${duration(Math.min(+end, s.fin ?? Date.now()) - Math.max(+start, s.inicio))}</p>`,
      )
      .join('') +
      notes
        .map((m) =>
          linkedClip(m.id)
            ? clipCard(linkedClip(m.id))
            : `<p>${esc(m.nota)}</p>${m.imagen ? photo('memory', m.id, 'full') : ''}`,
        )
        .join('') || empty('Un día sin registros'),
  )
}
function stats() {
  const games = [...data.games].sort((a, b) => gameTime(b) - gameTime(a))
  const cost = games.reduce((sum, g) => sum + Number(g.info.precio || 0), 0)
  const log = (data.events || data.sessions).filter((s) => s.fin != null)
  const t = games.reduce((sum, g) => sum + gameTime(g), 0)
  const visits = new Map()
  for (const s of log) {
    const id = pathFor(s.aventura)?.juego
    if (id && new Date(s.inicio).getFullYear() === new Date().getFullYear())
      visits.set(id, (visits.get(id) || 0) + 1)
  }
  const most = [...visits].sort((a, b) => b[1] - a[1])[0]
  return (
    (most
      ? '<div class="statQuestion"><h2>¿A qué juego volví más veces este año?</h2>' +
        btn('open', game(most[0]).titulo, '', most[0], 'link') +
        ' · ' +
        most[1] +
        ' sesiones</div>'
      : '') +
    metrics([
      ['clock-3', 'Horas registradas', duration(total(log))],
      ['calendar-days', 'Sesiones', log.length],
      ['bookmark', 'Gasto anotado', cost.toFixed(2) + ' €'],
      [
        'gamepad-2',
        'Coste por hora',
        t ? ((cost * 3600000) / t).toFixed(2) + ' €' : '—',
      ],
    ]) +
    calendar() +
    heading('Tiempo por juego') +
    games
      .map(
        (g) =>
          `<article class="row line">${btn('open', g.titulo, '', g.id, 'link')}<progress value="${gameTime(g)}" max="${gameTime(games[0]) || 1}"></progress>${duration(gameTime(g))}</article>`,
      )
      .join('') +
    heading('Historial de sesiones') +
    sessionRows(data.events || data.sessions)
  )
}
let mood = '',
  minutesFree = ''
function candidates() {
  const pool = data.games.filter(
    (g) =>
      (!onlyFav || g.info.fav) &&
      (!filter || filter === g.info.genero) &&
      !['Abandonado', 'Pendiente de comprar'].includes(g.info.estado) &&
      (!mood ||
        (mood === 'new'
          ? !gameTime(g) && !g.info.steamMinutes
          : gameTime(g) || g.info.steamMinutes)),
  )
  if (!minutesFree) return pool
  const fit = pool.filter((g) => {
    return (
      g.sessionCount &&
      g.diaryMs / g.sessionCount <= Number(minutesFree) * 60000
    )
  })
  return fit.length ? fit : pool
}
let todayNew = false
function choose() {
  const tabs =
    '<div class="todayTabs" role="group" aria-label="Jugar hoy">' +
    btn('todayLibrary', 'Mi biblioteca', 'library', '', todayNew ? '' : 'on') +
    btn(
      'todayNew',
      'Recomendados para mí',
      'compass',
      '',
      todayNew ? 'on' : '',
    ) +
    '</div>'
  if (todayNew) return tabs + explore.today()
  const genres = [
    ...new Set(data.games.map((g) => g.info.genero).filter(Boolean)),
  ]
  const sample = candidates()
  const estimate = choice?.sessionCount
    ? Math.round(choice.diaryMs / choice.sessionCount / 60000)
    : null
  return (
    tabs +
    `<section class="drawGame"><div><div class="eyebrow">${sign('orbit')} TU BIBLIOTECA</div>
 <h1>${choice ? esc(choice.titulo) : '¿Qué te apetece <em>hoy?</em>'}</h1>
 <p>${choice ? esc([choice.info.genero, choice.info.estado, choice.info.fav ? 'Entre tus favoritos' : '', estimate !== null ? 'Sesiones de ' + estimate + ' min de media' : minutesFree ? 'Sin duración conocida' : ''].filter(Boolean).join(' · ') || 'Elegido de tu colección') : 'Elige el plan y deja que el azar decida el juego.'}</p>
 <div class="actions">
 <select aria-label="Plan" id="mood">${options(
   [
     ['', 'Cualquier plan'],
     ['new', 'Empezar algo nuevo'],
     ['return', 'Volver a una partida'],
   ],
   mood,
 )}</select>
 <select aria-label="Tiempo disponible" id="minutesFree">${options(
   [
     ['', 'Sin prisa'],
     ['20', '20 minutos'],
     ['45', '45 minutos'],
     ['90', 'Hora y media'],
   ],
   minutesFree,
 )}</select>
 <select aria-label="Género" id="filter">${options([['', 'Cualquier género'], ...genres], filter)}</select>
 ${btn('favs', 'Favoritos', 'heart', '', onlyFav ? 'on' : '')}</div>
 <p>${sample.length} opciones · Se priorizan sesiones que caben en tu tiempo según tu historial.</p>
 <div class="actions">${choice ? btn('open', 'Abrir aventura', 'play', choice.id, 'primary') : ''}${btn('roll', choice ? 'Otra opción' : 'Sorpréndeme', 'shuffle', '', choice ? 'ghost' : 'primary')}</div>
 </div><div class="drawDeck">${arcArt()}${
   choice
     ? poster(choice)
     : sample
         .slice(0, 3)
         .reverse()
         .map((g) => '<div class="thumb">' + coverArt(g) + '</div>')
         .join('') || monogram()
 }</div></section>`
  )
}
function settings() {
  const keys = Array.from({ length: 12 }, (_, i) => [
    'Control+Shift+F' + (i + 1),
    'Ctrl + Mayús + F' + (i + 1),
  ])
  const p = data.prefs
  return (
    heading('Juego en segundo plano') +
    '<article class="pad">' +
    check(
      'detect',
      'Detectar juegos abiertos desde cualquier plataforma',
      p.detect !== false,
    ) +
    check(
      'sessionsAuto',
      'Registrar sesiones al detectar el juego',
      p.sessionsAuto !== false,
    ) +
    check(
      'minimizePlay',
      'Minimizar Savepoint al pulsar Jugar',
      p.minimizePlay !== false,
    ) +
    check(
      'tray',
      'Seguir en la bandeja al cerrar la ventana',
      p.tray !== false,
    ) +
    check('loginWindows', 'Iniciar con Windows', p.loginWindows) +
    check('startHidden', 'Arrancar en la bandeja', p.startHidden) +
    '<p>Usa «Guardar y salir» en la bandeja para finalizar Savepoint. Desactivar la detección o el registro termina la sesión automática en curso.</p>' +
    check(
      'notifyMedia',
      'Notificar al guardar fotos y repeticiones',
      p.notifyMedia !== false,
    ) +
    '<div class="columns">' +
    select(
      'photoKey',
      'Capturar foto',
      keys,
      p.photoKey || 'Control+Shift+F8',
    ) +
    select(
      'clipKey',
      'Guardar repetición',
      keys,
      p.clipKey || 'Control+Shift+F9',
    ) +
    '</div><p>Los atajos se activan durante la sesión con los permisos de cada juego.</p></article>' +
    clipOptions() +
    heading('Cuenta de Steam') +
    steamAccountPanel() +
    (data.matches || [])
      .map(
        ({ game, ids }) =>
          '<section class="panel"><strong>Steam · ' +
          esc(game.name) +
          ' #' +
          game.id +
          '</strong>' +
          ids
            .map((x) =>
              btn(
                'matchConfirm',
                'Vincular a ficha ' + x,
                'link',
                game.id + '-' + x,
              ),
            )
            .join('') +
          btn('matchSeparate', 'Separar', 'plus', game.id) +
          btn('matchIgnore', 'Ignorar', 'x', game.id) +
          '</section>',
      )
      .join('') +
    (data.removedGames?.length
      ? heading('Juegos borrados') +
        '<article class="pad"><p>Estos juegos quedan fuera de la sincronización y no influyen en las recomendaciones. Puedes recuperarlos con sus recuerdos y partidas.</p>' +
        data.removedGames
          .map(
            (g) =>
              '<div class="row"><strong>' +
              esc(g.titulo) +
              '</strong>' +
              btn('recoverGame', 'Restaurar', 'plus', g.id) +
              '</div>',
          )
          .join('') +
        '</article>'
      : '') +
    heading('Inicio') +
    '<article class="pad">' +
    check(
      'summary',
      'Mostrar el resumen de la biblioteca',
      localStorage.getItem('summary') !== 'off',
    ) +
    check(
      'diary',
      'Destacar mi último recuerdo',
      localStorage.getItem('diary') !== 'off',
    ) +
    '</article>' +
    heading('Experiencia') +
    `<article class="pad">${check('mute', 'Silenciar Savepoint', data.prefs.mute)}
    ${check('noHoverMusic', 'Desactivar muestras automáticas de Inicio y las fichas', data.prefs.noHoverMusic)}
    <p>Al detenerte sobre una portada de Inicio durante 750 ms, Savepoint puede consultar Deezer y reproducir una muestra. El modo local evita estas consultas.</p>
    ${check('skipIntro', 'Omitir animación de inicio', data.prefs.skipIntro)}
    ${btn('intro', 'Ver presentación', 'sparkles')}
    ${motionSettings()}
    ${check('personal', 'Usar mi última foto como fondo de aventura', data.prefs.personal)}
    ${check('offline', 'Modo local para catálogos de juegos y música', data.prefs.offline)}
    <p>Al buscar se consulta Steam y Wikipedia. Al abrir Soundtrack, Deezer recibe el título para buscar álbumes. Algunas portadas proceden de Xbox. Tus imágenes guardadas siguen disponibles sin conexión.</p></article>` +
    heading('Preferencias') +
    `<article class="pad">
 ${check('quiet', 'Modo disfrutar · ocultar trofeos y retos', data.prefs.quiet)}
 ${check('autoGoals', 'Crear retos automáticamente si hay una guía de Savepoint · sin eventos opcionales', data.prefs.autoGoals)}
 ${check('spoilers', 'Ocultar detalles de todos los logros pendientes', data.prefs.spoilers)}
${select(
  'market',
  'Región de precios de Steam',
  [
    ['ES', 'España · EUR'],
    ['FR', 'Francia · EUR'],
    ['DE', 'Alemania · EUR'],
    ['GB', 'Reino Unido · GBP'],
    ['US', 'Estados Unidos · USD'],
  ],
  data.prefs.market || 'ES',
)}
 ${select('limit', 'Pausar capturas automáticas si el álbum alcanza (MB)', [128, 256, 512, 1024, 2048], data.prefs.limit || 512)}
 <p>Con una sesión activa siempre se minimiza a la bandeja. Para salir del todo, usa el icono junto al reloj.</p></article>` +
    heading('Datos y privacidad') +
    `<article class="pad"><p>${esc(data.file)}</p><p>La copia incluye fotos y notas. La música y los ejecutables se vinculan por ruta. Conserva los archivos originales.</p>
 <div class="actions">${btn('backup', 'Guardar solo SQLite', 'download')}${btn('portable', 'Exportar con clips y miniaturas', 'folder-open')}${btn('location', 'Cambiar carpeta de biblioteca', 'folder-open')}</div></article>` +
    heading('Juegos vinculados') +
    `<p>Solo se consultan procesos para juegos vinculados. Se mide el tiempo abierto, incluidos menús y pausas. Puedes corregirlo en Sesiones.</p>` +
    data.games
      .filter((g) => g.exe)
      .map(
        (g) =>
          `<article class="row line">${btn('open', g.titulo, '', g.id, 'link')}${btn('unlink', 'Desvincular', 'x', g.id)}</article>`,
      )
      .join('') +
    `<p>Savepoint · 0.25.0</p>`
  )
}
function tick() {
  showClock()
  if ($('#running') && active())
    $('#running').textContent = clock(Math.max(0, Date.now() - active().inicio))
}
function draw() {
  const retaining = page === 'home' && cardRequest?.item && canPlayTheme()
  const railX = retaining ? cardRequest.item.closest('.rail')?.scrollLeft : 0
  if (!retaining && !carryingTheme()) stopCardMusic()
  endExhibit()
  if (data.prefs.quiet && page === 'awards') page = 'home'
  closeContext()
  drawRail()
  const live = active()
  $('#bar').innerHTML =
    `<div class="row"><h2>${page === 'game' ? btn(homeReturn ? 'home' : 'library', homeReturn ? 'Inicio' : 'Biblioteca', 'arrow-left', '', 'link') : pages[page]?.[0] || 'Ajustes'}</h2>
  ${page === 'library' ? '<input type="search" aria-label="Buscar en la biblioteca" id="search" placeholder="Buscar juego, género o colección" value="' + esc(query) + '">' : ''}
  <div class="actions">${live ? '<button class="on" data-act="openPath" data-id="' + live.aventura + '">● <span id="running"></span></button>' : ''}
  ${['library', 'home'].includes(page) ? btn('add', 'Añadir juego', 'plus', '', 'primary') : btn('add', 'Buscar y añadir juego', 'search', '', 'mini')}</div></div>`
  const views = {
    home,
    library,
    game: detail,
    discover: discoverView,
    history: storyView,
    music: musicView,
    people: characterView,
    awards: museum,
    ranks,
    stats,
    settings,
    choose,
    album: () =>
      inbox() +
      '<div class="actions albumMode">' +
      btn('mc-journal', 'Diario', 'images', '', !clipMode ? 'on' : '') +
      btn('mc-album', 'Clips', 'video', '', clipMode ? 'on' : '') +
      '</div>' +
      (clipMode
        ? heading(
            'Clips guardados',
            btn('favs', 'Favoritos', 'heart', '', onlyFav ? 'on' : ''),
          ) + clipGrid(kept().filter((c) => !onlyFav || c.favorito))
        : capsuleShelf() +
          trophyTimeline() +
          heading(
            'Álbum y diario',
            btn('favs', 'Favoritos', 'heart', '', onlyFav ? 'on' : ''),
          ) +
          journal()),
  }
  $('#content').innerHTML =
    (data.monitorError
      ? empty(
          'Seguimiento automático no disponible',
          'Puedes registrar sesiones manualmente.',
        )
      : '') +
    (page === 'home' && data.sessions.some((s) => s.revisar)
      ? btn('stats', 'Hay sesiones interrumpidas. Revisar', 'clock-3')
      : '') +
    views[page]()
  chromeUI()
  if ((page === 'home' && spotlightId) || (page === 'game' && homeReturn))
    changeArt(
      $('.homeScene'),
      $('.homeArt'),
      game(page === 'game' ? gameId : spotlightId),
      true,
    )
  preparePanorama()
  alignRail()
  if (retaining) {
    const next = $('.tile[data-home][data-id="' + cardRequest.id + '"]')
    if (!next) stopCardMusic()
    else {
      cardRequest.item = next
      next.closest('.rail').scrollLeft = railX || 0
      if (!cardAudio.paused) next.classList.add('cardPlaying')
    }
  }
  showTheme()
  if (page === 'awards' && roomId) startExhibit()
  planCapsule()
  if (page === 'music') {
    updateDeck()
    applyTrackFilter()
  }
  tick()
}
function check(name, label, value) {
  return `<label class="check"><input type="checkbox" name="${name}" ${value ? 'checked' : ''}>${esc(label)}</label>`
}
function input(name, label, value = '', attrs = '') {
  return `<label>${label}<input name="${name}" value="${esc(value)}" maxlength="100" ${attrs}></label>`
}
function select(name, label, items, value) {
  return `<label>${label}<select name="${name}">${options(items, value)}</select></label>`
}
function area(name, label, value = '') {
  return `<label>${label}<textarea maxlength="4000" name="${name}">${esc(value)}</textarea></label>`
}
function file(label) {
  return `<label>${label}<input name="foto" type="file" accept="image/png,image/jpeg,image/webp"></label>`
}
async function convert(image) {
  if (!image?.size) return undefined
  if (image.size > 60 * 1024 * 1024)
    throw Error('Elige una foto menor de 60 MB.')
  const bitmap = await createImageBitmap(image)
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height))
  canvas.width = Math.max(1, bitmap.width * scale)
  canvas.height = Math.max(1, bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.88)
}
function modal(title, body, save, remove = '') {
  submitForm = save
  $('form').innerHTML =
    heading(title, btn('cancel', 'Cerrar', 'x', '', 'mini')) +
    body +
    `<div id="error" role="alert"></div>` +
    (save
      ? `<footer>${remove}${btn('cancel', 'Cancelar')}<button class="primary" type="submit">Guardar</button></footer>`
      : '')
  $('dialog').showModal()
  $('dialog').scrollTop = 0
}
function editGame(g) {
  const i = g?.info || {}
  modal(
    g ? 'Editar juego' : 'Añadir juego',
    input('titulo', 'Nombre del juego', g?.titulo, 'required autofocus') +
      (!g
        ? input('nombre', 'Primera aventura', 'Mi primera partida', 'required')
        : '') +
      (g && !data.prefs.offline
        ? btn('artwork', 'Buscar portada y fondo', 'search', g.id)
        : '') +
      file('Portada personalizada') +
      `<div class="columns">` +
      select('estado', 'Estado', statuses, i.estado) +
      input('tienda', 'Tienda', i.tienda) +
      input('genero', 'Género', i.genero) +
      input('coleccion', 'Colección', i.coleccion) +
      input('compra', 'Fecha de compra', i.compra, 'type="date"') +
      input(
        'precio',
        'Precio (€)',
        i.precio,
        'type="number" step=".01" min="0"',
      ) +
      input(
        'nota',
        'Valoración sobre 10',
        i.nota,
        'type="number" min="0" max="10" step=".1"',
      ) +
      select('tier', 'Tier list', [['', 'Sin clasificar'], ...tiers], i.tier) +
      input(
        'horas',
        'Horas anteriores al registro',
        i.horas,
        'type="number" min="0" step=".01" max="1000000"',
      ) +
      `</div>` +
      select(
        'capturas',
        'Capturas de la ventana vinculada durante la sesión',
        [
          ['', 'Desactivadas'],
          ['azar', 'Aleatorias · cada 10 a 40 minutos'],
          ['15', 'Cada 15 minutos'],
          ['30', 'Cada 30 minutos'],
          ['60', 'Cada hora'],
        ],
        i.capturas,
      ) +
      '<p>Solo con el juego en primer plano. Al activar las capturas puedes usar ' +
      esc(data.prefs.photoKey || 'Control+Shift+F8') +
      '. Algunos juegos no permiten capturas.</p>' +
      check('fav', 'Juego favorito', i.fav) +
      area(
        'favoritos',
        'Mis favoritos · personajes, música, misiones…',
        i.favoritos,
      ) +
      area('comentario', 'Lo que significa para mí', i.comentario),
    async ({ titulo, nombre, foto, ...info }) => {
      const id = await call('game', {
        id: g?.id,
        titulo,
        nombre,
        foto,
        info: { ...i, ...info },
      })
      if (!g) {
        data = await call('state')
        audio.muted = previewAudio.muted = !!data.prefs.mute
        visit(id)
      }
    },
  )
}
function editPath(a) {
  const i = a?.info || {}
  modal(
    a ? 'Editar aventura' : 'Nueva aventura',
    input('nombre', 'Nombre', a?.nombre, 'required') +
      `<div class="columns">` +
      input('personaje', 'Personaje o mundo', i.personaje) +
      input('clase', 'Clase u origen', i.clase) +
      input('dificultad', 'Dificultad', i.dificultad) +
      select(
        'estado',
        'Estado',
        ['En curso', 'En pausa', 'Terminada'],
        i.estado,
      ) +
      `</div>` +
      input('build', 'Build y equipo', i.build) +
      area('volver', 'Para la próxima sesión', i.volver) +
      area('detalles', 'Decisiones, compañeros, mods y final', i.detalles),
    async ({ nombre, ...info }) => {
      pathId = await call('adventure', {
        id: a?.id,
        juego: a?.juego || gameId,
        nombre,
        info: { ...i, ...info },
      })
      tab = 'diary'
    },
  )
}
function removeButton(kind, id) {
  return id ? btn('remove-' + kind, 'Eliminar', 'trash-2', id, 'danger') : ''
}
function sessionDiary(id) {
  const s = sessionById(id)
  if (!s?.fin || $('dialog').open) return
  const a = pathFor(s.aventura),
    g = game(a.juego)
  const photos = data.memories.filter((m) => m.sesion === id && m.imagen)
  const clipsSaved = kept().filter((c) => c.sesion === id)
  const issue = data.moments.issues.find((x) => x.sesion === id)?.issue
  modal(
    'Diario · ' + esc(g.titulo),
    '<div class="row"><strong>' +
      esc(a.nombre) +
      '</strong><b>' +
      clock(s.fin - s.inicio) +
      '</b></div><p>' +
      when(s.inicio) +
      ' · ' +
      photos.length +
      ' capturas · ' +
      clipsSaved.length +
      ' clips guardados</p>' +
      '<div class="journalStrip">' +
      photos.map((m) => photo('memory', m.id, '')).join('') +
      clipsSaved.map(still).join('') +
      '</div>' +
      (s.revisar
        ? '<p>La sesión necesita revisión. Comprueba el tiempo y el ejecutable en Ficha.</p>'
        : '') +
      (issue ? '<p>' + esc(issue) + '</p>' : '') +
      (!data.moments.enabled || !data.moments.approved.includes(g.id)
        ? '<p>Clips sorpresa sin activar para este juego. Puedes autorizarlos en Ficha → Configurar clips.</p>'
        : data.moments.replay
          ? '<p>Modo repetición activo. Para recibir propuestas automáticas, elige Clips sorpresa.</p>'
          : !clipsSaved.length && data.moments.approved.includes(g.id)
            ? '<p>Sin clips guardados. Se requieren foco estable, una espera aleatoria y al menos 15 segundos de vídeo válido.</p>'
            : '') +
      select('animo', '¿Qué tal la sesión?', [
        '',
        'Genial',
        'Bien',
        'Normal',
        'Regular',
        'Mal',
      ]) +
      area('nota', '¿Qué quieres recordar de esta partida?', '') +
      file('Añadir capturas · hasta seis').replace(
        'type="file"',
        'type="file" multiple',
      ) +
      '<p>El tiempo ya está guardado. Puedes cerrar sin escribir.</p>',
    async (v) => {
      await call('journal', {
        id,
        animo: v.animo,
        nota: [v.animo, v.nota].filter(Boolean).join('\n'),
        photos: v.photos,
        foto: v.foto,
      })
      notify('Sesión guardada en tu historia')
    },
    btn('session', 'Corregir tiempo', 'clock-3', id, 'link') +
      (g.exe
        ? btn('mc-permit', 'Configurar clips', 'video', g.id, 'link')
        : ''),
  )
}
function note(id, m, title = 'Guardar recuerdo') {
  modal(
    title,
    input(
      'fecha',
      'Fecha y hora',
      local(m?.fecha ?? Date.now()),
      'type="datetime-local" step="1" required',
    ) +
      area('nota', '¿Qué quieres recordar?', m?.nota) +
      (!m
        ? select('animo', '¿Cómo te lo has pasado?', [
            '',
            'Genial',
            'Bien',
            'Normal',
            'Regular',
            'Mal',
          ]) + input('actividad', 'Actividad o compañía')
        : '') +
      file(m?.imagen ? 'Cambiar imagen' : 'Foto opcional'),
    ({ fecha, nota, foto, animo, actividad }) =>
      call('memory', {
        aventura: id,
        id: m?.id,
        fecha: +new Date(fecha),
        nota: [nota, animo, actividad].filter(Boolean).join('\n'),
        foto,
      }),
    removeButton('memory', m?.id),
  )
}
let slides, slideFrame
function film(id) {
  const a = pathFor(id)
  const photos = memories(id)
    .filter((m) => m.imagen)
    .reverse()
  if (!photos.length)
    return notify('Añade una foto a esta aventura para empezar.')
  let index = 0
  const frame = () => {
    const m = photos[index++]
    if (!m) {
      clearInterval(slides)
      slideFrame = undefined
      $('#frame').innerHTML =
        heading(a.nombre) +
        `<p>${duration(pathTime(id))} · ${photos.length} fotos · ${pathCount(id)} sesiones</p>` +
        btn('film', 'Volver a ver', 'play', id)
      return
    }
    $('#frame').innerHTML =
      photo('memory', m.id, 'full') + `<p>${when(m.fecha)} · ${esc(m.nota)}</p>`
  }
  modal(game(a.juego).titulo, '<div id="frame"></div>')
  frame()
  slideFrame = frame
  slides = setInterval(frame, 4500)
}
function session(s) {
  const a = pathFor(s.aventura)
  modal(
    'Corregir sesión',
    '<p>Cambiar la partida reasigna toda la sesión y sus clips. No se duplican las horas.</p>' +
      select(
        'aventura',
        'Aventura',
        paths(a.juego).map((p) => [p.id, p.nombre]),
        a.id,
      ) +
      input(
        'inicio',
        'Inicio',
        local(s.inicio),
        'type="datetime-local" step="1" required',
      ) +
      input(
        'fin',
        'Fin',
        local(s.fin),
        'type="datetime-local" step="1" required',
      ),
    (f) =>
      call('session', {
        id: s.id,
        aventura: +f.aventura,
        inicio: +new Date(f.inicio),
        fin: +new Date(f.fin),
      }),
  )
}
function editCard(tipo, id, c) {
  const d = c?.datos || {}
  const games = data.games.map((g) => [g.id, g.titulo])
  if (tipo === 'vinculo' && games.length < 2)
    return notify('Añade un segundo juego para crear una influencia.')
  const source = id
    ? `<p>${esc(game(id).titulo)}</p>`
    : select('juego', 'Juego', games)
  if (tipo === 'cancion' && !c)
    return modal(
      'Vincular música',
      source + '<p>Se abrirá el selector de archivos de audio.</p>',
      (f) => call('music', { id: id || +f.juego }),
    )
  modal(
    kinds[tipo],
    source +
      (tipo === 'vinculo'
        ? select(
            'destino',
            'Me llevó a jugar a',
            games.filter(([k]) => k !== id),
            d.destino || games[1][0],
          )
        : '') +
      input(
        'nombre',
        tipo === 'vinculo' ? 'Motivo' : 'Nombre',
        d.nombre,
        'required',
      ) +
      (tipo === 'personaje'
        ? input('rol', 'Papel en la historia', d.rol) +
          input('origen', 'Facción u origen', d.origen) +
          input('equipo', 'Habilidades o equipo', d.equipo) +
          area('decision', 'Una decisión que recuerdas', d.decision)
        : '') +
      (tipo === 'cancion'
        ? input('lista', 'Lista de reproducción', d.lista)
        : '') +
      (['logro', 'reto'].includes(tipo)
        ? check('hecho', 'Conseguido', d.hecho) +
          input('fecha', 'Fecha', d.fecha, 'type="date"') +
          input('rareza', 'Rareza o dificultad personal', d.rareza)
        : '') +
      check('destacado', 'Destacar', d.destacado) +
      area('comentario', 'Mi recuerdo', d.comentario) +
      file('Imagen'),
    ({ juego, foto, ...datos }) =>
      call('card', { id: c?.id, tipo, juego: id || +juego, datos, foto }),
    removeButton('card', c?.id),
  )
}
const audio = $('audio')
let playing
function play(id) {
  stopSample()
  const track = by(data.cards, id)
  playing = id
  $('#player').hidden = false
  $('#player strong').textContent = track.datos.nombre
  audio.src = 'album://music/' + id
  audio
    .play()
    .catch(() =>
      notify('No se pudo reproducir. Comprueba el archivo original.'),
    )
}
audio.onended = () => {
  const list = cards('cancion').filter(
    (c) => c.datos.lista === by(data.cards, playing)?.datos.lista,
  )
  const next = list[list.findIndex((c) => c.id === playing) + 1]
  if (next) play(next.id)
}
async function action(key, id) {
  if (key.startsWith('ds-')) return discoverAction(key.slice(3), id)
  if (key.startsWith('mc-')) return momentAction(key.slice(3), id)
  if (key === 'railToggle') {
    localStorage.setItem(
      'wide',
      document.body.classList.contains('wide') ? '0' : '1',
    )
    drawRail()
    alignRail()
    return
  }
  if (key === 'savedJournal') {
    $('#toast').hidden = true
    clipMode = false
    go('album')
    $('nav [data-act=album]').focus({ preventScroll: true })
    const ticket = navigationRevision
    const next = await call('state', { view: 'album' })
    if (ticket === navigationRevision && page === 'album') {
      data = next
      draw()
      $('nav [data-act=album]').focus({ preventScroll: true })
    }
    return
  }
  if (key === 'gameContent') return showDlc(id)
  if (key === 'moreGame') return openContext()
  if (key === 'nextSessions') {
    if (page === 'game' && sessionWindow?.rows.length <= id)
      await readSessions(true)
    const list =
      page === 'game' ? sessionWindow.rows : data.events || data.sessions
    const next = $('[data-act=nextSessions]')
    if (next) next.outerHTML = sessionRows(list, id)
    return
  }
  if (key === 'libraryPage') {
    clearTimeout(shelfTimer)
    shelfId = id
    $('#results').innerHTML = libraryList()
    $('.bookcase [data-id="' + id + '"]')?.focus()
    return
  }
  if (key.startsWith('shelf-') || key === 'fold') {
    if (key === 'fold')
      localStorage.setItem(
        'folded',
        localStorage.getItem('folded') === '1' ? '0' : '1',
      )
    else localStorage.setItem('shelf', key.slice(6))
    $('#results').innerHTML = libraryList()
    $('#results [data-act="' + key + '"]')?.focus({ preventScroll: true })
    return
  }
  if (key === 'awards' || key === 'gallery') resetCollection()
  if (key === 'home' && data.view !== 'summary')
    data = await call('state', { view: 'summary', id: 0 })
  if (key === 'gallery') data = await call('state', { id, view: 'summary' })
  if (['awards', 'album', 'stats', 'history', 'music'].includes(key))
    data = await call('state', { view: key })
  if (key === 'pr-info') {
    const m = by(data.medals, id)
    if (m) await enrichMedals([m])
  }
  if (key === 'awards') roomId = 0
  if (key === 'gallery') {
    call('achievementGroups', { id }).catch(() => {})
    if (data.steamOnline) call('prioritizeSteam', { id }).catch(() => {})
    roomId = id
    go('awards')
    if (
      data.prefs.autoGoals &&
      !active() &&
      !data.collections.some((c) => c.juego === id) &&
      !data.steam.some((s) => s.juego === id) &&
      !data.steamOnline
    ) {
      await call('generate', { id, edition: game(id).info.tienda || '' })
      await refresh()
    }
    return
  }
  if (key === 'roomEdit') return editRoom()

  if (key === 'roomReturn') {
    return openGame(roomId)
  }
  if (key.startsWith('pr-')) return collectionAction(key.slice(3), id)
  if (key === 'roomSpin') return ceremony()
  if (key === 'roomSkip') return finishReveal()
  if (key === 'roomPost') return postcard()

  if (key === 'music') return goMusic(id || (page === 'game' ? gameId : 0))
  if (key === 'intro') return showIntro(true)
  if (Object.hasOwn(pages, key) || key === 'settings') return go(key)
  if (key.startsWith('tab-')) {
    if (key === 'tab-times') await readSessions()
    tab = key.slice(4)
    const template = document.createElement('template')
    template.innerHTML = detail()
    const prev = $('.tabs .selected')?.getBoundingClientRect()
    $('.tabBody').replaceWith(template.content.querySelector('.tabBody'))
    document
      .querySelectorAll('.tabs [data-act^="tab-"]')
      .forEach((b) => b.classList.toggle('selected', b.dataset.act === key))
    revealMenu('tab')
    const selected = $('.tabs .selected')
    if (prev && selected && feedback()) {
      const box = selected.getBoundingClientRect()
      selected.animate(
        [
          {
            transform:
              'translateX(' +
              (prev.left - box.left) +
              'px) scaleX(' +
              prev.width / box.width +
              ')',
          },
          { transform: 'none' },
        ],
        { pseudoElement: '::after', duration: 185, easing: 'ease-out' },
      )
    }
    return
  }
  if (key.startsWith('new-')) return editCard(key.slice(4), id)
  if (key.startsWith('remove-')) {
    if (
      !confirm('¿Eliminar esta entrada de la biblioteca? No podrás deshacerlo.')
    )
      return
    const kind = key.slice(7)
    await call('remove', { kind, id })
    if (kind === 'card' && playing === id) {
      audio.pause()
      $('#player').hidden = true
    }
    $('dialog').close()
    return refresh()
  }
  switch (key) {
    case 'journeys':
      return chooseJourney()
    case 'chooseAdventure':
      $('dialog').close()
      return visit(gameId, id)
    case 'pinJourney': {
      const aventura = game(gameId).elegida === id ? null : id
      await call('pin', { juego: gameId, aventura })
      await refresh()
      chooseJourney()
      return
    }
    case 'letter':
      return writeLetter(id)
    case 'reveal':
      return openLetter(id)
    case 'choosePlayer': {
      const eligible = data.paths.filter(
        (a) => !castGame || a.juego === castGame,
      )
      return modal(
        'Elige una partida',
        '<p>Guarda el personaje, la clase y el equipo en su partida. Puedes volver aquí para actualizarlos.</p>' +
          select(
            'path',
            'Partida',
            eligible.map((a) => [
              a.id,
              game(a.juego).titulo + ' · ' + a.nombre,
            ]),
            eligible[0]?.id,
          ) +
          btn('playerDetails', 'Continuar', 'chevron-right', '', 'primary'),
      )
    }
    case 'playerDetails': {
      const a = pathFor(Number($('form [name=path]').value))
      $('dialog').close()
      return editPath(a)
    }
    case 'trashGame':
      return modal(
        'Borrar de Savepoint',
        '<p>¿Retirar <strong>' +
          esc(game(id).titulo) +
          '</strong> de la biblioteca? Steam no volverá a añadirlo al sincronizar. El juego seguirá en tu cuenta y podrás recuperar tus datos desde Ajustes.</p><div class="actions">' +
          btn('cancel', 'Cancelar') +
          btn('confirmTrash', 'Borrar juego', 'trash-2', id, 'danger') +
          '</div>',
      )
    case 'confirmTrash':
      await call('removeGame', { id })
      $('dialog').close()
      stopCardMusic()
      stopSample()
      if (by(data.cards, playing)?.juego === id) {
        audio.pause()
        $('#player').hidden = true
      }
      shelfReturn = null
      homeReturn = null
      roomId = 0
      data = await call('state')
      go('library')
      return notify('Juego retirado. Puedes recuperarlo en Ajustes.')
    case 'matchConfirm':
    case 'matchIgnore':
    case 'matchSeparate': {
      const [product, target] = String(id).split('-').map(Number)
      await call('resolveMatch', {
        id: product,
        target,
        choice: key.slice(5).toLowerCase(),
      })
      return refresh()
    }
    case 'recoverGame':
      await call('restoreGame', { id })
      await refresh()
      return notify('Juego restaurado')
    case 'showMap':
      historyMap = !historyMap
      data = await call('state')
      mapTrail.length = 0
      return draw()
    case 'moreStory':
      storyLimit += 60
      data = await call('state')
      return draw()
    case 'mapBack':
      focusGame = mapTrail.pop()
      draw()
      return revealMenu('map')
    case 'focusMap':
      historyMap = true
      if (focusGame !== id) mapTrail.push(focusGame)
      focusGame = id
      draw()
      return revealMenu('map')
    case 'cancel':
      return $('dialog').close()
    case 'open':
      return openGame(id)
    case 'openPath':
      return openGame(pathFor(id).juego, id)
    case 'add':
      return searchModal()
    case 'manual': {
      const inSearch = !!$('#lookup')
      const target = inSearch ? catalogTarget : null
      editGame(target)
      if (inSearch && !target) $('form').elements.titulo.value = previousQuery
      return
    }
    case 'artwork':
      return searchModal(game(id), game(id).titulo)
    case 'result':
      return chooseCatalog(catalogRows[id], catalogTarget)
    case 'featured':
      catalogTarget = null
      previousQuery = ''
      return chooseCatalog(featuredSet[id])
    case 'backSearch':
      return searchModal(catalogTarget, previousQuery)
    case 'left':
    case 'right':
      $('.rail').scrollBy({
        left: (key === 'right' ? 1 : -1) * $('.rail').clientWidth * 0.8,
        behavior: animated() ? 'smooth' : 'instant',
      })
      return
    case 'mute':
      await call('prefs', { ...data.prefs, mute: !data.prefs.mute })
      await refresh()
      if (page === 'game' && !data.prefs.mute) enterTheme(game(gameId))
      tone('open')
      return
    case 'editGame':
      return editGame(game(id))
    case 'addPath':
      $('dialog').close()
      return editPath()
    case 'editPath':
      return editPath(pathFor(id))
    case 'note':
      return note(id)
    case 'editNote': {
      if (linkedClip(id)) return momentAction('edit', linkedClip(id).id)
      const m = by(data.memories, id)
      return note(m.aventura, m, 'Editar recuerdo')
    }
    case 'duel':
      return duel()
    case 'vote': {
      const g = game(id)
      await call('game', {
        id,
        titulo: g.titulo,
        info: { ...g.info, votos: (g.info.votos || 0) + 1 },
      })
      $('dialog').close()
      await refresh()
      return notify('Voto para ' + g.titulo)
    }
    case 'day':
      return showDay(id)
    case 'film':
      return film(id)
    case 'zoom': {
      const m = by(data.memories, id)
      return modal(
        when(m.fecha),
        photo('memory', id, 'full') + `<p>${esc(m.nota)}</p>`,
      )
    }
    case 'sessionDiary':
      return reviewSession(id)
    case 'session':
      return session(sessionById(id))
    case 'card': {
      const c = by(data.cards, id)
      return editCard(c.tipo, c.juego, c)
    }
    case 'play':
      return play(id)
    case 'playGame':
    case 'launchSetup': {
      const g = game(id)
      const mode = g.platform.mode
      if (key === 'playGame' && (mode !== 'local' || g.exe)) {
        await call('playGame', { id })
        return refresh()
      }
      return modal(
        'Iniciar · ' + esc(g.titulo),
        select('mode', 'Plataforma', data.adapters, mode) +
          input(
            'code',
            'Identificador del juego',
            g.launch?.code || g.info.appid || '',
          ).replace('maxlength="100"', 'maxlength="370"') +
          '<p>Steam y GOG usan un número de juego. En Epic indica el AppName del manifiesto. Para el inicio local elige el .exe del juego al guardar.</p><p>Si la detección falla, vincula el ejecutable real o la carpeta exclusiva del juego en Seguimiento automático. Cambiar la carpeta borra el vínculo y el permiso de vídeo.</p>',
        async (v) => {
          if (v.mode === 'local' && !g.exe) {
            await call('link', { id })
            const state = await call('state')
            if (!state.games.find((g) => g.id === id)?.exe) return
          }
          await call('configureLaunch', {
            id,
            mode: v.mode,
            code: v.code.trim(),
          })
        },
      )
    }
    case 'chooseFolder':
      await call(key, { id })
      break
    case 'start':
      await call('start', { id })
      break
    case 'stop':
      const was = active()
      await call('end', { id })
      await refresh()
      if (was && !reviewState) await reviewSession(was.id)
      return
    case 'favorite':
    case 'link':
    case 'unlink':
      await call(key, { id })
      break
    case 'location':
      return call('location')
    case 'portable': {
      const path = await call('portable')
      if (path) notify('Exportación verificada en ' + path)
      return
    }
    case 'backup':
      if (await call('backup')) notify('Copia de seguridad guardada')
      return
    case 'favs':
      onlyFav = !onlyFav
      choice = null
      return draw()
    case 'todayLibrary':
    case 'todayNew':
      todayNew = key === 'todayNew'
      return draw()
    case 'roll': {
      const available = candidates()
      const pool =
        available.length > 1
          ? available.filter((g) => g.id !== choice?.id)
          : available
      choice = pool[Math.floor(Math.random() * pool.length)]
      if (!choice) notify('No hay juegos con esos filtros.')
      return draw()
    }
  }
  await refresh()
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-act]')
  if (button)
    action(
      button.dataset.act,
      button.dataset.act === 'matchConfirm'
        ? button.dataset.id
        : Number(button.dataset.id),
    ).catch((err) => notify(err.message))
})
$('form').onsubmit = async (e) => {
  e.preventDefault()
  const form = e.target
  if (!submitForm || form.inert) return
  const values = Object.fromEntries(new FormData(form))
  for (const box of form.querySelectorAll('[type=checkbox]'))
    values[box.name] = box.checked
  form.inert = true
  try {
    if (form.elements.foto?.multiple) {
      const files = Array.from(form.elements.foto.files)
      if (files.length > 6) throw Error('Elige hasta seis capturas.')
      values.photos = []
      for (const image of files.slice(1))
        values.photos.push(await convert(image))
      values.foto = files[0]
    }
    if (values.foto) values.foto = await convert(values.foto)
    const memorySaved =
      Object.hasOwn(values, 'nota') &&
      Object.hasOwn(values, 'fecha') &&
      Object.hasOwn(values, 'animo')
    await submitForm(values)
    $('dialog').close()
    await refresh()
    if (memorySaved) {
      notify('Guardado en tu historia')
      $('#toast').insertAdjacentHTML(
        'beforeend',
        btn('savedJournal', 'Abrir álbum', '', '', 'link'),
      )
      markMemory(values.foto)
    }
  } catch (err) {
    $('#error').textContent = err.message
    $('#error').scrollIntoView()
  } finally {
    form.inert = false
  }
}
$('dialog').oncancel = (e) => {
  if ($('form').inert) e.preventDefault()
}
$('dialog').onclose = () => {
  if ($('dialog').open) return
  const password = $('input[type=password]')
  if (password) password.value = ''
  $('dialog video')?.pause()
  clearInterval(slides)
  slideFrame = undefined
  ++searchSerial
  clearTimeout(debounceId)
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    query = e.target.value
    $('#results').innerHTML = libraryList()
    preparePanorama()
  }
})
document.addEventListener('change', async (e) => {
  const el = e.target
  if (page === 'settings' && ['summary', 'diary'].includes(el.name)) {
    localStorage.setItem(el.name, el.checked ? 'on' : 'off')
    return
  }
  if (['storyType', 'storyGame', 'castGame'].includes(el.id)) {
    if (el.id === 'storyType') storyType = el.value
    if (el.id === 'storyGame') storyGame = +el.value
    if (el.id === 'castGame') castGame = +el.value
    storyLimit = 60
    if (page === 'history') data = await call('state')
    draw()
    document.getElementById(el.id)?.focus({ preventScroll: true })
    return
  }
  if (el.id === 'mapCenter') {
    if (focusGame !== +el.value) mapTrail.push(focusGame)
    focusGame = +el.value
    draw()
    revealMenu('map')
  }
  if (['mood', 'minutesFree'].includes(el.id)) {
    if (el.id === 'mood') mood = el.value
    else minutesFree = el.value
    choice = null
    draw()
    $('#' + el.id).focus()
    return
  }
  if (el.id === 'filter') {
    filter = el.value
    choice = null
    draw()
  }
  if (
    page === 'settings' &&
    el.closest('#content') &&
    (el.type === 'checkbox' ||
      el.name === 'limit' ||
      ['motion', 'photoKey', 'clipKey', 'market'].includes(el.name))
  ) {
    if (
      (el.name === 'photoKey' &&
        el.value === (data.prefs.clipKey || 'Control+Shift+F9')) ||
      (el.name === 'clipKey' &&
        el.value === (data.prefs.photoKey || 'Control+Shift+F8'))
    ) {
      notify('Elige dos atajos distintos.')
      return refresh()
    }
    await call('prefs', {
      ...data.prefs,
      [el.name]: ['motion', 'photoKey', 'clipKey', 'market'].includes(el.name)
        ? el.value
        : el.name === 'limit'
          ? +el.value
          : el.checked,
    })
    await refresh()
  }
})
document.ondragstart = (e) => {
  const b = e.target.closest('[draggable=true]')
  if (b) e.dataTransfer.setData('application/x-game', b.dataset.id)
}
function dropTarget(el) {
  $('.tier.drop')?.classList.remove('drop')
  el?.classList.add('drop')
}
document.ondragover = (e) => {
  const row = e.target.closest('.tier')
  if (row) e.preventDefault()
  dropTarget(row)
}
document.ondragend = () => dropTarget()
document.addEventListener('keydown', async (e) => {
  const b = e.target.closest?.('.tier [draggable]')
  if (!b || !e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
  e.preventDefault()
  const rows = [...document.querySelectorAll('.tier')]
  const row =
    rows[rows.indexOf(b.closest('.tier')) + (e.key === 'ArrowDown' ? 1 : -1)]
  if (!row) return
  const g = game(b.dataset.id)
  try {
    await call('game', {
      id: g.id,
      titulo: g.titulo,
      info: { ...g.info, tier: row.dataset.tier },
    })
    await refresh()
    $('.tier [data-id="' + g.id + '"]')?.focus()
  } catch (err) {
    notify(err.message)
  }
})
document.ondrop = async (e) => {
  e.preventDefault()
  const target = e.target.closest('.tier'),
    g = game(e.dataTransfer.getData('application/x-game'))
  if (target && g) {
    await call('game', {
      id: g.id,
      titulo: g.titulo,
      info: { ...g.info, tier: target.dataset.tier },
    })
    await refresh()
  }
}
let clockTimer,
  dirty = false,
  pendingMessage = ''
function clockVisibility() {
  clearInterval(clockTimer)
  document.body.classList.toggle('suspended', document.hidden)
  if (!document.hidden) clockTimer = setInterval(tick, 1000)
}
clockVisibility()
bridge.onChange((msg) => {
  if (document.hidden) {
    dirty = true
    if (msg) pendingMessage = msg
    return
  }
  if (msg) notify(msg)
  const focused = document.activeElement,
    wasPage = page
  const cursor =
    focused.id === 'search'
      ? [focused.selectionStart, focused.selectionEnd]
      : null
  refresh().then(() => {
    if (page !== wasPage || $('dialog').open) return
    if (cursor && $('#search')) {
      $('#search').focus({ preventScroll: true })
      $('#search').setSelectionRange(...cursor)
    } else if (focused.matches('.bookcase .tile')) {
      $('.bookcase [data-id="' + focused.dataset.id + '"]')?.focus({
        preventScroll: true,
      })
    }
  })
})
document.addEventListener('visibilitychange', async () => {
  clockVisibility()
  if (document.hidden) {
    if (!$('#intro').hidden) dismissIntro(true)
    clearInterval(slides)
    stopCardMusic()
    endExhibit()
    if (typeof Exhibit !== 'undefined') Exhibit.releaseCache()
    return
  }
  if (!data) return
  if (slideFrame) slides = setInterval(slideFrame, 4500)
  tick()
  if (dirty) {
    dirty = false
    await refresh()
    if (pendingMessage) notify(pendingMessage)
    pendingMessage = ''
  } else if (page === 'awards' && roomId) {
    startExhibit()
  }
  presentEarned()
})
const ready = (async () => {
  const [catalog, state] = await Promise.all([
    call('search', { query: '' }).catch(() => ({ items: [] })),
    call('state'),
  ])
  featuredSet = catalog.items
  data = state
  for (const id of pendingReviews()) queuedReview.add(id)
  audio.muted = previewAudio.muted = !!data.prefs.mute
  draw()
  presentEarned()
})()
const coldMode = bridge.intro
if (coldMode) showIntro(false, coldMode)
