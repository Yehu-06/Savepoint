// Una firma estable para cada título, compartida por el acabado, el sonido y la secuencia.
function signatureFor(g, theme) {
  const title = g.titulo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f™®]/g, '')
    .trim()
  const seed = Array.from(title).reduce(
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
  if (/silksong|silk song/.test(title)) motif = 'silk'
  else if (/grand theft auto|\bgta[ivx0-9]*\b/.test(title)) motif = 'street'
  else if (/cyberpunk|synthwave|netrunner/.test(info)) motif = 'signal'
  else if (/racing|rally|forza|carreras/.test(info)) motif = 'speed'
  else if (/metroidvania|caballero|knight/.test(info)) motif = 'moon'
  else if (/nature|granja|farming|bosque/.test(info)) motif = 'leaf'
  else if (/dragon|dragón|gothic|infierno|hellfire/.test(info)) motif = 'ember'
  else if (/hechiz|magic|wizard|fantasy/.test(info)) motif = 'rune'
  const pair =
    motif === 'silk'
      ? ['#ff3056', '#fff1e0']
      : motif === 'street'
        ? ['#89ebb1', '#509fff']
        : /cyberpunk/.test(title)
          ? ['#ffe12d', '#00efff']
          : null
  return { motif, seed, pair }
}
function repeatable(seed) {
  let x = seed
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296
}
if (typeof module !== 'undefined') module.exports = { signatureFor, repeatable }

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
  const { offline, noHoverMusic, mute } = data.prefs
  return (
    !offline &&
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
  stopCardMusic()
  if (page !== 'home' || !canPlayTheme() || $('dialog').open) return
  const g = game(item.dataset.id)
  if (!g) return
  requestTheme(g, item)
}
function enterTheme(g) {
  if (!canPlayTheme() || page !== 'game') return
  if (!carryingTheme()) requestTheme(g, null)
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
  state.timer = setTimeout(
    async () => {
      try {
        if (!valid()) return
        const favorite = data.favorites.find(
          (x) => x.juego === g.id && x.pista === +roomPrefs(g).song,
        )
        const track =
          favorite?.datos || (await call('cardTheme', { query: g.titulo }))
        if (!track || !valid()) return
        state.title = track.title || g.titulo
        cardAudio.volume = 0
        cardAudio.src = 'album://sample/' + track.id
        await cardAudio.play()
        if (state !== cardRequest) return
        fadeTheme(0.32, 210)
        state.item?.classList.add('cardPlaying')
        showTheme()
      } catch {
        if (state === cardRequest) stopCardMusic()
      }
    },
    item ? 750 : 100,
  )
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
      if (cardAudio.paused) stopCardMusic()
      else fadeTheme(0, 115, stopCardMusic)
    }
  })
  window.addEventListener('blur', stopCardMusic)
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
      if (!item) return stopCardMusic()
      if (cardRequest?.item !== item) hoverSong(item)
      // Transfer ownership before draw removes the card, including a pending lookup.
      if (cardRequest) {
        cardRequest.entered = true
        cardAudio.loop = true
        clearInterval(themeFade)
        if (!cardAudio.paused) fadeTheme(0.32, 140)
        cardRequest.item = null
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
