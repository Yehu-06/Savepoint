import { playstation, type PSCache, type PublicText } from './psray.cjs'
import { known } from './group-evidence.cjs'
export const kinds = [
  'Juego base',
  'DLC',
  'Expansión',
  'Actualización',
  'Evento',
  'Sin clasificar',
]
export function releaseGroups(appid: string, html = '') {
  const groups = new Map<string, string>()
  for (const [name, codes] of Object.entries(known[appid] || {}))
    for (const code of codes)
      groups.set(
        code,
        /^v?\d+(?:\.\d+)+$/i.test(name) ? 'Actualización ' + name : name,
      )
  for (const x of parseGroups(appid, html) || [])
    if (x.kind !== 'Sin clasificar') groups.set(x.code, x.label)
  return groups
}
function record(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x)
}

export const revision = 5
function json(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}
function validCode(x: unknown): x is string {
  return typeof x === 'string' && !!x.trim() && x.length <= 160
}
function title(x: unknown) {
  return typeof x === 'string' ? x.trim().slice(0, 120) : ''
}
function product(x: unknown) {
  return typeof x === 'number' &&
    Number.isSafeInteger(x) &&
    x > 0 &&
    x <= 4294967295
    ? x
    : null
}
function category(name: string, content: number | null, update = false) {
  if (/\bexpansion\b|\bexpansión\b/i.test(name)) return 'Expansión'
  if (content) return 'DLC'
  if (/^(base|base game|juego base)$/i.test(name)) return 'Juego base'
  if (/\b(event|evento|seasonal event)\b/i.test(name)) return 'Evento'
  if (/\bDLC\b/i.test(name)) return 'DLC'
  if (
    update ||
    /^(update|patch|version|actualización)\b|^v?\d+(\.\d+)+$/i.test(name)
  )
    return 'Actualización'
  return 'Sin clasificar'
}
function row(
  code: string,
  kind: string,
  name: string,
  content: number | null,
  source: string,
  version: string | null = null,
) {
  const detail = kind === 'Juego base' || name === kind ? '' : name || content
  return {
    code,
    kind,
    name,
    content,
    label: kind + (detail ? ' · ' + detail : ''),
    version: version || name.match(/\b[vV]?(\d+(?:\.\d+)+)\b/)?.[1] || null,
    source,
    confidence:
      kind === 'Sin clasificar'
        ? 'insuficiente'
        : source === 'Steam Hunters'
          ? 'comunitaria'
          : 'directa',
    revision,
  }
}
type Evidence = ReturnType<typeof row> & {
  psSet?: number
  psGroup?: string
  psTrophy?: number
}
function steamPayload(appid: string, html: string) {
  const script = html.match(
    /<script\b[^>]*\bid="valve-ssr-data"[^>]*>([\s\S]*?)<\/script>/i,
  )?.[1]
  if (!script) return json(html)
  const data = json(script)
  if (
    !record(data) ||
    !record(data.renderContext) ||
    typeof data.renderContext.queryData !== 'string'
  )
    return
  const query = json(data.renderContext.queryData)
  if (!record(query) || !Array.isArray(query.queries)) return
  for (const q of query.queries) {
    if (!record(q) || !record(q.state)) continue
    const x = q.state.data
    if (record(x) && String(x.appid) === appid && Array.isArray(x.groups))
      return x
  }
  return undefined
}
export function parseGroups(
  appid: string,
  html: string,
  texts?: Map<string, PublicText>,
) {
  return readGroups(appid, steamPayload(appid, html), texts)
}
function readGroups(
  appid: string,
  obj: unknown,
  texts?: Map<string, PublicText>,
) {
  if (!record(obj) || String(obj.appid) !== appid || !Array.isArray(obj.groups))
    return
  const rows = new Map<string, Evidence>()
  for (const g of obj.groups) {
    if (!record(g) || !Array.isArray(g.achievements)) return
    if (
      g.archived !== false ||
      g.ispublic !== true ||
      g.developeronly !== false
    )
      continue
    const name = title(g.name),
      content = product(g.dlcappid)
    if (content && String(content) === appid) return
    const kind =
      typeof g.kind === 'string' && kinds.includes(g.kind) && !content
        ? g.kind
        : category(name, content)
    for (const a of g.achievements) {
      if (!record(a) || !validCode(a.api_name)) return
      if (a.archived === true) continue
      const item = row(
        a.api_name,
        kind,
        name,
        content,
        'Steam',
        title(g.version),
      )
      if (rows.has(item.code)) return
      if (typeof a.name === 'string' && typeof a.description === 'string')
        texts?.set(item.code, { name: a.name, description: a.description })
      rows.set(item.code, item)
    }
  }
  return [...rows.values()]
}
// The endpoint lists selected content only. Omitted codes have no implied group.
export function supplemental(
  appid: string,
  data: unknown,
  catalog: Set<string>,
) {
  if (
    !record(data) ||
    !Array.isArray(data.groups) ||
    (data.appId !== undefined && String(data.appId) !== appid)
  )
    return
  const rows = new Map<string, Evidence>()
  if (!data.groups.length) return rows
  if (data.groupBy !== 'dlcandupdate' && data.groupBy !== 'dlc') return
  for (const group of data.groups) {
    if (!record(group) || !Array.isArray(group.achievementApiNames)) return
    if (
      group.archived === true ||
      group.isArchived === true ||
      group.isPublic === false
    )
      continue
    const content = product(group.dlcAppId)
    if ((group.dlcAppId != null && !content) || String(content) === appid)
      continue
    const name = title(group.dlcAppName) || title(group.name)
    if (
      !content &&
      (!name || data.groupBy !== 'dlcandupdate' || group.dlcAppName)
    )
      continue
    const kind = category(name, content, true)
    for (const code of group.achievementApiNames) {
      if (!validCode(code) || !catalog.has(code)) continue
      const previous = rows.get(code)
      const item = row(code, kind, name, content, 'Steam Hunters')
      rows.set(
        code,
        previous &&
          (previous.kind === 'Sin clasificar' ||
            previous.label !== item.label ||
            previous.content !== content)
          ? row(code, 'Sin clasificar', '', null, 'Steam Hunters')
          : item,
      )
    }
  }
  return rows
}
async function limited(page: Response) {
  const reader = page.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let bytes = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.length
    if (bytes > 5000000) {
      await reader.cancel()
      return ''
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString()
}

const limits = new WeakMap<AbortSignal, Map<string, number>>()
async function get(url: string, signal: AbortSignal, community = false) {
  const host = new URL(url).hostname
  const cooldown = limits.get(signal) ?? new Map<string, number>()
  limits.set(signal, cooldown)
  if (signal.aborted || (community && Date.now() < (cooldown.get(host) || 0)))
    return
  try {
    const page = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8500)]),
      redirect: 'error',
    })
    if (
      community &&
      (page.status === 429 || page.status === 403 || page.status >= 500)
    ) {
      const seconds = Number(page.headers.get('retry-after'))
      cooldown.set(
        host,
        Date.now() + 1000 * Math.max(300, Math.min(seconds || 0, 86400)),
      )
    }
    if (!page.ok || Number(page.headers.get('content-length')) > 5000000) {
      await page.body?.cancel()
      return
    }
    return await limited(page)
  } catch {
    return
  }
}

type Detail = {
  id: number
  at: number
  expansion: boolean
  parent: string
  attempted?: number
}
async function enrich(
  appid: string,
  matches: Map<string, Evidence>,
  signal: AbortSignal,
  prior: Detail[],
) {
  const ids = new Set(
    [...matches.values()].flatMap((m) => (m.content ? [m.content] : [])),
  )
  const details = new Map(
    prior.filter((d) => ids.has(d.id)).map((d) => [d.id, d]),
  )
  let budget = 2,
    remaining = false
  const last = (id: number) =>
    details.get(id)?.attempted ?? details.get(id)?.at ?? 0
  const rejected: string[] = []
  for (const id of [...ids].sort((a, b) => last(a) - last(b))) {
    const cached = details.get(id)
    if (
      cached?.parent &&
      Date.now() >= cached.at &&
      Date.now() - cached.at < 30 * 86400000
    )
      continue
    if (budget-- <= 0 || signal.aborted) {
      remaining = true
      break
    }
    const doc = json(
      (await get(
        'https://store.steampowered.com/api/appdetails?appids=' +
          id +
          '&cc=ES&l=english&filters=basic',
        signal,
      )) || '',
    )
    const result = record(doc) ? doc[id] : null
    const dlc = record(result) && result.success !== false ? result.data : null
    if (
      !record(dlc) ||
      dlc.steam_appid !== id ||
      dlc.type !== 'dlc' ||
      !record(dlc.fullgame) ||
      !product(Number(dlc.fullgame.appid))
    ) {
      remaining = true
      details.set(id, {
        ...(cached || { id, at: 0, expansion: false, parent: '' }),
        attempted: Date.now(),
      })
      continue
    }
    const description = [dlc.short_description, dlc.about_the_game]
      .filter((x) => typeof x === 'string')
      .join(' ')
      .replace(/<[^>]*>/g, ' ')
    const expansion =
      /\b(?:the expansion (?:packs|adds|includes|introduces)|(?:is|as) (?:a|an|the) (?:[\w-]+ ){0,4}expansion\b|expansion (?:pack )?for\b)/i.test(
        description,
      )
    details.set(id, {
      id,
      at: Date.now(),
      expansion,
      parent: String(dlc.fullgame.appid),
    })
  }
  for (const [code, item] of matches) {
    if (!item.content) continue
    const info = details.get(item.content)
    if (!info?.parent) {
      if (item.source === 'Steam Hunters') matches.delete(code)
      continue
    }
    if (info.parent !== appid) {
      rejected.push(code)
      matches.delete(code)
      continue
    }
    if (info.expansion && item.kind === 'DLC') {
      matches.set(code, {
        ...item,
        kind: 'Expansión',
        label: item.label.replace(/^DLC/, 'Expansión'),
        source: item.source + ' + Tienda Steam',
        confidence: item.confidence + ' · descripción del editor',
      })
    }
  }
  return { details: [...details.values()], remaining, rejected }
}
export async function inspect(
  appid: string,
  signal: AbortSignal,
  codes: string[] = [],
  prior: Detail[] = [],
  previous?: PSCache,
) {
  if (!/^[1-9]\d{0,9}$/.test(appid) || signal.aborted) return
  const catalog = new Set(codes.filter(validCode))
  const raw = json(
    (await get(
      'https://store.steampowered.com/api/appdetails?appids=' +
        appid +
        '&cc=ES&filters=basic,achievements,categories,release_date',
      signal,
    )) || '',
  )
  const entry = record(raw) ? raw[appid] : undefined
  const body =
    record(entry) && entry.success !== false && record(entry.data)
      ? entry.data
      : undefined
  if (body && (body.type !== 'game' || body.steam_appid !== Number(appid)))
    return
  if (signal.aborted) return
  const total = record(body?.achievements) ? body.achievements.total : null
  const count =
    typeof total === 'number' && Number.isSafeInteger(total) && total >= 0
      ? total
      : null
  const present =
    Array.isArray(body?.categories) &&
    body.categories.some((c) => record(c) && c.id === 22)
  const texts = new Map<string, PublicText>()
  const payload = steamPayload(
    appid,
    (await get(
      'https://steamcommunity.com/achievements/' + appid + '?l=english',
      signal,
    )) || '',
  )
  const steam = readGroups(appid, payload, texts)
  // A missing store total alone is also common on incomplete and unreleased pages.
  if (
    !catalog.size &&
    !present &&
    (count === 0 || body?.achievements === undefined) &&
    record(entry) &&
    entry.success === true &&
    body &&
    record(body.release_date) &&
    body.release_date.coming_soon === false &&
    Array.isArray(body.categories) &&
    body.categories.length > 0 &&
    body.categories.every((c) => record(c) && product(c.id) !== null) &&
    steam?.length === 0 &&
    record(payload) &&
    Array.isArray(payload.groups) &&
    payload.groups.length === 0 &&
    payload.schema_hash === 0 &&
    payload.schema_version === 0 &&
    !releaseGroups(appid).size &&
    !signal.aborted
  )
    return {
      count: 0,
      status: 'absent',
      groups: [],
      checked: true,
      absenceSource: 'Tienda Steam + esquema de la Comunidad Steam',
    }
  if (!body && !catalog.size && !steam?.length) return
  const active = catalog.size ? catalog : new Set(steam?.map((m) => m.code))
  const matches = new Map(
    steam
      ?.filter((m) => active.has(m.code) && m.kind !== 'Sin clasificar')
      .map((m) => [m.code, m]),
  )
  let retry = false
  if (active.size > matches.size && !signal.aborted) {
    const payload = json(
      (await get(
        'https://steamhunters.com/api/GetAchievementGroups/v1?appId=' + appid,
        signal,
        true,
      )) || '',
    )
    const extra = supplemental(appid, payload, active)
    retry = !extra || !steam?.length
    for (const [code, item] of extra || [])
      if (!matches.has(code)) matches.set(code, item)
  }
  let ps: PSCache | undefined
  if (
    active.size > matches.size &&
    !signal.aborted &&
    body?.name &&
    typeof body.name === 'string' &&
    steam?.length
  ) {
    for (const code of texts.keys()) if (!active.has(code)) texts.delete(code)
    try {
      ps = await playstation(
        body.name,
        texts,
        async (url) => json((await get(url, signal, true)) || ''),
        previous,
      )
      const guides = releaseGroups(appid)
      for (const pair of ps.pairs) {
        const { code, group, name } = pair
        if (matches.has(code) || guides.has(code) || !active.has(code)) continue
        const kind = group === 'default' ? 'Juego base' : category(name, null)
        if (kind === 'Sin clasificar' && !name) continue
        const item = row(
          code,
          kind,
          name,
          null,
          'PlayStation · PSRay (' + ps.platform + ')',
        )
        matches.set(code, {
          ...item,
          confidence: 'coincidencia de nombre y descripción',
          psSet: ps.set,
          psGroup: group,
          psTrophy: pair.trophy,
        })
      }
    } catch {
      retry = true
    }
  } else if (previous && active.size > matches.size) retry = true
  const details = await enrich(appid, matches, signal, prior)
  if (details.remaining) retry = true
  const evidence = matches.size ? [...matches.values()] : undefined
  return {
    count: catalog.size || steam?.length || count || null,
    status: present || count || active.size ? 'present' : 'pending',
    groups: evidence?.map((x) => [x.code, x.label]) || [],
    evidence,
    ...details,
    ...(ps ? { ps } : {}),
    checked:
      active.size > 0 &&
      !retry &&
      (!!catalog.size || !count || active.size >= count),
    retry,
  }
}
