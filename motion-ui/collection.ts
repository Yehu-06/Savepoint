// The stationary button remains the hit area. Only its sleeve tilts.
export function followCover(cover: HTMLElement, first: PointerEvent) {
  const tile = cover.closest<HTMLElement>(
    '.bookcase:not(.list) .tile, .rail .tile[data-home]',
  )
  if (!tile) return
  cover.style.setProperty('--sleeve', cover.dataset.sleeve || '#75f0d7')
  let frame = 0,
    x = 0,
    y = 0
  function update() {
    frame = 0
    const box = tile!.getBoundingClientRect()
    const axis = (v: number) => Math.min(1, Math.max(-1, v * 2 - 1))
    const u = axis((x - box.left) / Math.max(1, box.width))
    const v = axis((y - box.top) / Math.max(1, cover.offsetHeight))
    cover.style.setProperty('--pitch', -v * 4 + 'deg')
    cover.style.setProperty('--yaw', u * 5 + 'deg')
    cover.style.setProperty('--shine', 50 + u * 33 + '%')
  }
  function move(e: PointerEvent) {
    x = e.clientX
    y = e.clientY
    if (!frame) frame = requestAnimationFrame(update)
  }
  tile.addEventListener('pointermove', move)
  move(first)
  return () => {
    cancelAnimationFrame(frame)
    tile.removeEventListener('pointermove', move)
    for (const key of ['--pitch', '--yaw', '--shine', '--sleeve'])
      cover.style.removeProperty(key)
  }
}

let orbit: AbortController | undefined
export function endOrbit() {
  orbit?.abort()
  orbit = undefined
}
export function archive(star: string, photo?: string) {
  endOrbit()
  const icon = document.querySelector<HTMLElement>('nav [data-act=album] .icon')
  if (!icon) return
  const b = icon.getBoundingClientRect()
  if (!b.width || b.bottom < 0 || b.top > innerHeight) return
  const control = new AbortController()
  orbit = control
  const layer = document.createElement('div')
  layer.id = 'memoryStamp'
  layer.setAttribute('aria-hidden', 'true')
  const x = innerWidth / 2,
    y = innerHeight / 2
  const dx = b.left + b.width / 2 - x,
    dy = b.top + b.height / 2 - y
  const lift = Math.min(149, y * 0.48)
  const curve =
    'M0 0 Q' + dx * 0.38 + ' ' + (dy * 0.5 - lift * 2) + ' ' + dx + ' ' + dy
  layer.innerHTML =
    '<svg class="orbitTrace"><path pathLength="1" d="' +
    curve +
    '"/></svg><div class="spark">' +
    star +
    '</div>'
  const spark = layer.querySelector<HTMLElement>('.spark')!
  const line = layer.querySelector('path')!
  document.body.append(layer)
  const effects: Animation[] = []
  const animate = (
    target: Element,
    frames: Keyframe[],
    duration: number,
    delay = 0,
  ) => {
    const animation = target.animate(frames, {
      duration,
      delay,
      fill: 'both',
      easing: 'cubic-bezier(.44,0,.24,1)',
    })
    effects.push(animation)
    return animation
  }
  control.signal.addEventListener(
    'abort',
    () => {
      for (const effect of effects) effect.cancel()
      layer.remove()
    },
    { once: true },
  )
  const start = photo ? 122 : 36
  if (photo) {
    const preview = new Image()
    preview.src = photo
    layer.prepend(preview)
    animate(
      preview,
      [
        { opacity: 1, transform: 'rotate(-7deg)' },
        { opacity: 0, transform: 'scale(.12) rotate(3deg)' },
      ],
      155,
    )
  }
  spark.style.offsetRotate = '0deg'
  spark.style.offsetPath = 'path("' + curve + '")'
  animate(
    spark,
    [
      { offsetDistance: '0%', transform: 'scale(.2)', opacity: 0 },
      {
        offsetDistance: '3%',
        transform: 'scale(1.24)',
        opacity: 1,
        offset: 0.16,
      },
      { offsetDistance: '100%', transform: 'scale(.56)', opacity: 1 },
    ],
    330,
    start,
  )
  animate(
    line,
    [
      { strokeDashoffset: '1', opacity: 0 },
      { strokeDashoffset: '.97', opacity: 0.8, offset: 0.16 },
      { strokeDashoffset: '0', opacity: 0 },
    ],
    330,
    start,
  )
  const landing = animate(
    icon,
    [
      { filter: 'none' },
      {
        filter: 'drop-shadow(0 0 6px #75f0d7)',
        color: '#bafff4',
        offset: 0.36,
      },
      { filter: 'none' },
    ],
    147,
    start + 278,
  )
  animate(
    spark,
    [{ opacity: 1 }, { opacity: 0 }],
    75,
    start + 328,
  ).effect?.updateTiming({ fill: 'forwards' })
  landing.onfinish = () => {
    if (orbit === control) endOrbit()
  }
}
