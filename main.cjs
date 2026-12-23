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
const { tracker, monitor } = require('./generated/tracker.cjs')
const { accepts } = require('./generated/ipc.cjs')
const test = process.argv.includes('--prueba')
app.setName('savepoint')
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
  services,
  steam,
  alerts
function show() {
  if (win) {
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
  const catalog = require('./catalog.cjs').catalog()
  const announce = (id, items) => alerts.announce(id, items)
  const vault = test
    ? null
    : require('./generated/steam-library.cjs').credentialFile(
        require('electron').safeStorage,
        app.getPath('userData'),
      )
  steam = require('./steam.cjs')(db, update, fetch, announce, { vault })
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
  const watcher = tracker(db, () => {
    syncShortcut()
    update(
      db.active() ? 'Juego detectado · sesión iniciada' : 'Sesión guardada',
    )
  })
  function restart() {
    stop?.()
    monitorError = false
    stop = monitor(db.links(), watcher.sample, () => {
      monitorError = true
      update('No se pudo consultar la lista de juegos abiertos')
    })
  }
  restart()
  const capture = require('./capture.cjs')(
    db,
    path.join(
      app.isPackaged
        ? path.join(process.resourcesPath, 'app.asar.unpacked')
        : __dirname,
      'WindowPhoto.exe',
    ),
    update,
    (id) => services.memory(id),
  )
  const shortcut = 'Control+Shift+F8'
  function syncShortcut() {
    services.watch()
    const current = db.active()
    if (current && !beat)
      beat = setInterval(() => {
        db.pulse()
        capture()
        poll()
      }, 15000)
    if (!current && beat) {
      clearInterval(beat)
      beat = undefined
    }
    poll()
    const target = current && db.target(current.aventura)
    if (!test && target?.exe && target.info.capturas) {
      if (
        !globalShortcut.isRegistered(shortcut) &&
        !globalShortcut.register(shortcut, () => capture(true))
      )
        update('Atajo de captura ocupado')
    } else if (globalShortcut.isRegistered(shortcut))
      globalShortcut.unregister(shortcut)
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
    if (url.hostname === 'click' && url.pathname === '/silk') {
      try {
        const result = await fetch(
          'https://www.myinstants.com/media/sounds/hornet_shaa_CihLs8A.mp3',
          {
            redirect: 'error',
            signal: AbortSignal.any([
              request.signal,
              AbortSignal.timeout(2000),
            ]),
          },
        )
        if (
          result.ok &&
          result.headers.get('content-type')?.startsWith('audio/mpeg') &&
          Number(result.headers.get('content-length')) < 180000
        ) {
          return new Response(result.body, {
            headers: {
              'Content-Type': 'audio/mpeg',
              'Cache-Control': 'private, max-age=3600',
            },
          })
        }
      } catch {}
      return new Response(null, { status: 404 })
    }
    if (url.hostname === 'sample') {
      try {
        return await music.sample(
          id,
          request.headers.get('range'),
          request.signal,
        )
      } catch {
        return new Response(null, { status: 503 })
      }
    }
    if (url.hostname === 'steamart') {
      try {
        const { info } = db.ledger.game(id)
        if (info.steamOwner && !db.preferences().offline && !db.active()) {
          const art = jpeg(await catalog.steamArt(Number(info.appid)), 520)
          if (art)
            return new Response(art, {
              headers: {
                'Content-Type': 'image/jpeg',
                'Cache-Control': 'private, max-age=86400',
              },
            })
        }
      } catch {}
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
  win = new BrowserWindow({
    title: 'Savepoint',
    icon,
    width: 1340,
    height: 890,
    minWidth: 920,
    minHeight: 660,
    show: false,
    paintWhenInitiallyHidden: test,
    backgroundColor: '#101219',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      backgroundThrottling: !test,
      offscreen:
        test &&
        (process.argv.includes('--movimiento') ||
          process.argv.includes('--museo')),
      sandbox: true,
      contextIsolation: true,
    },
  })
  if (
    test &&
    (process.argv.includes('--movimiento') || process.argv.includes('--museo'))
  )
    win.webContents.on('paint', () => {})
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.session.setPermissionRequestHandler((_, __, cb) => cb(false))
  if (!test) {
    tray = new Tray(icon.resize({ width: 24 }))
    tray.setToolTip('Savepoint')
    tray.on('click', show)
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Abrir Savepoint', click: show },
        { label: 'Guardar y salir', click: () => app.quit() },
      ]),
    )
  }
  win.on('closed', () => alerts.close())
  win.on('close', (e) => {
    if (!quitting && (db.active() || db.preferences().tray)) {
      e.preventDefault()
      win.hide()
      tray?.displayBalloon({
        title: 'Savepoint sigue activo',
        content: 'Abre el icono junto al reloj para volver o salir.',
      })
    }
  })
  async function handle(action, p = {}) {
    if (action === 'trophyModel')
      return fs.promises.readFile(path.join(__dirname, 'assets', 'eclipse.glb'))
    if (action === 'cardTheme') return music.theme(p.query)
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
      db.saveSteam(1, {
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
    if (test && action === 'soundTest') return process.argv.includes('--musica')
    if (action === 'search') return catalog.search(p.query)
    if (action === 'details') {
      const { poster, hero, ...info } = await catalog.details(p.ref)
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
            'account',
            'search',
            'preview',
            'library',
            'detail',
            'small',
            'soundtrack',
            'intro',
            'songs',
            'echo',
            'atlas',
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
    if (action === 'refreshSteam') return steam.refresh()
    if (action === 'prioritizeSteam') return steam.prioritize(p.id)
    if (action === 'logoutSteam') return steam.logout()
    if (action === 'noticePrefs') return alerts.configure(p)
    if (action === 'generate') return services.generate(p.id, p.edition)
    if (action === 'advances') {
      if (p.unlink) return services.link(p.id, null)
      const r = await dialog.showOpenDialog(win, {
        title: 'Minecraft Java · saves / mundo / advancements / UUID.json',
        properties: ['openFile'],
        filters: [{ name: 'Avances de Minecraft Java', extensions: ['json'] }],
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
    if (action === 'state')
      return {
        ...db.snapshot(),
        file,
        monitorError,
        connected: steam.ids(),
        steamOnline: steam.online(),
        steamStatus: steam.status(),
        notices: alerts.prefs(),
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
          !/^[a-z]:\\.+\.exe$/i.test(exe) ||
          db
            .links()
            .some(
              (g) => g.id !== p.id && g.exe.toLowerCase() === exe.toLowerCase(),
            )
        )
          throw Error('Elige un ejecutable que no esté vinculado a otro juego.')
      }
      db.link(p.id, exe)
      restart()
      return
    }
    if (action === 'end') watcher.ignore(p.id)
    if (!Object.hasOwn(db.actions, action)) throw Error('Acción desconocida')
    const resumeSteam =
      action === 'prefs' &&
      db.preferences().offline &&
      !p.offline &&
      steam.online()
    const result = db.actions[action](p)
    if (resumeSteam)
      steam.refresh().catch(() => update('No se pudo actualizar Steam.'))
    if (action === 'memory') services.memory(p.aventura)
    if (['start', 'end', 'game'].includes(action)) syncShortcut()
    return result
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
      return {
        error: err.message.includes('UNIQUE')
          ? 'Ya existe ese nombre o hay una sesión activa.'
          : err.message,
      }
    }
  })
  if (test)
    win.webContents.on('console-message', (event) => console.log(event.message))
  await win.loadFile('index.html')
  if (test) {
    if (process.argv.includes('--movimiento')) win.webContents.send('intro')
    await win.webContents.executeJavaScript(
      fs.readFileSync(path.join(__dirname, 'smoke.js'), 'utf8'),
    )
    console.log('Interfaz verificada')
    app.quit()
  } else {
    show()
    win.webContents.send('intro')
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
      if (test) console.error(e)
      if (!test) dialog.showErrorBox('No se pudo abrir Savepoint', e.message)
      app.exit(1)
    })
}
app.on('before-quit', (event) => {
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
