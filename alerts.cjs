const { BrowserWindow, screen } = require('electron')
const path = require('node:path')
const defaults = {
  position: 'br',
  volume: 35,
  size: 100,
  seconds: 5,
  enabled: true,
  capture: false,
}
function alerts(db, getWindow, test, capture) {
  let current,
    queue = [],
    timer
  const prefs = () => ({ ...defaults, ...db.ledger.meta('notices') })
  function close() {
    clearTimeout(timer)
    queue = []
    current?.destroy()
    current = null
  }
  async function next() {
    if (current || !queue.length) return
    const item = queue.shift(),
      opts = prefs()
    const area = screen.getDisplayNearestPoint(
      screen.getCursorScreenPoint(),
    ).workArea
    const width = Math.round((380 * opts.size) / 100),
      height = Math.round((110 * opts.size) / 100)
    const w = (current = new BrowserWindow({
      width,
      height,
      x: area.x + (opts.position.endsWith('r') ? area.width - width - 20 : 20),
      y:
        area.y +
        (opts.position.startsWith('b') ? area.height - height - 20 : 20),
      show: false,
      frame: false,
      transparent: true,
      focusable: false,
      resizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        preload: path.join(__dirname, 'notice-preload.cjs'),
      },
    }))
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    w.webContents.on('will-navigate', (event) => event.preventDefault())
    w.setIgnoreMouseEvents(true)
    w.on('closed', () => {
      if (current === w) {
        current = null
        next()
      }
    })
    try {
      await w.loadFile(path.join(__dirname, 'notice.html'))
      if (w.isDestroyed()) return
      w.webContents.setZoomFactor(opts.size / 100)
      w.webContents.send('prize', {
        ...item,
        ...opts,
        mute: db.preferences().mute,
      })
      w.showInactive()
      timer = setTimeout(() => {
        if (!w.isDestroyed()) w.destroy()
      }, opts.seconds * 1000)
    } catch {
      if (!w.isDestroyed()) w.destroy()
    }
  }
  return {
    close,
    prefs,
    configure(p) {
      if (
        !['tl', 'tr', 'bl', 'br'].includes(p.position) ||
        ![80, 100, 120].includes(p.size) ||
        ![3, 5, 8, 12].includes(p.seconds) ||
        !Number.isInteger(p.volume) ||
        p.volume < 0 ||
        p.volume > 100
      )
        throw Error('Ajustes inválidos')
      db.ledger.set('notices', {
        position: p.position,
        volume: p.volume,
        size: p.size,
        seconds: p.seconds,
        enabled: !!p.enabled,
        capture: !!p.capture,
      })
      if (!p.enabled) close()
    },
    announce(id, items) {
      const opts = prefs()
      if (
        test ||
        getWindow()?.isDestroyed() ||
        !items.length ||
        db.preferences().quiet
      )
        return
      const playing = db.active()
      if (opts.capture && playing && db.target(playing.aventura)?.id === id)
        capture(true)
      if (!opts.enabled) return
      const prizes =
        items.length > 4
          ? [
              {
                name: items.length + ' trofeos nuevos',
                tier: items.at(-1).tier,
              },
            ]
          : items
      queue.push(
        ...prizes.map((x) => ({ ...x, game: db.ledger.game(id).title })),
      )
      next()
    },
  }
}
module.exports = alerts
