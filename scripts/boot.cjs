// Isolated cold start. Capture only the app surface, including its tray return.
const { app, Tray } = require('electron')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const root = path.dirname(__dirname)
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-intro-'))
app.commandLine.appendSwitch('force-device-scale-factor', '1.25')
app.setPath('userData', profile)
app.setAppPath(root)
const tour = process.argv.includes('--menu')
const flight = process.argv.includes('--flight')
const out = path.join(
  root,
  '.prueba',
  flight ? 'vuelo' : tour ? 'menu' : 'arranque',
)
fs.mkdirSync(out, { recursive: true })
const db = require('../store.cjs')(path.join(profile, 'biblioteca.sqlite'))
db.actions.prefs({ mute: true, offline: true, motion: 'full', tray: true })
const seed = path.join(root, '.prueba', 'visual-art.json')
const art = fs.existsSync(seed) ? JSON.parse(fs.readFileSync(seed)) : []
const sample =
  'data:image/png;base64,' +
  fs.readFileSync(path.join(root, 'assets', 'orbita.png')).toString('base64')
for (const [i, titulo] of [
  'Cyberpunk 2077',
  'Baldur’s Gate 3',
  'Horizonte',
  'Faro',
  'Bosque',
  'Órbita',
  'Destinos',
  'Persona 3 Reload',
  'Elden Ring',
  'Hollow Knight',
].entries()) {
  const a = art[i >= 7 ? i - 5 : i < 2 ? i : 6] || {
    poster: sample,
    hero: sample,
  }
  db.actions.game({
    titulo,
    nombre: 'Mi aventura',
    info: { tint: a.tint },
    foto: a.poster,
    fondo: a.hero,
  })
}
db.close()
fs.writeFileSync(
  path.join(profile, 'ventana.json'),
  JSON.stringify({ width: 1100, height: 700, maximized: true }),
)
let tray
const set = Tray.prototype.setToolTip
Tray.prototype.setToolTip = function (...args) {
  tray = this
  return set.apply(this, args)
}
Tray.prototype.displayBalloon = () => {}
const check = (ok, name) => {
  if (!ok) throw Error(name)
  console.log(name)
}
setTimeout(() => app.exit(2), 50000).unref()
app.once('browser-window-created', (_, win) => {
  win.setOpacity(0)
  win.setSkipTaskbar(true)
  win.show = () => win.showInactive()
  win.focus = () => {}
  const wc = win.webContents
  const run = (s) => wc.executeJavaScript('(async()=>{' + s + '})()')
  const wait = (n) => new Promise((r) => setTimeout(r, n))
  wc.once('did-finish-load', async () => {
    try {
      wc.debugger.attach('1.3')
      const cdp = (method, p) => wc.debugger.sendCommand(method, p)
      await cdp('Emulation.setDeviceMetricsOverride', {
        width: 1366,
        height: 768,
        deviceScaleFactor: 1.25,
        mobile: false,
      })
      await cdp('Emulation.setFocusEmulationEnabled', { enabled: true })
      await run('await ready')
      check(await run("return !!$('#intro canvas')"), 'Arranque en frío')
      check(win.isMaximized(), 'Maximizada')
      console.log(await run('return [innerWidth,innerHeight,devicePixelRatio]'))
      let start = Date.now(),
        frames = []
      const capture = async () => {
        const { data } = await cdp('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 90,
          optimizeForSpeed: true,
        })
        frames.push([Date.now() - start, data])
      }
      const save = (name) =>
        fs.writeFileSync(
          path.join(out, name + '.jpg'),
          Buffer.from(frames.at(-1)[1], 'base64'),
        )
      const until = async (t) => {
        while (Date.now() - start < t) await capture()
      }
      await until(925)
      save('estrella')
      await until(1650)
      save('marca')
      await until(2600)
      save('inicio')
      check(await run("return $('#intro').hidden"), 'Salida')
      if (tour) {
        const points = await run(
          `return [...document.querySelectorAll('aside button[data-act]')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]})`,
        )
        for (const [x, y] of points) {
          await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
          await until(Date.now() - start + 410)
        }
        await cdp('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          x: 104,
          y: 300,
        })
      }
      const bounds = await run(
        "return [...document.querySelectorAll('.rail [data-home]')].slice(0,5).map(el=>{const b=el.getBoundingClientRect();return [Math.round(b.left+100),Math.round(b.top+158)]})",
      )
      await run(
        "window.primary=$('.scene .primary');window.heroNode=$('.scene')",
      )
      const valid = () =>
        run(
          `const id=spotlightId;return primary===$('.scene .primary')&&heroNode===$('.scene')&&getComputedStyle(primary).opacity==='1'&&$('.scene h1').textContent===game(id).titulo&&pathFor(+primary.dataset.id).juego===id&&+$('.rail [aria-current=true]').dataset.id===id`,
        )
      for (const [x, y] of bounds) {
        await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
        await until(Date.now() - start + 550)
        if (tour && x === bounds[1][0]) {
          await cdp('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            x: x + 52,
            y: y - 102,
          })
          await until(Date.now() - start + 320)
          check(
            await run(
              "const el=$('.rail [data-home]:hover .thumb');return el?.style.getPropertyValue('--yaw')&&getComputedStyle(el).transform!=='none'&&!!el.querySelector('.rbSpot')",
            ),
            'Hover de Inicio con relieve y reflejo',
          )
          save('portada')
        }
        check(
          (await valid()) &&
            (await run('return spotlightId')) ===
              10 - bounds.findIndex((b) => b[0] === x),
          'Ratón ' + x,
        )
      }
      await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 3, y: 3 })
      await run('$(\'.rail [data-id="6"]\').focus()')
      for (let i = 0; i < 5; i++) {
        await cdp('Input.dispatchKeyEvent', {
          type: 'keyDown',
          key: 'ArrowRight',
          code: 'ArrowRight',
          windowsVirtualKeyCode: 39,
        })
        await cdp('Input.dispatchKeyEvent', {
          type: 'keyUp',
          key: 'ArrowRight',
          code: 'ArrowRight',
          windowsVirtualKeyCode: 39,
        })
        await until(Date.now() - start + 180)
        check(
          (await valid()) && (await run('return spotlightId')) === 4 - i + 1,
          'Teclado ' + i,
        )
      }
      await until(Date.now() - start + 480)
      save('seleccion')
      console.log(await run("return $('.homeArt img').src.slice(0,40)"))
      check(
        await run(
          "return $('.homeArt img').src.includes('backdrop/1')||!game(1).fondo",
        ),
        'Panorámica',
      )
      const left = await run("return $('.rail').scrollLeft")
      await run('primary.click()')
      check(
        await run(
          "return page==='game'&&gameId===1&&heroNode===$('.scene')&&!!$('.tabs')",
        ),
        'Ficha',
      )
      await until(Date.now() - start + 750)
      save('ficha')
      await run("$('#bar [data-act=home]').click()")
      await until(Date.now() - start + 540)
      check(
        await run(
          "return spotlightId===1&&document.activeElement.dataset.id==='1'&&Math.abs($('.rail').scrollLeft-" +
            left +
            ')<2',
        ),
        'Volver al juego',
      )
      await cdp('Emulation.setFocusEmulationEnabled', { enabled: false })
      win.close()
      await wait(340)
      check(!win.isVisible(), 'Oculta en bandeja')
      tray.emit('click')
      await wait(120)
      await until(Date.now() - start + 630)
      check(
        win.isVisible() &&
          (await run("return $('#intro').hidden&&page==='home'")),
        'Bandeja sin intro',
      )
      save('restaurada')
      if (flight) {
        frames.length = 0
        start = Date.now()
        await until(510)
        for (const [scene, selector] of [
          ['inicio', '.rail [data-home][data-id="1"]'],
          ['biblioteca', '.bookcase .tile[data-id="9"]'],
        ]) {
          if (scene === 'biblioteca') await run("go('library')")
          const point = await run(
            `const el=$('${selector}');el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});await el.querySelector('img.back').decode();const b=el.querySelector('.thumb').getBoundingClientRect();return {x:Math.round(b.left+b.width*.56),y:Math.round(b.top+b.height*.44)}`,
          )
          await cdp('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            ...point,
          })
          await until(Date.now() - start + 780)
          await cdp('Input.dispatchMouseEvent', {
            type: 'mousePressed',
            ...point,
            button: 'left',
            clickCount: 1,
          })
          await until(Date.now() - start + 85)
          await cdp('Input.dispatchMouseEvent', {
            type: 'mouseReleased',
            ...point,
            button: 'left',
            clickCount: 1,
          })
          const click = Date.now() - start
          check(
            await run(
              "return !!$('#travel .transitionPoster img') && page==='game'",
            ),
            'Vuelo ' + scene,
          )
          await until(click + 185)
          save('vuelo-' + scene)
          await until(click + 1210)
          check(
            await run("return !$('#travel')&&!$('#previousView')"),
            'Fin ' + scene,
          )
          await run("$('#bar h2 button').click()")
          check(
            await run("return !!$('#travel .transitionPoster')"),
            'Retorno ' + scene,
          )
          await until(Date.now() - start + 310)
          save('regreso-' + scene)
          await until(Date.now() - start + 330)
        }
        await run("go('home');highlight($('.rail [data-id=\\\"1\\\"]'))")
        await wait(450)
      }
      check(
        await run(`const original=HTMLImageElement.prototype.decode
 const select=id=>highlight(document.querySelector('.rail [data-home][data-id="'+id+'"]'))
 const art=()=>$('.homeArt img').getAttribute('src')
 const first=art()
 let resume
 const delay=new Promise(r=>resume=r)
 HTMLImageElement.prototype.decode=async function(){if(this.src.includes('/2'))await delay;return original.call(this)}
 select(2)
 await new Promise(r=>setTimeout(r,90))
 if(art()!==first||spotlightId!==2)throw Error('espera')
 select(8)
 await new Promise(r=>setTimeout(r,410))
 const winner=art()
 resume()
 await new Promise(r=>setTimeout(r,340))
 if(first===winner||winner!==art()||document.querySelectorAll('.homeArt').length!==1)throw Error('respuesta tardía')
 HTMLImageElement.prototype.decode=function(){if(this.src.includes('backdrop/9'))return Promise.reject(Error('test'));return original.call(this)}
 select(9)
 await new Promise(r=>setTimeout(r,440))
 HTMLImageElement.prototype.decode=original
 if(game(9).imagen&&!art().includes('game/9'))throw Error('alternativa '+art().slice(0,32))
 data.prefs.motion='reduced'
 syncMotion()
 select(1)
 await new Promise(r=>setTimeout(r,140))
 return document.querySelectorAll('.homeArt').length===1&&!$('.homeArt').getAnimations().length&&!$('.scene h1').getAnimations().length`),
        'Espera, fallo de imagen, selección rápida y movimiento reducido',
      )
      console.log('frames', frames.length)
      await run(`window.encode=(()=>{const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=1366;canvas.height=768
 const stream=canvas.captureStream(30),chunks=[],rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:5500000})
 rec.ondataavailable=e=>chunks.push(e.data);rec.start()
 const start=performance.now()
 return async(jpg,t)=>{if(!jpg)return new Promise(resolve=>{rec.onstop=()=>{stream.getTracks().forEach(track=>track.stop());const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob(chunks))};rec.stop()})
 const im=new Image();im.src='data:image/jpeg;base64,'+jpg;await im.decode();await new Promise(r=>setTimeout(r,Math.max(0,start+t-performance.now())));ctx.drawImage(im,0,0,1366,768)}
 })()`)
      for (const [t, jpg] of frames)
        await run("await encode('" + jpg + "'," + t + ')')
      fs.writeFileSync(
        path.join(out, 'inicio.webm'),
        Buffer.from(await run('return await encode()'), 'base64'),
      )
      const bytes = fs
        .readFileSync(path.join(out, 'inicio.webm'))
        .toString('base64')
      const checker = new (require('electron').BrowserWindow)({
        show: false,
        webPreferences: { sandbox: true, contextIsolation: true },
      })
      try {
        await checker.loadURL('data:text/html,<video muted></video>')
        check(
          await checker.webContents.executeJavaScript(
            `(async()=>{const v=document.querySelector('video');v.muted=true;v.src='data:video/webm;base64,${bytes}';await v.play();return v.videoWidth===1366&&v.videoHeight===768})()`,
          ),
          'Vídeo decodificado',
        )
      } finally {
        checker.destroy()
      }
      app.exit(0)
    } catch (e) {
      console.error(e.message, e.stack?.slice(-300))
      app.exit(1)
    }
  })
})
require('../main.cjs')
