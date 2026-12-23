// Motivo de cuatro notas con resonancias de cristal y una cola estéreo.
let cancelIntro,
  introBus,
  lastTone = 0
function tone(kind) {
  if (
    !data ||
    data.prefs.mute ||
    document.hidden ||
    active() ||
    !previewAudio.paused ||
    !audio.paused
  )
    return
  const now = performance.now()
  if (kind === 'move' && now - lastTone < 130) return
  lastTone = now
  try {
    soundContext ??= new AudioContext()
    const ctx = soundContext
    if (ctx.state === 'suspended') ctx.resume()
    const start = ctx.currentTime + 0.015
    const master = ctx.createGain()
    master.gain.value = kind === 'intro' ? 0.105 : 0.055
    master.connect(ctx.destination)
    if (kind === 'intro') introBus = master
    const patterns = {
      intro: [
        [146.83, 0, 2.7, 0.45],
        [293.66, 0.08, 1.6, 0.6],
        [440, 0.42, 1.75, 0.65],
        [659.25, 0.78, 1.66, 0.56],
        [554.37, 1.15, 1.56, 0.54],
        [880, 1.44, 1.45, 0.38],
        [220, 1.42, 1.6, 0.43],
      ],
      voyage: [
        [220, 0, 0.7, 0.5],
        [329.63, 0.045, 0.58, 0.47],
        [440, 0.118, 0.63, 0.54],
        [659.25, 0.25, 0.7, 0.34],
      ],
      save: [
        [440, 0, 0.49, 0.69],
        [659.25, 0.066, 0.58, 0.62],
        [880, 0.15, 0.65, 0.45],
      ],
      move: [
        [880, 0, 0.13, 0.35],
        [1318, 0.017, 0.09, 0.13],
      ],
      close: [
        [554.37, 0, 0.22, 0.52],
        [369.99, 0.052, 0.32, 0.5],
      ],
      open: [
        [293.66, 0, 0.28, 0.59],
        [440, 0.038, 0.39, 0.61],
        [880, 0.072, 0.35, 0.21],
      ],
    }
    for (const [hz, delay, len, amp] of patterns[kind]) {
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.sin(hz) * 0.34
      pan.connect(master)
      for (const [ratio, level, decay] of [
        [1, 1, 1],
        [2.008, 0.19, 0.61],
        [3.025, 0.074, 0.29],
        [0.998, 0.22, 0.86],
      ]) {
        const t = start + delay
        const osc = ctx.createOscillator(),
          env = ctx.createGain()
        osc.frequency.setValueAtTime(hz * ratio * 1.006, t)
        osc.frequency.exponentialRampToValueAtTime(hz * ratio, t + 0.05)
        env.gain.setValueAtTime(0.00001, t)
        env.gain.exponentialRampToValueAtTime(
          amp * level,
          t + (hz < 220 ? 0.24 : 0.012),
        )
        env.gain.exponentialRampToValueAtTime(0.00001, t + len * decay)
        osc.connect(env).connect(pan)
        osc.start(t)
        osc.stop(t + len + 0.05)
      }
    }
  } catch {}
}
function dismissIntro(completed = false) {
  cancelIntro?.()
  cancelIntro = null
  const root = document.getElementById('intro')
  if (root.hidden) return
  root.hidden = true
  root.classList.remove('departing')
  SavepointMotion.introChanged(completed)
  if (page === 'home' && data && completed !== true) revealMenu('home')
  root.replaceChildren()
  document
    .querySelectorAll('body>main,body>aside,#deck')
    .forEach((el) => (el.inert = false))
  if (introBus) {
    introBus.gain.setTargetAtTime(0, soundContext.currentTime, 0.032)
    introBus = null
  }
}
function showIntro(replay = false, coldMode) {
  if (replay && !animated()) {
    notify(
      'Activa las animaciones en Ajustes para ver la presentación sin una partida en curso.',
    )
    return
  }
  if (!replay && !coldMode && (!animated() || data.prefs.skipIntro)) return
  const root = $('#intro')
  if (!root.hidden) return
  const reduced =
    coldMode === 'reduced' || (coldMode === 'system' && systemMotion.matches)
  root.hidden = false
  root.innerHTML =
    '<canvas role="img" aria-label="Savepoint"></canvas><output></output><button type="button">Saltar <kbd>Esc</kbd></button>'
  document
    .querySelectorAll('body>main,body>aside,#deck')
    .forEach((el) => (el.inert = true))
  SavepointMotion.introChanged()
  const button = root.querySelector('button')
  button.onclick = () => dismissIntro()
  button.hidden = reduced
  if (!reduced) button.focus({ preventScroll: true })
  cancelIntro = SavepointMotion.mountIntro(
    root.querySelector('canvas'),
    () => dismissIntro(true),
    reduced,
    ready,
  )
  if (!reduced)
    ready.then(
      () => {
        if (!root.hidden) tone('intro')
      },
      () => {},
    )
}
window.addEventListener('pagehide', () => dismissIntro(true), { once: true })
document.addEventListener(
  'keydown',
  (e) => {
    if (!document.getElementById('intro').hidden) {
      e.stopImmediatePropagation()
      if (['Escape', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        dismissIntro()
      }
    }
  },
  true,
)
