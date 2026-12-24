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
// Compare complete title tokens. Track count only breaks ties within a category.
const adaptation =
  /\b(?:motion picture|film score|movie|netflix|television|tv series|tv show|anime series)\b/
const reinterpretation =
  /\b(?:tribute|covers?|karaoke|remix(?:es)?|lo fi|lofi|lullaby|piano version|fan ?made|8 bit|metal version|instrumental version|soundtrack type|type beat|inspired by|unofficial|reimagined|no copyright|arrangements?)\b/
function albumIdentity(album, query) {
  const title = normal(album.title)
  const game = normal(query).replace(
    / (?:ultimate edition|deluxe edition|game of the year edition)$/,
    '',
  )
  const soundtrack =
    /\b(?:sound ?track|ost|original score|original game music|music from|volume alpha)\b/.test(
      title,
    )
  const base = title
    .replace(
      /^(?:original |official )?(?:video game |game )?(?:sound ?track|score) (?:from |of |for )?/,
      '',
    )
    .replace(/^(?:the music of|music from|music of|songs from) /, '')
    .replace(
      / (?:the )?(?:(?:original|official) )?(?:(?:video )?game )?(?:sound ?track|ost|score|music from|game music|volume|vol)\b.*$/,
      '',
    )
  const exact =
    !!game &&
    [
      game,
      game + ' the game',
      game + ' game',
      game + ' video game',
      game + ' the original',
    ].includes(base)
  const related = !!game && (' ' + title + ' ').includes(' ' + game + ' ')
  const alternative =
    reinterpretation.test(title + ' ' + normal(album.artist)) ||
    adaptation.test(title)
  return { title, exact, related, soundtrack, alternative }
}
function rank(album, q) {
  const { title, exact, related, soundtrack, alternative } = albumIdentity(
    album,
    q,
  )
  const identity = exact ? 100 : related ? 35 : 0
  const tracks = Math.min(12, Math.max(0, Number(album.count) || 0))
  return (
    identity +
    ((related || exact) && soundtrack ? 25 : 0) +
    tracks -
    (alternative ? 95 : 0) -
    Math.min(title.length / 12, 8)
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
  // Selecciones editoriales para juegos con varias ediciones o álbumes de radio.
  const signature = new Map(require('./editorial.json').themeMetadata)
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

    const albums = (
      await search(
        clean(title).replace(
          /\s+(ultimate edition|deluxe edition|game of the year edition)$/i,
          '',
        ),
      )
    )
      .filter((album) => {
        const meta = albumIdentity(album, q)
        return meta.exact && meta.soundtrack && !meta.alternative
      })
      .slice(0, 5)
    const results = await Promise.allSettled(
      albums.map(async (album) =>
        (await tracks(album.id))
          .filter(
            (t) =>
              !exclude.includes(t.id) &&
              t.available &&
              !reinterpretation.test(normal(t.title)),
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
  return { search, tracks, theme }
}
module.exports = { musicService, rank }
