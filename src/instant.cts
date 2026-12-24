// Solo se leen metadatos de una ficha pública. Nunca se ejecuta HTML.
const origin = 'https://www.instant-gaming.com'
export function productURL(input: string) {
  const invalid = () =>
    new Error('Indica la URL de una ficha española de Instant Gaming.')
  let url: URL
  try {
    url = new URL(input)
  } catch {
    throw invalid()
  }
  if (
    url.origin !== origin ||
    url.username ||
    url.password ||
    !/^\/es\/[1-9]\d{0,7}-comprar-[a-z0-9-]{1,290}\/?$/.test(url.pathname)
  )
    throw invalid()
  return origin + url.pathname.replace(/\/?$/, '/')
}
const normalize = (value: string) =>
  value
    .replace(/&amp;|&#38;/gi, '&')
    .replace(/&#39;|&apos;|&#x27;|’/gi, "'")
    .replace(/[™®]/g, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
export function readPrice(html: string, title: string, url: string) {
  const metas = html.match(/<meta\s[^>]{1,2048}>/gi) || []
  function value(name: string) {
    const matches = metas.filter(
      (t) =>
        t.includes('itemprop="' + name + '"') ||
        t.includes('property="' + name + '"'),
    )
    if (matches.length !== 1) return ''
    return matches[0]?.match(/\bcontent="([^"]{1,512})"/)?.[1] || ''
  }
  const heading = normalize(value('og:title'))
  const game = heading.match(
    /^comprar (.+) - pc(?: & mac)? \((steam|gog\.com|rockstar|epic games|ubisoft connect|ea app|origin|battle\.net)\)(?: - (.+))?$/,
  )
  if (!game?.[1] || normalize(title) !== game[1] || value('url') !== url)
    throw Error(
      'La ficha no coincide con este título, edición o plataforma de PC.',
    )
  const store = game[2] || ''
  const slug = store.replace(/[. ]/g, '-')
  if (!url.includes('-' + slug + '/') && !url.includes('-' + slug + '-'))
    throw Error('La plataforma no coincide.')
  const drm =
    (
      {
        'gog.com': 'GOG.com',
        'ea app': 'EA App',
        'epic games': 'Epic Games',
        'ubisoft connect': 'Ubisoft Connect',
      } as Record<string, string>
    )[store] || store.charAt(0).toUpperCase() + store.slice(1)
  const region = game[3]
  if (
    region &&
    !/^(?:europe|españa|spain|europa|global|worldwide)(?: & (?:usa|canada|uk))*$/.test(
      region,
    )
  )
    throw Error('No se puede confirmar la región para España.')
  const availability = value('availability')
  const checked = Date.now()
  const area = region
    ? region
        .split(' & ')
        .map(
          (r) =>
            (
              ({
                europe: 'Europa',
                usa: 'EE. UU.',
                canada: 'Canadá',
                uk: 'Reino Unido',
                spain: 'España',
                worldwide: 'Global',
              }) as Record<string, string>
            )[r] || r,
        )
        .join(' · ')
    : 'sin región indicada'
  if (/^https?:\/\/schema\.org\/OutOfStock$/.test(availability))
    return { checked, area, drm, price: null }
  const raw = value('price')
  if (
    !/^https?:\/\/schema\.org\/InStock$/.test(availability) ||
    value('priceCurrency') !== 'EUR' ||
    !/^\d{1,5}(\.\d{1,2})?$/.test(raw) ||
    Number(raw) <= 0
  )
    throw Error(
      'No se ha podido confirmar el precio en euros y la disponibilidad.',
    )
  return { checked, area, drm, price: Math.round(Number(raw) * 100) }
}
export async function quote(input: string, title: string) {
  const url = productURL(input)
  const signal = AbortSignal.timeout(8500)
  const response = await fetch(url, {
    signal,
    redirect: 'error',
    credentials: 'omit',
    headers: { accept: 'text/html' },
  })
  const max = 2500000
  if (
    !response.ok ||
    !response.body ||
    !response.headers.get('content-type')?.startsWith('text/html') ||
    Number(response.headers.get('content-length')) > max
  ) {
    await response.body?.cancel()
    throw Error('Ficha no disponible.')
  }
  const reader = response.body.getReader()
  const chunks: Buffer[] = []
  let length = 0
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      length += chunk.value.byteLength
      if (length > max) throw Error('Ficha demasiado grande.')
      chunks.push(Buffer.from(chunk.value))
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return {
    url,
    ...readPrice(Buffer.concat(chunks).toString('utf8'), title, url),
  }
}
