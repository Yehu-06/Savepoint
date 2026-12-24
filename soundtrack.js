const score = {
  game: 0,
  tab: 'online',
  query: '',
  albums: [],
  album: null,
  tracks: [],
  busy: false,
  error: '',
  ticket: 0,
  filter: '',
}
const previewAudio = new Audio()
previewAudio.preload = 'none'
previewAudio.volume = 0.55
let nowSong = null,
  songQueue = [],
  playTicket = 0,
  queueGame = 0
const minutes = (sec) =>
  Number.isFinite(sec)
    ? Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0')
    : '0:00'
const coverImg = (url, cls = '') =>
  url?.startsWith('https://cdn-images.dzcdn.net/images/cover/') &&
  !data.prefs.offline
    ? `<img class="${cls}" src="${esc(url)}" alt="" referrerpolicy="no-referrer">`
    : monogram()
const musicButton = (name, label, ic, id = '', cls = '') =>
  `<button type="button" class="${cls}" data-music="${name}" data-id="${id}" title="${esc(label)}" aria-label="${esc(label)}">${icon(ic)}${cls.includes('mini') ? '' : esc(label)}</button>`
const savedSong = (id, juego) =>
  data.favorites.some((x) => x.pista === id && x.juego === juego)
function displayMusic() {
  if (page !== 'music' || !$('#soundRoom')) return
  $('#soundRoom').innerHTML = musicRoom()
  updateDeck()
}
function musicView() {
  if (!game(score.game) && data.games.length) {
    score.game = game(gameId)?.id || game(spotlightId)?.id || data.games[0].id
    score.query = game(score.game).titulo
  }
  if (data.prefs.offline && score.tab === 'online') score.tab = 'saved'
  const optionsList = data.games.map((g) => [g.id, g.titulo])
  const local = score.tab === 'local'
  const toolbar = `<div class="soundTools"><div class="soundTabs">
 ${musicButton('online', 'Descubrir', 'compass', '', score.tab === 'online' ? 'selected' : '')}
 ${musicButton('saved', 'Favoritas', 'heart', '', score.tab === 'saved' ? 'selected' : '')}
 ${musicButton('local', 'Mi música', 'folder-open', '', local ? 'selected' : '')}</div>
 ${!local && data.games.length ? `<select id="scoreGame" aria-label="Elegir videojuego">${options(optionsList, score.game)}</select>` : ''}</div>`
  if (local) return toolbar + globalCards()
  return toolbar + `<div id="soundRoom">${musicRoom()}</div>`
}
function musicRoom() {
  const g = game(score.game),
    album = score.album
  if (score.tab === 'saved') {
    const favorites = data.favorites
      .filter((x) => x.juego === score.game)
      .map((x) => x.datos)
    return (
      savedEchoes() +
      heading(g ? 'Favoritas de ' + g.titulo : 'Tus favoritas') +
      (favorites.length
        ? trackList(favorites)
        : empty(
            'Todavía no has guardado ninguna canción',
            'Pulsa el corazón de una pista para vincularla a este juego.',
          ))
    )
  }
  if (data.prefs.offline)
    return empty(
      'Modo local activo',
      'Tus archivos vinculados están disponibles en Local.',
    )
  const record = album ? coverImg(album.cover, 'sleeve') : ''
  const queryBox = `<div class="scoreSearch">${icon('search')}<input id="scoreQuery" type="search" aria-label="Buscar álbumes por título" placeholder="Busca un juego o una banda sonora" maxlength="100" value="${esc(score.query)}">${musicButton('search', 'Buscar', '', '', 'primary')}</div>`
  const art = album
    ? `<div class="turntable"><div class="vinyl">${coverImg(album.cover)}</div>${record}</div>`
    : `<div class="turntable solo"><div class="vinyl">${monogram()}</div></div>`
  const body = album
    ? `<small>BANDA SONORA &nbsp; / &nbsp; DEEZER</small><h1>${esc(album.title)}</h1><p>${esc(album.artist)} · ${score.tracks.length} pistas</p><div class="actions">
 ${musicButton('first', 'Escuchar archivo local', 'play', '', 'primary')}
 ${g ? musicButton('themeAlbum', g.themeAlbum === album.id ? 'Usar selección automática' : 'Usar en Inicio', 'music') : ''}
 ${g ? btn('open', 'Ver juego', 'gamepad-2', g.id, 'ghost') : ''}</div>`
    : `<small>SAVEPOINT &nbsp; / &nbsp; SOUNDTRACK</small><h1>¿A qué suena<br><em>tu aventura?</em></h1><p>${g ? esc(g.titulo) : 'Encuentra la canción que te lleva de vuelta.'}</p>`
  const background = g?.fondo
    ? photo('backdrop', g.id, 'soundBackdrop')
    : '<img class="soundBackdrop" src="assets/odyssey.png" alt="">'
  const hero = `<div class="soundHero">${background}${glints()}<div class="soundTitle">${body}</div>${art}</div>`
  const picker =
    score.albums.length > 1
      ? '<div class="records">' +
        score.albums
          .map(
            (a) =>
              '<button data-music="album" data-id="' +
              a.id +
              '" aria-pressed="' +
              (a.id === album?.id) +
              '" title="' +
              esc(a.title) +
              '">' +
              coverImg(a.cover) +
              '<span>' +
              esc(a.title) +
              '</span></button>',
          )
          .join('') +
        '</div>'
      : ''
  const searchBar = '<div class="soundSearchBar">' + queryBox + '</div>'
  const tracks = score.busy
    ? '<div class="busy">Buscando en Deezer…</div>'
    : score.error
      ? empty(
          score.error,
          'Puedes buscar con el título original, otro nombre o el compositor.',
        )
      : album
        ? `<div class="songHeader"><h2>Lista de pistas</h2><input placeholder="Filtrar canciones" aria-label="Filtrar canciones" type="search" id="trackFilter" value="${esc(score.filter)}"></div>${trackList(score.tracks)}`
        : ''
  return (
    searchBar +
    hero +
    picker +
    `<p class="credits">Álbumes relacionados de Deezer · Las ediciones y versiones pueden variar. Las muestras se reproducen en línea.</p>` +
    tracks
  )
}
function trackList(tracks) {
  return `<div class="songs">${tracks
    .map(
      (t, i) => `<div class="song" data-song="${t.id}">
 <span class="trackNo">${String(i + 1).padStart(2, '0')}</span>
 ${t.available && !data.prefs.offline ? musicButton('listen', 'Escuchar muestra', 'play', t.id, 'mini') : '<span class="unavailable">—</span>'}
 <div class="trackLabel"><strong>${esc(t.title)}</strong><span>${esc(t.artist)}${!t.available ? ' · Sin muestra' : ''}</span></div>
 <span class="songDuration" title="Duración de la canción completa">${minutes(t.duration)}</span>
 ${score.game ? musicButton('attach', 'Vincular a un recuerdo', 'images', t.id, 'mini ' + (data.echoes.some((x) => x.juego === score.game && x.datos.id === t.id) ? 'on' : '')) : ''}
 ${score.game ? musicButton('heart', savedSong(t.id, score.game) ? 'Quitar de favoritas' : 'Guardar en favoritas', 'heart', t.id, 'mini ' + (savedSong(t.id, score.game) ? 'on' : '')) : ''}
 ${musicButton('deezer', 'Abrir en Deezer', 'arrow-up', t.id, 'mini external')}
 </div>`,
    )
    .join('')}</div><p id="noTracks" hidden>No hay pistas con ese nombre.</p>`
}
function applyTrackFilter() {
  let count = 0
  for (const el of document.querySelectorAll('.song')) {
    el.hidden = !el
      .querySelector('.trackLabel')
      .textContent.toLowerCase()
      .includes(score.filter.toLowerCase())
    if (!el.hidden) count++
  }
  if ($('#noTracks')) $('#noTracks').hidden = count > 0
}
async function loadMusic(id, newQuery, albumId) {
  if (data.prefs.offline) return
  const ticket = ++score.ticket
  score.game = id || 0
  score.tab = 'online'
  score.query = newQuery?.trim() || game(id)?.titulo || ''
  score.busy = true
  score.error = ''
  score.filter = ''
  score.tracks = []
  score.album = null
  if (!albumId) score.albums = []
  displayMusic()
  try {
    if (!score.query) throw Error('Escribe el nombre de un juego.')
    const albums = albumId
      ? score.albums
      : await call('albums', { query: score.query })
    if (ticket !== score.ticket) return
    if (!albums.length) throw Error('No encontramos álbumes para ese título.')
    score.albums = albums
    const album = by(albums, albumId) || albums[0]
    const songs = await call('songs', { id: album.id })
    if (ticket !== score.ticket) return
    score.album = album
    score.tracks = songs.map((t) => ({ ...t, album }))
    if (!songs.length)
      throw Error('No hay canciones disponibles en esta edición.')
  } catch (err) {
    if (ticket === score.ticket)
      score.error = err.message.includes('fetch')
        ? 'No se pudo consultar Deezer.'
        : err.message
  } finally {
    if (ticket === score.ticket) {
      score.busy = false
      displayMusic()
    }
  }
}
function goMusic(id) {
  const g =
    game(id) ||
    game(spotlightId) ||
    game(pathFor(data.sessions[0]?.aventura)?.juego) ||
    data.games[0]
  if (!id && score.game && page !== 'game') {
    go('music')
    return
  }
  score.tab = data.prefs.offline ? 'saved' : 'online'
  score.game = g?.id || 0
  score.query = g?.titulo || ''
  score.album = null
  score.albums = []
  score.tracks = []
  score.error = ''
  go('music')
  if (g) loadMusic(g.id)
}
function currentTracks() {
  return score.tab === 'saved'
    ? data.favorites.filter((x) => x.juego === score.game).map((x) => x.datos)
    : score.tracks
}
function stopSample() {
  playTicket++
  previewAudio.pause()
  previewAudio.removeAttribute('src')
  previewAudio.load()
  nowSong = null
  $('#deck').hidden = true
  $('#deck').replaceChildren()
  updateDeck()
}
function updateDeck() {
  const live = nowSong && !previewAudio.paused
  document.body.classList.toggle(
    'matchedRecord',
    !!live && score.album?.id === nowSong.album?.id,
  )
  document.body.classList.toggle('audible', !!live)
  document
    .querySelectorAll('[data-music=listen],[data-music=toggle]')
    .forEach((b) => {
      const selected =
        b.dataset.music === 'toggle' || +b.dataset.id === nowSong?.id
      const pause = live && selected
      b.innerHTML = icon(pause ? 'pause' : 'play')
      b.title = pause ? 'Pausar' : 'Escuchar muestra'
      b.setAttribute('aria-label', b.title)
      b.closest('.song')?.classList.toggle('isPlaying', selected)
    })
}
function showDeck() {
  const song = nowSong
  $('#deck').hidden = false
  $('#deck').innerHTML =
    `<div class="miniArt">${coverImg(song.album.cover)}</div>
 <div class="trackLabel"><strong>${esc(song.title)}</strong><span>${esc(song.artist)} · Muestra de Deezer</span></div>
 <div class="transport">${musicButton('prev', 'Pista anterior', 'skip-back', '', 'mini')}${musicButton('toggle', 'Reproducir', 'play', '', 'mini primary')}${musicButton('next', 'Pista siguiente', 'skip-forward', '', 'mini')}</div>
 <time id="elapsed">0:00</time><input type="range" min="0" max="30" value="0" step=".1" aria-label="Posición de la muestra" id="seek"><time id="clipLength">—</time>
 ${icon('volume-2')}<input type="range" min="0" max="1" value="${previewAudio.volume}" step=".01" aria-label="Volumen de la muestra" id="volumeSample">
 ${queueGame ? musicButton('linkDeck', 'Recuerdos de esta canción', 'images', '', 'mini') : ''}
 ${musicButton('stop', 'Cerrar reproductor', 'x', '', 'mini')}`
  updateDeck()
}
async function listen(track, queue, gameRef = score.game) {
  if (!track || !gameRef)
    return notify('Selecciona un juego con música local vinculada.')
  const matches = cards('cancion', Number(gameRef)).filter(
    (x) =>
      x.datos.nombre.trim().toLowerCase() === track.title.trim().toLowerCase(),
  )
  if (matches.length !== 1)
    return notify('Vincula el archivo de esta pista al juego para escucharla.')
  if (queue) {
    songQueue = queue.filter((t) => t.available)
    if (queueGame !== gameRef) {
      queueGame = gameRef
      nowSong = null
    }
  }
  audio.pause()
  $('#player').hidden = true
  const ticket = ++playTicket
  if (nowSong?.id !== track.id) {
    nowSong = track
    previewAudio.src = 'album://music/' + matches[0].id
    showDeck()
  } else if (!previewAudio.paused) {
    previewAudio.pause()
    return
  }
  try {
    await previewAudio.play()
  } catch {
    if (ticket === playTicket) {
      stopSample()
      notify('Muestra no disponible. Prueba otra pista o abre Deezer.')
    }
  }
}
previewAudio.addEventListener('play', updateDeck)
previewAudio.addEventListener('pause', updateDeck)
previewAudio.addEventListener('timeupdate', () => {
  if (!$('#seek')) return
  const length = previewAudio.duration
  if (Number.isFinite(length)) $('#seek').max = length
  $('#seek').value = previewAudio.currentTime
  $('#elapsed').textContent = minutes(previewAudio.currentTime)
  $('#clipLength').textContent = Number.isFinite(length)
    ? minutes(Math.round(length))
    : '—'
})
async function musicAction(key, id) {
  if (key === 'themeAlbum' && score.game && score.album) {
    const g = game(score.game)
    const album = g.themeAlbum === score.album.id ? null : score.album.id
    if (album && !score.tracks.some((t) => t.available))
      return notify('Este álbum no ofrece muestras.')
    await call('themeAlbum', { id: g.id, album })
    await refresh()
    return notify(
      album
        ? 'Álbum seleccionado · se usarán archivos locales coincidentes'
        : 'Selección automática activada',
    )
  }
  if (key === 'album') return loadMusic(score.game, score.query, +id)
  if (key === 'online' || key === 'local' || key === 'saved') {
    if (key === 'online' && data.prefs.offline)
      return notify('Desactiva el modo local en Ajustes para consultar Deezer.')
    score.tab = key
    filter = ''
    score.filter = ''
    draw()
    if (key === 'online' && !score.album && !score.busy && score.query)
      await loadMusic(score.game, score.query)
    return
  }
  if (key === 'attach') return attachSong(by(currentTracks(), id), score.game)
  if (key === 'linkDeck') return attachSong(nowSong, queueGame)
  if (key === 'echo') {
    const item = data.echoes.find((x) => x.recuerdo === id)
    if (item) return listen(item.datos, [item.datos], item.juego)
  }
  if (key === 'unlinkEcho') {
    const item = data.echoes.find((x) => x.recuerdo === id)
    if (item) {
      await call('echo', { recuerdo: id, juego: item.juego })
      $('dialog').close()
      await refresh()
    }
    return
  }
  if (key === 'search') return loadMusic(score.game, $('#scoreQuery').value)
  if (key === 'stop') return stopSample()
  if (key === 'toggle') return listen(nowSong)
  if (key === 'prev' || key === 'next') {
    const idx = songQueue.findIndex((x) => x.id === nowSong.id)
    return listen(
      songQueue[
        (idx + songQueue.length + (key === 'next' ? 1 : -1)) % songQueue.length
      ],
    )
  }
  if (key === 'deezer') {
    if (data.prefs.offline) return notify('El modo local está activo.')
    return call('deezer', { id })
  }
  const tracks = currentTracks()
  if (key === 'first')
    return listen(
      tracks.find((t) => t.available),
      tracks,
    )
  if (key === 'listen') return listen(by(tracks, id), tracks)
  if (key === 'heart') {
    await call('songFavorite', { juego: score.game, track: by(tracks, id) })
    data = await call('state')
    displayMusic()
    applyTrackFilter()
    tone('save')
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-music]')
  if (b)
    musicAction(b.dataset.music, +b.dataset.id).catch((err) =>
      notify(err.message),
    )
})
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.id === 'trackFilter') {
    score.filter = el.value
    applyTrackFilter()
  }
  if (el.id === 'seek' && Number.isFinite(previewAudio.duration))
    previewAudio.currentTime = +el.value
  if (el.id === 'volumeSample') previewAudio.volume = +el.value
})
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'scoreQuery' && e.key === 'Enter')
    loadMusic(score.game, e.target.value)
})
document.addEventListener('change', (e) => {
  const el = e.target
  if (el.id === 'scoreGame') {
    score.game = +el.value
    score.filter = ''
    score.error = ''
    score.album = null
    score.tracks = []
    score.query = game(score.game).titulo
    score.albums = []
    score.ticket++
    score.busy = false
    if (score.tab === 'saved') displayMusic()
    else loadMusic(score.game)
  }

  if (el.name === 'offline' && el.checked) {
    stopSample()
    score.ticket++
    score.busy = false
  }
})

function echoLink(id) {
  const match = data.echoes.find((x) => x.recuerdo === id)
  if (!match) return ''
  return (
    '<div class="echoLink">' +
    musicButton('echo', match.datos.title, 'music', id, 'link') +
    musicButton('unlinkEcho', 'Desvincular canción', 'x', id, 'mini') +
    '</div>'
  )
}
function savedEchoes() {
  const list = data.echoes
    .filter((x) => x.juego === score.game)
    .map((x) => by(data.memories, x.recuerdo))
    .filter(Boolean)
  return list.length ? heading('La música de tus recuerdos') + album(list) : ''
}
function attachSong(track, juego) {
  const list = data.memories.filter((m) => pathFor(m.aventura).juego === juego)
  const linked = list.filter((m) =>
    data.echoes.some((x) => x.recuerdo === m.id && x.datos.id === track.id),
  )
  const title =
    '<p>' + esc(track.title) + ' · ' + esc(game(juego).titulo) + '</p>'
  const preview = linked
    .map(
      (m) =>
        '<div class="linkedShot">' +
        (m.imagen ? photo('memory', m.id, 'full') : '') +
        '<p>' +
        esc(m.nota) +
        '</p><time>' +
        when(m.fecha) +
        ' · ' +
        esc(pathFor(m.aventura).nombre) +
        '</time>' +
        musicButton('unlinkEcho', 'Desvincular', 'x', m.id, 'link') +
        '</div>',
    )
    .join('')
  if (!list.length)
    return modal(
      'Tu primer recuerdo',
      title +
        '<p>Guarda una foto o una nota desde la ficha del juego. Después podrás vincular la canción a ese momento.</p>',
    )
  const choices = list.map((m) => [
    m.id,
    when(m.fecha) +
      ' · ' +
      pathFor(m.aventura).nombre +
      ' · ' +
      (m.nota.slice(0, 55) || 'Fotografía'),
  ])
  modal(
    'Recuerdos de esta canción',
    title +
      preview +
      select('recuerdo', 'Vincular a', choices) +
      '<div id="echoPreview"></div><p>Si el recuerdo ya tiene música, la nueva canción sustituirá a la anterior.</p>',
    (f) => call('echo', { juego, recuerdo: +f.recuerdo, track }),
  )
  const picker = $('select[name=recuerdo]')
  picker.onchange = () => {
    const m = by(list, picker.value)
    $('#echoPreview').innerHTML =
      (m.imagen ? photo('memory', m.id, 'full') : '') +
      '<p>' +
      esc(m.nota) +
      '</p>'
  }
  picker.onchange()
}
