import { createHash } from 'node:crypto'

export type PublicText = { name: string; description: string }
type Pair = { code: string; group: string; name: string; trophy: number }
export type PSCache = {
  key: string
  at: number
  set?: number
  platform?: string
  pairs: Pair[]
}
type Request = (url: string) => Promise<unknown>
function object(x: unknown): x is Record<string, unknown> {
  return x !== null && typeof x === 'object' && !Array.isArray(x)
}
function clean(x: unknown) {
  return typeof x === 'string' ? x.replace(/[™®©]/g, '').trim() : ''
}
function norm(x: unknown) {
  return clean(x)
    .replace(/\u0085/g, '…')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐–—]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/[.!]$/, '')
}
function signature(n: unknown, d: unknown, platinum = false) {
  const name = norm(n)
  let description = norm(d)
  if (
    !name ||
    !description ||
    description === '???' ||
    description === 'hidden trophy'
  )
    return ''
  // A platinum is relevant only when Steam itself has an explicit all-achievements counterpart.
  if (
    platinum &&
    !/^(?:unlock(?:ed)?|obtain(?:ed)?|earn(?:ed)?) all trophies$/.test(
      description,
    )
  )
    return ''
  if (
    platinum ||
    /^(?:unlock(?:ed)?|obtain(?:ed)?|earn(?:ed)?) all achievements$/.test(
      description,
    )
  )
    description = ':all:'
  return JSON.stringify([name, description])
}
function unique<T>(index: Map<string, T | null>, key: string, item: T) {
  if (key) index.set(key, index.has(key) ? null : item)
}
const api = 'https://api.psray.net/trophies'
const platforms = ['PSPC', 'PS5', 'PS4', 'PS3', 'PSVITA']
function candidate(input: unknown, query: string, total: number) {
  if (!object(input) || !Array.isArray(input.data))
    throw Error('PSRay: búsqueda incompleta')
  const candidates = []
  for (const item of input.data) {
    if (
      !object(item) ||
      typeof item.id !== 'number' ||
      !Number.isSafeInteger(item.id) ||
      item.id <= 0 ||
      !Array.isArray(item.platform) ||
      !object(item.defined_trophies) ||
      typeof item.np_communication_id !== 'string' ||
      !/^NPWR\d+_\d+$/.test(item.np_communication_id)
    )
      continue
    if (![item.name, item.localized_name].some((n) => norm(n) === norm(query)))
      continue
    const platform = platforms.find(
      (p) => Array.isArray(item.platform) && item.platform.includes(p),
    )
    if (!platform) continue
    const counts = item.defined_trophies
    let size = 0
    for (const tier of ['bronze', 'silver', 'gold', 'platinum']) {
      const count = counts[tier]
      if (
        typeof count !== 'number' ||
        !Number.isSafeInteger(count) ||
        count < 0
      ) {
        size = 0
        break
      }
      size += count
    }
    if (size)
      candidates.push({
        id: item.id,
        np: item.np_communication_id,
        platform,
        size,
        distance: Math.min(Math.abs(size - total), Math.abs(size - total - 1)),
      })
  }
  return candidates.sort(
    (a, b) =>
      a.distance - b.distance ||
      platforms.indexOf(a.platform) - platforms.indexOf(b.platform) ||
      a.id - b.id,
  )[0]
}
export async function playstation(
  title: string,
  texts: Map<string, PublicText>,
  request: Request,
  prior?: PSCache,
): Promise<PSCache> {
  const game = clean(title)
  const key = createHash('sha256')
    .update(
      JSON.stringify([
        game,
        [...texts].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      ]),
    )
    .digest('hex')
  const at = Date.now()
  if (
    prior?.key === key &&
    prior.at <= at &&
    at - prior.at < (prior.pairs.length ? 30 : 7) * 86400000
  )
    return prior
  const empty = { key, at, pairs: [] }
  const steam = new Map<string, string | null>()
  for (const [code, t] of texts)
    unique(steam, signature(t.name, t.description), code)
  if (!game || game.length > 160 || steam.size < 3) return empty
  const lookup = async (q: string) =>
    candidate(
      await request(api + '?q=' + encodeURIComponent(q) + '&lang=en'),
      q,
      texts.size,
    )
  let selected = await lookup(game)
  let query = game
  if (!selected) {
    // Never strip a sequel number or subtitle. Require near-identical lists for a remaster.
    query = game.replace(/\s+[-–—:]\s*remastered$/i, '')
    if (query !== game) selected = await lookup(query)
  }
  if (!selected) return empty
  const result = await request(api + '/' + selected.id + '?lang=en')
  if (!object(result) || !object(result.data))
    throw Error('PSRay: ficha incompleta')
  const {
    trophy_set: set,
    groups,
    display_language: language,
    available_languages: languages,
  } = result.data
  if (
    !object(set) ||
    set.id !== selected.id ||
    set.np_communication_id !== selected.np ||
    !Array.isArray(set.platform) ||
    !set.platform.includes(selected.platform) ||
    !Array.isArray(groups)
  )
    throw Error('PSRay: identidad incorrecta')
  if (typeof language !== 'string' || !/^en(-|$)/i.test(language)) return empty
  if (
    norm(set.name) !== norm(query) &&
    !(
      Array.isArray(languages) &&
      languages.some(
        (l) =>
          object(l) &&
          l.source === 'official' &&
          l.language_code === language &&
          norm(l.name) === norm(query),
      )
    )
  )
    return empty
  const ps = new Map<string, Omit<Pair, 'code'> | null>()
  const ids = new Set<number>(),
    groupIds = new Set<string>()
  for (const g of groups) {
    if (
      !object(g) ||
      !Array.isArray(g.trophies) ||
      typeof g.psn_group_id !== 'string' ||
      !/^(default|\d+)$/.test(g.psn_group_id) ||
      groupIds.has(g.psn_group_id)
    )
      throw Error('PSRay: grupo inválido')
    const group = g.psn_group_id
    groupIds.add(group)
    const name =
      group === 'default' ? '' : clean(g.localized_name || g.name).slice(0, 120)
    for (const t of g.trophies) {
      if (
        !object(t) ||
        t.np_communication_id !== selected.np ||
        t.psn_group_id !== group ||
        typeof t.psn_trophy_id !== 'number' ||
        !Number.isSafeInteger(t.psn_trophy_id) ||
        ids.has(t.psn_trophy_id)
      )
        throw Error('PSRay: trofeo inválido')
      ids.add(t.psn_trophy_id)
      unique(
        ps,
        signature(
          t.localized_name || t.name,
          t.localized_detail || t.detail,
          t.type === 'platinum',
        ),
        { group, name, trophy: t.psn_trophy_id },
      )
    }
  }
  if (!groupIds.has('default') || ids.size !== selected.size)
    throw Error('PSRay: catálogo incompleto')
  const pairs: Pair[] = []
  for (const [sig, code] of steam) {
    const found = ps.get(sig)
    if (code && found) pairs.push({ code, ...found })
  }
  const minimum =
    game === query
      ? Math.min(texts.size, ids.size) * 0.5
      : Math.max(texts.size, ids.size) * 0.95
  if (pairs.length < Math.max(3, minimum)) return empty
  return { key, at, set: selected.id, platform: selected.platform, pairs }
}
