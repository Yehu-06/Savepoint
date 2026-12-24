import type { SafeStorage } from 'electron'
import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
} from 'node:fs'
import { join } from 'node:path'

export interface OwnedGame {
  id: number
  name: string
  minutes: number
}
interface LocalGame {
  id: number
  titulo: string
  info: { appid?: string | number; ref?: string; steamOwner?: string }
  steamid?: string
  linked?: string
}
interface Match {
  game: OwnedGame
  local?: number
  title: string
}
const normalize = (name: string) =>
  name
    .replace(/[™®]/g, '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
function group<T>(rows: T[], key: (x: T) => string) {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const k = key(row)
    if (!k) continue
    const bucket = groups.get(k) ?? []
    bucket.push(row)
    groups.set(k, bucket)
  }
  return groups
}
export function plan(
  owned: OwnedGame[],
  local: LocalGame[],
  owner: string,
  resolve?: (
    game: OwnedGame,
    rows: LocalGame[],
  ) => LocalGame | null | undefined,
) {
  const appid = (g: LocalGame) =>
    String(
      g.linked ||
        g.info.appid ||
        (/^s\d+$/.test(g.info.ref || '') ? g.info.ref?.slice(1) : ''),
    )
  const names = group(local, (x) => normalize(x.titulo))
  const ids = group(local, appid)
  const matches: Match[] = []
  const used = new Set<number>()
  for (const game of owned) {
    const title = game.name.trim()
    if (!title) continue
    const name = normalize(title)
    const byID = ids.get(String(game.id)) || []
    const exact = byID.filter((x) => x.steamid === owner)
    const sameName = names.get(name) || []
    const candidates = exact.length ? exact : byID
    if (candidates.length > 1) continue
    let row: LocalGame | undefined = candidates[0]
    if (!row && sameName.length) {
      const choice = resolve?.(game, sameName)
      if (choice === undefined) continue
      row = choice || undefined
    }
    if (row) {
      if (
        used.has(row.id) ||
        (row.steamid && row.steamid !== owner) ||
        (row.info.steamOwner && row.info.steamOwner !== owner) ||
        (appid(row) && appid(row) !== String(game.id))
      )
        continue
      used.add(row.id)
    }
    matches.push({
      game,
      local: row?.id,
      title: title.length > 100 ? title.slice(0, 83) + ' · ' + game.id : title,
    })
  }
  return matches.sort(
    (a, b) =>
      Number(!!b.local) - Number(!!a.local) || b.game.minutes - a.game.minutes,
  )
}

export function credentialFile(storage: SafeStorage, dir: string) {
  const file = join(dir, 'steam-session.bin')
  function forget() {
    if (existsSync(file)) unlinkSync(file)
  }
  return {
    forget,
    async save(steamid: string, key: string, valid: () => boolean) {
      const bytes = await storage.encryptStringAsync(
        JSON.stringify({ steamid, key }),
      )
      if (!valid()) return
      const tmp = file + '.' + process.pid + '.tmp'
      try {
        writeFileSync(tmp, bytes, { flag: 'wx' })
        renameSync(tmp, file)
      } finally {
        if (existsSync(tmp)) unlinkSync(tmp)
      }
    },
    async load(owner: string) {
      if (!owner || !existsSync(file)) return
      const { result } = await storage.decryptStringAsync(readFileSync(file))
      const value: unknown = JSON.parse(result)
      if (
        value &&
        typeof value === 'object' &&
        'steamid' in value &&
        value.steamid === owner &&
        'key' in value &&
        typeof value.key === 'string' &&
        /^[a-f0-9]{32}$/i.test(value.key)
      )
        return value.key
      return
    },
  }
}
