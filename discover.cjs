const { affinity, shortlist } = require('./affinity.cjs')
const { safeImage } = require('./catalog.cjs')

const seed = [
  367520, 1145360, 1030300, 413150, 1245620, 1091500, 1086940, 230410, 646570,
  504230, 105600, 753640, 220, 620, 881100, 588650, 1593500, 2161700, 632470,
  268910, 1057090, 292030, 242760, 1966720, 400, 814380, 108600, 570, 960090,
  2231380, 440, 812140, 2050650, 427520, 1794680, 219150, 391540, 1062520,
  1174180, 557340, 205100, 1092790, 1203620, 1623730, 1172470, 275850, 1426210,
  892970, 526870, 2073850, 264710, 289070, 2358720, 311690, 480490, 294100,
  1817070, 1284210, 2379780, 1282100, 1240440, 252490, 1599020, 1151640, 221100,
  976730, 990080, 1172620, 322330, 1054490, 1817230,
]
const hour = 3600000
function storage({ db, run, one, all, unpack }) {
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
    profile: () =>
      unpack(
        all(
          `SELECT j.id,j.titulo,j.info,COALESCE(SUM(s.fin-s.inicio),0) ms,MAX(s.inicio) last FROM juegos j LEFT JOIN aventuras a ON a.juego=j.id LEFT JOIN sesiones s ON s.aventura=a.id GROUP BY j.id`,
        ),
      ),
  }
}
const validId = (n) => Number.isSafeInteger(n) && n > 0
function providers({ client, secret, request = fetch } = {}) {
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
      'https://store.steampowered.com/api/featuredcategories?cc=ES&l=spanish',
    )
    return ['specials', 'top_sellers', 'new_releases']
      .flatMap((k) => f[k]?.items || [])
      .filter((r) => r.type === 0 && validId(r.id))
      .map((r) => r.id)
  }
  async function priceBatch(ids) {
    if (!ids.length || ids.length > 12 || !ids.every(validId)) return {}
    const reply = await json(
      'https://store.steampowered.com/api/appdetails?appids=' +
        ids.join(',') +
        '&cc=ES&filters=price_overview',
    )
    return Object.fromEntries(
      ids.map((id) => [id, priceValue(id, reply[id]?.data?.price_overview)]),
    )
  }
  function priceValue(id, p) {
    if (p?.currency !== 'EUR' || !Number.isSafeInteger(p.final) || p.final < 0)
      return
    return {
      name: 'Steam',
      price: p.final,
      original: p.initial,
      cut: p.discount_percent,
      at: Date.now(),
      drm: 'Steam',
      url: 'https://store.steampowered.com/app/' + id + '/',
    }
  }
  async function game(id) {
    const r = await json(
      'https://store.steampowered.com/api/appdetails?appids=' +
        id +
        '&cc=ES&l=spanish',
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
        : p?.currency === 'EUR' && Number.isInteger(p.final)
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

    times: client && secret && times,
    close() {
      stopped = true
      controller.abort()
    },
  }
}
function discovery(store, api, art) {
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
    const ranked = affinity(rows, store.profile(), signals, focus)
    return {
      focusName: cache.get(focus)?.name,
      rows: ranked.map((r) => ({
        ...r,
        offers: r.offers
          .filter(
            (d) =>
              d.name === 'Steam' &&
              Date.now() - r.checked < hour &&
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
    const ranked = shortlist(seed, profile, signals, focus)
    const owned = new Set(profile.map((g) => Number(g.info.appid)))
    const stale = rowsOnDisk.filter((r) => Date.now() - r.checked >= hour)
    const wishes = stale.filter((r) => r.signal === 'wish').map((r) => r.id)
    queue = [
      ...new Set([
        ...wishes,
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
      const offers = await api.priceBatch(known).catch(() => ({}))
      if (closed) return {}
      const values = {}
      for (const id of known) {
        const row = cache.get(id),
          offer = offers[id]
        if (!row || !offer) continue
        const fresh = { ...row, checked: offer.at, offers: [offer] }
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
module.exports = { providers, storage, discovery }
