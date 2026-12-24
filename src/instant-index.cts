import { readFile, writeFile, rename, stat } from 'node:fs/promises'
import { productURL } from './instant.cjs'
const origin = 'https://www.instant-gaming.com'
const week = 7 * 86400000
function key(title: string) {
  return title
    .replace(/[™®’']/g, '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
export function lookupIndex(urls: Iterable<string>) {
  const entries = new Map<string, Set<string>>()
  for (const url of urls) {
    const m =
      /^https:\/\/www\.instant-gaming\.com\/es\/[1-9]\d{0,7}-comprar-([a-z0-9-]{1,250})-pc(?:-mac)?(?:-juego)?-(?:steam|gog-com|rockstar|epic-games|ubisoft-connect|ea-app|origin|battle-net)(?:-(?:europe|global|worldwide|spain|europe-us-canada))?\/$/.exec(
        url,
      )
    if (!m?.[1]) continue
    const name = key(m[1])
    const values = entries.get(name) || new Set<string>()
    values.add(productURL(url))
    entries.set(name, values)
  }
  function matches(title: string) {
    const choices = new Set<string>()
    // Some localized slugs substitute a hyphen for an apostrophe or ampersand.
    for (const variant of new Set([
      title,
      title.replace(/[’']/g, '-'),
      title.replace(/&/g, ' and '),
      title.replace(/[’']/g, '-').replace(/&/g, ' and '),
    ])) {
      const term = key(variant)
      if (!term) continue
      for (const url of entries.get(term) || []) choices.add(url)
    }
    return [...choices]
  }
  return {
    size: entries.size,
    urls: () => Array.from(entries.values()).flatMap((s) => Array.from(s)),
    candidates(title: string) {
      return matches(title)
        .sort(
          (a, b) => Number(b.includes('-steam')) - Number(a.includes('-steam')),
        )
        .slice(0, 4)
    },
    find(title: string) {
      const candidates = matches(title)
      return candidates.length === 1 ? candidates[0] : undefined
    },
  }
}
async function sitemap(name: string, signal: AbortSignal, max: number) {
  const res = await fetch(origin + '/' + name, {
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  const reader = res.body?.getReader()
  if (!reader || !res.ok || !res.headers.get('content-type')?.includes('xml')) {
    await reader?.cancel()
    throw Error('Índice no disponible.')
  }
  let size = 0,
    tail = ''
  const urls: string[] = []
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > max) throw Error('Índice demasiado grande.')
      const xml = tail + Buffer.from(value).toString('utf8')
      for (const match of xml.matchAll(/<loc>([^<]{1,500})<\/loc>/g))
        if (match[1]) urls.push(match[1])
      const last = xml.lastIndexOf('</loc>')
      tail = xml.slice(Math.max(last < 0 ? 0 : last + 6, xml.length - 520))
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  if (!urls.length) throw Error('Índice vacío.')
  return urls
}
export function productIndex(file: string, paused: () => boolean) {
  let cache: ReturnType<typeof lookupIndex> | undefined,
    expires = 0,
    loading: Promise<void> | undefined
  const controller = new AbortController()
  async function refresh() {
    if (!cache)
      try {
        const info = await stat(file)
        if (info.size <= 10000000) {
          cache = lookupIndex((await readFile(file, 'utf8')).split('\n'))
          expires = info.mtimeMs + week
          if (!cache.size) cache = undefined
          else if (expires > Date.now()) return
        }
      } catch {}
    try {
      if (paused()) return
      const urls = await sitemap('sitemap_ig.xml', controller.signal, 250000)
      const files = new Set(
        urls
          .filter((u) => u.startsWith(origin + '/'))
          .map((u) => u.slice(origin.length + 1))
          .filter((n) => /^sitemap_ig_products_es(?:_\d+)?\.xml$/.test(n)),
      )
      if (!files.size || files.size > 8) throw Error()
      const products: string[] = []
      for (const name of files) {
        if (paused()) return
        products.push(
          ...(await sitemap(name, controller.signal, 20000000)).filter((x) =>
            x.includes('-pc-'),
          ),
        )
      }
      const index = lookupIndex(products)
      if (!index.size) throw Error()
      cache = index
      expires = Date.now() + week
      await writeFile(file + '.tmp', index.urls().join('\n'), 'utf8')
        .then(() => rename(file + '.tmp', file))
        .catch(() => {})
    } catch {
      expires = Date.now() + 900000
    }
  }
  return {
    async find(title: string) {
      if (Date.now() >= expires && !paused()) {
        loading ??= refresh().finally(() => {
          loading = undefined
        })
        await loading
      }
      if (!cache && !paused())
        throw Error(
          'El índice de Instant Gaming no está disponible. Se reintentará más tarde.',
        )
      return cache?.candidates(title) ?? []
    },
    close() {
      controller.abort()
    },
  }
}
