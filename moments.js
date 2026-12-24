let reviewState,
  clipMode = false,
  queuedReview = new Set(),
  clipResume
const clips = () => data.moments?.clips || []
const kept = () => clips().filter((c) => c.estado === 'saved')
const linkedClip = (id) => kept().find((c) => c.recuerdo === id)
const pendingClips = (id) =>
  clips().filter((c) => c.estado === 'pending' && (!id || c.sesion === id))
const sizeText = (b) =>
  b > 1024 ** 3
    ? (b / 1024 ** 3).toFixed(1) + ' GB'
    : (b / 1024 ** 2).toFixed(1) + ' MB'
const clipTime = (c) => local(c.fecha).slice(11, 19)
const clipLength = (c) =>
  String(Math.floor(c.ms / 60000)).padStart(2, '0') +
  ':' +
  String(Math.floor(c.ms / 1000) % 60).padStart(2, '0')
const clipOffset = (c) =>
  'Minuto ' + Math.max(0, Math.floor((c.fecha - c.inicio) / 60000))
const still = (c) =>
  '<img alt="" loading="lazy" src="album://still/' + c.id + '">'
const clipTitle = (c) => c.titulo || game(c.juego).titulo + ' · ' + clipTime(c)
function clipOptions() {
  const m = data.moments
  return (
    heading('Clips y repeticiones') +
    `<article class="pad clipSetup"><div class="row"><strong>${m.enabled ? 'Activados para ' + m.approved.length + ' juegos' : 'En pausa'}</strong>${btn('mc-options', 'Configurar', 'sliders-horizontal')}</div>
 <p>${m.replay ? 'Repetición de hasta ' + m.replay + ' s' : 'Clips sorpresa de 15–30 s'} · Vídeo local sin sonido. Autoriza cada ejecutable en la pestaña Ficha de su juego.</p>
 <p>${esc(m.base)}</p><p>Temporales · ${sizeText(m.usage.temp)} de ${m.limit} MB　/　Guardados · ${sizeText(m.usage.saved)}　/　Miniaturas · ${sizeText(m.usage.thumbs)}　/　Libres · ${sizeText(m.free)}</p>
 <p>${esc(m.problem || (m.recording ? 'Grabando una ventana autorizada.' : 'Sin grabación en curso.'))}</p>
 ${btn('mc-folder', 'Carpeta para los próximos clips', 'folder-open')}
 <p>La copia de SQLite incluye las referencias. Conserva también las carpetas Savepoint-Clips de cada disco.</p></article>`
  )
}
function configureClips(g) {
  const m = data.moments,
    allowed = g && m.approved.includes(g.id)
  modal(
    g ? 'Clips · ' + g.titulo : 'Clips sorpresa',
    '<p>Solo se graba la ventana del ejecutable autorizado en primer plano. Sin micrófono, sonido del sistema ni escritorio. Windows puede señalar la ventana capturada.</p>' +
      '<p>Deja Savepoint abierto. Puedes pausar los clips desde la bandeja. Con clips sorpresa podrás elegir hasta tres al terminar.</p><p class="clipPath">' +
      esc(m.base) +
      '</p>' +
      (g
        ? '<p class="clipPath">' +
          esc(g.exe) +
          '</p>' +
          check('allowed', 'Permitir clips de este juego', allowed)
        : '') +
      check(
        'enabled',
        'Activar captura para los juegos autorizados',
        m.enabled,
      ) +
      check(
        'expire',
        'Descartar revisiones pendientes tras 48 horas desde el cierre',
        m.expire,
      ) +
      select(
        'replay',
        'Modo de grabación',
        [
          [0, 'Clips sorpresa'],
          [15, 'Últimos 15 segundos'],
          [30, 'Últimos 30 segundos'],
          [60, 'Último minuto'],
          [120, 'Últimos 2 minutos'],
        ],
        m.replay || 0,
      ) +
      '<p>En modo repetición, pulsa ' +
      esc(data.prefs.clipKey || 'Control+Shift+F9') +
      ' para guardar el vídeo disponible en el álbum. Solo se graba la ventana autorizada en primer plano, sin audio. El espacio temporal limita la duración.</p>' +
      select(
        'limit',
        'Espacio temporal máximo (MB)',
        [256, 512, 1024, 2048, 4096],
        m.limit,
      ) +
      '<p>La captura de fotos es independiente. Si desactivas los clips, los recuerdos guardados se conservan.</p>',
    async (v) => {
      if (g) await call('momentPermit', { id: g.id, value: v.allowed })
      await call('momentSettings', {
        enabled: v.enabled,
        replay: +v.replay,
        expire: v.expire,
        limit: +v.limit,
      })
    },
  )
}
function gameClips(g) {
  const enabled = data.moments.approved.includes(g.id)
  return (
    heading('Clips sorpresa') +
    '<article class="pad row"><span>' +
    (!g.exe
      ? 'Vincula el ejecutable para autorizar su ventana.'
      : enabled
        ? data.moments.enabled
          ? 'Autorizados · sin audio'
          : 'Autorizados · captura en pausa'
        : 'Sin autorizar') +
    '</span>' +
    (g.exe ? btn('mc-permit', 'Configurar clips', 'video', g.id) : '') +
    '</article>'
  )
}
function pendingReviews() {
  return [...new Set(pendingClips().map((c) => c.sesion))].sort((a, b) => a - b)
}
function inbox(compact = false) {
  const ids = pendingReviews()
  if (!ids.length) return ''
  if (compact)
    return (
      '<div class="clipInvitation">' +
      btn(
        'mc-inbox',
        'Momentos por elegir · ' +
          ids.length +
          ' ' +
          (ids.length === 1 ? 'sesión' : 'sesiones'),
        'video',
      ) +
      '</div>'
    )
  return (
    '<section class="clipInbox">' +
    heading('Momentos por elegir') +
    ids
      .map((id) => {
        const list = pendingClips(id),
          c = list[0],
          g = game(c.juego)
        return `<button data-act="mc-review" data-id="${id}">${g.imagen ? photo('game', g.id) : still(c)}<span><strong>${esc(g.titulo)} · ${esc(pathFor(c.aventura).nombre)}</strong><small>${when(c.inicio)} · ${local(c.inicio).slice(11, 16)} · ${list.length} clips · ${data.moments.expire ? 'Caduca el ' + new Date(c.closed + 172800000).toLocaleString('es-ES') : 'Sin caducidad'}</small></span>${icon('chevron-right')}</button>`
      })
      .join('') +
    '</section>'
  )
}
function clipCard(c) {
  return `<article class="clipCard"><button data-act="mc-play" data-id="${c.id}" aria-label="Reproducir ${esc(clipTitle(c))}">${still(c)}${icon('play')}<time>${clipLength(c)}</time></button>
 <div class="pad"><div class="row"><strong>${esc(clipTitle(c))}</strong>${btn('favorite', 'Favorito', 'heart', c.recuerdo, 'mini ' + (c.favorito ? 'on' : ''))}</div>
 ${btn('openPath', game(c.juego).titulo + ' · ' + pathFor(c.aventura).nombre, '', c.aventura, 'link')}
 <p>${esc(c.nota)}</p>${echoLink(c.recuerdo)}<div class="row"><time>${when(c.fecha)} · ${clipTime(c)}</time>${btn('mc-edit', 'Editar clip', 'pencil', c.id, 'mini')}</div></div></article>`
}
function clipGrid(list) {
  return list.length
    ? grid(list.slice().reverse(), clipCard, 'grid filmGrid')
    : empty(
        'Sin clips guardados',
        'Autoriza un juego desde su ficha para empezar.',
      )
}
function sessionClips(s) {
  const clips = kept().filter((c) => c.sesion === s.id)
  if (clips.length)
    return btn('mc-session', clips.length + ' clips', 'video', s.id)
  if (pendingClips(s.id).length)
    return btn('mc-review', 'Elegir clips', 'video', s.id)
  const note = data.moments.issues.find((x) => x.sesion === s.id)
  return note && s.fin ? '<small>' + esc(note.issue) + '</small>' : ''
}
function player(c) {
  return (
    '<video id="filmPlayer" aria-label="Vídeo de la partida" tabindex="0" controls muted playsinline preload="metadata" poster="album://still/' +
    c.id +
    '" src="album://moment/' +
    c.id +
    '"></video>'
  )
}
function pauseForClip() {
  const v = $('#filmPlayer')
  if (!v) return
  v.onplay = () => {
    const wasPlaying = [previewAudio, audio].find((a) => !a.paused)
    if (wasPlaying) {
      clipResume = { audio: wasPlaying, src: wasPlaying.src }
      wasPlaying.pause()
    }
  }
  v.onkeydown = (e) => {
    if (e.code === 'Space') {
      e.preventDefault()
      v.paused ? v.play().catch(() => {}) : v.pause()
    }
  }
  v.onerror = () => {
    if (v.hasAttribute('src') && $('#error'))
      $('#error').textContent =
        'Vídeo no disponible. Comprueba el disco de clips.'
  }
}
function endPlayback() {
  const v = $('#filmPlayer')
  if (v) {
    v.pause()
    v.removeAttribute('src')
    v.load()
  }
  if (clipResume) {
    const { audio: prior, src } = clipResume
    clipResume = null
    if (prior.src === src && !data.prefs.mute && !active() && !document.hidden)
      prior.play().catch(() => {})
  }
}
function clipRows() {
  return reviewState.list.map((c) => ({
    id: c.id,
    title: c.titulo,
    note: c.nota,
    favorite: !!c.favorito,
    selected: !!c.elegido,
  }))
}
function persistReview() {
  if (!reviewState || reviewState.busy) return Promise.resolve()
  return call('momentDraft', { id: reviewState.id, rows: clipRows() })
}
function reviewCounter() {
  const r = reviewState,
    chosen = r.list.filter((c) => c.elegido),
    n = chosen.length
  $('#chosenCount').textContent =
    n +
    ' de 3 elegidos · ' +
    sizeText(chosen.reduce((sum, c) => sum + c.bytes, 0))
  $('#keepHint').textContent =
    'Se conservarán ' + n + ' y se descartarán ' + (r.list.length - n) + '.'
  const button = $('[data-act=mc-save]')
  button.disabled = !n || r.busy
  button.textContent = 'Guardar ' + n + (n === 1 ? ' recuerdo' : ' recuerdos')
  r.list.forEach((c) => {
    const star = $('[data-act=mc-star][data-id="' + c.id + '"]')
    star.setAttribute('aria-pressed', String(!!c.elegido))
  })
  $('#clipDetails').hidden = !r.current.elegido
}
function switchClip(id, play) {
  const r = reviewState,
    c = r.list.find((x) => x.id === id)
  if (!c) return
  r.current = c
  const v = $('#filmPlayer')
  if (!v.src.endsWith('/' + id)) {
    v.poster = 'album://still/' + id
    v.src = 'album://moment/' + id
  }
  if (play) v.play().catch(() => {})
  for (const b of document.querySelectorAll('.filmThumb'))
    b.setAttribute('aria-current', String(+b.dataset.id === id))
  $('#clipCaption').textContent = clipTime(c) + ' · ' + clipOffset(c)
  $('#filmTitle').value = c.titulo
  $('#filmTitle').placeholder = clipTitle({ ...c, titulo: '' })
  $('#filmNote').value = c.nota
  $('#filmFavorite').checked = !!c.favorito
  $('#error').textContent = ''
  reviewCounter()
}
async function reviewMoments(id) {
  if (active() || $('dialog').open || reviewState) return
  const list = pendingClips(id).map((c) => ({ ...c }))
  if (!list.length) return sessionDiary(id)
  const c = list[0],
    s = sessionById(id),
    g = game(c.juego)
  reviewState = { id, list, current: c }
  await call('momentReview', { id, value: true })
  modal(
    '¿Qué momentos te llevas de esta aventura?',
    `
 <section class="reel">
 <div class="row reelHeading"><span>${esc(g.titulo)} · ${esc(pathFor(c.aventura).nombre)} · ${when(s.inicio)} · ${local(s.inicio).slice(11, 16)}–${local(s.fin).slice(11, 16)}</span>${btn('mc-correct', 'Corregir partida', 'pencil', id, 'link')}</div>
 <div class="projection">${player(c)}
 <div class="program"><div class="eyebrow">${sign('memory')} SESIÓN PRIVADA</div><h3>${list.length === 1 ? 'Un momento' : list.length + ' momentos'}</h3>
 <p>Reproduce las escenas y marca con una estrella hasta tres para tu álbum.</p>
 <div id="clipCaption"></div>
 <div id="clipDetails" hidden><label>Título<input maxlength="160" id="filmTitle"></label><label>Nota<textarea id="filmNote" rows="2" maxlength="4000"></textarea></label><label class="check"><input type="checkbox" id="filmFavorite">Favorito</label></div>
 </div></div>
 <div class="filmstrip">${list.map((x, i) => `<div><button class="filmThumb" type="button" data-act="mc-watch" data-id="${x.id}" aria-label="Reproducir momento ${i + 1}">${still(x)}<span>${clipLength(x)} · ${clipOffset(x)}</span></button><button type="button" class="clipStar" data-act="mc-star" data-id="${x.id}" aria-label="Elegir momento ${i + 1}">${sign('memory')}</button></div>`).join('')}</div>
 <div class="reelBar"><div aria-live="polite"><b id="chosenCount"></b><small id="keepHint"></small></div>
 ${btn('mc-discard', 'Descartar todos', '', '', 'link')}${btn('cancel', 'Revisar luego')}${btn('mc-save', 'Guardar recuerdos', '', '', 'primary')}</div></section>`,
  )
  pauseForClip()
  switchClip(c.id, false)
  $('#clipDetails').oninput = () => {
    const r = reviewState,
      c = r.current
    c.titulo = $('#filmTitle').value
    c.nota = $('#filmNote').value
    c.favorito = $('#filmFavorite').checked
    clearTimeout(r.timer)
    r.timer = setTimeout(
      () => persistReview().catch((err) => notify(err.message)),
      250,
    )
  }
  $('.filmstrip').onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    const index =
      list.findIndex((x) => x.id === +e.target.dataset.id) +
      (e.key === 'ArrowRight' ? 1 : -1)
    if (list[index]) {
      switchClip(list[index].id, false)
      $('.filmThumb[aria-current=true]').focus()
    }
  }
  $('.filmThumb').focus({ preventScroll: true })
}
function leaveReview() {
  endPlayback()
  const state = reviewState
  if (!state) return
  clearTimeout(state.timer)
  if (!state.busy) persistReview().catch((err) => notify(err.message))
  call('momentReview', { id: state.id, value: false }).catch(() => {})
  reviewState = null
}
async function momentAction(key, id) {
  if (key === 'options' || key === 'permit')
    return configureClips(id ? game(id) : null)
  if (key === 'folder') {
    await call('momentFolder')
    return refresh()
  }
  if (key === 'inbox' || key === 'album') {
    clipMode = true
    data = await call('state', { view: 'album' })
    return go('album')
  }
  if (key === 'journal') {
    clipMode = false
    return draw()
  }
  if (key === 'review') return reviewMoments(id)
  if (key === 'session')
    return modal(
      'Clips de la sesión',
      clipGrid(kept().filter((x) => x.sesion === id)),
    )
  if (key === 'play' || key === 'edit') {
    const c = by(kept(), id)
    if (!c) return
    if (key === 'edit')
      return modal(
        'Editar clip',
        input('title', 'Título', c.titulo, 'maxlength="160" required') +
          area('note', 'Nota', c.nota) +
          check('favorite', 'Favorito', c.favorito),
        (v) => call('momentEdit', { id, ...v }),
      )
    modal(
      clipTitle(c),
      player(c) +
        '<p>' +
        esc(c.nota) +
        '</p><time>' +
        when(c.fecha) +
        ' · ' +
        clipTime(c) +
        ' · ' +
        clipOffset(c) +
        '</time>',
    )
    pauseForClip()
    $('#filmPlayer')
      .play()
      .catch(() => {})
    return
  }
  const r = reviewState
  if (!r || r.busy) return
  if (key === 'watch') return switchClip(id, true)
  if (key === 'star') {
    const c = r.list.find((x) => x.id === id)
    if (!c.elegido && r.list.filter((x) => x.elegido).length >= 3) {
      $('#error').textContent = 'Ya has elegido tres. Quita uno para cambiarlo.'
      return
    }
    c.elegido = !c.elegido
    switchClip(c.id, false)
    return persistReview()
  }
  if (key === 'correct') {
    await persistReview()
    leaveReview()
    $('dialog').close()
    return session(sessionById(r.id))
  }
  if (key !== 'save' && key !== 'discard') return
  if (
    key === 'discard' &&
    !confirm(
      '¿Descartar todos los clips de esta sesión? Esta acción no se puede deshacer.',
    )
  )
    return
  clearTimeout(r.timer)
  const rows = clipRows()
  r.busy = true
  $('form').inert = true
  try {
    await call('momentDraft', { id: r.id, rows })
    endPlayback()
    await call(key === 'save' ? 'momentSave' : 'momentDiscard', { id: r.id })
    leaveReview()
    $('dialog').close()
    await refresh()
    if (r.diary) sessionDiary(r.id)
    if (key === 'save') {
      markMemory()
      notify('Recuerdos guardados')
      $('#toast').insertAdjacentHTML(
        'beforeend',
        btn('mc-album', 'Ver en el álbum', '', '', 'link'),
      )
    }
  } catch (err) {
    r.busy = false
    switchClip(r.current.id, false)
    $('#error').textContent = err.message
  } finally {
    $('form').inert = false
  }
}
async function reviewSession(id) {
  await reviewMoments(id)
  if (reviewState?.id === id) reviewState.diary = true
}
function inviteMoments() {
  if (
    !queuedReview.size ||
    document.hidden ||
    active() ||
    $('dialog').open ||
    sceneStage
  )
    return
  const id = queuedReview.values().next().value
  queuedReview.delete(id)
  reviewSession(id).catch((e) => notify(e.message))
}
window.addEventListener('DOMContentLoaded', () => {
  bridge.onMoments(async (id) => {
    queuedReview.add(id)
    await refresh()
    inviteMoments()
  })
  $('dialog').addEventListener('close', () => {
    if (!$('dialog').open) {
      const diary = reviewState?.diary && reviewState.id
      leaveReview()
      if (diary) sessionDiary(diary)
      inviteMoments()
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) inviteMoments()
  })
})
