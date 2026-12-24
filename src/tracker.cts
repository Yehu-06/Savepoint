import { spawn } from 'node:child_process'
import path from 'node:path'
import { createInterface } from 'node:readline'

export interface Link {
  id: number
  exe: string
  elegida: number | null
  aventura: number
}
export interface SessionStore {
  links(): Link[]
  active(): { aventura: number; auto: number; id?: number } | undefined
  target(id: number): { id: number } | undefined
  lastAdventure(id: number): number | undefined
  start(id: number, auto: boolean): void
  end(id: number): void
}
export function tracker(
  db: SessionStore,
  changed: (ended?: number) => void,
  enabled = () => true,
) {
  const ignored = new Set<number>()
  let misses = 0
  let pending: number | undefined
  function sample(paths: string[], runningIds: number[] = []) {
    const present = new Set(paths.map((p) => p.toLowerCase()))
    const running = present.size
      ? db.links().filter((g) => present.has(g.exe.toLowerCase()))
      : []
    const ids = new Set([...runningIds, ...running.map((g) => g.id)])
    for (const id of ignored) if (!ids.has(id)) ignored.delete(id)
    const active = db.active()
    if (!active?.auto) pending = undefined
    if (active) {
      if (!active.auto) return
      const target = db.target(active.aventura)
      if (target && ids.has(target.id)) {
        misses = 0
        pending = undefined
      } else if (target?.id === pending) return
      else if (++misses >= 2) {
        db.end(active.aventura)
        misses = 0
        changed(active.id)
      }
      return
    }
    if (!enabled()) return
    const game = running.find((g) => !ignored.has(g.id))
    if (game) {
      db.start(game.elegida ?? db.lastAdventure(game.id) ?? game.aventura, true)
      misses = 0
      changed()
    }
  }
  return {
    sample,
    launch(game: number, adventure: number) {
      if (db.active()) throw Error('Ya hay una sesión activa.')
      ignored.delete(game)
      db.start(adventure, true)
      pending = game
      misses = 0
      changed()
    },
    waiting: (id: number) => pending === id,
    reset() {
      pending = undefined
      misses = 0
    },
    ignore(id: number) {
      pending = undefined
      const game = db.target(id)
      if (game) ignored.add(game.id)
    },
  }
}

export function monitor(
  links: Pick<Link, 'exe'>[],
  receive: (paths: string[]) => void,
  failed: () => void,
  roots: string[] = [],
  steamId?: string,
) {
  if (!links.length && !roots.length && !steamId) return undefined
  const base = path
    .dirname(__dirname)
    .replace(/app\.asar$/i, 'app.asar.unpacked')
  const proc = spawn(path.join(base, 'ProcessWatch.exe'), [], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore'],
    env: {
      SystemRoot: process.env.SystemRoot,
      SAVEPOINT_PID: String(process.pid),
    },
  })
  const lines = createInterface({ input: proc.stdout })
  let stopped = false
  function stop() {
    if (stopped) return
    stopped = true
    lines.close()
    proc.kill()
  }
  function fail() {
    if (!stopped) {
      stop()
      failed()
    }
  }
  proc.once('error', fail)
  proc.once('exit', fail)
  proc.stdin.once('error', fail)
  lines.on('line', (line) => {
    if (!stopped)
      try {
        receive(
          line
            ? line
                .split(',')
                .map((p) => Buffer.from(p, 'base64').toString('utf8'))
            : [],
        )
      } catch {
        failed()
      }
  })
  proc.stdin.end(
    [
      ...new Set(links.map((g) => path.parse(g.exe).name)),
      ...(steamId ? ['#' + steamId] : []),
      ...roots.map((root) => '@' + root),
    ]
      .map((name) => Buffer.from(name).toString('base64'))
      .join('\n') + '\n',
  )
  return stop
}
