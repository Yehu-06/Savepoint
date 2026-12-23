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

if (typeof document !== 'undefined') initCardEvents()
let cardRequest, clickVoice
const cardAudio = typeof Audio === 'undefined' ? null : new Audio()
if (cardAudio) cardAudio.preload = 'none'
function stopCardMusic() {
  clearTimeout(cardRequest?.timer)
  if (cardRequest?.item) cardRequest.item.classList.remove('cardPlaying')
  cardRequest = null
  if (cardAudio.hasAttribute('src')) {
    cardAudio.pause()
    cardAudio.removeAttribute('src')
    cardAudio.load()
  }
}
function hoverSong(item) {
  stopCardMusic()
  if (
    page !== 'home' ||
    !item ||
    data.prefs.offline ||
    data.prefs.noHoverMusic ||
    data.prefs.mute ||
    active() ||
    $('dialog').open
  )
    return
  const g = game(item.dataset.id)
  if (!g) return
  const state = { item }
  cardRequest = state
  const valid = () =>
    state === cardRequest &&
    item.isConnected &&
    page === 'home' &&
    !$('dialog').open &&
    !document.hidden &&
    audio.paused &&
    previewAudio.paused &&
    !active()
  state.timer = setTimeout(async () => {
    if (!valid()) return
    try {
      const favorite = data.favorites.find(
        (x) => x.juego === g.id && x.pista === +roomPrefs(g).song,
      )
      const track =
        favorite?.datos || (await call('cardTheme', { query: g.titulo }))
      if (!track || !valid()) return
      cardAudio.volume = 0.32
      cardAudio.src = 'album://sample/' + track.id
      await cardAudio.play()
      if (valid()) item.classList.add('cardPlaying')
    } catch {
      if (state === cardRequest) stopCardMusic()
    }
  }, 390)
}
function initCardEvents() {
  window.addEventListener(
    'DOMContentLoaded',
    () => (cardAudio.onended = stopCardMusic),
  )
  document.addEventListener('pointerover', (e) => {
    const item = e.target.closest('.tile[data-home]')
    if (item && !item.contains(e.relatedTarget) && e.pointerType !== 'touch')
      hoverSong(item)
  })
  document.addEventListener('pointerout', (e) => {
    const item = cardRequest?.item
    if (item && item.contains(e.target) && !item.contains(e.relatedTarget))
      stopCardMusic()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCardMusic()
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
      const item = e.target.closest('.tile[data-home]')
      stopCardMusic()
      if (clickVoice) {
        const previous = clickVoice
        clickVoice = null
        previous.pause()
      }
      if (
        !item ||
        page !== 'home' ||
        active() ||
        data.prefs.mute ||
        !previewAudio.paused ||
        !audio.paused
      )
        return
      const g = game(item.dataset.id)
      const profile = signatureFor(g, classify(g))

      if (profile.motif === 'silk' && !data.prefs.offline) {
        const clip = (clickVoice = new Audio('album://click/silk'))
        clip.volume = 0.42
        clip.play().catch(() => {
          if (clip === clickVoice && !data.prefs.mute)
            accentSound(profile, false)
        })
      } else accentSound(profile, false)
    },
    true,
  )
}
