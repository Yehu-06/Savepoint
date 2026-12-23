import * as T from 'three'
// Proyección continua en coordenadas del trofeo para que el dibujo gire con las facetas.
export function engrave(model, profile, accent, secondary, materials) {
  const { motif, seed } = profile
  const surface = document.createElement('canvas')
  surface.width = surface.height = 1024
  const c = surface.getContext('2d')
  c.scale(2, 2)
  const tau = 2 * Math.PI
  let x = seed
  const rand = () =>
    (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296
  const base = c.createLinearGradient(64, 0, 410, 490)
  base.addColorStop(0, secondary)
  base.addColorStop(0.38, accent)
  base.addColorStop(1, '#0e1221')
  c.fillStyle = base
  c.fillRect(0, 0, 512, 512)
  c.lineJoin = 'round'
  function stroke(path, tint, w) {
    c.strokeStyle = tint
    c.lineWidth = w
    c.stroke(new Path2D(path))
  }
  if (motif === 'signal' || motif === 'speed') {
    c.fillStyle = '#111621'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 52; i++) {
      const y = 10 * i,
        px = rand() * 380 + 30,
        off = motif === 'speed' ? 155 : 36
      const line = 'M0 ' + y + ' H' + px + ' l' + off + ' -' + off + ' H512'
      stroke(line, i % 4 ? accent : secondary, rand() * 3 + 1)
      c.fillStyle = secondary
      c.fillRect(px - 2, y - 2, 5, 5)
      if (i % 3 === 0) {
        c.fillStyle = accent
        c.fillRect(rand() * 430, y + 3, rand() * 42, 2)
      }
    }
  } else if (motif === 'silk') {
    c.fillStyle = '#920022'
    c.fillRect(0, 0, 512, 512)
    for (let i = -6; i < 18; i++) {
      const p =
        'M-10 ' +
        i * 41 +
        ' C110 ' +
        (240 - i * 8) +
        ' 310 ' +
        (510 - i * 43) +
        ' 530 ' +
        i * 32
      stroke(p, '#fa0e35', 9)
      stroke(p, i % 3 ? '#ff8c82' : secondary, 1.9)
    }
  } else if (motif === 'street') {
    c.fillStyle = '#0a4037'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 50; i++) {
      c.strokeStyle = i % 4 ? accent : '#fff9b0'
      c.lineWidth = 1.5
      c.beginPath()
      c.ellipse(
        256,
        256,
        180 + 83 * Math.sin(i * 0.89),
        60 + i * 0.72,
        i * 0.126,
        0,
        tau,
      )
      c.stroke()
    }
    c.font = 'bold 124px Georgia'
    c.fillStyle = '#efffca'
    c.textAlign = 'center'
    c.fillText('$', 256, 300)
  } else if (motif === 'ember' || motif === 'leaf') {
    for (let i = 0; i < 48; i++) {
      const x = rand() * 520,
        y = rand() * 540
      c.save()
      c.translate(x, y)
      c.rotate(rand() * 0.7 - 0.35)
      const path = new Path2D('M0 0 Q-38 -26 18 -86 Q9 -66 26 -41 Q38 -12 0 0')
      c.fillStyle = i % 2 ? '#0c0c25aa' : accent
      c.fill(path)
      c.lineWidth = 1.5
      c.strokeStyle = secondary
      c.stroke(path)
      c.restore()
    }
  } else {
    c.translate(256, 256)
    c.rotate(rand() * tau)
    const divisions = 6 + (seed % 11)
    for (let i = 0; i < 30; i++) {
      const r = 12 + i * 11
      c.beginPath()
      c.arc(0, 0, r, rand() * 0.9, tau - rand() * 1.25)
      c.lineWidth = i % 4 ? 1 : 4
      c.strokeStyle = i % 3 ? '#0a142877' : secondary
      c.stroke()
      if (i % 3 === 1)
        for (let k = 0; k < divisions; k++) {
          c.rotate(tau / divisions)
          stroke(
            motif === 'rune'
              ? 'M0 ' + r + ' l7 10 -7 10 -7 -10 z'
              : 'M0 ' + r + ' v9',
            secondary,
            2,
          )
        }
    }
  }
  const texture = new T.CanvasTexture(surface)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  const copies = []
  const overall = new T.Box3().setFromObject(model)
  model.traverse((o) => {
    if (
      !o.isMesh ||
      !['Accent_Crystal', 'Accent_Metal', 'Obsidian'].includes(o.material.name)
    )
      return
    const gem = o.material.name === 'Accent_Crystal'
    const bounds = gem ? new T.Box3().setFromObject(o) : overall
    const size = bounds.getSize(new T.Vector3())
    const geom = (o.geometry = o.geometry.clone())
    copies.push(geom)
    const pos = geom.attributes.position,
      uv = [],
      pt = new T.Vector3()
    for (let i = 0; i < pos.count; i++) {
      pt.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).sub(bounds.min)
      uv.push(pt.x / size.x, pt.y / size.y)
    }
    geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    const m = o.material
    m.map = texture
    if (gem) {
      m.color.set('#ffffff')
      m.emissiveMap = texture
      m.emissive.set('#ffffff')
      m.emissiveIntensity = 0.33
      m.metalness = 0.29
      m.roughness = 0.26
    } else if (m.name === 'Accent_Metal') {
      m.color.set('#ffffff')
      m.metalness = 0.48
    } else {
      m.color.set('#505865')
      m.metalness = 0.66
      m.roughness = 0.29
    }
  })
  return () => {
    texture.dispose()
    copies.forEach((g) => g.dispose())
  }
}
