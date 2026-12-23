import * as T from 'three'
import { engrave } from './engraving.mjs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

let original
export function releaseCache() {
  original = null
}
async function readModel(load) {
  if (!original)
    original = load()
      .then((bytes) =>
        new GLTFLoader().parseAsync(
          bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength,
          ),
          '',
        ),
      )
      .catch((e) => {
        original = null
        throw e
      })
  return (await original).scene.clone(true)
}
export async function show(
  canvas,
  { load, color, secondary, reveal, signal, profile },
) {
  if (signal.aborted) return
  const model = await readModel(load)
  if (signal.aborted) return
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.88
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(26, 1, 0.1, 80)
  const studio = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer),
    env = pmrem.fromScene(studio, 0.035)
  studio.dispose()
  pmrem.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = 0.52
  const accents = new T.Color(color),
    materials = new Map()
  model.traverse((o) => {
    if (!o.isMesh) return
    const src = o.material
    if (!materials.has(src)) {
      const m = src.clone()
      if (m.name.startsWith('Accent_')) {
        m.color.copy(accents)
        m.emissive.copy(accents)
        m.emissiveIntensity =
          m.name === 'Accent_Light'
            ? 1.2
            : m.name === 'Accent_Crystal'
              ? 0.105
              : 0.04
        if (m.name === 'Accent_Crystal') m.flatShading = true
      }
      materials.set(src, m)
    }
    o.material = materials.get(src)
  })
  const clearPattern = engrave(model, profile, color, secondary)
  const bounds = new T.Box3().setFromObject(model),
    size = bounds.getSize(new T.Vector3())
  model.position.sub(bounds.getCenter(new T.Vector3()))
  const pivot = new T.Group()
  pivot.add(model)
  scene.add(pivot)
  pivot.scale.setScalar(3.6 / size.y)
  function light(c, x, y, z, i) {
    const l = new T.DirectionalLight(c, i)
    l.position.set(x, y, z)
    scene.add(l)
  }
  light(0xfffaf3, -3, 6, 5, 2.1)
  light(secondary, 4, 1, -2, 3.8)
  light(color, -4, 1, -1, 2.2)
  light(0xffffff, 0, 1, 6, 0.68)
  let angle = 0,
    held = false,
    lastX = 0,
    raf
  function draw() {
    pivot.rotation.y = angle
    renderer.render(scene, camera)
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(
      Math.min(2.5, Math.max(1.7, devicePixelRatio), 2200 / Math.max(w, h)),
    )
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const distance = Math.max(9.18, 7.85 / camera.aspect)
    camera.position.set(0, distance * 0.104, distance)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    draw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  const reset = () => {
    cancelAnimationFrame(raf)
    angle = 0
    draw()
  }
  canvas.onpointerdown = (e) => {
    cancelAnimationFrame(raf)
    held = true
    lastX = e.clientX
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onlostpointercapture = () => {
    held = false
  }
  canvas.onpointermove = (e) => {
    if (held) {
      angle += (e.clientX - lastX) * 0.013
      lastX = e.clientX
      draw()
    }
  }
  canvas.ondblclick = reset
  canvas.onkeydown = (e) => {
    if (e.key === 'Home') reset()
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    cancelAnimationFrame(raf)
    angle += e.key === 'ArrowRight' ? 0.16 : -0.16
    draw()
  }
  resize()
  if (reveal) {
    const start = performance.now()
    function animate(t) {
      const remaining = Math.max(0, 1 - (t - start) / 1300)
      angle = -2.2 * remaining ** 3
      draw()
      if (remaining > 0) raf = requestAnimationFrame(animate)
    }
    raf = requestAnimationFrame(animate)
  }
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      for (const m of materials.values()) m.dispose()
      clearPattern()
      env.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
    { once: true },
  )
  return { reset }
}
