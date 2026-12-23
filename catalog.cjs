// Solo los proveedores declarados aquí pueden proporcionar URLs al descargador.
const allowed = new Set([
  'upload.wikimedia.org',
  'store-images.s-microsoft.com',
  'shared.fastly.steamstatic.com',
  'shared.akamai.steamstatic.com',
  'cdn.cloudflare.steamstatic.com',
  'cdn.akamai.steamstatic.com',
])
const curated = [
  [1091500, 'Cyberpunk 2077'],
  [2161700, 'Persona 3 Reload'],
  [1086940, 'Baldur’s Gate 3'],
  [230410, 'Warframe'],
  [1245620, 'Elden Ring'],
  [367520, 'Hollow Knight'],
  [2358720, 'Black Myth: Wukong'],
  [413150, 'Stardew Valley'],
]
const xbox = [
  ['9NXP44L49SHJ', 'Minecraft'],
  ['9N7TFFRRZCC9', 'Genshin Impact'],
]
const clean = (s) => String(s).replace(/[™®]/g, '').trim()
const norm = (s) =>
  clean(s)
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u9fff]/g, '')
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
function catalog(request = fetch) {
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
    )
      throw Error('Respuesta no válida')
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
      .map((x) => steam(x.id, x.name, x.tiny_image))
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
      if (!unique.has(norm(r.name))) unique.set(norm(r.name), r)
    const list = [...unique.values()].slice(0, 16)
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
    const id = item.id
    const extra = json(
      'https://store.steampowered.com/api/appdetails?appids=' +
        id +
        '&l=spanish&cc=ES',
      AbortSignal.timeout(5000),
    )
      .then((r) => r[id]?.data)
      .catch(() => null)
    const [meta, poster, hero] = await Promise.all([
      extra,
      image(asset(id, 'library_600x900'), item.thumb, asset(id, 'header')),
      image(asset(id, 'library_hero')),
    ])
    return {
      ...base,
      appid: id,
      poster,
      hero:
        hero ||
        (await image(meta?.screenshots?.[0]?.path_full, meta?.background_raw)),
      genre: meta?.genres?.[0]?.description,
      styleTags: meta?.genres?.slice(0, 6).map((g) => g.description),
      year: meta?.release_date?.date?.match(/\d{4}/)?.[0],
      studio: meta?.developers?.[0],
      description: meta?.short_description?.slice(0, 500),
    }
  }
  const loading = new Map()
  async function steamArt(id, wide = false) {
    if (!Number.isSafeInteger(id) || id < 1) return
    const key = (wide ? 'hero-' : 'cover-') + id
    async function download() {
      if (!wide) return image(asset(id, 'library_600x900'), asset(id, 'header'))
      const hero = await image(asset(id, 'library_hero'))
      if (hero) return hero
      const meta = await json(
        'https://store.steampowered.com/api/appdetails?appids=' +
          id +
          '&l=spanish&cc=ES',
        AbortSignal.timeout(4200),
      )
        .then((r) => r[id]?.data)
        .catch(() => null)
      return image(
        meta?.screenshots?.[0]?.path_full,
        meta?.background_raw,
        meta?.header_image,
        asset(id, 'header'),
      )
    }
    if (thumbs.has(key)) return thumbs.get(key)
    if (!loading.has(key))
      loading.set(
        key,
        download()
          .then((bytes) => {
            if (bytes && bytes.length < 1500000) keep(thumbs, key, bytes, 48)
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
