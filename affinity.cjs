// Editorial descriptors are used for matching only. Steam supplies all store data.
const routes = [
  [
    'Metroidvania',
    'Aventura',
    [
      367520, 1030300, 1057090, 261570, 774361, 2114740, 1369630, 2365810,
      1701520,
    ],
  ],
  [
    'Plataformas de precisión',
    'Plataformas',
    [504230, 40800, 268910, 274190, 367520, 1030300, 1057090, 261570],
  ],
  [
    'Combate exigente',
    'Acción',
    [
      1245620, 814380, 374320, 570940, 335300, 1627720, 2358720, 678960,
      1446780, 582010, 1888160, 774361,
    ],
  ],
  [
    'Roguelite de acción',
    'Acción',
    [
      1145360, 1145350, 588650, 311690, 881100, 250900, 632360, 1794680,
      1942280, 2334730, 1282100,
    ],
  ],
  [
    'Construcción de mazos',
    'Estrategia',
    [646570, 2379780, 1092790, 1102190, 1385380, 998740, 1260590],
  ],
  [
    'Granjas y vida tranquila',
    'Simulación',
    [
      413150, 1062520, 1158160, 666140, 1084600, 1401590, 1245560, 599140,
      1658150, 972660,
    ],
  ],
  [
    'Supervivencia y construcción',
    'Supervivencia',
    [
      105600, 892970, 242760, 1326470, 264710, 848450, 108600, 252490, 322330,
      1203620, 1623730, 275850, 648800, 1604030,
    ],
  ],
  [
    'Automatización',
    'Simulación',
    [427520, 526870, 1366540, 983870, 457140, 784150, 1127400],
  ],
  [
    'Gestión de ciudades y colonias',
    'Estrategia',
    [
      294100, 255710, 949230, 457140, 323190, 1601580, 1363080, 1158310, 289070,
      8930, 813780,
    ],
  ],
  [
    'Rol con decisiones',
    'Rol',
    [
      1086940, 435150, 373420, 632470, 291650, 560130, 1184370, 22380, 292030,
      1091500, 1328670, 17450,
    ],
  ],
  [
    'Rol japonés',
    'Rol',
    [
      2161700, 1687950, 1113000, 2679460, 638970, 1235140, 1173770, 742120,
      1462040,
    ],
  ],
  [
    'Mundo abierto',
    'Aventura',
    [
      1091500, 1174180, 271590, 3240220, 292030, 489830, 377160, 22380, 1817070,
      1151640, 812140, 990080, 1245620, 275850, 1332010,
    ],
  ],
  [
    'Acción narrativa',
    'Acción',
    [
      1593500, 2322010, 1817070, 1817190, 2215430, 1151640, 2420110, 1659420,
      1888930, 203160, 391220, 750920, 1174180,
    ],
  ],
  [
    'Exploración y misterio',
    'Aventura',
    [
      753640, 264710, 210970, 653530, 813230, 553420, 1150690, 972660, 420530,
      383870, 501300,
    ],
  ],
  [
    'Puzles',
    'Puzles',
    [
      400, 620, 210970, 219890, 499180, 835960, 736260, 2008920, 653530, 813230,
      1426210,
    ],
  ],
  [
    'Terror',
    'Terror',
    [
      2050650, 883710, 952060, 418370, 1196590, 2124490, 1944430, 238320,
      282140, 739630, 1966720, 214490,
    ],
  ],
  [
    'Cooperativo',
    'Multijugador',
    [
      1426210, 1222700, 2001120, 728880, 548430, 553850, 1966720, 739630,
      1172620, 230410, 1086940, 632360, 1282100, 413150,
    ],
  ],
  [
    'Disparos competitivos',
    'Acción',
    [730, 1172470, 2073850, 1240440, 252490, 440, 359550, 578080, 2357570],
  ],
  [
    'Disparos en primera persona',
    'Acción',
    [
      220, 70, 782330, 379720, 1229490, 1237970, 976730, 412020, 480490, 205100,
      1091500, 548430,
    ],
  ],
  [
    'Conducción',
    'Carreras',
    [1551360, 1293830, 244210, 805550, 646910, 1222680, 690790, 211500, 227300],
  ],
  [
    'Deportes',
    'Deportes',
    [252950, 1665460, 2195250, 2669320, 3405690, 2878980, 2395210],
  ],
  [
    'Sigilo',
    'Acción',
    [205100, 403640, 1659040, 287700, 214490, 337000, 238010, 238320],
  ],
  [
    'Ritmo',
    'Ritmo',
    [1817230, 322170, 977950, 620980, 774171, 1286350, 960170],
  ],
]
const traits = new Map()
for (const [label, genre, ids] of routes) {
  for (const id of ids) {
    if (!traits.has(id))
      traits.set(id, { genres: new Set(), labels: new Set() })
    traits.get(id).genres.add(genre)
    traits.get(id).labels.add(label)
  }
}
function shortlist(seed, library, signals = {}, focus) {
  const entries = [...new Set([...seed, ...traits.keys()])].map((id) => ({
    id,
    name: 'sp' + id,
    genres: [...(traits.get(id)?.genres || [])],
  }))
  return affinity(entries, library, signals, focus)
    .filter((x) => !['hide', 'played'].includes(x.signal))
    .map((x) => x.id)
}
const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u9fff]/g, '')
const unique = (a) => [...new Set(a.map(norm).filter(Boolean))]
function features(g) {
  const words = g.name
    .toLowerCase()
    .replace(/[™®]/g, '')
    .split(/[:\s-]+/)
    .filter(Boolean)
  const series = words
    .filter((x) => !['the', 'of', 'a', 'and'].includes(x))
    .slice(0, 2)
    .join(' ')
    .replace(/\s+(\d+|[ivx]+)$/, '')
  return {
    ...g,
    genres: unique(
      (g.genres || []).flatMap((x) => String(x || '').split(/[,;·/]/)),
    ).filter((x) => !['free', 'freetoplay', 'gratis'].includes(x)),
    labels: [...(traits.get(g.appid || g.id)?.labels || [])],
    tags: unique(g.tags || []).filter(
      (t) => !['unjugador', 'singleplayer', 'multijugador'].includes(t),
    ),
    studio: norm(g.studio),
    series: norm(g.series || series),
  }
}
function affinity(rows, library, signals, focus, now = Date.now()) {
  const index = new Map(rows.map((r) => [r.id, r])),
    owned = new Set(),
    names = new Set(),
    history = []
  for (const g of library) {
    const i = g.info,
      id = Number(i.appid || i.ref?.match?.(/^s(\d+)$/)?.[1]),
      d = index.get(id)
    owned.add(id)
    names.add(norm(g.titulo))
    if (d) names.add(norm(d.name))
    const hours = Math.max(
      +i.steamMinutes / 60 || 0,
      Math.max(0, +i.horas || 0) + Math.max(0, g.ms || 0) / 3600000,
    )
    const rating =
      i.nota !== '' && i.nota != null && Number.isFinite(+i.nota)
        ? (+i.nota - 5) / 10
        : 0
    if (
      !hours &&
      !i.fav &&
      !rating &&
      !g.last &&
      !['Historia completada', 'Abandonado', 'Jugando', 'Rejugando'].includes(
        i.estado,
      )
    )
      continue
    const weight =
      i.estado === 'Abandonado'
        ? -0.85
        : Math.max(
            -1,
            Math.min(
              1.6,
              0.12 +
                rating +
                (i.fav ? 0.52 : 0) +
                (i.estado === 'Historia completada' ? 0.28 : 0) +
                Math.min(0.26, Math.log1p(hours) / 17) +
                (g.last
                  ? 0.18 * Math.exp(-Math.max(0, now - g.last) / 2592000000)
                  : 0),
            ),
          )
    history.push(
      features({
        name: g.titulo,
        appid: id,
        genres: [
          i.genero,
          ...(Array.isArray(i.styleTags) ? i.styleTags : []),
          ...(d?.genres || []),
        ],
        tags: d?.tags,
        studio: i.studio || d?.studio,
        series: i.saga,
        weight,
        fav: !!i.fav,
      }),
    )
  }
  if (index.has(focus)) names.add(norm(index.get(focus).name))
  for (const r of rows) {
    const s = signals[r.id]
    if (!owned.has(r.id) && (s || focus === r.id))
      history.push(
        features({
          ...r,
          weight:
            focus === r.id
              ? 2
              : s === 'hide'
                ? -1
                : s === 'wish'
                  ? 0.85
                  : s === 'like'
                    ? 0.65
                    : 0.08,
          fav: s === 'wish',
        }),
      )
  }
  const seen = new Set(names),
    out = []
  for (const row of rows) {
    const name = norm(row.name)
    if (owned.has(row.id) || seen.has(name) || focus === row.id) continue
    seen.add(name)
    const c = features(row)
    let pos = 0,
      neg = 0,
      best = 0,
      reason = '',
      fav = false,
      genre = false
    for (const h of history) {
      if (h.id === row.id) continue
      const common = c.genres.filter((t) => h.genres.includes(t))
      const shared = c.labels.filter((label) => h.labels.includes(label))
      const tags = c.tags.filter((t) => h.tags.includes(t))
      const studio = c.studio && c.studio === h.studio,
        series = c.series.length >= 4 && c.series === h.series
      const sim = Math.min(
        1,
        common.reduce(
          (n, t) =>
            n +
            (['accion', 'aventura', 'indie', 'casual'].includes(t)
              ? 0.075
              : 0.18),
          0,
        ) +
          Math.min(0.55, shared.length * 0.38) +
          Math.min(0.19, tags.length * 0.065) +
          (studio ? 0.36 : 0) +
          (series ? 0.5 : 0),
      )
      const match = sim * h.weight * (focus && h.id !== focus ? 0.25 : 1)
      if (match < 0) neg = Math.max(neg, -match)
      else pos += match * match
      if (match > 0.06 && h.fav) fav = true
      if (common.length && match > 0.03) genre = true
      if (match > best) {
        best = match
        reason =
          (series
            ? 'De la misma saga que '
            : studio
              ? 'Del mismo estudio que '
              : shared.length
                ? shared[0] + ', como en '
                : common.length
                  ? 'Comparte ' +
                    row.genres
                      .filter((g) => common.includes(norm(g)))
                      .slice(0, 2)
                      .join(' y ') +
                    ' con '
                  : 'Comparte características con ') + h.name
      }
    }
    const votes = Math.max(0, row.reviews || 0)
    const prior =
      row.rating == null
        ? 32
        : 20 + 0.22 * ((row.rating * votes + 75 * 100) / (votes + 100))
    const score = Math.round(
      Math.max(
        0,
        Math.min(
          100,
          prior +
            43 * (1 - Math.exp(-best * 1.7)) +
            20 * (1 - Math.exp(-pos * 0.65)) -
            40 * (1 - Math.exp(-neg)),
        ),
      ),
    )
    out.push({
      ...row,
      labels: c.labels,
      score,
      reason:
        reason ||
        (history.some((h) => h.id !== row.id)
          ? 'Para explorar fuera de tus preferencias habituales'
          : 'Afinidad inicial según el catálogo y las reseñas disponibles'),
      fav,
      genre,
      match: history.some(
        (h) =>
          !h.id &&
          h.weight > 0 &&
          (c.labels.some((t) => h.labels.includes(t)) ||
            h.genres.some((t) => c.genres.includes(t)) ||
            (h.studio && c.studio === h.studio) ||
            (h.series.length >= 4 && c.series === h.series)),
      ),
      signal: signals[row.id],
    })
  }
  return out.sort((a, b) => b.score - a.score || b.reviews - a.reviews)
}
module.exports = { affinity, shortlist }
