const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  Tray,
  Menu,
  globalShortcut,
  nativeImage,
  protocol,
  net,
} = require('electron')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const fs = require('node:fs')
const { tracker, monitor, steamTargets } = require('./generated/tracker.cjs')
const { accepts } = require('./generated/ipc.cjs')
const test = process.argv.includes('--prueba')
const liveTrial = test && !app.isPackaged && process.argv.includes('--sesion')
const keys = {
  client: process.env.SAVEPOINT_IGDB_ID,
  secret: process.env.SAVEPOINT_IGDB_SECRET,
}
for (const k of [
  'SAVEPOINT_ITAD_KEY',
  'SAVEPOINT_IGDB_ID',
  'SAVEPOINT_IGDB_SECRET',
])
  delete process.env[k]
let discover
app.setName('savepoint')
if (!test) app.setAppUserModelId('local.savepoint.desktop')
if (test)
  app.setPath(
    'userData',
    app.isPackaged
      ? path.join(app.getPath('temp'), 'savepoint-prueba')
      : path.join(__dirname, '.prueba'),
  )
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'album',
    privileges: {
      standard: true,
      secure: true,
      stream: true,
      supportFetchAPI: true,
    },
  },
])
let win,
  db,
  tray,
  stop,
  beat,
  quitting = false,
  monitorError = false,
  exporting,
  savingReplay,
  services,
  steam,
  alerts,
  moments
function show() {
  if (win) {
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  }
}
function update(msg = '') {
  if (win && !win.isDestroyed()) win.webContents.send('update', msg)
}
async function launch() {
  const location = path.join(app.getPath('userData'), 'ubicacion.json')
  const custom = !test && fs.existsSync(location)
  const file = custom
    ? JSON.parse(fs.readFileSync(location, 'utf8')).file
    : path.join(app.getPath('userData'), 'biblioteca.sqlite')
  if (custom && !fs.existsSync(file))
    throw Error(
      'Conecta la unidad de tu biblioteca antes de abrir Savepoint. Ruta esperada: ' +
        file,
    )
  db = require('./store.cjs')(test ? ':memory:' : file)
  const delayedDiary = new Set()
  function resumeDiaries() {
    if (screenLocked || suspended) return
    for (const id of delayedDiary) closeDiary(id)
    delayedDiary.clear()
  }
  async function closeDiary(id) {
    if (liveTrial) console.log('fin del proceso', id)
    if ((test && !liveTrial) || !id) return
    await moments.finishing(id)
    if (quitting || !win || win.isDestroyed()) return
    if (screenLocked || suspended) {
      delayedDiary.add(id)
      return
    }
    if (!db.active()) show()
    win.webContents.send('moments-ready', id)
  }
  moments = require('./moments.cjs').service(db, {
    base: path.join(path.dirname(file), 'Savepoint-Clips'),
    helper: path.join(
      app.isPackaged
        ? path.join(process.resourcesPath, 'app.asar.unpacked')
        : __dirname,
      'WindowClip.exe',
    ),
    notify: () => update(),
    onClip: (id) => services.memory(id),
    update,
  })
  await moments.recover()
  const { powerMonitor } = require('electron')
  if (!test) {
    powerMonitor.on('lock-screen', () => {
      screenLocked = true
      moments.lock(true)
    })
    powerMonitor.on('unlock-screen', () => {
      screenLocked = false
      moments.lock(suspended)
      resumeDiaries()
    })
    powerMonitor.on('suspend', () => {
      suspended = true
      stopLaunch()
      restart()
      moments.lock(true)
      const session = db.active()
      if (session) {
        db.end(session.aventura)
        delayedDiary.add(session.id)
        syncShortcut()
        update('Sesión guardada antes de la suspensión.')
      }
    })
    powerMonitor.on('resume', () => {
      suspended = false
      moments.lock(screenLocked)
      restart()
      resumeDiaries()
    })
    app.once('will-quit', () => {
      scan++
      clearTimeout(retry)
    })
  }
  const catalog = require('./catalog.cjs').catalog(fetch, (b) =>
    nativeImage.createFromBuffer(b).getSize(),
  )
  const artPaused = () => quitting || db.preferences().offline || !!db.active()
  const artWaiters = []
  let artRunning = 0
  async function fetchArt(id, product, wide) {
    if (artRunning >= 4)
      await new Promise((resolve) => artWaiters.push(resolve))
    else artRunning++
    try {
      if (artPaused() || db.removed(id)) return
      const art = jpeg(await catalog.steamArt(product, wide), wide ? 1920 : 820)
      if (!art || artPaused() || db.removed(id)) return
      if (art.length < 3500000) {
        const size = nativeImage.createFromBuffer(art).getSize()
        if (wide) db.cacheHero(id, product, art, size)
        else db.cacheCover(id, product, art, size)
      }
      return art
    } finally {
      if (artWaiters.length) artWaiters.shift()()
      else artRunning--
    }
  }
  const provider = require('./discover.cjs')
  const artDir = path.join(app.getPath('userData'), 'discover-art')
  discover = provider.discovery(
    db.discovery,
    provider.providers({ ...keys, region: () => db.preferences().market }),
    async (r) => {
      const f = path.join(artDir, r.id + '.jpg')
      try {
        return await fs.promises.readFile(f)
      } catch {}
      if (db.preferences().offline || db.active()) return
      const bytes = jpeg(await catalog.discoveryArt(r), 960)
      if (bytes)
        try {
          await fs.promises.mkdir(artDir, { recursive: true })
          await fs.promises.writeFile(f, bytes)
        } catch {}
      return bytes
    },
  )
  const announce = (id, items) => alerts.announce(id, items)
  const vault = test
    ? null
    : require('./generated/steam-library.cjs').credentialFile(
        require('electron').safeStorage,
        app.getPath('userData'),
      )
  let lastOwned
  steam = require('./steam.cjs')(
    db,
    (msg) => {
      const stamp = db.ledger.meta('profile')?.date
      if (stamp !== lastOwned) {
        lastOwned = stamp
        restart()
      }
      update(msg)
    },
    fetch,
    announce,
    { vault },
  )
  services = require('./providers.cjs').providers(db, update, announce, catalog)
  let lastPoll = 0,
    previousGame
  function poll() {
    const current = db.active()
    const id = current && db.target(current.aventura)?.id
    if (previousGame && previousGame !== id) steam.poll(previousGame)
    if (id && (previousGame !== id || Date.now() - lastPoll >= 180000)) {
      steam.poll(id)
      lastPoll = Date.now()
    }
    previousGame = id
  }
  const launchers = require('./generated/launchers.cjs')
  let suspended = false,
    screenLocked = false,
    scan = 0,
    retry,
    detected = null
  const platform = launchers.platform
  let directoryCache,
    directoryAt = 0
  function manifests() {
    if (!directoryCache || Date.now() - directoryAt > 30000) {
      directoryAt = Date.now()
      directoryCache = launchers.installations().catch((e) => {
        directoryCache = null
        throw e
      })
    }
    return directoryCache
  }
  function announceMedia(message) {
    if (!test && db.preferences().notifyMedia !== false) {
      const { Notification } = require('electron')
      if (Notification.isSupported())
        new Notification({
          title: 'Savepoint',
          body: message,
          silent: true,
        }).show()
    }
    update(message)
  }
  function saveReplay() {
    if (!savingReplay)
      savingReplay = writeReplay().finally(() => {
        savingReplay = null
      })
    return savingReplay
  }
  async function writeReplay() {
    try {
      const ms = await moments.replay()
      if (ms && !quitting)
        announceMedia('Clip guardado · ' + Math.round(ms / 1000) + ' s')
    } catch (error) {
      if (!quitting) announceMedia(error.message)
    }
  }
  let installs = new Map(),
    launching,
    waitLaunch,
    refreshing = false,
    lastScan = 0
  const gogPaths = launchers.lookupCache(launchers.gogFolder)
  const checkFiles = launchers.lookupCache(launchers.containsGame)
  async function inspectGames(games, urgent = false) {
    const dirs = games.some((g) => ['steam', 'epic'].includes(platform(g).mode))
      ? urgent && directoryCache
        ? await directoryCache
        : await manifests()
      : new Map()
    const result = new Map()
    await launchers.inspectBatch(
      games,
      async (g) => {
        const spec = platform(g)
        const exe =
          g.exe &&
          launchers.validGame(g.exe) &&
          (await fs.promises.stat(g.exe).catch(() => null))?.isFile()
            ? g.exe
            : null
        const indexed = dirs.get(spec.mode + ':' + spec.code)
        let dir = g.launch?.folder || indexed
        if (!dir && spec.mode === 'gog') dir = await gogPaths(spec.code)
        if (
          !dir ||
          !launchers.validFolder(dir) ||
          !(await fs.promises.stat(dir).catch(() => null))?.isDirectory()
        )
          dir = null
        const confirmed = !!(
          dir &&
          (dir === indexed || (!g.launch?.folder && spec.mode === 'gog')) &&
          (exe ||
            (await (urgent ? launchers.containsGame(dir) : checkFiles(dir))))
        )
        result.set(g.id, {
          exe,
          dir,
          status: launchers.status(spec.mode, !!exe, !!dir, confirmed, !!g.exe),
        })
      },
      () => quitting,
    )
    return result
  }
  function stopLaunch() {
    clearTimeout(waitLaunch)
    launching = null
    watcher.reset()
  }
  const watcher = tracker(
    db,
    (ended) => {
      if (ended) stopLaunch()
      syncShortcut()
      if (ended) {
        closeDiary(ended)
        restart()
      }
      update(
        db.active() ? 'Juego detectado · sesión iniciada' : 'Sesión guardada',
      )
    },
    () => db.preferences().sessionsAuto !== false,
  )
  function restart() {
    stop?.()
    clearTimeout(retry)
    const token = ++scan
    monitorError = false
    detected = null
    if ((test && !liveTrial) || suspended || quitting) return
    const games = db.registrations()
    const links = db.links().filter((g) => launchers.validGame(g.exe))
    const focus = launching
    const steamGames = games.flatMap((g) => {
      const spec = platform(g)
      return spec.mode === 'steam'
        ? [{ id: g.id, code: spec.code, ignored: g.launch?.ignore }]
        : []
    })
    const roots = new Map()
    const pending = new Map()
    function failed() {
      if (token !== scan || quitting) return
      monitorError = true
      update('Seguimiento interrumpido. Se reintentará en 15 segundos.')
      clearTimeout(retry)
      retry = setTimeout(restart, 15000)
    }
    function listen() {
      stop?.()
      if (db.preferences().detect === false && !focus) return
      const targets = focus
        ? new Map(focus.mode === 'steam' ? [[focus.code, focus.id]] : [])
        : steamTargets(
            steamGames.map((g) => ({
              ...g,
              installed: installs.get(g.id)?.status === 'installed',
            })),
          )
      stop = monitor(
        links,
        (paths) => {
          if (token !== scan || suspended || quitting) return
          const seen = new Set()
          for (const [root, g] of roots) {
            if (!g) continue
            const matches = paths.filter(
              (exe) =>
                exe.toLowerCase().startsWith(root) &&
                launchers.unambiguous(
                  exe,
                  focus?.id === g.id || g.launch?.folder === path.dirname(exe),
                ),
            )
            if (matches.length !== 1) continue
            const file = matches[0]
            seen.add(g.id)
            if (pending.get(g.id) !== file) {
              pending.set(g.id, file)
              continue
            }
            if (
              db.links().some((x) => x.exe.toLowerCase() === file.toLowerCase())
            )
              continue
            if (g.exe && g.exe.toLowerCase() !== file.toLowerCase())
              db.moments.permit(g.id, false)
            db.link(g.id, file, true)
            if (db.active() && db.target(db.active().aventura)?.id === g.id)
              syncShortcut()
            roots.delete(root)
            setImmediate(() => {
              if (token === scan && !quitting) {
                restart()
                update()
              }
            })
          }
          for (const id of pending.keys()) if (!seen.has(id)) pending.delete(id)
          const found = links.find(
            (g) =>
              paths.some((p) => p.toLowerCase() === g.exe.toLowerCase()) &&
              launchers.validGame(g.exe),
          )
          const steamRunning = paths
            .filter((p) => p.startsWith('#'))
            .map((p) => targets.get(p.slice(1)))
            .filter(Boolean)
          const detectedId =
            found?.id ??
            (steamRunning.length === 1 ? steamRunning[0] : undefined)
          if (detected !== detectedId) {
            detected = detectedId
            trayMenu()
          }
          watcher.sample(paths.filter(launchers.validGame), steamRunning)
          if (focus && !watcher.waiting(focus.id)) clearTimeout(waitLaunch)
        },
        failed,
        [...roots.keys()],
        [...targets.keys()],
      )
    }
    listen()
    ;(async () => {
      const next = await inspectGames(games)
      if (token !== scan || quitting) return
      const changed =
        next.size !== installs.size ||
        games.some((g) => installs.get(g.id)?.status !== next.get(g.id)?.status)
      installs = next
      lastScan = Date.now()
      for (const game of games) {
        const { dir, exe } = next.get(game.id)
        if (game.launch?.ignore || !dir || (exe && focus?.id !== game.id))
          continue
        const root = path.resolve(dir).toLowerCase() + path.sep
        roots.set(root, roots.has(root) ? null : game)
      }
      if (roots.size || (changed && steamGames.length)) listen()
      if (changed) update()
    })().catch(failed)
  }
  restart()
  if (!test) {
    const scanTimer = setInterval(() => {
      if (
        !quitting &&
        !suspended &&
        !db.active() &&
        Date.now() - lastScan > 55000
      )
        restart()
    }, 60000)
    app.once('will-quit', () => {
      clearInterval(scanTimer)
      clearTimeout(waitLaunch)
    })
  }
  const capture = require('./capture.cjs')(
    db,
    path.join(
      app.isPackaged
        ? path.join(process.resourcesPath, 'app.asar.unpacked')
        : __dirname,
      'WindowPhoto.exe',
    ),
    update,
    (id) => {
      services.memory(id)
      announceMedia('Captura guardada')
    },
    () =>
      test ||
      fs.statfsSync(path.dirname(file)).bavail *
        fs.statfsSync(path.dirname(file)).bsize >
        16 * 1024 * 1024,
  )
  const shortcuts = new Set()
  function syncShortcut() {
    const current = db.active()
    if (current && !beat)
      beat = setInterval(() => {
        db.pulse()
        trayMenu()
        capture()
        poll()
      }, 15000)
    if (!current && beat) {
      clearInterval(beat)
      beat = undefined
    }
    poll()
    for (const key of shortcuts) globalShortcut.unregister(key)
    shortcuts.clear()
    const prefs = db.preferences()
    const target = current && db.target(current.aventura)
    function bind(key, fn) {
      try {
        if (globalShortcut.register(key, fn)) {
          shortcuts.add(key)
          return
        }
      } catch {}
      announceMedia('Atajo ocupado · ' + key)
    }
    if (!test && target?.exe) {
      if (target.info.capturas)
        bind(prefs.photoKey || 'Control+Shift+F8', () => capture(true))
      if (
        db.moments.config().enabled &&
        db.moments.config().replay &&
        db.moments.approved(target.id) === target.exe
      )
        bind(prefs.clipKey || 'Control+Shift+F9', saveReplay)
    }
    trayMenu()
    services.watch()
    try {
      moments.sync()
    } catch {
      update('No se pudo iniciar el grabador. La sesión continúa.')
    }
  }
  alerts = require('./alerts.cjs')(db, () => win, test, capture)
  syncShortcut()
  function jpeg(buffer, width) {
    if (!buffer) return
    let image = nativeImage.createFromBuffer(buffer)
    if (image.isEmpty()) return
    if (image.getSize().width > width) image = image.resize({ width })
    return image.toJPEG(89)
  }
  const music = require('./music.cjs').musicService()
  protocol.handle('album', async (request) => {
    const url = new URL(request.url)
    const id = Number(url.pathname.slice(1))
    if (url.hostname === 'discover') {
      const bytes = await discover.art(id).catch(() => null)
      if (bytes)
        return new Response(bytes, {
          headers: { 'Content-Type': 'image/jpeg' },
        })
      return new Response(
        await fs.promises.readFile(path.join(__dirname, 'assets/odyssey.png')),
        { headers: { 'Content-Type': 'image/png' } },
      )
    }
    if (url.hostname === 'steamart' || url.hostname === 'steamhero') {
      const wide = url.hostname === 'steamhero'
      try {
        const product = wide
          ? db.heroProduct(id)
          : Number(db.ledger.game(id).info.appid)
        const local = db.image(wide ? 'backdrop' : 'game', id)
        if (local)
          return new Response(Buffer.from(local.split(',')[1], 'base64'), {
            headers: {
              'Content-Type': 'image/jpeg',
              'Cache-Control': 'no-store',
            },
          })
        if (product && !artPaused()) {
          const art = await fetchArt(id, product, wide)
          if (art)
            return new Response(art, {
              headers: {
                'Content-Type': 'image/jpeg',
                'Cache-Control': 'no-store',
              },
            })
        }
      } catch {}
      if (wide) return new Response(null, { status: 404 })
      return new Response(
        await fs.promises.readFile(path.join(__dirname, 'assets/odyssey.png')),
        {
          headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
        },
      )
    }
    if (url.hostname === 'preview') {
      try {
        const b = jpeg(await catalog.thumbnail(url.pathname.slice(1)), 480)
        if (b)
          return new Response(b, { headers: { 'Content-Type': 'image/jpeg' } })
      } catch {}
      return new Response(null, { status: 404 })
    }
    if (url.hostname === 'medalicon') {
      try {
        const pic = await require('./providers.cjs').medalIcon(
          db,
          id,
          request.signal,
        )
        if (pic)
          return new Response(pic.bytes, {
            headers: {
              'Content-Type': pic.mime,
              'Cache-Control': 'private, max-age=3600',
            },
          })
      } catch {}
      return new Response(
        await fs.promises.readFile(path.join(__dirname, 'assets/logo.png')),
        { headers: { 'Content-Type': 'image/png' } },
      )
    }
    if (['moment', 'still'].includes(url.hostname)) {
      const f =
        Number.isSafeInteger(id) &&
        id > 0 &&
        moments.media(id, url.hostname === 'still')
      if (f && fs.existsSync(f)) {
        if (url.hostname === 'still') return net.fetch(pathToFileURL(f).href)
        const size = fs.statSync(f).size
        const range = request.headers.get('range')
        const match = /^bytes=(\d+)-(\d*)$/i.exec(range || '')
        const start = match ? Number(match[1]) : 0
        const end = match?.[2] ? Math.min(size - 1, Number(match[2])) : size - 1
        if (start > end || (range && !match))
          return new Response(null, {
            status: 416,
            headers: { 'Content-Range': 'bytes */' + size },
          })
        const headers = {
          'Content-Type': 'video/mp4',
          'Content-Length': String(end - start + 1),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store',
        }
        if (match)
          headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
        const stream = fs.createReadStream(f, { start, end })
        return new Response(require('node:stream').Readable.toWeb(stream), {
          headers,
          status: match ? 206 : 200,
        })
      }
      return new Response(null, { status: 404 })
    }
    if (url.hostname === 'clip') {
      const file = db.ledger.media(id)
      if (file && /\.(mp4|webm)$/i.test(file) && fs.existsSync(file))
        return net.fetch(pathToFileURL(file).href, { headers: request.headers })
      return new Response(null, { status: 404 })
    }
    if (url.hostname === 'music') {
      const song = db.track(id)
      if (song && /\.(mp3|wav|ogg|flac)$/i.test(song) && fs.existsSync(song))
        return net.fetch(pathToFileURL(song).href, { headers: request.headers })
    } else {
      const image = db.image(url.hostname, id)
      if (image)
        return new Response(Buffer.from(image.split(',')[1], 'base64'), {
          headers: {
            'Content-Type': 'image/jpeg',
            'Cache-Control': 'no-store',
          },
        })
    }
    return new Response(null, { status: 404 })
  })
  const icon = nativeImage.createFromPath(
    path.join(__dirname, 'assets/orbita.png'),
  )
  const geometry = path.join(app.getPath('userData'), 'ventana.json')
  let width = 1340,
    height = 890,
    maximized = false
  if (!test) {
    const area = require('electron').screen.getPrimaryDisplay().workAreaSize
    try {
      const saved = JSON.parse(fs.readFileSync(geometry, 'utf8'))
      if (
        Number.isSafeInteger(saved.width) &&
        Number.isSafeInteger(saved.height)
      ) {
        width = Math.max(920, saved.width)
        height = Math.max(660, saved.height)
        maximized = saved.maximized === true
      }
    } catch {}
    width = Math.min(width, area.width)
    height = Math.min(height, area.height)
  }
  const prefs = db.preferences()
  const intro =
    test || prefs.startHidden || prefs.skipIntro || db.active()
      ? ''
      : prefs.motion || (prefs.still ? 'reduced' : 'system')
  win = new BrowserWindow({
    title: 'Savepoint',
    icon,
    width,
    height,
    minWidth: 920,
    minHeight: 660,
    show: false,
    paintWhenInitiallyHidden: test,
    backgroundColor: '#080e18',
    autoHideMenuBar: true,
    webPreferences: {
      additionalArguments: ['--savepoint-intro=' + intro],
      preload: path.join(__dirname, 'preload.cjs'),
      backgroundThrottling: !test,
      offscreen:
        test &&
        (process.argv.includes('--descubrir') ||
          process.argv.includes('--universal') ||
          process.argv.includes('--momentos') ||
          process.argv.includes('--movimiento') ||
          process.argv.includes('--museo')),
      sandbox: true,
      contextIsolation: true,
    },
  })
  if (
    test &&
    (process.argv.includes('--descubrir') ||
      process.argv.includes('--universal') ||
      process.argv.includes('--momentos') ||
      process.argv.includes('--movimiento') ||
      process.argv.includes('--museo'))
  )
    win.webContents.on('paint', () => {})
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.session.setPermissionRequestHandler((_, __, cb) => cb(false))
  function trayMenu() {
    if (!tray) return
    const { enabled, replay } = db.moments.config()
    const session = db.active()
    const target = session && db.target(session.aventura)
    const gameId = target?.id || detected
    const elapsed = session
      ? Math.floor((Date.now() - session.inicio) / 1000)
      : 0
    const status = gameId
      ? db.ledger.game(gameId).title.replaceAll('&', '&&') +
        (session
          ? ' · ' + Math.floor(elapsed / 60) + ' min ' + (elapsed % 60) + ' s'
          : ' · detectado')
      : 'Sin juego activo'
    const detect = db.preferences().detect !== false
    tray.setToolTip(
      'Savepoint · Clips ' + (enabled ? 'habilitados' : 'en pausa'),
    )
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Abrir Savepoint', click: show },
        { label: status, enabled: false },
        { type: 'separator' },
        {
          label: 'Guardar repetición',
          enabled: !!(
            target?.exe &&
            enabled &&
            replay &&
            db.moments.approved(target.id) === target.exe
          ),
          click: saveReplay,
        },
        {
          label: 'Detección de juegos',
          type: 'checkbox',
          checked: detect,
          click: () => {
            applyPrefs({ ...db.preferences(), detect: !detect })
            update()
          },
        },
        {
          label: enabled ? 'Pausar grabación' : 'Reanudar clips autorizados',
          click: () => {
            moments.settings({ enabled: !enabled })
            syncShortcut()
            update()
          },
        },
        { label: 'Guardar y salir', click: () => app.quit() },
      ]),
    )
  }
  if (!test) {
    tray = new Tray(icon.resize({ width: 24 }))
    tray.setToolTip('Savepoint')
    tray.on('click', show)
    trayMenu()
  }
  win.on('closed', () => alerts.close())
  win.on('focus', () => steam.checkLibrary().catch(() => {}))
  win.on('close', (e) => {
    if (!test)
      try {
        const { width, height } = win.getNormalBounds()
        fs.writeFileSync(
          geometry,
          JSON.stringify({ width, height, maximized: win.isMaximized() }),
        )
      } catch {}
    if (!quitting && !test && db.preferences().tray !== false) {
      e.preventDefault()
      win.hide()
      tray?.displayBalloon({
        title: 'Savepoint sigue activo',
        content: 'Abre el icono junto al reloj para volver o salir.',
      })
    }
  })
  const checkingPrices = new Set()
  const achController = new AbortController()
  app.once('will-quit', () => achController.abort())
  const checkGroups = test
    ? async () => {}
    : require('./generated/group-queue.cjs').inspector(
        db,
        achController.signal,
        update,
      )
  if (!test) {
    let loadingArt = false
    const artTimer = setInterval(async () => {
      if (loadingArt || quitting || db.active() || db.preferences().offline)
        return
      const item = db.artRequest()
      if (!item) return
      const product = Number(item.ref.slice(1))
      loadingArt = true
      try {
        const art = await fetchArt(item.juego, product, true)
        if (artPaused()) return
        if (!art || art.length >= 3500000) db.deferArt(item.juego, item.ref)
        if (
          db.coverDue(item.juego) &&
          Number(db.ledger.game(item.juego).info.appid) === product
        )
          await fetchArt(item.juego, product, false)
        if (!quitting) update()
      } catch {
        if (!quitting) db.deferArt(item.juego, item.ref)
      } finally {
        loadingArt = false
      }
    }, 15000)
    app.once('will-quit', () => clearInterval(artTimer))
    const inspectionTimer = setInterval(() => {
      if (!quitting) checkGroups().catch(() => {})
    }, 5000)
    app.once('will-quit', () => clearInterval(inspectionTimer))
  }
  const priceIndex = require('./generated/instant-index.cjs').productIndex(
    path.join(app.getPath('userData'), 'instant-products-v2.txt'),
    () => quitting || db.preferences().offline || !!db.active(),
  )
  app.once('will-quit', () => priceIndex.close())
  async function instantPrice(id, url, automatic = false) {
    const row = discover.lookup(id)
    if (!row) throw Error('Juego desconocido.')
    if ((db.preferences().market || 'ES') !== 'ES')
      throw Error(
        'Instant Gaming se verifica para España. Cambia la región en Ajustes.',
      )
    const key = 'price-ig-' + id
    const saved = db.ledger.meta(key)
    if (checkingPrices.has(id)) throw Error('Consulta en curso.')
    if (url === '') {
      db.ledger.set(key, { disabled: true })
      return null
    }
    const {
      quote,
      productURL,
      resolveOffer,
    } = require('./generated/instant.cjs')
    const product = automatic ? undefined : url ? productURL(url) : saved?.url
    if (saved?.disabled && !url && !automatic) return null
    if (
      saved?.url &&
      saved.url === product &&
      (!url || saved.manual) &&
      saved.name === row.name &&
      Date.now() - saved.checked < 3600000
    )
      return saved
    if (db.preferences().offline || db.active())
      throw Error('Consulta en pausa durante una partida o en modo local.')
    checkingPrices.add(id)
    try {
      const manual = !automatic && (!!url || !!saved?.manual)
      const answer = await resolveOffer(
        product,
        manual,
        () => priceIndex.find(row.name),
        (url) => quote(url, row.name),
        () => quitting || db.preferences().offline || !!db.active(),
      )
      if (!answer) {
        if (automatic && saved?.manual)
          throw Error(
            'Sin coincidencia automática. Se conserva tu ficha manual.',
          )
        if (automatic && !quitting && !db.preferences().offline && !db.active())
          db.ledger.set(key, null)
        return null
      }
      const result = {
        ...answer,
        name: row.name,
        manual,
        region: 'ES',
        currency: 'EUR',
        product: id,
      }
      if (
        !quitting &&
        !db.preferences().offline &&
        db.ledger.meta(key)?.url === saved?.url
      )
        db.ledger.set(key, result)
      return result
    } finally {
      checkingPrices.delete(id)
    }
  }
  const dlc = require('./generated/dlc.cjs')
  const pendingDlc = new Map()
  async function gameContent(id) {
    const appid = db.steamProduct(id)
    if (!appid)
      throw Error('Vincula el juego con Steam para ver sus contenidos.')
    if (pendingDlc.has(appid)) return pendingDlc.get(appid)
    const task = (async () => {
      const folder = test
        ? undefined
        : (await manifests()).get('steam:' + appid)
      const local = await dlc.local(appid, folder)
      const key = 'dlc-' + appid
      let cache = db.ledger.meta(key)
      const offline = test || db.preferences().offline
      if (!offline && !quitting) {
        const fresh = await dlc.refresh(
          appid,
          !!local,
          achController.signal,
          cache,
        )
        if (quitting || db.steamProduct(id) !== appid)
          throw Error('La ficha ha cambiado.')
        if (
          fresh &&
          !db.preferences().offline &&
          (fresh.at !== cache?.at || fresh.mappedAt !== cache?.mappedAt)
        ) {
          db.ledger.set(key, fresh)
          cache = fresh
        }
      }
      if (quitting || db.steamProduct(id) !== appid)
        throw Error('La ficha ha cambiado.')
      const owned = new Set(
        (db.ledger.meta('owned') || []).map((x) => String(x.id)),
      )
      const marked = new Set(db.ledger.meta('dlc-personal-' + appid) || [])
      return {
        at: cache?.at || null,
        offline,
        local: !!local,
        items: dlc.combine(cache, local, owned, marked),
      }
    })()
    pendingDlc.set(appid, task)
    try {
      return await task
    } finally {
      pendingDlc.delete(appid)
    }
  }
  const decorated = new WeakMap()
  let mediaSelection
  let lastState,
    revision = 0
  async function handle(action, p = {}) {
    if (action === 'gameContent') return gameContent(p.id)
    if (action === 'markContent') return db.markContent(p.id, p.extra, p.marked)
    if (action === 'overview') return db.overview()
    if (action === 'archivePage') return db.archivePage(p)
    if (action === 'medalPage') return db.medalPage(p.ids)
    if (action === 'sessionPage') return db.sessionPage(p.id, p.time, p.before)
    if (action === 'medalDetails') return db.medalDetails(p.id)
    if (action === 'historyPage')
      return db.historyPage(
        p.id,
        Number.isSafeInteger(p.before) ? p.before : null,
      )
    if (action === 'themeAlbum') {
      db.ledger.game(p.id)
      db.ledger.set('theme-albums', {
        ...db.ledger.meta('theme-albums'),
        [p.id]: p.album,
      })
      return
    }
    if (action === 'achievementGroups') return checkGroups(p.id)
    if (action === 'steamPrice') {
      if (db.active() || db.preferences().offline) return null
      const offers = await discover.refreshOffers(p.ids)
      return {
        ...offers,
        status: Object.fromEntries(
          p.ids.map((id) => [id, discover.lookup(id)?.priceStatus]),
        ),
      }
    }
    if (action === 'instantPrice') return instantPrice(p.id, p.url, p.automatic)
    if (test && action === 'discoverTest')
      return process.argv.includes('--descubrir')
    if (action === 'discover') return discover.list(p.focus)
    if (action === 'discoverMore') {
      if (
        (test && !process.argv.includes('--descubrir')) ||
        db.active() ||
        db.preferences().offline
      )
        return discover.list(p.focus)
      return discover.next(p.focus)
    }
    if (action === 'discoverSignal') return discover.mark(p.id, p.signal)
    if (action === 'discoverShop') {
      const url = discover.link(p.id, p.shop)
      if (!url) throw Error('Oferta no disponible.')
      return require('electron').shell.openExternal(url)
    }
    switch (action) {
      case 'saveReplay':
        return saveReplay()
      case 'playGame':
      case 'chooseFolder':
      case 'configureLaunch': {
        const g = db.registrations().find((g) => g.id === p.id)
        if (!g) throw Error('Juego no disponible.')
        const spec = platform(g)
        if (action === 'playGame') {
          if ((test && (!liveTrial || p.id !== 1)) || db.active())
            throw Error('Termina primero la sesión activa.')
          if (refreshing) throw Error('Ya se está iniciando un juego.')
          refreshing = true
          try {
            const info = (await inspectGames([g], true)).get(g.id)
            if (info?.status !== 'installed') {
              restart()
              throw Error(
                'Instalación no encontrada. Comprueba la carpeta o el ejecutable en Ficha.',
              )
            }
            if (db.active()) throw Error('Ya hay una sesión activa.')
            await launchers.play(spec, info.exe, (url) =>
              require('electron').shell.openExternal(url),
            )
            if (!db.active() && db.preferences().sessionsAuto !== false) {
              launching = { id: g.id, ...spec }
              watcher.launch(g.id, db.launchPath(g.id))
              if (liveTrial)
                console.log('Sesión activa desde clic', db.active()?.id)
              restart()
              waitLaunch = setTimeout(() => {
                if (!watcher.waiting(g.id) || !db.active()) return
                const s = db.active()
                db.unconfirmed(s.id)
                stopLaunch()
                syncShortcut()
                restart()
                closeDiary(s.id)
                update(
                  'No se confirmó el proceso. Revisa el tiempo y vincula su .exe en Ficha.',
                )
              }, 120000)
            }
          } finally {
            refreshing = false
          }
          if (db.preferences().minimizePlay !== false) win.minimize()
          return
        }
        if (db.active()) throw Error('Termina primero la sesión activa.')
        if (action === 'chooseFolder') {
          const r = await dialog.showOpenDialog(win, {
            properties: ['openDirectory'],
            title: 'Carpeta exclusiva del juego',
          })
          if (r.canceled) return
          const folder = path.resolve(r.filePaths[0])
          if (db.active() || !launchers.validFolder(folder))
            throw Error(
              'Elige solo la carpeta de instalación del juego y sin sesión activa.',
            )
          db.moments.permit(g.id, false)
          db.link(g.id, null)
          db.configure(g.id, { ...spec, folder, ignore: false })
        } else {
          const next = launchers.config(p.mode, p.code)
          if (spec.mode !== next.mode || spec.code !== next.code) {
            db.changeInstallation(g.id, next)
          } else db.configure(g.id, { ...next, folder: spec.folder })
        }
        restart()
        return
      }
      case 'momentPermit':
        moments.permit(p.id, p.value)
        syncShortcut()
        return
      case 'momentReview':
        return moments.review(p.id, p.value)
      case 'momentDraft':
        return moments.draft(p.id, p.rows)
      case 'momentSave':
        return moments.save(p.id)
      case 'momentDiscard':
        return moments.discard(p.id)
      case 'momentEdit':
        return moments.edit(p.id, p)
      case 'momentSettings':
        moments.settings({
          enabled: p.enabled,
          limit: p.limit,
          expire: p.expire,
          replay: p.replay ?? 0,
        })
        syncShortcut()
        return
      case 'momentFolder': {
        const r = await dialog.showOpenDialog(win, {
          properties: ['openDirectory', 'createDirectory'],
        })
        if (r.canceled) return
        const folder = r.filePaths[0]
        if (!/^[a-z]:\\/i.test(folder))
          throw Error('Selecciona un disco local.')
        moments.settings({ base: path.join(folder, 'Savepoint-Clips') })
        return
      }
    }
    if (action === 'trophyModel')
      return fs.promises.readFile(path.join(__dirname, 'assets', 'eclipse.glb'))
    if (action === 'localTheme') {
      if (
        db.removed(p.id) ||
        db.preferences().mute ||
        db.preferences().noHoverMusic
      )
        return null
      const rows = db.songs(p.id).filter((row) => fs.existsSync(row.ruta))
      const picked = db.localPreference(p.id)
      if (picked)
        return rows.find((row) => row.id === Number(picked))?.id || null
      const album = db.ledger.meta('theme-albums')?.[p.id]
      if (!album || db.preferences().offline || !rows.length) return null
      const tracks = await music.tracks(album).catch(() => [])
      for (const t of tracks.sort((a, b) => b.popularity - a.popularity)) {
        const matches = rows.filter(
          (x) =>
            x.nombre.normalize('NFKC').toLowerCase() ===
            t.title.normalize('NFKC').toLowerCase(),
        )
        if (matches.length === 1) return matches[0].id
      }
      return null
    }
    if (action === 'cardTheme') {
      const album = p.id && db.ledger.meta('theme-albums')?.[p.id]
      if (album) {
        const tracks = await music.tracks(album).catch(() => [])
        const song = tracks
          .filter((t) => t.available && !p.exclude?.includes(t.id))
          .sort((a, b) => b.popularity - a.popularity)[0]
        if (song) return song
      }
      return music.theme(p.query, p.exclude)
    }
    if (action === 'deezer') {
      if (!Number.isSafeInteger(p.id) || p.id < 1)
        throw Error('Pista no válida')
      return require('electron').shell.openExternal(
        'https://www.deezer.com/es/track/' + p.id,
      )
    }
    if (action === 'albums') return music.search(p.query)
    if (action === 'songs') return music.tracks(p.id)
    if (
      test &&
      action === 'trialProgress' &&
      process.argv.includes('--museo')
    ) {
      if (p === 57)
        for (let id = 3; id <= 6; id++)
          db.saveSteam(id, {
            catalog: ['all'],
            steamid: '10000000000000000',
            appid: String(id),
            date: Date.now(),
            entries: [
              { code: 'all', name: 'Final', done: true, at: Date.now() },
            ],
          })
      db.saveSteam(1, {
        catalog: Array.from({ length: 57 }, (_, i) => 'test' + i),
        steamid: '10000000000000000',
        appid: '1',
        date: Date.now(),
        entries: Array.from({ length: 57 }, (_, i) => ({
          code: 'test' + i,
          name:
            ['El mundo', 'El diablo', 'La estrella'][i] || 'Hito ' + (i + 1),
          done: i < p,
          at: i < p ? Date.now() - i * 1000 : 0,
        })),
      })
      return
    }
    if (test && action === 'museumTest') return process.argv.includes('--museo')
    if (test && action === 'motionTest')
      return process.argv.includes('--movimiento')
    if (test && action === 'journeyTest')
      return process.argv.includes('--viajes')
    if (test && action === 'trialTracks' && process.argv.includes('--musica')) {
      for (const row of db.registrations())
        db.song(row.id, '', 'Archivo ' + row.id)
      return
    }
    if (test && action === 'soundTest') return process.argv.includes('--musica')
    if (universal && action === 'trialProgress') {
      const stats = db.steamData(2)
      stats.entries[5].done = true
      stats.entries[5].at = Date.now()
      return db.saveSteam(2, {
        ...stats,
        catalog: stats.entries.map((m) => m.code),
      })
    }
    if (universal && action === 'search' && p.query === 'Книга')
      return {
        items: Array.from({ length: 20 }, (_, i) => ({
          name: 'Книга',
          source: 'Ensayo',
          kind: i === 19 ? 'DLC' : 'Juego',
          ref: 'w' + (999900 + i),
        })),
      }
    if (action === 'search') return catalog.search(p.query)
    if (action === 'details') {
      const match = /^s(\d+)$/.exec(p.ref)
      const row = match && discover.lookup(Number(match[1]))
      if (row) catalog.register(row)
      const { poster, hero, ...info } =
        row && db.preferences().offline
          ? {
              name: row.name,
              appid: row.id,
              ref: p.ref,
              source: 'Steam',
              genre: row.genres[0],
              styleTags: row.genres,
              studio: row.studio,
              year: row.year,
              description: row.description,
              poster: await discover.art(row.id),
            }
          : await catalog.details(p.ref)
      const convert = (b, w) => {
        const bytes = jpeg(b, w)
        return bytes
          ? 'data:image/jpeg;base64,' + bytes.toString('base64')
          : undefined
      }
      const art = hero || poster
      let tint
      if (art) {
        const bitmap = nativeImage.createFromBuffer(art)
        if (!bitmap.isEmpty()) {
          const sample = bitmap.resize({ width: 36, height: 18 }).toBitmap()
          let best = 0
          for (let i = 0; i < sample.length; i += 4) {
            const rgb = [sample[i + 2], sample[i + 1], sample[i]]
            const hi = Math.max(...rgb),
              lo = Math.min(...rgb)
            const weight = (hi - lo) * (1 - Math.abs(hi - 200) / 350)
            if (weight > best) {
              best = weight
              tint = rgb.map((n) => Math.round(114 + (141 * n) / hi))
            }
          }
        }
      }
      return {
        ...info,
        tint,
        poster: convert(poster, 820),
        hero: convert(hero, 1920),
      }
    }
    if (test && action === 'liveTest')
      return process.argv.includes('--catalogo')
    if (test && action === 'momentTest') {
      if (!process.argv.includes('--momentos')) return false
      const fixture = path.join(app.getPath('userData'), 'clip-test.mp4')
      const base = fs.mkdtempSync(
        path.join(app.getPath('userData'), 'test-reel-'),
      )
      for (const dir of ['temporales', 'album', 'miniaturas'])
        fs.mkdirSync(path.join(base, dir))
      db.actions.game({
        titulo: 'Savepoint · Prueba de captura',
        nombre: 'Mi aventura',
        info: {},
      })
      db.start(1)
      const s = db.active()
      db.moments.run(
        'UPDATE sesiones SET inicio=? WHERE id=?',
        Date.now() - 6000000,
        s.id,
      )
      for (let i = 0; i < 6; i++) {
        const row = db.moments.start(s.id, base)
        db.moments.run(
          'UPDATE momentos SET fecha=? WHERE id=?',
          Date.now() - 5800000 + i * 940000,
          row.id,
        )
        fs.copyFileSync(
          fixture,
          require('./moments.cjs').file(row, 'temporales'),
        )
        await moments.ingest(row)
      }
      db.end(1)
      db.moments.finish(s.id)
      return true
    }
    if (test && action === 'small') {
      win.setSize(920, 660)
      return
    }
    if (test && action === 'snapshot') {
      await new Promise((resolve) => setTimeout(resolve, 850))
      fs.writeFileSync(
        path.join(
          app.getPath('userData'),
          [
            'home',
            'today',
            'discover',
            'offers',
            'dlc',
            'achievementContent',
            'clipInbox',
            'clipReview',
            'clipSmall',
            'clipAlbum',
            'clipPlayer',
            'account',
            'search',
            'preview',
            'library',
            'detail',
            'small',
            'soundtrack',
            'intro',
            'songs',
            'listening',
            'hover',
            'echo',
            'atlas',
            'importedHero',
            'chronology',
            'cast',
            'knox',
            'proposal',
            'paths',
            'capsules',
            'letter',
            'atlasSmall',
            'silk',
            'street',
            'silkFX',
            'neonFX',
            'streetFX',
            'finalFX',
            'locked',
            'pending',
            'exam',
            'neon',
            'ember',
            'luna',
            'archive',
            'museum',
            'light',
          ].includes(p)
            ? p + '.png'
            : 'home.png',
        ),
        (await win.webContents.capturePage()).toPNG(),
      )
      return
    }
    if (action === 'postcard') {
      const { x, y, width, height } = p
      const [w, h] = win.getContentSize()
      if (
        ![x, y, width, height].every(Number.isInteger) ||
        x < 0 ||
        y < 0 ||
        width < 1 ||
        height < 1 ||
        x + width > w ||
        y + height > h
      )
        throw Error('Ajusta la ventana para ver la vitrina completa.')
      let shot = await win.webContents.capturePage({ x, y, width, height })
      if (shot.getSize().width > 1920) shot = shot.resize({ width: 1920 })
      return 'data:image/jpeg;base64,' + shot.toJPEG(92).toString('base64')
    }
    if (action === 'steamKeyPage')
      return require('electron').shell.openExternal(
        'https://steamcommunity.com/dev/apikey',
      )
    if (action === 'loginSteam')
      return steam.login((url) => require('electron').shell.openExternal(url))
    if (action === 'accountSteam') return steam.connect(p.key, p.remember)
    if (action === 'removeGame' || action === 'restoreGame') {
      const remove = action === 'removeGame'
      db.setRemoved(p.id, remove)
      if (remove) steam.exclude(p.id)
      else steam.checkLibrary(true).catch(() => {})
      restart()
      return
    }
    if (action === 'refreshSteam') return steam.refresh()
    if (action === 'prioritizeSteam') return steam.prioritize(p.id)
    if (action === 'logoutSteam') return steam.logout()
    if (action === 'noticePrefs') return alerts.configure(p)
    if (action === 'goalPreview') return services.preview(p.id, p.edition)
    if (action === 'goalAccept')
      return services.accept(p.id, p.token, p.codes, p.upgrade)
    if (action === 'generate') return services.generate(p.id, p.edition)
    if (action === 'advances') {
      if (p.unlink) return services.link(p.id, null)
      const r = await dialog.showOpenDialog(win, {
        title: require('./advances.cjs').title,
        properties: ['openFile'],
        filters: require('./advances.cjs').filters,
      })
      if (!r.canceled) return services.link(p.id, r.filePaths[0])
      return
    }
    if (action === 'medal') {
      const x = db.ledger.read(p.id)
      if (!x) throw Error('Trofeo inexistente')
      let clip
      if (p.op === 'confirm' && p.clip) {
        const r = await dialog.showOpenDialog(win, {
          properties: ['openFile'],
          filters: [{ name: 'Vídeo', extensions: ['mp4', 'webm'] }],
        })
        if (r.canceled) throw Error('No se seleccionó el clip.')
        clip = r.filePaths[0]
        if (!/^[a-z]:\\.+\.(mp4|webm)$/i.test(clip))
          throw Error('Elige un vídeo local.')
      }
      services.changes(x.juego, () => db.ledger.edit(p, clip))
      return
    }
    if (action === 'plus') {
      services.changes(p.id, () => db.ledger.plus(p.id))
      return
    }
    if (action === 'state') {
      const start = universal && !lastState ? performance.now() : null
      const state = db.navigation(p)
      const fullMedia = ['stats', 'album'].includes(p.view)
      const filter = fullMedia
        ? null
        : { id: p.view === 'game' ? p.id : null, memories: [] }
      const key = [state.mediaVersion, fullMedia ? 'all' : filter.id || 0].join(
        '/',
      )
      if (mediaSelection?.key !== key) {
        if (filter) {
          const today = new Date()
          filter.memories = state.memories.slice(0, 4).map((m) => m.id)
          for (const m of state.memories) {
            if (filter.memories.length >= 7) break
            const date = new Date(m.fecha)
            if (
              date.getMonth() === today.getMonth() &&
              date.getDate() === today.getDate() &&
              date.getFullYear() < today.getFullYear()
            )
              filter.memories.push(m.id)
          }
        }
        mediaSelection = { key, filter }
      }
      const momentsState = moments.snapshot(mediaSelection)
      const hidden = new Set(state.removedGames.map((g) => g.id))
      if (hidden.size)
        momentsState.clips = momentsState.clips.filter(
          (c) => !hidden.has(c.juego),
        )
      const games = state.games.map((g) => {
        const install =
          test && !liveTrial
            ? 'setup'
            : installs.get(g.id)?.status || 'checking'
        const prev = decorated.get(g)
        if (prev?.install === install) return prev
        const row = { ...g, install, platform: platform(g) }
        decorated.set(g, row)
        return row
      })
      const response = {
        ...state,
        games,
        adapters: Object.entries(launchers.adapters),
        mediaKey: key,
        moments: momentsState,
        file,
        monitorError,
        connected: steam.ids(),
        steamOnline: steam.online(),
        steamStatus: steam.status(),
        notices: alerts.prefs(),
      }
      const result = { ...response }
      if (lastState && p?.revision === revision) {
        for (const [key, rows] of Object.entries(response)) {
          if (Array.isArray(rows) && rows === lastState[key]) {
            result[key] = { changes: [], order: null }
            continue
          }
          if (
            Array.isArray(rows) &&
            Array.isArray(lastState[key]) &&
            rows.length === lastState[key].length &&
            rows.every((r, i) => r === lastState[key][i])
          ) {
            result[key] = { changes: [], order: null }
            continue
          }
          if (
            !Array.isArray(rows) ||
            !rows.every((x) => Number.isSafeInteger(x?.id)) ||
            !lastState[key]
          )
            continue
          const old = new Map(lastState[key].map((x) => [x?.id, x]))
          if (old.size !== lastState[key].length) continue
          const changes = [],
            order = []
          for (const row of rows) {
            order.push(row.id)
            if (!require('node:util').isDeepStrictEqual(row, old.get(row.id)))
              changes.push(row)
          }
          if (new Set(order).size !== order.length) continue
          result[key] = {
            changes,
            order:
              old.size === rows.length &&
              rows.every((r, i) => r.id === lastState[key][i].id)
                ? null
                : order,
          }
        }
        result.moments = { ...momentsState }
        const before = lastState.moments.clips,
          after = momentsState.clips
        if (before === after) delete result.moments.clips
        else {
          const old = new Map(before.map((c) => [c.id, c]))
          const changes = after.filter(
            (c) => !require('node:util').isDeepStrictEqual(old.get(c.id), c),
          )
          if (
            !changes.length &&
            after.length === before.length &&
            after.every((c, i) => c.id === before[i].id)
          )
            delete result.moments.clips
          else result.moments.clips = { changes, order: after.map((c) => c.id) }
        }
      }
      if (start !== null)
        console.log(
          'Primer estado aislado',
          Math.round(performance.now() - start),
          'ms de proceso principal',
          Buffer.byteLength(JSON.stringify(response)),
          'bytes',
        )
      lastState = response
      result.revision = ++revision
      return result
    }
    if (action === 'location' && !test) {
      if (db.active())
        throw Error('Termina la sesión antes de cambiar de carpeta.')
      const result = await dialog.showOpenDialog(win, {
        title: 'Elegir una carpeta para la biblioteca',
        properties: ['openDirectory', 'createDirectory'],
      })
      if (result.canceled) return
      const dest = path.join(result.filePaths[0], 'biblioteca.sqlite')
      if (!/^[a-z]:\\/i.test(dest) || fs.existsSync(dest))
        throw Error('Elige una carpeta local sin otra biblioteca.sqlite.')
      const confirm = await dialog.showMessageBox(win, {
        message: '¿Copiar la biblioteca y salir?',
        detail:
          'La próxima vez se abrirá ' +
          dest +
          '. Se conserva el archivo anterior sin cambios posteriores.',
        buttons: ['Cancelar', 'Copiar y salir'],
        defaultId: 0,
        cancelId: 0,
      })
      if (!confirm.response) return
      if (db.active())
        throw Error('Termina la sesión antes de cambiar de carpeta.')
      db.backup(dest)
      const temp = location + '.' + Date.now()
      fs.writeFileSync(temp, JSON.stringify({ file: dest }), { flag: 'wx' })
      fs.renameSync(temp, location)
      app.quit()
      return
    }
    if (action === 'portable') {
      const dest = await dialog.showOpenDialog(win, {
        title: 'Exportar biblioteca, clips y miniaturas',
        properties: ['openDirectory'],
      })
      if (dest.canceled) return false
      if (exporting || db.active())
        throw Error('Termina la sesión o copia en curso.')
      exporting = db.portable(dest.filePaths[0])
      try {
        return await exporting
      } finally {
        exporting = undefined
      }
    }
    if (action === 'backup') {
      const result = await dialog.showSaveDialog(win, {
        title: 'Guardar una copia nueva',
        defaultPath: 'Savepoint-' + Date.now() + '.sqlite',
        filters: [{ name: 'SQLite', extensions: ['sqlite'] }],
      })
      if (!result.canceled) {
        if (exporting) throw Error('Ya se está guardando una copia.')
        exporting = db.exportCopy(result.filePath)
        try {
          await exporting
        } finally {
          exporting = undefined
        }
        return true
      }
      return false
    }
    if (['link', 'unlink', 'music'].includes(action)) {
      if (action === 'music') {
        const result = await dialog.showOpenDialog(win, {
          properties: ['openFile', 'multiSelections'],
          filters: [
            { name: 'Música', extensions: ['mp3', 'wav', 'ogg', 'flac'] },
          ],
        })
        if (result.filePaths.some((f) => !/\.(mp3|wav|ogg|flac)$/i.test(f)))
          throw Error('Formato de música no admitido.')
        for (const f of result.filePaths) db.song(p.id, f, path.parse(f).name)
        return
      }
      if (db.active()) throw Error('Termina primero la sesión activa.')
      let exe = null
      if (action === 'link') {
        const result = await dialog.showOpenDialog(win, {
          properties: ['openFile'],
          filters: [{ name: 'Juego', extensions: ['exe'] }],
        })
        if (result.canceled) return
        exe = result.filePaths[0]
        if (
          !launchers.validGame(exe) ||
          db.active() ||
          db
            .links()
            .some(
              (g) => g.id !== p.id && g.exe.toLowerCase() === exe.toLowerCase(),
            )
        )
          throw Error('Elige un ejecutable que no esté vinculado a otro juego.')
      }
      db.moments.permit(p.id, false)
      const game = db.registrations().find((g) => g.id === p.id)
      if (!game) throw Error('Juego no disponible.')
      db.link(p.id, exe)
      db.configure(p.id, { ...platform(game), ignore: !exe })
      restart()
      return
    }
    const ending = action === 'end' ? db.active()?.id : null
    if (action === 'end') {
      watcher.ignore(p.id)
      stopLaunch()
      restart()
    }
    if (!Object.hasOwn(db.actions, action)) throw Error('Acción desconocida')
    const resumeSteam =
      action === 'prefs' &&
      db.preferences().offline &&
      !p.offline &&
      steam.online()
    const result = action === 'prefs' ? applyPrefs(p) : db.actions[action](p)
    if (action === 'game' || action === 'resolveMatch') restart()
    if (action === 'resolveMatch' && steam.online())
      steam.checkLibrary(true).catch(() => {})
    if (resumeSteam)
      steam.refresh().catch(() => update('No se pudo actualizar Steam.'))
    if (action === 'journal' && result) services.memory(result)
    if (action === 'memory') services.memory(p.aventura)
    if (['start', 'end', 'game'].includes(action)) syncShortcut()
    if (ending) await moments.finishing(ending)
    return result
  }
  function applyPrefs(p) {
    const old = db.preferences()
    if (
      (p.photoKey || 'Control+Shift+F8') === (p.clipKey || 'Control+Shift+F9')
    )
      throw Error('Elige dos atajos distintos.')
    if (!test && !!old.loginWindows !== !!p.loginWindows)
      app.setLoginItemSettings({
        openAtLogin: !!p.loginWindows,
        path: process.execPath,
        args: app.isPackaged ? [] : [app.getAppPath()],
      })
    db.actions.prefs(p)
    const s = db.active()
    if (
      s?.auto &&
      ((old.detect !== false && p.detect === false) ||
        (old.sessionsAuto !== false && p.sessionsAuto === false))
    ) {
      db.end(s.aventura)
      stopLaunch()
      restart()
      syncShortcut()
      closeDiary(s.id)
      return
    }
    if (old.detect !== p.detect) restart()
    syncShortcut()
  }
  ipcMain.handle('savepoint', async (event, action, p) => {
    if (
      !win ||
      win.isDestroyed() ||
      event.sender !== win.webContents ||
      !event.senderFrame ||
      event.senderFrame !== win.webContents.mainFrame ||
      event.senderFrame.url !==
        pathToFileURL(path.join(__dirname, 'index.html')).href
    )
      return { error: 'Origen inválido' }
    if (!accepts(action, p, test)) return { error: 'Solicitud inválida' }
    try {
      return { data: await handle(action, p) }
    } catch (err) {
      if (liveTrial) console.error(action, err.message)
      return {
        error: err.message.includes('UNIQUE')
          ? 'Ya existe ese nombre o hay una sesión activa.'
          : err.message,
      }
    }
  })
  if (test)
    win.webContents.on('console-message', (event) => console.log(event.message))
  if (liveTrial) {
    const dir = fs.mkdtempSync(path.join(app.getPath('userData'), 'diary-')),
      exe = path.join(dir, 'Target.exe')
    require('node:child_process').execFileSync(
      path.join(
        process.env.SystemRoot,
        'Microsoft.NET/Framework64/v4.0.30319/csc.exe',
      ),
      [
        '/nologo',
        '/target:winexe',
        '/out:' + exe,
        path.resolve(__dirname, 'scripts/ClipTarget.cs'),
      ],
      { windowsHide: true },
    )
    db.actions.prefs({ offline: true, mute: true, skipIntro: true })
    db.actions.game({
      titulo: 'Prueba de diario',
      nombre: 'Mi aventura',
      info: {},
    })
    db.link(1, exe)
    if (process.argv.includes('--captura')) {
      process.env.TEST_DIARY = '1'
      moments.permit(1, true)
      moments.settings({ enabled: true, replay: 0 })
    }
    restart()
  }
  const universal =
    test && !app.isPackaged && process.argv.includes('--universal')
  if (universal) require('./scripts/universal-fixture.cjs')(db)
  await win.loadFile('index.html')
  if (universal) {
    await win.webContents.executeJavaScript(
      fs.readFileSync(path.join(__dirname, 'scripts/universal-ui.js'), 'utf8'),
    )
    app.quit()
    return
  }
  if (liveTrial) {
    win.webContents.on('render-process-gone', (_event, info) =>
      console.log('renderer', info),
    )
    show()
    await win.webContents.executeJavaScript(
      fs.readFileSync(path.join(__dirname, 'scripts/diary-live.js'), 'utf8'),
    )
    if (!db.snapshot().memories.some((m) => m.sesion === 1))
      throw Error('Falta el diario')
    console.log('Diario guardado en SQLite')
    if (process.argv.includes('--captura')) {
      const saved = db.moments.one(
        "SELECT ms,bytes FROM momentos WHERE sesion=1 AND estado='saved' AND recuerdo IS NOT NULL",
      )
      if (!saved || saved.ms < 15000 || !saved.bytes)
        throw Error(
          'La prueba de captura terminó sin un vídeo válido en el álbum.',
        )
      console.log('Clip guardado', saved.ms, 'ms', saved.bytes, 'bytes')
    }
    app.quit()
    return
  }
  if (test) {
    // The motion smoke test verifies the system preference before starting the intro.
    await win.webContents.executeJavaScript(
      fs.readFileSync(path.join(__dirname, 'smoke.js'), 'utf8'),
    )
    console.log('Interfaz verificada')
    app.quit()
  } else {
    if (!prefs.startHidden) {
      if (maximized) win.maximize()
      show()
    }
    steam.restore().catch(() => update('Comprueba tu sesión de Steam.'))
  }
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', show)
  app
    .whenReady()
    .then(launch)
    .catch((e) => {
      if (liveTrial) console.log('Estado final', db?.active()?.id)
      if (test) console.error(e)
      if (!test) dialog.showErrorBox('No se pudo abrir Savepoint', e.message)
      app.exit(1)
    })
}
app.on('before-quit', (event) => {
  if (savingReplay) {
    event.preventDefault()
    savingReplay.then(
      () => app.quit(),
      () => app.quit(),
    )
    return
  }
  if (exporting) {
    event.preventDefault()
    exporting.then(
      () => app.quit(),
      () =>
        dialog.showErrorBox(
          'Copia de seguridad',
          'Error al guardar. Revisa la copia antes de salir.',
        ),
    )
    return
  }
  quitting = true
})
app.on('window-all-closed', () => app.quit())
app.on('will-quit', () => {
  discover?.close()
  moments?.close()
  globalShortcut.unregisterAll()
  clearInterval(beat)
  stop?.()
  steam?.stop()
  services?.stop()
  alerts?.close()
  if (db) {
    const active = db.active()
    if (active) db.end(active.aventura)
    db.close()
  }
})
