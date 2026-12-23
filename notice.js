notice.listen((item) => {
  const t = item.tier || 'silver'
  document.body.style.setProperty('--glow', metals[t][3])
  document.querySelector('small').textContent =
    medalNames[item.tier] || 'Logro de Steam'
  document.querySelector('strong').textContent = item.name
  document.querySelector('span').textContent = item.game
  const icon = new Image()
  icon.onerror = () => {
    icon.onerror = null
    icon.src = 'assets/logo.png'
  }
  icon.src = item.icon || 'assets/logo.png'
  document.querySelector('div').append(icon)
  document.querySelector('aside').innerHTML = item.tier ? prize(t) : ''
  setTimeout(
    () => document.body.classList.add('out'),
    item.seconds * 1000 - 450,
  )
  if (item.mute || !item.volume) return
  const ctx = new AudioContext()
  const notes = {
    bronze: [330, 495],
    silver: [440, 659, 880],
    gold: [523, 659, 784, 1047],
    eclipse: [330, 494, 659, 831, 988],
    plus: [392, 587, 784, 988, 1175, 1568],
  }[t]
  notes.forEach((f, i) => {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = ctx.currentTime + i * 0.095
    osc.frequency.value = f
    osc.type = t === 'bronze' ? 'triangle' : 'sine'
    osc.connect(gain).connect(ctx.destination)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(item.volume * 0.0016, start + 0.014)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9)
    osc.start(start)
    osc.stop(start + 1)
  })
})
