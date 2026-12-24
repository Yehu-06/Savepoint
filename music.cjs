// Solo metadatos efímeros. Las muestras se transmiten desde Deezer bajo petición.
function clean(value) {
  return String(value ?? '')
    .trim()
    .slice(0, 200)
}
function normal(value) {
  return clean(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f™®’']/g, '')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim()
    .toLowerCase()
}
function rank(album, q) {
  const title = normal(album.title),
    game = normal(q)
  const soundtrack =
    /soundtrack|original score|original game music|\bost\b|music from|volume alpha/.test(
      title,
    )
  const cover =
    /fanmade|tribute|cover|karaoke|remix|lofi|8 bit|metal version|lullaby|piano/.test(
      title,
    )
  return (
    (title.startsWith(game) ? 45 : title.includes(game) ? 22 : 0) +
    (soundtrack ? 33 : 0) +
    Math.min(18, album.count) -
    (cover ? 55 : 0) -
    Math.min(title.length / 8, 15)
  )
}
function musicService(request = fetch) {
  const cache = new Map()
  async function get(path) {
    const old = cache.get(path)
    if (old?.until > Date.now()) return old.value
    const response = await request('https://api.deezer.com/' + path, {
      redirect: 'error',
      signal: AbortSignal.timeout(8500),
    })
    if (!response.ok) throw Error('Servicio de música no disponible')
    const json = await response.json()
    if (json.error) throw Error('Deezer no ha devuelto datos')
    if (cache.size >= 45) cache.delete(cache.keys().next().value)
    cache.set(path, { until: Date.now() + 240000, value: json })
    return json
  }
  function valid(id) {
    if (!Number.isSafeInteger(id) || id < 1)
      throw Error('Identificador no válido')
    return id
  }
  function cover(url) {
    try {
      const u = new URL(url)
      return u.origin === 'https://cdn-images.dzcdn.net' &&
        u.pathname.startsWith('/images/cover/')
        ? u.href
        : ''
    } catch {
      return ''
    }
  }
  async function search(term) {
    const q = clean(term).replace(/[™®]/g, '').slice(0, 100).trim()
    if (q.length < 1) return []
    const replies = await Promise.allSettled(
      [...new Set([q, q + ' soundtrack'])].map((s) =>
        get('search/album?q=' + encodeURIComponent(s) + '&limit=18'),
      ),
    )
    if (replies.every((x) => x.status === 'rejected'))
      throw Error(
        'No se pudo consultar Deezer. Revisa la conexión e inténtalo de nuevo.',
      )
    const albums = new Map()
    for (const a of replies.flatMap((x) => x.value?.data || [])) {
      if (!a.title || !Number.isSafeInteger(a.id)) continue
      const item = {
        id: a.id,
        title: clean(a.title),
        artist: clean(a.artist?.name),
        count: Number(a.nb_tracks) || 0,
        cover: cover(a.cover_medium),
      }
      albums.set(item.id, item)
    }
    return [...albums.values()]
      .sort((a, b) => rank(b, q) - rank(a, q))
      .slice(0, 24)
  }
  async function tracks(id) {
    const songs = []
    for (let index = 0; index < 1000; index += 100) {
      const result = await get(
        'album/' + valid(id) + '/tracks?limit=100&index=' + index,
      )
      for (const t of result.data || []) {
        if (!Number.isSafeInteger(t.id)) continue
        songs.push({
          id: t.id,
          title: clean(t.title),
          artist: clean(t.artist?.name),
          duration: t.duration,
          popularity: Number(t.rank) || 0,
          available: !!t.preview,
        })
      }
      if (!result.next || !result.data?.length || songs.length >= result.total)
        break
    }
    return songs
  }
  async function sample(id, range, signal) {
    const track = await get('track/' + valid(id))
    if (!track.preview) return new Response(null, { status: 404 })
    const url = new URL(track.preview)
    if (
      url.protocol !== 'https:' ||
      !url.hostname.endsWith('.dzcdn.net') ||
      !url.hostname.includes('preview') ||
      url.port
    )
      throw Error('Origen de audio desconocido')
    const headers = {}
    if (/^bytes=\d+-\d*$/.test(range)) headers.Range = range
    const response = await request(url, {
      headers,
      signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
      redirect: 'error',
      cache: 'no-store',
    })
    if (
      !response.ok ||
      !response.headers.get('content-type')?.startsWith('audio/')
    )
      return new Response(null, { status: 404 })
    const output = {
      'Cache-Control': 'no-store',
      'Content-Type': 'audio/mpeg',
      'Accept-Ranges': 'bytes',
    }
    for (const key of ['content-length', 'content-range'])
      if (response.headers.has(key)) output[key] = response.headers.get(key)
    return new Response(response.body, {
      status: response.status,
      headers: output,
    })
  }
  // Selecciones editoriales para juegos con varias ediciones o álbumes de radio.
  const signature = new Map([
    ['cyberpunk 2077', 1144909952],
    ['diablo iv', 3337002451],
    ['diablo 4', 3337002451],
    ['persona 3 reload', 2669657822],
    ['baldurs gate 3', 2435633395],
    ['minecraft', 3765726752],
    ['hollow knight', 3495446561],
    ['red dead redemption 2', 688442482],
    ['red dead redemption ii', 688442482],
    ['red dead redemption', 2023251507],
    ['elden ring', 1892294737],
    ['skyrim', 3627500332],
    ['the elder scrolls v skyrim', 3627500332],
    ['stardew valley', 132826014],
    ['the witcher 3 wild hunt', 448311842],
    ['grand theft auto v', 2023238017],
    ['grand theft auto v legacy', 2023238017],
    ['grand theft auto v enhanced', 2023238017],
    ['the last of us', 67770820],
    ['the last of us part i', 67770820],
    ['dark souls iii', 3069125331],
    ['dark souls 3', 3069125331],
    ['hades', 1078756182],
    ['hades ii', 3649264232],
    ['undertale', 413934252],
  ])
  async function theme(title, exclude = []) {
    const q = normal(title).replace(
      / (?:ultimate edition|deluxe edition|game of the year edition)$/,
      '',
    )
    if (!q) return null
    const id = signature.get(
      q.replace(/ (?:special|ultimate|standard|definitive) edition$/, ''),
    )
    if (id && !exclude.includes(id)) {
      const t = await get('track/' + id).catch(() => null)
      if (t?.id === id && t.preview && t.album)
        return {
          id,
          title: clean(t.title),
          artist: clean(t.artist?.name),
          available: true,
          duration: t.duration,
          album: {
            id: t.album.id,
            title: clean(t.album.title),
            cover: cover(t.album.cover_medium),
          },
        }
    }

    const avoid =
      /\b(?:tribute|covers?|karaoke|remix|lo fi|lofi|lullaby|piano version|fanmade|8 bit|metal version|instrumental version)\b/
    const albums = (
      await search(
        clean(title).replace(
          /\s+(ultimate edition|deluxe edition|game of the year edition)$/i,
          '',
        ),
      )
    )
      .filter((a) => {
        const name = normal(a.title)
        if (
          avoid.test(name) ||
          avoid.test(normal(a.artist)) ||
          /\b(?:soundtrack type|type beat|inspired by|unofficial|fan made|reimagined|no copyright|arrangements?)\b/.test(
            name + ' ' + normal(a.artist),
          )
        )
          return false
        const base = name
          .replace(
            /^(?:original |official )?(?:video game |game )?(?:soundtrack|score) (?:from |of |for )?/,
            '',
          )
          .replace(/^(?:the music of|music from|music of|songs from) /, '')
          .split(
            / (?:original|official|sound ?track|ost|music from|game soundtrack|volume|vol)\b/,
          )[0]
        return (
          (base === q ||
            base === q + ' the game' ||
            base === q + ' game' ||
            base === q + ' video game' ||
            base === q + ' the original' ||
            base === q + ' original motion picture') &&
          /sound ?track|\bost\b|original score|original game music|music from|volume alpha/.test(
            name,
          )
        )
      })
      .slice(0, 5)
    const results = await Promise.allSettled(
      albums.map(async (album) =>
        (await tracks(album.id))
          .filter(
            (t) =>
              !exclude.includes(t.id) &&
              t.available &&
              !avoid.test(normal(t.title)),
          )
          .map((t) => ({ ...t, album })),
      ),
    )
    const weight = (t) =>
      t.popularity +
      (/\b(main theme|title theme|opening theme|main menu)\b/.test(
        normal(t.title),
      ) || normal(t.title) === q
        ? 10000000
        : 0)
    return (
      results
        .flatMap((r) => r.value || [])
        .sort((a, b) => weight(b) - weight(a))[0] || null
    )
  }
  return { search, tracks, sample, theme }
}
module.exports = { musicService, rank }
