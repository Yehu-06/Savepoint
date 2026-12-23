const { spawn } = require('node:child_process')
const path = require('node:path')
const { createInterface } = require('node:readline')
function tracker(db, changed) {
  let ignored = new Set(),
    misses = 0
  function sample(paths) {
    const links = db.links()
    const present = new Set(paths.map((p) => p.toLowerCase()))
    const running = links.filter((g) => present.has(g.exe.toLowerCase()))
    ignored = new Set(
      [...ignored].filter((id) => running.some((g) => g.id === id)),
    )
    const active = db.active()
    if (active) {
      if (!active.auto) return
      if (running.some((g) => g.id === db.target(active.aventura)?.id))
        misses = 0
      else if (++misses >= 2) {
        db.end(active.aventura)
        misses = 0
        changed()
      }
      return
    }
    const game = running.find((g) => !ignored.has(g.id))
    if (game) {
      const { sessions, paths } = db.snapshot()
      const last = sessions.find((s) =>
        paths.some((a) => a.id === s.aventura && a.juego === game.id),
      )
      db.start(game.elegida || last?.aventura || game.aventura, true)
      misses = 0
      changed()
    }
  }
  return {
    sample,
    ignore(id) {
      const a = db.snapshot().paths.find((a) => a.id === id)
      if (a) ignored.add(a.juego)
    },
  }
}
// Monitor de solo lectura. Los nombres se pasan como datos, nunca como código.
function monitor(links, receive, failed) {
  if (!links.length) return
  const script = `
 $names = $env:SAVEPOINT_NAMES | ConvertFrom-Json
 [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
 while (Get-Process -Id $env:SAVEPOINT_PID -ErrorAction SilentlyContinue) {
   $paths = @(Get-Process | Where-Object { $names -contains $_.ProcessName } | ForEach-Object { if ($_.Path) { $_.Path } })
   [Console]::WriteLine((ConvertTo-Json -Compress -InputObject $paths))
   Start-Sleep -Seconds 5
 }`
  const proc = spawn(
    path.join(
      process.env.SystemRoot,
      'System32/WindowsPowerShell/v1.0/powershell.exe',
    ),
    ['-NoProfile', '-NonInteractive', '-Command', script],
    {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
      env: {
        ...process.env,
        SAVEPOINT_PID: String(process.pid),
        SAVEPOINT_NAMES: JSON.stringify(
          links.map((g) => path.basename(g.exe, '.exe')),
        ),
      },
    },
  )
  let stopped = false
  const lines = createInterface({ input: proc.stdout })
  lines.on('line', (line) => {
    if (!stopped)
      try {
        receive(JSON.parse(line))
      } catch {
        failed()
      }
  })
  proc.on('error', failed)
  proc.on('exit', () => {
    if (!stopped) failed()
  })
  return () => {
    stopped = true
    lines.close()
    proc.kill()
  }
}
module.exports = { tracker, monitor }
