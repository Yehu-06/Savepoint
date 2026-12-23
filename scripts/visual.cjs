// Isolated visual regression run. Never opens a real library.
const { app } = require('electron'),
  fs = require('node:fs'),
  path = require('node:path')
const root = path.dirname(__dirname),
  dir = path.join(
    root,
    '.prueba',
    process.env.SP_VISUAL === 'before' ? 'before' : 'after',
  )
fs.mkdirSync(dir, { recursive: true })
app.setPath(
  'userData',
  fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sp-look-')),
)
app.setAppPath(root)
const db = require('../store.cjs')(
  path.join(app.getPath('userData'), 'biblioteca.sqlite'),
)
db.actions.prefs({ mute: true, skipIntro: true })
db.close()
setTimeout(() => app.exit(2), 150000).unref()
app.once('browser-window-created', (_, win) => {
  win.setOpacity(0)
  win.setSkipTaskbar(true)
  win.show = () => win.showInactive()
  win.focus = () => {}
  win.webContents.once('did-finish-load', async () => {
    try {
      const wc = win.webContents,
        run = (s) => wc.executeJavaScript('(async()=>{' + s + '})()')
      const wait = (n) => new Promise((r) => setTimeout(r, n))
      await run('await ready')
      const seed = path.join(root, '.prueba', 'visual-art.json')
      const art = fs.existsSync(seed)
        ? JSON.parse(fs.readFileSync(seed))
        : await run(
            `return await Promise.all(['s1091500','s1086940','s2161700','s1245620','s367520','s292030','s1145360'].map(async ref=>{try {const {hero,poster,tint}=await call('details',{ref});return {hero,poster,tint}}catch{return {}}}))`,
          )
      if (art[0].hero) fs.writeFileSync(seed, JSON.stringify(art))
      console.log(
        'art',
        art.map((x) => !!x.poster),
      )
      await run(`const art=${JSON.stringify(art)}
for(const [i,titulo] of ['Cyberpunk 2077','Baldur’s Gate 3','Persona 3 Reload','Elden Ring','Hollow Knight','The Witcher 3','Hades'].entries()){
if(${['movement', 'orbit'].includes(process.env.SP_RECORD)}&&i>=5&&!art[i].poster)continue
await call('game',{titulo,nombre:i?'Mi partida':'Nómada',info:{estado:i?'Pendiente de jugar':'Jugando',fav:!i,tint:art[i].tint},foto:art[i].poster,fondo:art[i].hero})
}
await call('memory',{aventura:1,fecha:1797374400000,nota:'Volver al mirador de Japantown al caer la noche. Antes de irme, tengo que llamar a Judy.'})
await refresh();spotlightId=1`)
      wc.debugger.attach('1.3')
      const cdp = (method, p) => wc.debugger.sendCommand(method, p)
      for (const [width, height] of [
        [1366, 768],
        [1920, 1080],
      ]) {
        await cdp('Emulation.setDeviceMetricsOverride', {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: false,
        })
        const shot = async (name, delay = 850) => {
          await wait(delay)
          const { data } = await cdp('Page.captureScreenshot', {
            format: 'png',
            captureBeyondViewport: true,
            clip: { x: 0, y: 0, width, height, scale: 1 },
          })
          fs.writeFileSync(
            path.join(dir, width + '-' + name + '.png'),
            Buffer.from(data, 'base64'),
          )
          console.log(
            name,
            await run(
              'return [innerWidth,innerHeight,document.documentElement.scrollWidth]',
            ),
          )
        }
        if (process.env.SP_RECORD === 'orbit') {
          await cdp('Emulation.setEmulatedMedia', {
            features: [
              { name: 'prefers-reduced-motion', value: 'no-preference' },
            ],
          })
          await run("data.prefs.motion='full';go('library')")
          await wait(640)
          const b = await run(
            "const r=$('.bookcase .thumb').getBoundingClientRect();return [r.left+90,r.top+60]",
          )
          await cdp('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            x: b[0],
            y: b[1],
          })
          await shot('sleeve', 650)
          await cdp('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            x: 2,
            y: 2,
          })
          await run('window.samplePhoto=' + JSON.stringify(art[0].hero))
          await require('./record.cjs')(
            run,
            cdp,
            path.join(dir, 'orbit.webm'),
            'orbit',
          )
          app.exit(0)
          return
        }
        if (process.env.SP_RECORD === 'movement') {
          await cdp('Emulation.setEmulatedMedia', {
            features: [
              { name: 'prefers-reduced-motion', value: 'no-preference' },
            ],
          })
          await run("data.prefs.motion='system';draw()")
          await require('./record.cjs')(
            run,
            cdp,
            path.join(dir, 'movement.webm'),
            'movement',
          )
          await run("go('library')")
          await wait(600)
          const b = await run(
            "const r=$('.bookcase .thumb').getBoundingClientRect();return [r.left+50,r.top+60]",
          )
          for (const dx of [0, 20, 40]) {
            await cdp('Input.dispatchMouseEvent', {
              type: 'mouseMoved',
              x: b[0] + dx,
              y: b[1],
            })
            await wait(80)
          }
          await shot('glow', 320)
          await run(
            "modal('Catálogo','<div class=\"busy\">Buscando juegos…</div>')",
          )
          await shot('loader', 450)
          await run("$('dialog').close();showIntro(true)")
          await shot('seal', 1590)
          app.exit(0)
          return
        }
        await run("go('home')")
        await shot('home')
        await run("go('library')")
        await shot('library')
        if (width === 1366 && process.env.SP_VISUAL !== 'before') {
          await run('$(\'.tiles [data-id="1"]\').click()')
          await shot('travel', 105)
          console.log(
            'before menu',
            await run(
              "await action('moreGame');return [!!contextOrigin,document.activeElement.outerHTML.slice(0,100),scrollY]",
            ),
          )
          await shot('menu', 430)
          console.log(
            'after menu',
            await run(
              'return [!!contextOrigin,document.activeElement.outerHTML.slice(0,100),scrollY]',
            ),
          )
          await run(
            `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));if(document.activeElement.dataset.act!=='moreGame')throw Error('Focus menu');go('library');if(document.activeElement.dataset.id!=='1')throw Error('Focus return')`,
          )
          await shot('return', 330)
          for (const k of [
            'album',
            'history',
            'people',
            'stats',
            'ranks',
            'choose',
          ]) {
            await run("go('" + k + "')")
            await shot(k, 350)
            if (k === 'choose') {
              await run("await action('roll')")
              await shot('choice', 430)
            }
          }
          await run("go('library')")
          await wait(300)
          if (process.env.SP_RECORD)
            for (const mode of ['full', 'reduced', 'active'])
              await require('./record.cjs')(
                run,
                cdp,
                path.join(dir, mode + '.webm'),
                mode,
              )
        }
        console.log(
          'response',
          await run(
            `const t=performance.now();$('.tiles [data-act=open][data-id="1"]').click();const sync=performance.now()-t;let n=0;while(performance.now()-t<550){await new Promise(r=>requestAnimationFrame(r));n++}return [sync,n]`,
          ),
        )
        await shot('detail')
        await run("await action('awards')")
        await shot('awards')
        await run("go('music')")
        await shot('music')
      }
      if (process.env.SP_VISUAL !== 'before') {
        for (const [width, height, deviceScaleFactor] of [
          [944, 650, 1.25],
          [1090, 710, 1.5],
        ]) {
          await cdp('Emulation.setDeviceMetricsOverride', {
            width,
            height,
            deviceScaleFactor,
            mobile: false,
          })
          await run(
            "go('library');if(!document.body.classList.contains('wide'))await action('railToggle')",
          )
          await wait(450)
          for (const name of ['library', 'detail']) {
            if (name === 'detail') await run('visit(1)')
            await wait(500)
            const { data } = await cdp('Page.captureScreenshot', {
              format: 'png',
              clip: { x: 0, y: 0, width, height, scale: 1 },
            })
            fs.writeFileSync(
              path.join(dir, width + '-' + name + '.png'),
              Buffer.from(data, 'base64'),
            )
            console.log(
              name,
              await run(
                'return [innerWidth,document.documentElement.scrollWidth]',
              ),
            )
          }
        }
        await run(`go('library');data.prefs.offline=true;data.games=[];draw()`)
        const extra = async (name) => {
          await wait(400)
          const { data } = await cdp('Page.captureScreenshot', {
            format: 'png',
          })
          fs.writeFileSync(
            path.join(dir, name + '.png'),
            Buffer.from(data, 'base64'),
          )
        }
        await extra('empty')
        await run(
          `data.games=[{id:1,titulo:'Una aventura extraordinariamente larga en los confines del universo y más allá',info:{}}];visit(1)`,
        )
        await extra('long')
        await run(
          `data.games=Array.from({length:500},(_,i)=>({id:i+1,titulo:'Colección '+(i+1),info:{}}));go('library')`,
        )
        await extra('large')
        console.log(
          'checks',
          await run(`
 const check=(c,msg)=>{if(!c)throw Error(msg)}
 go('library')
 data.games=[]
 draw()
 check($('.firstShelf'),'empty')
 data.games=Array.from({length:500},(_,i)=>({id:i+1,titulo:'Título largo de la colección '+i, info:{}}))
 data.paths=data.games.map(g=>({id:g.id,juego:g.id,nombre:'Ruta de prueba',info:{}}))
 query='Título';draw()
 const target=$('.tiles [data-id="401"]')
 target.focus();target.scrollIntoView({block:'center',behavior:'instant'})
 const top=scrollY;target.click();go('library')
 check(query==='Título'&&Math.abs(scrollY-top)<2&&document.activeElement.dataset.id==='401','position')
 for(const mode of ['reduced','full']){
 data.prefs.motion=mode
 if(mode==='full')data.sessions.push({aventura:1,inicio:Date.now(),fin:null})
 visit(1);check(!$('#travel')&&!animated(),'limited');go('library')
 }
 for(const p of ['library','album','library','people','stats'])go(p)
 check(!$('#travel')&&document.querySelectorAll('nav .selected').length===1,'layers')
 const example=Array.from({length:70},(_,i)=>({done:1,source:i<67?'steam':'award',tier:i<57?null:'gold'}))
 const counts=medalCounts(example)
 check(counts.achieved===67&&counts.unknown===57&&counts.awards===3,'totals')
 return [top,counts]
 `),
        )
      }
      app.exit(0)
    } catch (e) {
      console.error(
        String(e?.message || e).slice(0, 320),
        String(e?.stack || '').slice(-360),
      )
      app.exit(1)
    }
  })
})
require('../main.cjs')
