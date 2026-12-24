import path from 'node:path'
import { promises as fs } from 'node:fs'

type Entry = { id: string; name: string }
type Catalog = {
  appid: string
  items: Entry[]
  at: number
  depots?: Record<string, string>
  mappedAt?: number
}
type Local = { depots: string[]; explicit: string[]; disabled: string[] }
function id(value: unknown): value is string | number {
  return (
    (typeof value === 'string' || typeof value === 'number') &&
    /^[1-9]\d{0,9}$/.test(String(value)) &&
    Number(value) <= 4294967295
  )
}
function obj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}
export function catalog(appid: string, value: unknown): Entry[] | undefined {
  if (
    !id(appid) ||
    !obj(value) ||
    value.status !== 1 ||
    String(value.appid) !== appid ||
    !Array.isArray(value.dlc) ||
    value.dlc.length > 10000
  )
    return
  const result = new Map<string, Entry>()
  for (const item of value.dlc) {
    if (
      !obj(item) ||
      !id(item.id) ||
      String(item.id) === appid ||
      typeof item.name !== 'string' ||
      !item.name.trim()
    )
      return
    const code = String(item.id)
    result.set(code, { id: code, name: item.name.trim().slice(0, 240) })
  }
  return [...result.values()]
}
export function mapping(appid: string, value: unknown) {
  if (
    !id(appid) ||
    !obj(value) ||
    value.status !== 'success' ||
    !obj(value.data)
  )
    return
  const app = value.data[appid]
  if (!obj(app) || String(app.appid) !== appid || !obj(app.depots)) return
  const map: Record<string, string> = {}
  for (const [code, row] of Object.entries(app.depots)) {
    if (
      id(code) &&
      obj(row) &&
      id(row.dlcappid) &&
      String(row.dlcappid) !== appid
    )
      map[code] = String(row.dlcappid)
  }
  return map
}
// Only inspect completed depots in AppState. Staged and shared depots are not evidence.
export function manifest(appid: string, text: string): Local | undefined {
  if (!id(appid) || text.length > 2000000) return
  const tokens =
    text.replace(/^\uFEFF/, '').match(/"(?:\\.|[^"\\])*"|[{}]|\S+/g) || []
  let i = 0
  function key() {
    const token = tokens[i++]
    if (!token?.startsWith('"') || !token.endsWith('"')) throw Error()
    return token.slice(1, -1)
  }
  function block(depth: number): Record<string, unknown> {
    if (depth > 12 || tokens[i++] !== '{') throw Error()
    const row: Record<string, unknown> = Object.create(null)
    while (tokens[i] !== '}') {
      const k = key().toLowerCase()
      if (Object.hasOwn(row, k)) throw Error()
      row[k] = tokens[i] === '{' ? block(depth + 1) : key()
    }
    i++
    return row
  }
  try {
    if (key().toLowerCase() !== 'appstate') return
    const root = block(0)
    if (
      i !== tokens.length ||
      root.appid !== appid ||
      !(Number(root.stateflags) & 4) ||
      !obj(root.installeddepots)
    )
      return
    const depots: string[] = [],
      explicit: string[] = []
    for (const [code, row] of Object.entries(root.installeddepots)) {
      if (
        !id(code) ||
        !obj(row) ||
        typeof row.manifest !== 'string' ||
        !/^[1-9]\d*$/.test(row.manifest)
      )
        continue
      depots.push(code)
      if (id(row.dlcappid) && row.dlcappid !== appid)
        explicit.push(String(row.dlcappid))
    }
    const cfg = obj(root.userconfig) ? root.userconfig.disableddlc : null
    const disabled =
      typeof cfg === 'string' ? cfg.split(/[,\s;]+/).filter(id) : []
    return { depots, explicit, disabled }
  } catch {
    return
  }
}
export async function local(appid: string, folder?: string) {
  if (
    !folder ||
    !id(appid) ||
    path.basename(path.dirname(folder)).toLowerCase() !== 'common'
  )
    return
  const file = path.join(
    path.dirname(path.dirname(folder)),
    'appmanifest_' + appid + '.acf',
  )
  try {
    if (
      !(await fs.stat(folder)).isDirectory() ||
      (await fs.stat(file)).size > 2000000
    )
      return
    return manifest(appid, await fs.readFile(file, 'utf8'))
  } catch {
    return
  }
}
async function request(url: string, signal: AbortSignal) {
  try {
    const r = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
      redirect: 'error',
    })
    if (!r.ok || !r.body) {
      await r.body?.cancel()
      return
    }
    const reader = r.body.getReader(),
      parts: Uint8Array[] = []
    let size = 0
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      size += chunk.value.length
      if (size > 6000000) {
        await reader.cancel()
        return
      }
      parts.push(chunk.value)
    }
    return JSON.parse(Buffer.concat(parts).toString()) as unknown
  } catch {
    return
  }
}
export async function refresh(
  appid: string,
  installed: boolean,
  signal: AbortSignal,
  old?: Catalog,
): Promise<Catalog | undefined> {
  if (!id(appid) || signal.aborted) return
  const saved = old?.appid === appid ? old : undefined
  const now = Date.now()
  const items =
    saved && now - saved.at < 86400000
      ? saved.items
      : await request(
          'https://store.steampowered.com/api/dlcforapp/?appid=' +
            appid +
            '&cc=ES&l=spanish',
          signal,
        ).then((x) => catalog(appid, x))
  let depots = saved?.depots,
    mappedAt = saved?.mappedAt
  if (
    installed &&
    (items || saved?.items)?.length &&
    (!mappedAt || now - mappedAt > 604800000) &&
    !signal.aborted
  ) {
    const data = mapping(
      appid,
      await request('https://api.steamcmd.net/v1/info/' + appid, signal),
    )
    if (data) {
      depots = data
      mappedAt = now
    }
  }
  if (!items && !saved) return
  return {
    appid,
    items: items ?? saved!.items,
    at: items === saved?.items || !items ? saved!.at : now,
    depots,
    mappedAt,
  }
}
export function combine(
  cache: Catalog | undefined,
  local: Local | undefined,
  owned: Set<string>,
  marked: Set<string>,
) {
  const explicit = new Set(local?.explicit)
  const installed = new Set(
    local?.depots.map((code) => cache?.depots?.[code]).filter(id),
  )
  const disabled = new Set(local?.disabled)
  const rows = new Map(cache?.items.map((item) => [item.id, item]))
  const available = new Set(rows.keys())
  for (const code of [...explicit, ...installed, ...disabled, ...marked])
    if (id(code) && !rows.has(code))
      rows.set(code, { id: code, name: 'DLC · Steam ' + code })
  return [...rows.values()]
    .map((item) => ({
      ...item,
      available: available.has(item.id),
      listed: owned.has(item.id),
      marked: marked.has(item.id),
      status: disabled.has(item.id)
        ? 'disabled'
        : explicit.has(item.id) || installed.has(item.id)
          ? 'installed'
          : 'unknown',
    }))
    .sort(
      (a, b) =>
        Number(b.status === 'installed') - Number(a.status === 'installed') ||
        Number(b.listed || b.marked) - Number(a.listed || a.marked) ||
        a.name.localeCompare(b.name, 'es', { numeric: true }),
    )
}
