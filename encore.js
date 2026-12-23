// Motivos sintetizados para la interfaz y la ceremonia. La muestra musical se gestiona en signature.js.
function accentSound({ motif, seed }, long) {
  if (
    data.prefs.mute ||
    active() ||
    !audio.paused ||
    !previewAudio.paused ||
    document.hidden
  )
    return
  soundContext ??= new AudioContext()
  const ctx = soundContext,
    start = ctx.currentTime + 0.015
  ctx.resume().catch(() => {})
  const bus = ctx.createGain()
  bus.gain.value = 0.29
  bus.connect(ctx.destination)
  function note(time, freq, end, len, amp, type = 'sine', pan = 0) {
    const t = start + time,
      env = ctx.createGain(),
      p = ctx.createStereoPanner()
    const source =
      type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator()
    if (type === 'noise') {
      const b = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * len),
        ctx.sampleRate,
      )
      const samples = b.getChannelData(0)
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1
      source.buffer = b
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(freq, t)
      filter.frequency.exponentialRampToValueAtTime(end, t + len)
      source.connect(filter).connect(env)
    } else {
      source.type = type
      source.frequency.setValueAtTime(freq, t)
      source.frequency.exponentialRampToValueAtTime(end, t + len)
      source.connect(env)
    }
    p.pan.value = pan
    env.connect(p).connect(bus)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.linearRampToValueAtTime(amp, t + 0.009)
    env.gain.exponentialRampToValueAtTime(0.0001, t + len)
    source.start(t)
    source.stop(t + len + 0.01)
  }
  const n = long ? 8 : 2
  if (motif === 'street') {
    for (const t of long ? [0.47, 0.73, 1.52, 2.14] : [0]) {
      note(t, 120, 31, 0.38, 0.53)
      note(t, 8000, 160, 0.28, 0.39, 'noise')
    }
    if (long)
      for (let i = 0; i < 4; i++)
        note(
          0.35 + i * 0.51,
          i % 2 ? 770 : 510,
          i % 2 ? 510 : 770,
          0.82,
          0.088,
          'triangle',
          ((i % 2) - 0.5) * 1.3,
        )
  } else if (motif === 'signal' || motif === 'speed') {
    for (let i = 0; i < n; i++) {
      const hz = 165 * (1 + ((seed + i * 3) % 7))
      const t = i * (long ? 0.286 : 0.081)
      note(t, hz, hz * 1.03, 0.15, 0.13, 'square', i % 2 ? 0.54 : -0.54)
      note(t, 5400, 240, 0.12, 0.17, 'noise')
    }
    note(0, 125, 32, 0.59, 0.53, 'triangle')
  } else {
    const root = {
      silk: 587,
      moon: 440,
      leaf: 392,
      rune: 247,
      ember: 123,
      orbit: 329,
    }[motif]
    for (let i = 0; i < n; i++) {
      const t = (long ? 0.287 : 0.108) * i,
        hz =
          root *
          2 ** (((seed % 5) - 2) / 12) *
          [1, 1.5, 2, 2.25, 1.25, 2, 1.5, 3][i]
      note(t, hz * 1.011, hz, 0.86, 0.27, 'sine', Math.sin(i * 3.5) * 0.8)
      note(t, hz * 2.013, hz * 2, 0.31, 0.098, 'triangle')
    }
    note(0.04, 5000, 350, 0.47, 0.12, 'noise')
  }
  if (long) {
    note(1.95, 220, 8200, 1.04, 0.38, 'noise')
    note(2.56, 104, 28, 1.7, 0.76)
    for (const [i, h] of [220, 329.63, 440, 554.36, 880].entries())
      note(2.61 + i * 0.066, h, h * 1.002, 2.6, 0.24)
  }
  return () => {
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.032)
    setTimeout(() => bus.disconnect(), 250)
  }
}

function premiere(g, r, finish) {
  const root = document.createElement('div')
  root.className = r.plus ? 'premiere supernova' : 'premiere'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-label', 'Revelación de Eclipse')
  root.style.setProperty('--beam', r.color)
  root.innerHTML = `<canvas class="fx"></canvas><canvas class="awardModel"></canvas><div class="awardName"><small>◆　 ECLIPSE${r.plus ? ' PLUS' : ''}　 ◆</small><strong>${esc(g.titulo)}</strong></div><div class="skip">${btn('roomSkip', 'Saltar', 'arrow-left')}</div>`
  if (r.plus) {
    const symbol = document.createElement('span')
    symbol.className = 'plusSeal'
    symbol.innerHTML = prize('plus', true)
    root.append(symbol)
  }
  document.body.append(root)
  const controller = new AbortController(),
    canvas = root.querySelector('.fx'),
    ctx = canvas.getContext('2d')
  const rand = repeatable(r.profile.seed)
  const dots = Array.from({ length: r.plus ? 320 : 185 }, () => [
    rand(),
    rand(),
    rand(),
    rand(),
  ])
  let hush
  try {
    hush = accentSound(r.profile, true)
  } catch {}
  const hidden = () => {
    if (document.hidden) hush?.()
  }
  document.addEventListener('visibilitychange', hidden, {
    signal: controller.signal,
  })
  const motif = r.profile.motif
  let raf,
    started = performance.now(),
    done = false
  const stop = () => {
    done = true
    cancelAnimationFrame(raf)
    controller.abort()
    hush?.()
    root.remove()
    document.removeEventListener('keydown', key, true)
  }
  const key = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      finish()
    }
    if (e.ctrlKey || e.metaKey) e.stopImmediatePropagation()
    if (e.key === 'Tab') {
      e.preventDefault()
      root.querySelector('button').focus()
    }
  }
  document.addEventListener('keydown', key, true)
  root.querySelector('button').focus({ preventScroll: true })
  const model = root.querySelector('.awardModel')
  loadExhibit()
    .then((view) =>
      view.show(model, {
        load: () => call('trophyModel'),
        signal: controller.signal,
        profile: r.profile,
        color: r.color,
        secondary: r.secondary,
        reveal: false,
      }),
    )
    .catch(() => {
      if (!done)
        model.outerHTML =
          '<div class="awardModel fallback">' + monogram() + '</div>'
    })
  function resize() {
    const d = Math.min(1.5, devicePixelRatio, 2100 / innerWidth)
    canvas.width = innerWidth * d
    canvas.height = innerHeight * d
  }
  resize()
  window.addEventListener('resize', resize, { signal: controller.signal })
  function frame(now) {
    if (done) return
    const time = (now - started) / 1000
    if (time >= (r.plus ? 7 : 5.85)) {
      finish()
      return
    }
    if (time >= 2.55 && !root.classList.contains('lit')) {
      root.classList.add('lit')
      root.querySelector('button').lastChild.textContent = 'Continuar'
    }
    renderRitual(ctx, time, motif, r.color, r.secondary, dots, r.profile.seed)
    if (r.plus && time > 2.5) {
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, canvas.width / 2, canvas.height * 0.45)
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 3; i++) {
        ctx.rotate(time * 0.45 + i)
        ctx.beginPath()
        ctx.ellipse(
          0,
          0,
          canvas.height * 0.41,
          canvas.height * 0.22,
          0,
          0,
          Math.PI * 2,
        )
        ctx.strokeStyle = ['#ffffff88', '#efadff90', '#ffe2ad99'][i]
        ctx.lineWidth = 2
        ctx.stroke()
      }
      ctx.restore()
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return stop
}
function renderRitual(c, t, kind, a, b, dots, seed) {
  const W = c.canvas.width,
    H = c.canvas.height,
    u = Math.min(W / 1000, H / 580)
  const pi = Math.PI,
    tau = 2 * pi,
    s = Math.sin,
    k = Math.cos
  const clamp = (v) => Math.max(0, Math.min(v, 1))
  const impact = 2.55,
    charge = clamp(t / impact),
    after = Math.max(0, t - impact)
  const pressure = charge ** 4,
    blast = 1 - Math.exp(-after * 3)
  const width = W / u,
    height = H / u
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, W, H)
  c.setTransform(u, 0, 0, u, W / 2, H * 0.45)
  c.globalCompositeOperation = 'lighter'
  function bloom(x, y, r, color, strength) {
    const gr = c.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, color)
    gr.addColorStop(1, color + '00')
    c.fillStyle = gr
    c.globalAlpha = clamp(strength)
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  function line(path, color, size, alpha = 1) {
    c.strokeStyle = color
    c.lineWidth = size
    c.globalAlpha = clamp(alpha)
    c.stroke(path)
  }
  function luminous(p, color, weight = 1) {
    line(p, color, weight * 13, 0.035)
    line(p, color, weight * 5, 0.11)
    line(p, color, weight, 1)
  }
  bloom(0, 0, 455, a, 0.075 + pressure * 0.11)
  const z = (1 - pressure) * 0.75 + 0.25 + blast * 1.22
  if (kind === 'silk') {
    const radius = 320 * z
    for (let j = 0; j < 20; j++) {
      const phase = j * 2.399 + t * (1 + j * 0.018)
      const path = new Path2D()
      for (let m = 0; m <= 84; m++) {
        const v = m / 84
        const angle = phase + v * 3.9 + t * (1.3 + charge) + j * 0.16
        const distance = radius * (0.12 + v * 0.93) + 160 * blast
        const x = distance * k(angle),
          y = distance * s(angle) * (0.48 + s(j * 0.73) * 0.29)
        const early = clamp(1 - t / 2)
        const xx = x * (1 - early) + early * (v - 0.5) * width * 1.16
        const yy =
          y * (1 - early) + early * (130 * s(v * 7 + phase) + 54 * s(phase * 3))
        if (m === 0) path.moveTo(xx, yy)
        else path.lineTo(xx, yy)
      }
      c.save()
      c.rotate(0.7 * s(j * 0.4 + t))
      luminous(path, j % 3 ? a : b, 0.4 + (j % 4) * 0.36)
      c.restore()
    }
  } else if (kind === 'signal' || kind === 'speed') {
    const glitch = clamp(s(t * 13) * 0.5 + 0.45)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        c.save()
        c.scale(sx, sy)
        const h = 161 * z,
          w = 275 * z
        const bracket = new Path2D()
        bracket.moveTo(w - 117, h)
        bracket.lineTo(w - 23, h)
        bracket.lineTo(w, h - 23)
        bracket.lineTo(w, h - 99)
        luminous(bracket, sy > 0 ? a : b, 1.8)
        for (let i = 0; i < 18; i++) {
          const [q, v, d] = dots[i]
          const y = h * (0.12 + 0.87 * q)
          const start = w + v * 80 - 52
          const gap = 20 + 55 * d
          const p = new Path2D()
          p.moveTo(start, y)
          p.lineTo(start + gap, y)
          p.lineTo(start + gap + 25, y + 25)
          p.lineTo(width, y + 25)
          line(p, i % 2 ? a : b, 0.6, 0.35)
          const dr = (1 - ((t * 1.73 + v) % 1)) * width * 0.38
          c.fillStyle = i % 2 ? a : b
          c.globalAlpha = 0.55
          c.fillRect(start + gap + 25 + dr, y + 24, 12 + q * 115, 1.5)
        }
        c.restore()
      }
    for (let i = 0; i < 40; i++) {
      const [x, y, v] = dots[i]
      c.fillStyle = i % 2 ? b : a
      c.globalAlpha = 0.42 * glitch
      c.fillRect(
        (x - 0.5) * width + s(i * 36 + Math.floor(t * 13)) * 38,
        (y - 0.5) * height,
        v * 101,
        1 + v * 3,
      )
    }
    for (let i = 0; i < 3; i++) {
      const p = new Path2D(),
        start = t * (i % 2 ? 1 : -1) * 3 + i * 2.1
      p.arc(0, 0, (85 + 11 * i) * z, start, start + 4.81)
      luminous(p, i % 2 ? a : b, 1.23)
    }
  } else if (kind === 'street') {
    for (const sign of [-1, 1]) {
      const light = sign === 1 ? '#ff3035' : '#195cff'
      bloom(width * 0.46 * sign, 0, 490, light, 0.4 + 0.28 * s(t * 6 * sign))
      c.fillStyle = light
      c.globalAlpha = 0.17
      c.fillRect(sign * width * 0.42 - 160, 77 * s(t * 2), 320, 3)
    }
    for (const hit of [0.47, 0.73, 1.52, 2.14]) {
      const dt = t - hit
      if (dt < 0 || dt > 1.3) continue
      const x = s(hit * 68) * 318,
        y = k(hit * 60) * 158
      bloom(x, y, 108, '#ffb966', 0.75 * Math.exp(-dt * 12))
      for (let i = 0; i < 10; i++) {
        const p = new Path2D(),
          m = i * 0.63
        p.moveTo(x, y)
        p.lineTo(x + k(m) * 18, y + s(m) * 18)
        p.lineTo(x + k(m + 0.18) * 51, y + s(m + 0.18) * 51)
        line(p, '#ffdda0', 1, 0.75 * (1 - dt / 1.3))
      }
    }
    c.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 47; i++) {
      const [q, v, d] = dots[i]
      const x = (q - 0.5) * width + 43 * s(t * 2 + i)
      const y = (((v + t * (0.15 + 0.11 * d)) % 1) - 0.5) * height * 1.46
      c.save()
      c.translate(x, y)
      c.rotate(i + t * (0.6 + d))
      c.scale(0.65 + d, (0.65 + d) * k(i + t * 2))
      c.globalAlpha = 0.86
      c.fillStyle = '#bad8ac'
      c.fillRect(-28, -12, 56, 24)
      c.strokeStyle = '#315f46'
      c.lineWidth = 1.5
      c.strokeRect(-25, -9, 50, 18)
      c.fillStyle = '#315f46'
      c.font = 'bold 17px Georgia'
      c.fillText('$', -4, 6)
      c.restore()
    }
    c.globalCompositeOperation = 'lighter'
  } else {
    const count = { leaf: 7, moon: 12, rune: 8, ember: 5, orbit: 3 }[kind]
    for (let j = 0; j < count; j++) {
      c.save()
      c.rotate(t * 0.44 + (j * tau) / count)
      const p = new Path2D()
      if (kind === 'leaf') p.ellipse(111 * z, 0, 120 * z, 43 * z, 0.27, 0, tau)
      if (kind === 'moon') {
        p.moveTo(136 * z, 0)
        p.lineTo((j % 3 === 0 ? 208 : 166) * z, 0)
        p.arc(0, 0, 123 * z, 0, pi / 8)
      }
      if (kind === 'orbit') p.ellipse(0, 0, 292 * z, 71 * z, 0.48, 0, tau)
      if (kind === 'rune') {
        p.moveTo(223 * z, 0)
        p.lineTo(32 * z, 165 * z)
        p.lineTo(0, 92 * z)
        p.closePath()
      }
      if (kind === 'ember') {
        p.moveTo(0, 0)
        p.bezierCurveTo(144 * z, 40 * s(t * 3), 88 * z, 182 * z, 260 * z, 0)
      }
      luminous(p, j % 2 ? a : b, 0.95)
      c.restore()
    }
  }
  for (const [x, y, v, d] of dots) {
    const angle = x * tau + t * (0.12 + 0.24 * d),
      dist = (y * 510 + 31) * z
    const px = k(angle) * dist * 1.48,
      py = s(angle) * dist
    const size = 0.6 + 2.7 * v
    c.save()
    c.translate(px, py)
    c.rotate(angle + t * d)
    c.fillStyle = d > 0.56 ? a : b
    c.globalAlpha = 0.28 + 0.64 * v
    if (kind === 'leaf' || kind === 'silk') {
      c.beginPath()
      c.ellipse(0, 0, size * 1.7, size * 0.59, 0, 0, tau)
      c.fill()
    } else c.fillRect(0, 0, size * (1 + 4 * blast), size * 0.61)
    c.restore()
  }
  const peak = Math.exp(-Math.abs(t - impact) * 9)
  bloom(0, 0, 174 + peak * 460, '#ffffff', pressure * 0.12 + peak * 0.78)
  if (after > 0) {
    const ring = new Path2D()
    ring.arc(0, 0, blast * 628, 0, tau)
    line(ring, b, 3, 1 - blast)
  }
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
}

let enginePromise
function loadExhibit() {
  if (typeof Exhibit !== 'undefined') return Promise.resolve(Exhibit)
  if (!enginePromise)
    enginePromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'assets/exhibit.js'
      script.onload = () => resolve(Exhibit)
      script.onerror = () => {
        script.remove()
        enginePromise = undefined
        reject(Error('Motor 3D no disponible'))
      }
      document.head.append(script)
    })
  return enginePromise
}
