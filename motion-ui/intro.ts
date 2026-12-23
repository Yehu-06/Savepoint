// Adaptación del dibujo de Savepoint_Intro.html a coordenadas lógicas.
const clamp = (x: number) => Math.min(1, Math.max(0, x)),
  smooth = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x)),
  out = (x: number) => 1 - (1 - clamp(x)) ** 3
const mint = '#81f3db',
  star = new Path2D('M0 -20 Q2 -2 23 0 Q2 2 0 20 Q-2 2 -23 0 Q-2 -2 0 -20Z')
type Point = [number, number]
export function mountIntro(
  canvas: HTMLCanvasElement,
  done: () => void,
  still: boolean,
  ready: Promise<void>,
) {
  const c = canvas.getContext('2d')!
  const tau = Math.PI * 2
  function glow(
    x: number,
    y: number,
    w: number,
    h: number,
    alpha: number,
    color = '#49e8d7',
  ) {
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    c.globalAlpha *= clamp(alpha)
    let g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(0.33, color + '66')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  function line(points: Point[], w: number, col: string, a = 1) {
    c.save()
    c.globalAlpha *= clamp(a)
    c.beginPath()
    for (let p of points) c.lineTo(...p)
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke()
    c.restore()
  }
  function spark(x: number, y: number, r: number, a: number) {
    if (a <= 0) return
    c.save()
    c.globalAlpha *= clamp(a)
    glow(x, y, r * 4, r * 4, 0.65)
    c.translate(x, y)
    c.scale(r / 20, r / 20)
    c.fillStyle = '#edfffb'
    c.fill(star)
    c.restore()
  }
  function draw(t: number, exit = 0) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      ratio = Math.min(devicePixelRatio, 2)
    if (
      canvas.width !== Math.round(w * ratio) ||
      canvas.height !== Math.round(h * ratio)
    ) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
    }
    const base = Math.min(w / 960, h / 540, 1.8)
    const target = exit
      ? document.querySelector('.brand .mark')?.getBoundingClientRect()
      : null
    const scale =
      base * (1 - exit) + (exit * (target?.width || 40)) / (64 * 1.63)
    const cx =
      w / 2 +
      exit *
        ((target?.left || 0) + (target?.width || 0) / 2 - w / 2 + 175 * scale)
    const cy =
      h / 2 + exit * ((target?.top || 0) + (target?.height || 0) / 2 - h / 2)
    c.resetTransform()
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * cx, ratio * cy)
    c.lineCap = c.lineJoin = 'round'
    const shift = smooth((t - 1.24) / 0.34),
      flash = Math.exp(-(((t - 0.93) / 0.124) ** 2)),
      x = -175 * shift
    glow(x, 0, 480, 330, 0.115 + 0.13 * flash, '#398ca5')
    c.save()
    c.translate(x, 0)
    c.scale(3.05 - 1.42 * shift, 3.05 - 1.42 * shift)
    glow(0, 0, 68, 68, 0.08 + 0.14 * flash)
    const a = (-32 * Math.PI) / 180
    function orbit(u: number): Point {
      let b = tau * u + Math.PI,
        rx = 31 + 154 * (1 - smooth(u / 0.86)),
        ry = 10 + 16 * (1 - smooth(u / 0.86))
      return [
        rx * Math.cos(b) * Math.cos(a) - ry * Math.sin(b) * Math.sin(a),
        rx * Math.cos(b) * Math.sin(a) + ry * Math.sin(b) * Math.cos(a),
      ]
    }
    const q = clamp(t / 1.04) * 1.5
    if (t < 1.17)
      for (let j = 0; j < 3; j++) {
        let path: Point[] = [],
          start = Math.max(0, q - 0.39 + j * 0.045)
        for (let i = 0; i <= 65; i++) {
          let u = start + ((q - j * 0.019 - start) * i) / 65,
            [X, Y] = orbit(u)
          path.push([X, Y + j * (1 - u) * 2.7])
          if (i)
            line(
              path.slice(-2),
              (0.1 + (0.78 * i) / 65) / (j + 1),
              j ? '#55baca' : '#bafff1',
              (i / 65) ** 2 * (1 - smooth((t - 0.91) / 0.25)),
            )
        }
      }
    let [X, Y] = orbit(q)
    spark(X, Y, 4.2, 1 - smooth((t - 0.96) / 0.18))
    if (t < 1.22)
      for (let i = 0; i < 60; i++) {
        let u = q - ((i * 0.618 + t * 0.24) % 1) * 0.52
        if (u < 0) continue
        let [px, py] = orbit(u)
        spark(
          px + Math.sin(i * 42) * 10 * (q - u),
          py + Math.cos(i * 19) * 15 * (q - u),
          0.28 + (i % 5) * 0.11,
          (1 - 1.9 * (q - u)) * (1 - smooth((t - 0.83) / 0.39)),
        )
      }
    for (let side of [-1, 1]) {
      let d = smooth((t - 0.31) / 0.62) * 2
      let pts: Point[] = [[0, -30]],
        tip: Point =
          d < 1
            ? [22 * d * side, -30 + 30 * d]
            : [22 * (2 - d) * side, 30 * (d - 1)]
      if (d >= 1) pts.push([22 * side, 0])
      pts.push(tip)
      line(pts, 2.95, mint)
      spark(...tip, 3.6, smooth(d * 4) * (1 - smooth((t - 0.84) / 0.17)))
    }
    let ring: Point[] = []
    for (let i = 0; i <= 140; i++) ring.push(orbit(1 + i / 140))
    line(ring, 1.95, mint, smooth((t - 0.55) / 0.43))
    let size = out((t - 0.89) / 0.24) + 0.18 * flash
    c.save()
    c.scale(size, size)
    c.fillStyle = mint
    c.fill(star)
    c.restore()
    glow(0, 0, 105, 1.5, flash * 0.77)
    glow(0, 0, 19, 19, flash, '#efffff')
    for (let i = 0; i < 26; i++) {
      const u = clamp((t - 0.89) / (0.53 + 0.08 * (i % 6))),
        b = i * 2.4,
        r = 9 + (30 + (i % 7) * 5) * out(u)
      spark(
        Math.sin(b) * r,
        Math.cos(b) * r,
        0.48 + (i % 4) * 0.36,
        Math.sin(Math.PI * u) * (1 - u),
      )
    }
    c.restore()
    c.save()
    let p = out((t - 1.24) / 0.48)
    c.beginPath()
    c.rect(x + 60 + 40 * (1 - shift), -75, 430, 150)
    c.clip()
    c.globalAlpha = p * (1 - exit)
    c.font = '800 79px Manrope,Arial,sans-serif'
    c.letterSpacing = '-4px'
    c.fillStyle = '#f0f9fc'
    const width = c.measureText('Savepoint').width
    c.translate(-110 - (1 - p) * 48, 25)
    c.scale(330 / Math.max(1, width), 1)
    c.fillText('Savepoint', 0, 0)
    c.restore()
  }

  let frame = 0,
    stopped = false,
    loaded = false,
    failed = false,
    formed = false,
    exitAt = 0,
    start = -1
  const root = canvas.parentElement!
  function finish() {
    if (stopped || !formed || !loaded) return
    if (still) {
      done()
      return
    }
    root.classList.add('departing')
    frame = requestAnimationFrame(leave)
  }
  function leave(now: number) {
    if (stopped) return
    if (!exitAt) exitAt = now
    const p = smooth((now - exitAt) / 240)
    draw(1.72, p)
    if (p >= 1) done()
    else frame = requestAnimationFrame(leave)
  }
  function render(now: number) {
    if (stopped) return
    if (start < 0) start = now
    const t = still ? 1.72 : Math.min(1.72, (now - start) / 1000)
    draw(t)
    if (t < 1.72) {
      frame = requestAnimationFrame(render)
      return
    }
    formed = true
    canvas.dataset.formed = 'true'
    if (!loaded && !failed)
      root.querySelector('output')!.textContent = 'Cargando biblioteca…'
    finish()
  }
  ready.then(
    () => {
      if (stopped) return
      loaded = true
      root.querySelector('output')!.textContent = ''
      finish()
    },
    () => {
      failed = true
      if (!stopped)
        root.querySelector('output')!.textContent =
          'No se pudo cargar la biblioteca.'
    },
  )
  if (still) render(0)
  else frame = requestAnimationFrame(render)
  return () => {
    stopped = true
    cancelAnimationFrame(frame)
  }
}
