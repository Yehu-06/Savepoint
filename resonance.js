// Motivo de cuatro notas con resonancias de cristal y una cola estéreo.
let introFrame,
  introBus,
  introTimer,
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
  clearTimeout(introTimer)
  cancelAnimationFrame(introFrame)
  const root = document.getElementById('intro')
  if (root.hidden) return
  root.hidden = true
  SavepointMotion.releaseSeal()
  SavepointMotion.introChanged()
  if (page === 'home' && completed !== true) revealMenu('home')
  root.replaceChildren()
  document
    .querySelectorAll('body>main,body>aside,#deck')
    .forEach((el) => (el.inert = false))
  if (introBus) {
    introBus.gain.setTargetAtTime(0, soundContext.currentTime, 0.032)
    introBus = null
  }
}
function showIntro(replay = false) {
  if (!animated()) {
    if (replay)
      notify(
        'Activa las animaciones en Ajustes para ver la presentación sin una partida en curso.',
      )
    return
  }
  if (!replay && data.prefs.skipIntro) return
  dismissIntro()
  const root = $('#intro')
  root.style.opacity = '1'
  root.hidden = false
  root.innerHTML =
    '<canvas aria-hidden="true"></canvas><div class="seal"></div><button type="button">Saltar <kbd>Esc</kbd></button>'
  document
    .querySelectorAll('body>main,body>aside,#deck')
    .forEach((el) => (el.inert = true))
  SavepointMotion.introChanged()
  SavepointMotion.seal(root.querySelector('.seal'))
  root.querySelector('button').onclick = dismissIntro
  root.querySelector('button').focus({ preventScroll: true })
  tone('intro')
  const canvas = root.querySelector('canvas'),
    ctx = canvas.getContext('2d')
  const w = innerWidth,
    h = innerHeight,
    unit = Math.min(w, h),
    scale = Math.min(devicePixelRatio, 1.6)
  canvas.width = w * scale
  canvas.height = h * scale
  ctx.scale(scale, scale)
  const cx = w / 2,
    cy = h / 2 - 58
  const tau = Math.PI * 2
  const particles = Array.from({ length: 470 }, (_, i) => ({
    a: Math.random() * tau,
    r: 0.2 + Math.random() * 0.87,
    speed: 0.28 + Math.random() * 0.8,
    b: Math.random(),
    gold: i % 6 === 0,
  }))
  const start = performance.now()
  function loop(time) {
    const t = Math.max(0, (time - start) / 1000)
    if (t > 2.73) {
      const fade = Math.min(1, (t - 2.73) / 0.61)
      root.style.opacity = String(1 - fade * fade * (3 - 2 * fade))
    }
    ctx.clearRect(0, 0, w, h)
    if (t < 1.6) {
      for (let n = 0; n < 7; n++) {
        const step = (t - 0.085 * n) / 0.8
        if (step < 0 || step > 1) continue
        const side = n % 2 ? -1 : 1,
          x = cx + side * w * 0.58 * (1 - step),
          y = cy - h * (0.13 + n * 0.046) * (1 - step)
        const tail = ctx.createLinearGradient(x, y, x + side * 112, y - 47)
        tail.addColorStop(0, 'rgba(151,255,225,.86)')
        tail.addColorStop(1, 'rgba(151,255,225,0)')
        ctx.strokeStyle = tail
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + side * 112, y - 47)
        ctx.stroke()
      }
    }
    const gather = 1 - Math.pow(Math.max(0, 1 - t / 1.49), 3)
    const release = Math.pow(Math.max(0, (t - 1.42) / 1.8), 2)
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(-0.43)
    for (const particle of particles) {
      const a = particle.a + gather * particle.speed * 2 + t * 0.18
      const radius =
        unit *
        ((1 - gather) * particle.r +
          gather * (0.136 + particle.b * 0.018) +
          release * particle.r * 1.2)
      const x = Math.cos(a) * radius,
        y = Math.sin(a) * radius * (1 - gather * 0.7 + release)
      ctx.globalAlpha = (0.28 + particle.b * 0.72) * Math.min(1, t * 3)
      ctx.fillStyle = particle.gold ? '#ffcd91' : '#95fbe7'
      ctx.beginPath()
      ctx.arc(x, y, 0.4 + particle.b * 1.2, 0, tau)
      ctx.fill()
    }
    // Dos destellos recorren la órbita en sentidos opuestos.
    for (const direction of [-1, 1]) {
      const phase = direction * (gather * tau + t * 0.82)
      for (let j = 0; j < 32; j++) {
        const angle = phase - direction * j * 0.021
        ctx.globalAlpha = (1 - j / 32) * gather * Math.max(0, 1 - release * 4)
        ctx.fillStyle = direction > 0 ? '#fff1be' : '#cafffa'
        ctx.beginPath()
        ctx.arc(
          Math.cos(angle) * unit * 0.16,
          Math.sin(angle) * unit * 0.048,
          j ? 1.1 : 3,
          0,
          tau,
        )
        ctx.fill()
      }
    }
    for (let i = 0; i < 4; i++) {
      ctx.globalAlpha = Math.min(1, t) * (0.42 - i * 0.085)
      ctx.strokeStyle = i === 0 ? '#ffe9b5' : '#88fce9'
      ctx.beginPath()
      ctx.ellipse(
        0,
        0,
        unit * (0.16 + i * 0.081 + release * 0.6),
        unit * (0.048 + i * 0.039 + release * 0.35),
        i * 0.14,
        t + i,
        t + i + tau * gather,
      )
      ctx.stroke()
    }
    ctx.restore()
    const flare = Math.exp(-Math.pow((t - 1.43) * 5, 2))
    if (flare > 0.01) {
      const sweep = ctx.createLinearGradient(0, 0, w, 0)
      sweep.addColorStop(0, 'transparent')
      sweep.addColorStop(0.5, '#dcfff8')
      sweep.addColorStop(1, 'transparent')
      ctx.globalAlpha = flare * 0.68
      ctx.fillStyle = sweep
      ctx.fillRect(0, cy, w, 1.3)
      ctx.globalAlpha = 1
    }
    const light = ctx.createRadialGradient(
      cx,
      cy,
      1,
      cx,
      cy,
      unit * (0.27 + flare * 0.24),
    )
    light.addColorStop(0, 'rgba(189,255,242,' + (0.18 + flare * 0.56) + ')')
    light.addColorStop(1, 'rgba(50,173,194,0)')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, w, h)
    if (t < 3.36) introFrame = requestAnimationFrame(loop)
  }
  introFrame = requestAnimationFrame(loop)
  introTimer = setTimeout(() => dismissIntro(true), 3370)
}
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
bridge.onIntro(async () => {
  await ready
  showIntro()
})
