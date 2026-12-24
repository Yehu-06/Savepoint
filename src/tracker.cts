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
  launchPath(id: number): number | undefined
  lastAdventure(id: number): number | undefined
  start(id: number, auto: boolean): void
  end(id: number): void
}
export function steamTargets(
  rows: Iterable<{
    id: number
    code: string
    installed: boolean
    ignored?: boolean
  }>,
) {
  const targets = new Map<string, number>()
  const ambiguous = new Set<string>()
  for (const row of rows) {
    if (
      !row.installed ||
      row.ignored ||
      !/^[1-9]\d{0,9}$/.test(row.code) ||
      Number(row.code) > 4294967295
    )
      continue
    if (targets.has(row.code)) ambiguous.add(row.code)
    targets.set(row.code, row.id)
  }
  for (const code of ambiguous) targets.delete(code)
  return targets
}

export function tracker(
  db: SessionStore,
  changed: (ended?: number) => void,
  enabled = () => true,
) {
  const ignored = new Set<number>()
  let candidate: number | undefined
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
      candidate = undefined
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
    const [id] = ids
    if (!enabled() || ids.size !== 1 || id === undefined || ignored.has(id)) {
      candidate = undefined
      return
    }
    const game = running.find((g) => g.id === id)
    // An external Steam flag needs confirmation. A known executable is sufficient.
    if (!game && candidate !== id) {
      candidate = id
      return
    }
    const adventure = game
      ? (game.elegida ?? db.lastAdventure(id) ?? game.aventura)
      : db.launchPath(id)
    candidate = undefined
    if (adventure) {
      db.start(adventure, true)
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
      candidate = undefined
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
  steamIds: string[] = [],
) {
  if (!links.length && !roots.length && !steamIds.length) return undefined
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
      ...steamIds.map((code) => '#' + code),
      ...roots.map((root) => '@' + root),
    ]
      .map((name) => Buffer.from(name).toString('base64'))
      .join('\n') + '\n',
  )
  return stop
}
