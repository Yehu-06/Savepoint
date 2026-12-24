import { promises as fs } from 'node:fs'
import path from 'node:path'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
const exec = promisify(execFile)
export type Mode = 'steam' | 'epic' | 'gog' | 'local'
export interface Launch {
  mode: Mode
  code: string
}
export function config(mode: unknown, code: unknown): Launch {
  if (mode === 'local') return { mode, code: '' }
  if (
    typeof code === 'string' &&
    (((mode === 'steam' || mode === 'gog') && /^[1-9]\d{0,11}$/.test(code)) ||
      (mode === 'epic' &&
        /^[a-zA-Z0-9._-]{1,120}(?::[a-zA-Z0-9._-]{1,120}){0,2}$/.test(code)))
  )
    return { mode, code }
  throw Error('Revisa la plataforma y su identificador de juego.')
}
export function validFolder(dir: string) {
  return (
    dir !== path.win32.parse(dir).root &&
    /^[a-z]:\\/i.test(dir) &&
    !/[\\/]windows(?:[\\/]|$)/i.test(dir) &&
    !/^(program files( \(x86\))?|users|games|steamapps|common|steam|epic games|gog games|documents|downloads|desktop|programdata|bin)$/i.test(
      path.win32.basename(dir),
    )
  )
}
export function validGame(file: string) {
  const name = path.win32.basename(file)
  return (
    /^[a-z]:[\\/].+\.exe$/i.test(file) &&
    !/(?:launcher|updater|unins\d*|crashreport|anticheat|redist|prereq|helper|bootstrap|setup|installer|unitycrash|easyanti|battleye|start_protected_game|webview|diagnostic|overlay|service|_BE\.exe)/i.test(
      name,
    ) &&
    !/^(?:javaw?|node|pythonw?|ruby|bash|deno|steam|galaxyclient|goggalaxy|epicgames|cmd|powershell|pwsh|explorer|rundll32|wscript|cscript|mshta|reg|conhost|savepoint)\.exe$/i.test(
      name,
    ) &&
    !/[\\/]windows[\\/]/i.test(file)
  )
}
export async function play(
  input: Launch,
  exe: string | null,
  external: (uri: string) => Promise<void>,
) {
  const { mode, code } = config(input.mode, input.code)
  if (mode === 'steam') return external('steam://rungameid/' + code)
  if (mode === 'epic')
    return external(
      'com.epicgames.launcher://apps/' +
        encodeURIComponent(code) +
        '?action=launch&silent=true',
    )
  let file = exe,
    args: string[] = []
  if (mode === 'gog') {
    file = path.join(
      process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
      'GOG Galaxy',
      'GalaxyClient.exe',
    )
    args = ['/command=runGame', '/gameId=' + code]
  } else if (!file || !validGame(file))
    throw Error('Vincula primero el ejecutable real del juego.')
  if (!(await fs.stat(file).catch(() => null))?.isFile())
    throw Error(
      'No se encuentra el ejecutable. Revisa la vinculación o la instalación de GOG Galaxy.',
    )
  const proc = spawn(file, args, {
    cwd: path.dirname(file),
    detached: true,
    stdio: 'ignore',
    shell: false,
  })
  await new Promise<void>((ok, fail) => {
    proc.once('error', fail)
    proc.once('spawn', () => {
      proc.unref()
      ok()
    })
  })
  return proc.pid
}
async function small(file: string) {
  try {
    const info = await fs.stat(file)
    if (info.isFile() && info.size <= 2000000)
      return await fs.readFile(file, 'utf8')
  } catch {}
  return ''
}
async function registry(key: string, value: string) {
  try {
    const { stdout } = await exec(
      path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe'),
      ['query', key, '/v', value],
      { windowsHide: true, timeout: 3000 },
    )
    const dir = stdout.match(/REG_SZ\s+([a-z]:[\\/][^\r\n]+)/i)?.[1]?.trim()
    return dir ? path.normalize(dir) : undefined
  } catch {
    return undefined
  }
}
const local = (dir: string) => /^[a-z]:\\/i.test(dir) && !dir.includes('..')
export async function installations() {
  const roots = new Map<string, string>()
  const steam = await registry('HKCU\\Software\\Valve\\Steam', 'SteamPath')
  const base = path.normalize(
    steam ||
      path.join(
        process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
        'Steam',
      ),
  )
  if (local(base)) {
    const libs = await small(path.join(base, 'steamapps', 'libraryfolders.vdf'))
    const folders = new Set([
      base,
      ...Array.from(libs.matchAll(/"path"\s+"([^"]+)"/g), (m) =>
        path.normalize(m[1] || ''),
      ),
    ])
    for (const dir of folders) {
      if (!local(dir)) continue
      const apps = path.join(dir, 'steamapps')
      for (const name of await fs.readdir(apps).catch(() => [])) {
        const id = /^appmanifest_(\d+)\.acf$/i.exec(name)?.[1]
        if (!id) continue
        const content = await small(path.join(apps, name))
        const folder = content.match(/"installdir"\s+"([^"]+)"/i)?.[1]
        const flags = Number(content.match(/"StateFlags"\s+"(\d+)"/)?.[1] || 0)
        if (
          flags & 4 &&
          folder &&
          !folder.includes('..') &&
          !/[\\/:]/.test(folder)
        )
          roots.set('steam:' + id, path.join(apps, 'common', folder))
      }
    }
  }
  const manifests = path.join(
    process.env.ProgramData || 'C:\\ProgramData',
    'Epic',
    'EpicGamesLauncher',
    'Data',
    'Manifests',
  )
  for (const file of await fs.readdir(manifests).catch(() => [])) {
    if (!file.endsWith('.item')) continue
    try {
      const entry = JSON.parse(await small(path.join(manifests, file)))
      if (
        !entry.bIsIncompleteInstall &&
        typeof entry.InstallLocation === 'string' &&
        local(entry.InstallLocation)
      ) {
        roots.set('epic:' + entry.AppName, entry.InstallLocation)
        roots.set(
          'epic:' +
            entry.CatalogNamespace +
            ':' +
            entry.CatalogItemId +
            ':' +
            entry.AppName,
          entry.InstallLocation,
        )
      }
    } catch {}
  }
  return roots
}
export async function gogFolder(code: string) {
  config('gog', code)
  return registry(
    'HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\\' + code,
    'path',
  )
}

export const adapters: Record<Mode, string> = {
  local: 'Ejecutable local',
  steam: 'Steam',
  epic: 'Epic Games',
  gog: 'GOG Galaxy',
}
export function platform(g: {
  launch?: Launch
  info: { appid?: string | number; tienda?: string; steamImported?: boolean }
}): Launch {
  if (g.launch?.mode) return g.launch
  if (
    g.info.appid &&
    (g.info.steamImported || g.info.tienda?.toLowerCase() === 'steam')
  )
    return { mode: 'steam', code: String(g.info.appid) }
  return { mode: 'local', code: '' }
}
export function status(
  mode: Mode,
  exe: boolean,
  folder: boolean,
  manifest: boolean,
  previous: boolean,
) {
  if (exe || (!previous && mode !== 'local' && manifest && folder))
    return 'installed'
  if (folder || previous) return 'review'
  return mode === 'local' ? 'setup' : 'missing'
}

export function unambiguous(file: string, confirmed: boolean) {
  return (
    validGame(file) &&
    (confirmed ||
      !/^(game|client|main|start|play|app|win64)\.exe$/i.test(
        path.win32.basename(file),
      ))
  )
}
export async function inspectBatch<T extends { id: number }>(
  items: T[],
  inspect: (item: T) => Promise<void>,
  closed: () => boolean,
) {
  let cursor = 0
  const worker = async () => {
    while (!closed() && cursor < items.length) await inspect(items[cursor++]!)
  }
  await Promise.all(Array.from({ length: Math.min(6, items.length) }, worker))
}
export function lookupCache<T>(
  read: (key: string) => Promise<T>,
  lifetime = 30000,
  now = Date.now,
) {
  const index = new Map<string, { time: number; pending: Promise<T> }>()
  return (key: string) => {
    const previous = index.get(key)
    if (previous && now() - previous.time < lifetime) return previous.pending
    const pending = read(key).catch((e) => {
      index.delete(key)
      throw e
    })
    if (index.size >= 2048) index.delete(index.keys().next().value!)
    index.set(key, { time: now(), pending })
    return pending
  }
}
export async function containsGame(dir: string) {
  const folders = [dir]
  for (let i = 0; i < folders.length && i < 32; i++) {
    const current = folders[i]!
    const files = await fs
      .readdir(current, { withFileTypes: true })
      .catch(() => [])
    for (const entry of files) {
      if (entry.isSymbolicLink()) continue
      const file = path.join(current, entry.name)
      if (entry.isFile() && validGame(file)) return true
      if (entry.isDirectory() && folders.length < 32) folders.push(file)
    }
  }
  return false
}
