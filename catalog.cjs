// Solo los proveedores declarados aquí pueden proporcionar URLs al descargador.
const allowed = new Set([
  'upload.wikimedia.org',
  'store-images.s-microsoft.com',
  'shared.fastly.steamstatic.com',
  'store.akamai.steamstatic.com',
  'shared.akamai.steamstatic.com',
  'cdn.cloudflare.steamstatic.com',
  'cdn.akamai.steamstatic.com',
])
const { curated } = require('./editorial.json')
const { xbox } = require('./editorial.json')
const clean = (s) => String(s).replace(/[™®]/g, '').trim()
const norm = (s) =>
  clean(s)
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
function safeImage(url) {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' &&
      !u.port &&
      !u.username &&
      !u.password &&
      allowed.has(u.hostname)
      ? u.href
      : ''
  } catch {
    return ''
  }
}
function catalog(request = fetch, measure) {
  const entries = new Map(),
    searches = new Map(),
    thumbs = new Map()
  const steam = (id, name, tiny) => ({
    ref: 's' + id,
    name: clean(name),
    source: 'Steam',
    id,
    thumb: safeImage(tiny),
  })
  const featured = curated.map(([id, n]) => steam(id, n))
  function keep(map, key, value, limit) {
    map.set(key, value)
    if (map.size > limit) map.delete(map.keys().next().value)
    return value
  }
  function remember(rows) {
    return rows.map((row) => {
      keep(entries, row.ref, row, 400)
      return {
        ref: row.ref,
        kind: row.kind,
        name: row.name,
        source: row.source,
        year: row.year || '',
        appid: row.source === 'Steam' ? row.id : undefined,
      }
    })
  }
  const highlights = remember(featured)
  function lookup(ref) {
    const item = entries.get(ref) || featured.find((x) => x.ref === ref)
    if (!item) throw Error('Repite la búsqueda para actualizar el resultado.')
    return item
  }
  async function bytes(url, signal, limit, type) {
    const res = await request(url, {
      signal,
      redirect: 'error',
      headers: {
        'User-Agent': 'SavepointDesktop/0.3 (personal game library; Windows)',
      },
    })
    if (
      !res.ok ||
      !res.headers.get('content-type')?.includes(type) ||
      Number(res.headers.get('content-length')) > limit
    ) {
      await res.body?.cancel()
      throw Error('Respuesta no válida')
    }
    let size = 0
    const chunks = []
    for await (const b of res.body) {
      size += b.length
      if (size > limit) throw Error('Archivo demasiado grande')
      chunks.push(b)
    }
    return Buffer.concat(chunks)
  }
  async function json(url, signal) {
    return JSON.parse((await bytes(url, signal, 3000000, 'json')).toString())
  }
  async function storefront(q, signal) {
    const j = await json(
      'https://store.steampowered.com/api/storesearch/?' +
        new URLSearchParams({ term: q, l: 'spanish', cc: 'ES' }),
      signal,
    )
    return j.items
      .filter((x) => x.type === 'app' && Number.isSafeInteger(x.id) && x.name)
      .map((x) => ({ ...steam(x.id, x.name, x.tiny_image), kind: x.type }))
  }
  async function wiki(q, signal) {
    const j = await json(
      'https://en.wikipedia.org/w/api.php?' +
        new URLSearchParams({
          action: 'query',
          generator: 'search',
          gsrsearch: q + ' video game',
          gsrlimit: 12,
          prop: 'pageimages|description',
          pilicense: 'any',
          pithumbsize: 480,
          format: 'json',
          formatversion: 2,
        }),
      signal,
    )
    return (j.query?.pages || [])
      .filter(
        (p) =>
          Number.isSafeInteger(p.pageid) &&
          (/^(?:\d{4}|upcoming).*game\b/i.test(p.description) ||
            /\bgame\)$/i.test(p.title) ||
            (/ game$/i.test(p.description) &&
              !/(character|protagonist|series|fictional|expansion)/i.test(
                p.description,
              ))),
      )
      .sort((a, b) => a.index - b.index)
      .map((p) => ({
        ref: 'w' + p.pageid,
        name: p.title.replace(/ \((?:\d+ )?video game\)$/i, ''),
        source: 'Wikipedia',
        year: p.description?.match(/\d{4}/)?.[0],
        thumb: safeImage(p.thumbnail?.source),
      }))
  }
  let current
  async function search(query) {
    const q = String(query).trim().slice(0, 100)
    current?.abort()
    if (q.length < 2) return { items: highlights, offline: false }
    const key = q.toLowerCase()
    if (searches.has(key))
      return { items: remember(searches.get(key)), offline: false }
    current = new AbortController()
    const signal = AbortSignal.any([current.signal, AbortSignal.timeout(4200)])
    const results = await Promise.allSettled([
      storefront(q, signal),
      wiki(q, signal),
    ])
    const exact = norm(q)
    const extra = xbox
      .filter(([, n]) => exact && norm(n).includes(exact))
      .map(([id, name]) => ({ id, name, source: 'Xbox', ref: 'x' + id }))
    const rows = [
      ...extra,
      ...results.flatMap((r) => r.value || []),
      ...featured.filter((g) => exact && norm(g.name).includes(exact)),
    ]
    const score = (r) =>
      norm(r.name) === exact
        ? 0
        : /\b(?:DLC|OST|soundtrack|expansion pass|pase de expansión|banda sonora|music set|skin pack|persona set|artbook|demo|season pass|upgrade|costume|supporter pack)\b/i.test(
              r.name,
            )
          ? 5
          : norm(r.name).startsWith(exact)
            ? 1
            : norm(r.name).includes(exact)
              ? 2
              : 3
    const unique = new Map()
    for (const r of rows.sort((a, b) => score(a) - score(b)))
      if (!unique.has(r.ref)) unique.set(r.ref, r)
    const list = [...unique.values()]
    if (results.every((r) => r.status === 'fulfilled'))
      keep(searches, key, list, 50)
    return {
      items: remember(list),
      offline: results.every((r) => r.status === 'rejected'),
    }
  }
  async function xboxArt(item) {
    if (item.thumb) return
    const result = await json(
      'https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=' +
        item.id +
        '&market=ES&languages=es-es',
      AbortSignal.timeout(4200),
    )
    const images = result.Products[0].LocalizedProperties[0].Images
    const get = (kind) =>
      safeImage('https:' + images.find((i) => i.ImagePurpose === kind)?.Uri)
    item.thumb = get('Poster') || get('BoxArt')
    item.hero = get('SuperHeroArt')
  }
  async function image(...urls) {
    for (const url of urls) {
      const valid = safeImage(url)
      if (!valid) continue
      try {
        return await bytes(valid, AbortSignal.timeout(3600), 8000000, 'image/')
      } catch {}
    }
  }
  const asset = (id, name) =>
    'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' +
    id +
    '/' +
    name +
    '.jpg'
  async function thumbnail(ref) {
    if (thumbs.has(ref)) return thumbs.get(ref)
    const item = lookup(ref)
    if (item.source === 'Xbox') await xboxArt(item)
    const b = await image(
      item.thumb,
      ...(item.source === 'Steam'
        ? [asset(item.id, 'library_600x900'), asset(item.id, 'header')]
        : []),
    )
    if (b && b.length < 1500000) keep(thumbs, ref, b, 48)
    return b
  }
  async function details(ref) {
    const item = lookup(ref)
    const base = { name: item.name, source: item.source, ref, year: item.year }
    if (item.source === 'Xbox') await xboxArt(item)
    if (item.source !== 'Steam') {
      const [poster, hero] = await Promise.all([
        image(item.thumb),
        image(item.hero),
      ])
      return { ...base, poster, hero }
    }
    const id = Number(item.id)
    const extra = steamMeta(id)
    const [meta, poster, hero] = await Promise.all([
      extra,
      steamArt(id, false, extra),
      steamArt(id, true, extra),
    ])
    return {
      ...base,
      appid: id,
      poster,
      hero,
      genre: meta?.genres?.[0]?.description,
      styleTags: meta?.genres?.slice(0, 6).map((g) => g.description),
      year: meta?.release_date?.date?.match(/\d{4}/)?.[0],
      studio: meta?.developers?.[0],
      description: meta?.short_description?.slice(0, 500),
    }
  }
  const metadata = new Map()
  function steamMeta(id) {
    if (!metadata.has(id))
      metadata.set(
        id,
        json(
          'https://store.steampowered.com/api/appdetails?appids=' +
            id +
            '&l=spanish&cc=ES',
          AbortSignal.timeout(4200),
        )
          .then((r) =>
            r[id]?.success && Number(r[id].data?.steam_appid) === id
              ? r[id].data
              : null,
          )
          .catch(() => null)
          .finally(() => metadata.delete(id)),
      )
    return metadata.get(id)
  }
  const loading = new Map()
  async function steamArt(id, wide = false, detailsRequest) {
    if (!Number.isSafeInteger(id) || id < 1) return
    const key = (wide ? 'hero-' : 'cover-') + id
    async function download() {
      const seen = new Set()
      async function pick(...urls) {
        for (const url of urls) {
          const valid = safeImage(url)
          if (!valid || seen.has(valid)) continue
          const u = new URL(valid)
          if (
            !u.hostname.endsWith('.steamstatic.com') ||
            (![
              '/steam/apps/' + id + '/',
              '/store_item_assets/steam/apps/' + id + '/',
            ].some((path) => u.pathname.startsWith(path)) &&
              u.pathname !== '/images/storepagebackground/app/' + id)
          )
            continue
          seen.add(valid)
          const b = await image(valid)
          if (!b?.length) continue
          try {
            if (measure) {
              const { width: w, height: h } = measure(b)
              if (!(
                w >= 240 &&
                h >= 180 &&
                (wide ? w / h >= 1.35 && w >= 450 : h > w || w >= 450)
              ))
                continue
            }
            return b
          } catch {}
        }
      }
      const preferred = asset(id, wide ? 'library_hero' : 'library_600x900')
      const original = await pick(
        wide ? undefined : asset(id, 'library_600x900_2x'),
        preferred,
        preferred.replace('shared.fastly.', 'shared.akamai.'),
      )
      if (original) return original
      const meta = await (detailsRequest || steamMeta(id))
      return pick(
        ...(wide
          ? [meta?.screenshots?.[0]?.path_full, meta?.background_raw]
          : []),
        meta?.header_image,
        asset(id, 'header'),
      )
    }
    const cached = thumbs.get(key)
    if (cached && cached.until > Date.now()) return cached.bytes
    if (!loading.has(key))
      loading.set(
        key,
        download()
          .then((bytes) => {
            if (!bytes || bytes.length < 1500000)
              keep(
                thumbs,
                key,
                { bytes, until: Date.now() + (bytes ? 3600000 : 60000) },
                48,
              )
            return bytes
          })
          .finally(() => loading.delete(key)),
      )
    return loading.get(key)
  }
  return {
    search,
    details,
    thumbnail,
    steamArt,
    discoveryArt: (r) => image(r.image, asset(r.id, 'header')),
    register: (r) => remember([steam(r.id, r.name, r.image)]),
  }
}
module.exports = { catalog, safeImage }
