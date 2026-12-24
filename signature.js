// Una firma estable para cada título, compartida por el acabado, el sonido y la secuencia.
const visualPresets = [
  {
    aliases: ['hollow knight: silksong', 'silksong', 'silk song'],
    theme: 'luna',
    motif: 'silk',
    pair: ['#ff3056', '#fff1e0'],
  },
  {
    aliases: [
      'grand theft auto v',
      'gta v',
      'gta 5',
      'grand theft auto 5',
      'grand theft auto v enhanced',
      'grand theft auto v legacy',
    ],
    theme: 'neon',
    motif: 'street',
    pair: ['#89ebb1', '#509fff'],
  },
  {
    aliases: ['cyberpunk 2077', 'cyberpunk 2077 ultimate edition'],
    theme: 'neon',
    motif: 'signal',
    pair: ['#ffe12d', '#00efff'],
  },
]
function visualPreset(g) {
  return visualPresets.find((x) =>
    x.aliases.includes(g.titulo.toLowerCase().replace(/[™®]/g, '').trim()),
  )
}
function signatureFor(g, theme) {
  const title = g.titulo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f™®]/g, '')
    .trim()
  const seed = Array.from(String(g.id ?? title)).reduce(
    (a, c) => Math.imul(a ^ c.codePointAt(0), 16777619) >>> 0,
    2166136261,
  )
  const info = [title, g.info?.genero, g.info?.styleTags, g.info?.description]
    .join(' ')
    .toLowerCase()
  let motif =
    {
      neon: 'signal',
      luna: 'moon',
      wild: 'leaf',
      archive: 'rune',
      ember: 'ember',
      astral: 'orbit',
    }[theme] || 'orbit'
  const preset = visualPreset(g)
  if (preset) motif = preset.motif
  else if (/cyberpunk|synthwave|netrunner/.test(info)) motif = 'signal'
  else if (/racing|rally|carreras/.test(info)) motif = 'speed'
  else if (/metroidvania|caballero|knight/.test(info)) motif = 'moon'
  else if (/nature|granja|farming|bosque/.test(info)) motif = 'leaf'
  else if (/dragon|dragón|gothic|infierno|hellfire/.test(info)) motif = 'ember'
  else if (/hechiz|magic|wizard|fantasy/.test(info)) motif = 'rune'
  const pair = preset?.pair || null
  return { motif, seed, pair }
}
function repeatable(seed) {
  let x = seed
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296
}
function libraryTheme(g, tracks, preference, favorite) {
  const choices = tracks.filter((x) => x.tipo === 'cancion' && x.juego === g.id)
  if (preference) return choices.find((x) => x.id === Number(preference))
  const norm = (s) =>
    String(s || '')
      .normalize('NFKC')
      .toLowerCase()
      .trim()
  if (favorite) {
    const matches = choices.filter(
      (x) => norm(x.datos.nombre) === norm(favorite.title),
    )
    return matches.length === 1 ? matches[0] : undefined
  }
  if (g.themeAlbum) return
  return choices.length === 1 ? choices[0] : undefined
}
if (typeof module !== 'undefined')
  module.exports = { signatureFor, repeatable, libraryTheme }

let themeFade
function fadeTheme(to, ms, done) {
  clearInterval(themeFade)
  const from = cardAudio.volume,
    start = performance.now()
  themeFade = setInterval(() => {
    const t = Math.min(1, (performance.now() - start) / ms)
    cardAudio.volume = from + (to - from) * t
    if (t === 1) {
      clearInterval(themeFade)
      done?.()
    }
  }, 16)
}
let cardRequest
const cardAudio = typeof Audio === 'undefined' ? null : new Audio()
function canPlayTheme() {
  const { noHoverMusic, mute } = data.prefs
  return (
    !noHoverMusic &&
    !mute &&
    !active() &&
    !document.hidden &&
    audio.paused &&
    previewAudio.paused
  )
}
function carryingTheme() {
  return (
    page === 'game' &&
    cardRequest?.entered &&
    gameId === cardRequest.id &&
    canPlayTheme()
  )
}
function showTheme() {
  if (!carryingTheme() || cardAudio.paused || $('#themeStop')) return
  const stop = document.createElement('button')
  stop.id = 'themeStop'
  stop.title = 'Detener muestra · ' + cardRequest.title
  stop.setAttribute('aria-label', stop.title)
  stop.innerHTML = '<span class="meter" aria-hidden="true"></span><span></span>'
  stop.lastChild.textContent = 'Muestra · ' + cardRequest.title
  stop.onclick = stopCardMusic
  $('#bar .actions').prepend(stop)
}
function stopCardMusic() {
  clearInterval(themeFade)
  clearTimeout(cardRequest?.timer)
  clearTimeout(cardRequest?.exitTimer)
  document.getElementById('retryTheme')?.remove()
  cardRequest?.item?.classList.remove('cardPlaying')
  cardRequest = null
  cardAudio.loop = false
  document.getElementById('themeStop')?.remove()
  if (cardAudio.hasAttribute('src')) {
    cardAudio.pause()
    cardAudio.removeAttribute('src')
    cardAudio.load()
  }
}
function hoverSong(item) {
  if (page !== 'home' || !item.isConnected || item.closest('[inert]')) return
  stopCardMusic()
  if (!canPlayTheme() || $('dialog').open) return
  const g = game(item.dataset.id)
  if (!g) return
  requestTheme(g, item)
}
// Claim a preview before changing the view, regardless of the entry control.
function carryPreview(id) {
  const state = cardRequest
  if (page !== 'home' || state?.id !== id || !canPlayTheme()) return
  clearTimeout(state.exitTimer)
  state.entered = true
  state.item?.classList.remove('cardPlaying')
  state.item = null
  cardAudio.loop = true
  clearInterval(themeFade)
  if (!cardAudio.paused) fadeTheme(0.32, 140)
}
function enterTheme(g) {
  if (!canPlayTheme() || page !== 'game') return
  if (!carryingTheme()) requestTheme(g, null)
  else if (cardRequest.timer) {
    clearTimeout(cardRequest.timer)
    cardRequest.start()
  }
  cardAudio.loop = true
}
function requestTheme(g, item) {
  const state = { item, id: g.id, entered: !item }
  cardRequest = state
  const valid = () =>
    state === cardRequest &&
    (state.entered
      ? carryingTheme()
      : page === 'home' &&
        !$('dialog').open &&
        state.item.isConnected &&
        canPlayTheme())
  state.start = async () => {
    state.timer = null
    try {
      if (!valid()) return
      const favorite = data.favorites.find(
        (x) => x.juego === g.id && x.pista === +roomPrefs(g).song,
      )
      const selected = roomPrefs(g).localSong
      const local =
        selected ||
        (!favorite && g.themeAlbum
          ? await call('localTheme', { id: g.id })
          : null)
      if (!valid()) return
      const track = libraryTheme(g, data.cards, local, favorite?.datos)
      if (!track) {
        state.reason = 'Sin pista local inequívoca para esta edición'
        return
      }
      state.title = track.datos.nombre
      cardAudio.volume = 0
      cardAudio.src = 'album://music/' + track.id
      await cardAudio.play()
      if (state !== cardRequest) return
      fadeTheme(0.32, 210)
      state.item?.classList.add('cardPlaying')
      showTheme()
    } catch {
      if (state !== cardRequest) return
      const retry = carryingTheme()
      stopCardMusic()
      if (retry) {
        const button = document.createElement('button')
        button.id = 'retryTheme'
        button.className = 'link'
        button.textContent = 'Reintentar música'
        button.title = 'No se pudo reproducir la muestra de este juego'
        button.onclick = () => {
          button.remove()
          enterTheme(g)
        }
        $('#bar .actions').prepend(button)
      }
    }
  }
  state.timer = setTimeout(state.start, item ? 750 : 100)
}
function initCardEvents() {
  cardAudio.preload = 'none'
  cardAudio.onended = stopCardMusic
  previewAudio.addEventListener('play', stopCardMusic)
  document.addEventListener('pointerover', (e) => {
    const item = e.target.closest('.tile[data-home]')
    if (item && !item.contains(e.relatedTarget) && e.pointerType !== 'touch')
      hoverSong(item)
  })
  document.addEventListener('pointerout', (e) => {
    const item = cardRequest?.item
    if (item && item.contains(e.target) && !item.contains(e.relatedTarget)) {
      if (cardAudio.paused) return stopCardMusic()
      const current = cardRequest
      clearTimeout(current.exitTimer)
      // Let the pointer reach the hero action without cutting the sample.
      current.exitTimer = setTimeout(
        () => {
          if (current === cardRequest && !current.entered)
            fadeTheme(0, 115, stopCardMusic)
        },
        e.relatedTarget?.closest?.('[data-home]') ? 0 : 520,
      )
    }
  })
  window.addEventListener('blur', () => {
    if (!carryingTheme()) stopCardMusic()
  })
  document.addEventListener(
    'play',
    (e) => {
      if (e.target !== cardAudio) stopCardMusic()
    },
    true,
  )
  document.addEventListener(
    'click',
    (e) => {
      if (page !== 'home') return
      const item = e.target.closest('.tile[data-home][data-act=open]')
      if (!item) {
        if (!e.target.closest('[data-act=openPath],[data-act=open]'))
          stopCardMusic()
        return
      }
      if (!data.prefs.mute && !active()) {
        const g = game(item.dataset.id)
        const profile = signatureFor(g, classify(g))
        if (profile.motif !== 'silk') accentSound(profile, false)
      }
    },
    true,
  )
}
if (typeof document !== 'undefined') initCardEvents()
