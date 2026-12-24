const { createRanker, shortlist } = require('./affinity.cjs')
const { safeImage } = require('./catalog.cjs')

const { seed } = require('./editorial.json')
const hour = 3600000
function storage({ db, run, one, all, unpack, removedIds = () => new Set() }) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS discovery(id INTEGER PRIMARY KEY, payload TEXT NOT NULL, signal TEXT)',
  )
  return {
    rows: () =>
      all('SELECT * FROM discovery').map((r) => ({
        ...JSON.parse(r.payload),
        signal: r.signal,
      })),
    put: (r) =>
      run(
        'INSERT INTO discovery(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload',
        r.id,
        JSON.stringify(r),
      ),
    mark: (id, s) =>
      run('UPDATE discovery SET signal=? WHERE id=?', s || null, id),
    profile: () => {
      const hidden = removedIds()
      return unpack(
        all(
          `WITH played AS (
           SELECT a.juego,s.id,s.inicio,max(0,s.fin-s.inicio) elapsed,
           CASE d.animo WHEN 'Genial' THEN 2 WHEN 'Bien' THEN 1 WHEN 'Normal' THEN 0
           WHEN 'Regular' THEN -1 WHEN 'Mal' THEN -2 END mood
           FROM sesiones s JOIN aventuras a ON a.id=s.aventura
           LEFT JOIN diario d ON d.sesion=s.id
           WHERE s.fin IS NOT NULL AND s.fin>=s.inicio
          ), activity AS (
           SELECT juego,sum(elapsed) ms,max(inicio) last,
           count(DISTINCT date(inicio/1000,'unixepoch','localtime')) playDays
           FROM played WHERE elapsed>=120000 OR mood IS NOT NULL GROUP BY juego
          ), reviews AS (
           SELECT juego,mood,row_number() OVER(PARTITION BY juego ORDER BY inicio DESC,id DESC) n
           FROM played WHERE mood IS NOT NULL
          ), feedback AS (
           SELECT juego,count(*) rated,sum(mood) points,sum(mood>0) enjoyed FROM reviews WHERE n<=8 GROUP BY juego
          )
          SELECT j.id,j.titulo,j.info,coalesce(a.ms,0) ms,a.last,coalesce(a.playDays,0) playDays,
          coalesce(f.rated,0) rated,coalesce(f.points,0) points,coalesce(f.enjoyed,0) enjoyed
          FROM juegos j LEFT JOIN activity a ON a.juego=j.id LEFT JOIN feedback f ON f.juego=j.id ORDER BY j.id`,
        ),
      ).filter((g) => !hidden.has(g.id))
    },
  }
}
const validId = (n) => Number.isSafeInteger(n) && n > 0
function market(code) {
  const currencies = { ES: 'EUR', FR: 'EUR', DE: 'EUR', GB: 'GBP', US: 'USD' }
  const region = Object.hasOwn(currencies, code) ? code : 'ES'
  return { region, currency: currencies[region] }
}
function providers({
  client,
  secret,
  request = fetch,
  region = () => 'ES',
} = {}) {
  const marketNow = () => market(region())
  let next = 0,
    token,
    until = 0,
    stopped = false
  const blocked = new Map(),
    controller = new AbortController()
  async function json(url, options = {}) {
    const host = new URL(url).hostname
    const at = Math.max(next, Date.now())
    next = at + 300
    await new Promise((resolve) => setTimeout(resolve, at - Date.now()))
    if (stopped || blocked.get(host) > Date.now()) throw Error('Pausa')
    const res = await request(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
    })
    if (res.status === 429)
      blocked.set(
        host,
        Date.now() +
          1000 * Math.max(60, Number(res.headers.get('retry-after')) || 60),
      )
    if (!res.ok) throw Error('Proveedor no disponible')
    let size = 0
    const chunks = []
    for await (const b of res.body) {
      if ((size += b.length) > 4000000) throw Error('Respuesta excesiva')
      chunks.push(b)
    }
    return JSON.parse(Buffer.concat(chunks).toString())
  }
  async function featured() {
    const f = await json(
      'https://store.steampowered.com/api/featuredcategories?cc=' +
        marketNow().region +
        '&l=spanish',
    )
    return ['specials', 'top_sellers', 'new_releases']
      .flatMap((k) => f[k]?.items || [])
      .filter((r) => r.type === 0 && validId(r.id))
      .map((r) => r.id)
  }
  async function priceBatch(ids) {
    if (!ids.length || ids.length > 12 || !ids.every(validId)) return {}
    const place = marketNow()
    const reply = await json(
      'https://store.steampowered.com/api/appdetails?appids=' +
        ids.join(',') +
        '&cc=' +
        place.region +
        '&filters=price_overview',
    )
    return Object.fromEntries(
      ids.map((id) => [
        id,
        priceValue(id, reply[id]?.data?.price_overview, place),
      ]),
    )
  }
  function priceValue(id, p, place) {
    if (
      p?.currency !== place.currency ||
      !Number.isSafeInteger(p.final) ||
      p.final < 0
    )
      return
    return {
      name: 'Steam',
      ...place,
      product: id,
      price: p.final,
      original: p.initial,
      cut: p.discount_percent,
      at: Date.now(),
      drm: 'Steam',
      url: 'https://store.steampowered.com/app/' + id + '/',
    }
  }
  async function game(id) {
    const place = marketNow()
    const r = await json(
      'https://store.steampowered.com/api/appdetails?appids=' +
        id +
        '&cc=' +
        place.region +
        '&l=spanish',
    )
    const g = r[id]?.data
    if (
      !g ||
      g.type !== 'game' ||
      g.steam_appid !== id ||
      g.release_date?.coming_soon ||
      !g.name
    )
      return
    const p = g.price_overview,
      price = g.is_free
        ? 0
        : p?.currency === place.currency && Number.isInteger(p.final)
          ? p.final
          : null
    const summary = await json(
      'https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/?appid=' +
        id +
        '&language=all&num_per_page=1',
    )
      .then((x) => x.response?.query_summary)
      .catch(() => null)
    const now = Date.now()
    return {
      id,
      name: g.name,
      year: +g.release_date?.date?.match(/\d{4}/)?.[0] || null,
      genres: g.genres?.map((x) => x.description) || [],
      tags:
        g.categories
          ?.filter((x) => [1, 2, 9, 24, 36, 37, 38, 39, 47, 49].includes(x.id))
          .map((x) => x.description) || [],
      studio: g.developers?.[0],
      publisher: g.publishers?.join(', '),
      description: g.short_description?.slice(0, 600),
      image: safeImage(g.header_image),
      reviews: summary?.total_reviews || 0,
      rating: summary?.total_reviews
        ? Math.round((summary.total_positive * 100) / summary.total_reviews)
        : null,
      checked: now,
      offers:
        price === null
          ? []
          : [
              {
                name: 'Steam',
                ...place,
                product: id,
                price,
                original: g.is_free ? 0 : p.initial,
                cut: g.is_free ? 0 : p.discount_percent,
                at: now,
                drm: 'Steam',
                url: 'https://store.steampowered.com/app/' + id + '/',
              },
            ],
    }
  }
  async function times(rows) {
    if (Date.now() > until) {
      const auth = await json('https://id.twitch.tv/oauth2/token', {
        method: 'POST',
        body: new URLSearchParams({
          client_id: client,
          client_secret: secret,
          grant_type: 'client_credentials',
        }),
      })
      token = auth.access_token
      until = Date.now() + (auth.expires_in - 60) * 1000
    }
    const post = (p, body) =>
      json('https://api.igdb.com/v4/' + p, {
        method: 'POST',
        headers: { 'Client-ID': client, Authorization: 'Bearer ' + token },
        body,
      })
    const map = await post(
      'external_games',
      'fields uid,game; where external_game_source = 1 & uid = (' +
        rows.map((r) => '"' + r.id + '"').join(',') +
        '); limit 100;',
    )
    const ids = map.map((m) => m.game).filter(validId)
    if (!ids.length) return
    const entries = await post(
      'game_time_to_beats',
      'fields game_id,hastily,count; where game_id = (' +
        ids.join(',') +
        '); limit 100;',
    )
    for (const r of rows) {
      const e = entries.find(
        (x) => x.game_id === map.find((y) => y.uid === String(r.id))?.game,
      )
      if (e?.hastily > 0 && e.count >= 3) r.hours = Math.ceil(e.hastily / 3600)
    }
  }
  return {
    featured,
    game,
    priceBatch,
    marketNow,

    times: client && secret && times,
    close() {
      stopped = true
      controller.abort()
    },
  }
}
function discovery(store, api, art) {
  const rank = createRanker()
  const rankSeed = createRanker()
  let queue = [],
    pending,
    featured = [],
    expires = 0,
    closed = false,
    warning = ''
  const tried = new Set()
  const cache = new Map(),
    drawing = new Map()
  function list(focus) {
    const rows = store.rows(),
      signals = Object.fromEntries(rows.map((r) => [r.id, r.signal]))
    cache.clear()
    for (const r of rows) cache.set(r.id, r)
    const ranked = rank(rows, store.profile(), signals, focus)
    return {
      focusName: cache.get(focus)?.name,
      rows: ranked.map((r) => ({
        ...r,
        offers: r.offers
          .filter(
            (d) =>
              d.name === 'Steam' &&
              (d.product == null || d.product === r.id) &&
              (!api.marketNow ||
                ((d.region || 'ES') === api.marketNow().region &&
                  (d.currency || 'EUR') === api.marketNow().currency)) &&
              Date.now() - (d.at ?? r.checked) < hour &&
              (!d.expiry || d.expiry > Date.now()),
          )
          .sort((a, b) => a.price - b.price)
          .map(({ url, ...d }) => d),
      })),
      warning,
      more:
        !expires || queue.some((id) => !tried.has(id)) || Date.now() > expires,

      times: !!api.times,
    }
  }
  async function load(focus) {
    warning = ''
    if (Date.now() > expires) {
      featured = await api.featured().catch(() => [])
      if (closed) return
      tried.clear()
      expires = Date.now() + hour
    }
    const rowsOnDisk = store.rows(),
      profile = store.profile()
    const signals = Object.fromEntries(rowsOnDisk.map((r) => [r.id, r.signal]))
    const ranked = shortlist(seed, profile, signals, focus, rankSeed)
    const owned = new Set(profile.map((g) => Number(g.info.appid)))
    const stale = rowsOnDisk.filter((r) => Date.now() - r.checked >= hour)
    const wishes = stale.filter((r) => r.signal === 'wish').map((r) => r.id)
    queue = [
      ...new Set([
        ...wishes,
        ...featured.filter((id) => !cache.has(id)).slice(0, 1),
        ...ranked.flatMap((id, i) =>
          i % 3 === 2 ? [id, featured[Math.floor(i / 3)]] : [id],
        ),
        ...featured,
        ...stale.map((r) => r.id),
      ]),
    ].filter(
      (id) =>
        id &&
        !owned.has(id) &&
        !tried.has(id) &&
        !['hide', 'played'].includes(signals[id]) &&
        !(Date.now() - cache.get(id)?.checked < hour),
    )
    const batch = queue.slice(0, 6)
    const ids = batch.slice()
    // Enrich a few imported Steam titles without sending the library or ratings.
    const extra = profile
      .filter((g) => !g.info.genero && !g.info.studio)
      .sort(
        (a, b) =>
          (Number(b.info.steamMinutes) || 0) -
          (Number(a.info.steamMinutes) || 0),
      )
      .map((g) => Number(g.info.appid))
      .filter(
        (id) =>
          validId(id) && !tried.has(id) && !cache.has(id) && !ids.includes(id),
      )
      .slice(0, 2)
    ids.push(...extra)
    const rows = []
    for (let i = 0; i < ids.length; i += 3) {
      if (closed) return
      const group = await Promise.all(
        ids.slice(i, i + 3).map(async (id) => {
          const old = cache.get(id)
          if (old && Date.now() - old.checked < hour) return old
          try {
            return await api.game(id)
          } catch {
            warning =
              'Hay fichas sin actualizar. Se conserva la última consulta.'
          }
        }),
      )
      rows.push(...group.filter(Boolean))
    }
    if (closed) return
    const fresh = rows.filter((r) => r !== cache.get(r.id))
    if (fresh.length) {
      if (api.times && !closed)
        await api.times(fresh).catch(() => {
          warning += ' IGDB no respondió. Comprueba tus credenciales.'
        })
      if (!closed) for (const r of fresh) store.put(r)
    }
    if (!warning || rows.length) for (const id of ids) tried.add(id)
  }
  return {
    list,
    async next(focus) {
      if (!pending) pending = load(focus).finally(() => (pending = null))
      await pending
      if (!closed) return list(focus)
    },
    mark(id, op) {
      if (!cache.has(id)) throw Error('Juego desconocido')
      store.mark(id, op)
    },
    async refreshOffers(ids) {
      const known = [...new Set(ids)].filter((id) => cache.has(id))
      if (!known.length || closed) return {}
      const place = api.marketNow?.()
      const offers = await api.priceBatch(known).catch(() => null)
      if (place && api.marketNow().region !== place.region) return {}
      if (closed) return {}
      const values = {}
      for (const id of known) {
        const row = cache.get(id),
          offer = offers?.[id]
        if (!row) continue
        const others = row.offers
          .filter(
            (d) =>
              d.name === 'Steam' &&
              (d.region || 'ES') !== (place?.region || 'ES') &&
              Date.now() - (d.at ?? row.checked) < hour,
          )
          .map((d) => ({ ...d, at: d.at ?? row.checked }))
        if (!offer) {
          const stale = {
            ...row,
            offers: offers ? others : row.offers,
            priceStatus: offers ? 'missing' : 'error',
            attempted: Date.now(),
          }
          cache.set(id, stale)
          store.put(stale)
          continue
        }
        const fresh = {
          ...row,
          priceStatus: offer.price === 0 ? 'free' : 'priced',
          checked: offer.at,
          offers: [offer, ...others],
        }
        cache.set(id, fresh)
        store.put(fresh)
        const { url, ...value } = offer
        values[id] = value
      }
      return values
    },
    lookup: (id) => cache.get(id),
    link(id, shop) {
      const r = cache.get(id)
      if (!r || !validId(id)) return
      if (shop === 'Instant Gaming')
        return (
          'https://www.instant-gaming.com/es/busquedas/?query=' +
          encodeURIComponent(r.name)
        )
      if (shop === 'Eneba')
        return (
          'https://www.eneba.com/es/store/all?text=' +
          encodeURIComponent(r.name)
        )
      if (shop === 'SteamDB') return 'https://steamdb.info/app/' + id + '/'
      if (shop === 'Steam')
        return 'https://store.steampowered.com/app/' + id + '/'
      return undefined
    },
    async art(id) {
      const r = cache.get(id)
      if (!r) return
      if (!drawing.has(id))
        drawing.set(
          id,
          art(r).finally(() => drawing.delete(id)),
        )
      return drawing.get(id)
    },
    close() {
      closed = true
      api.close()
    },
  }
}
module.exports = { market, providers, storage, discovery }
