const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  { spawn } = require('node:child_process')
const root = path.resolve(__dirname, '..')
if (!process.versions.electron) {
  const linked = process.argv.includes('--linked')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-metric-'))
  const db = require('../store.cjs')(path.join(dir, 'biblioteca.sqlite'))
  for (let i = 1; i <= 30; i++)
    db.actions.game({ titulo: 'Juego ' + i, info: {}, nombre: 'Partida' })
  db.actions.prefs({ mute: true, offline: true, skipIntro: true, tray: true })
  if (linked) db.link(1, require('electron'))
  db.close()
  const child = spawn(
    require('electron'),
    [__filename, '--user-data-dir=' + dir],
    {
      cwd: root,
      windowsHide: true,
      stdio: 'inherit',
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: undefined,
        SP_CYCLE: process.argv.includes('--cycle') ? '1' : '',
        SP_TIME: String(Date.now()),
        SP_PROFILE: dir,
        SP_LINKED: linked ? '1' : '',
      },
    },
  )
  child.on('exit', (code) => (process.exitCode = code ?? 1))
} else {
  const { app } = require('electron')
  const dir = process.env.SP_PROFILE
  if (!dir || !dir.startsWith(path.join(os.tmpdir(), 'sp-metric-')))
    throw Error('Falta el perfil aislado')
  app.setPath('userData', dir)
  app.setAppPath(root)
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const fail = (e) => {
    console.error(e)
    app.exit(1)
  }
  setTimeout(() => fail(Error('Timeout')), 75000).unref()
  app.on('browser-window-created', (_, win) => {
    const cycle = process.env.SP_CYCLE === '1'
    if (cycle) {
      win.setOpacity(0)
      win.setSkipTaskbar(true)
    }
    win.show = () => {
      if (cycle) win.showInactive()
    }
    win.focus = () => {}
    win.webContents.once('did-finish-load', async () => {
      try {
        const w = win.webContents
        const ready = await w.executeJavaScript(
          'ready.then(()=>data.games.length)',
        )
        if (ready !== 30) throw Error('Biblioteca inesperada')
        const startup = Date.now() - Number(process.env.SP_TIME)
        if (cycle) {
          await wait(1800)
          if (await w.executeJavaScript('document.hidden'))
            throw Error('No se mostró la ventana')
          win.hide()
          await wait(2700)
        } else await wait(4500)
        const game = await w.executeJavaScript(
          "call('state').then(s=>s.sessions.some(x=>x.fin===null))",
        )
        if (game !== !!process.env.SP_LINKED)
          throw Error('Detección inesperada: ' + game)
        const samples = []
        for (let i = 0; i < 6; i++) {
          const list = app.getAppMetrics()
          if (i === 1) {
            const ids = list.map((x) => x.pid).join(',')
            const query = `$ids=@(${ids});$helper=Get-CimInstance Win32_Process -Filter 'ParentProcessId=${process.pid}' | Where-Object {$_.Name -in 'powershell.exe','ProcessWatch.exe' -and $_.CommandLine -notmatch 'Get-CimInstance'}; $mem=Get-CimInstance Win32_PerfFormattedData_PerfProc_Process; $gpu=Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -ErrorAction SilentlyContinue; [pscustomobject]@{helperCPUSeconds=($helper | ForEach-Object {(Get-Process -Id $_.ProcessId).CPU} |Measure-Object -Sum).Sum;privateWS=($mem | Where-Object {$_.IDProcess -in $ids}|Measure-Object WorkingSetPrivate -Sum).Sum/1MB;helper=($mem|Where-Object {$_.IDProcess -in $helper.ProcessId}|Measure-Object WorkingSetPrivate -Sum).Sum/1MB;engines=$gpu.Count;gpu=($gpu|Where-Object {[int]($_.Name.Split('_')[1]) -in $ids}|Measure-Object UtilizationPercentage -Sum).Sum}|ConvertTo-Json -Compress`
            spawn(
              'powershell.exe',
              ['-NoProfile', '-NonInteractive', '-Command', query],
              { windowsHide: true, stdio: 'inherit' },
            )
          }
          samples.push({
            t: Date.now(),
            cpu: new Map(list.map((x) => [x.pid, x.cpu.cumulativeCPUUsage])),
            ws: list.reduce((s, x) => s + x.memory.workingSetSize, 0) / 1024,
            private: list.reduce((s, x) => s + x.memory.privateBytes, 0) / 1024,
          })
          if (i < 5) await wait(4000)
        }
        const avg = (k) =>
          Number(
            (samples.reduce((s, x) => s + x[k], 0) / samples.length).toFixed(2),
          )
        // A utility or GPU process may exit. Its previous CPU time must not be subtracted.
        const last = new Map(samples[0].cpu)
        let seconds = 0
        for (const sample of samples.slice(1))
          for (const [pid, total] of sample.cpu) {
            seconds += Math.max(0, total - (last.get(pid) ?? 0))
            last.set(pid, total)
          }
        const cpu =
          (seconds * 1e5) / (samples.at(-1).t - samples[0].t) / os.cpus().length
        console.log(
          JSON.stringify({
            version: process.versions.electron,
            game,
            hidden: await w.executeJavaScript('document.hidden'),
            engine: await w.executeJavaScript('typeof Exhibit'),
            startup,
            ws: avg('ws'),
            private: avg('private'),
            cpu,
            animations: await w.executeJavaScript(
              'document.getAnimations().filter(a=>a.playState==="running").length',
            ),
          }),
        )
        if (cycle) {
          win.showInactive()
          await wait(800)
          if (
            !(await w.executeJavaScript(
              "!document.hidden && !document.body.classList.contains('suspended') && Boolean(active())===" +
                game,
            ))
          )
            throw Error('No se reanudó la interfaz')
          console.log('Reanudación verificada')
        }
        app.quit()
      } catch (e) {
        fail(e)
      }
    })
  })
  require('../main.cjs')
}
