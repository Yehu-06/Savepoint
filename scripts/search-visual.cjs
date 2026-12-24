const { app, BrowserWindow } = require('electron')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs'),
  path = require('node:path')
app.setPath('userData', fs.mkdtempSync(path.resolve('.prueba/search-')))
app.commandLine.appendSwitch(
  'force-device-scale-factor',
  process.argv[2] || '1',
)
app
  .whenReady()
  .then(async () => {
    const win = new BrowserWindow({
      width: 840,
      height: 240,
      show: false,
      webPreferences: { backgroundThrottling: false },
    })
    const before = execFileSync('git', ['show', '16647a4:constellation.css'], {
      encoding: 'utf8',
    })
    async function snap(css) {
      await win.loadURL(
        'data:text/html;charset=utf-8,' +
          encodeURIComponent(
            '<style>body{--edge:#aaa;background:#112}' +
              css +
              '</style><div id="bar"><input id="search" value="Futura Ñ"></div><div class="previousBar"><input class="previousSearch" value="Книга"></div>',
          ),
      )
      const rect = await win.webContents.executeJavaScript(
        'Array.from(document.querySelectorAll("input")).map(x=>[x.getBoundingClientRect().width,x.getBoundingClientRect().height])',
      )
      if (rect.some((x) => x[0] < 50 || x[1] < 10))
        throw Error('Control oculto')
      await new Promise((resolve) => setTimeout(resolve, 300))
      return (await win.webContents.capturePage()).toPNG()
    }
    const a = await snap(before),
      b = await snap(fs.readFileSync('constellation.css', 'utf8'))
    console.log(
      'Escala',
      process.argv[2],
      a.length,
      b.length,
      'idénticas',
      a.equals(b),
    )
    app.exit(a.equals(b) ? 0 : 1)
  })
  .catch((e) => {
    console.error(e.message)
    app.exit(1)
  })
