// Editorial descriptors are used for matching only. Steam supplies all store data.
const { routes } = require('./editorial.json')
const traits = new Map()
for (const [label, genre, ids] of routes) {
  for (const id of ids) {
    if (!traits.has(id))
      traits.set(id, { genres: new Set(), labels: new Set() })
    traits.get(id).genres.add(genre)
    traits.get(id).labels.add(label)
  }
}
function shortlist(seed, library, signals = {}, focus, rank = affinity) {
  const entries = [...new Set([...seed, ...traits.keys()])].map((id) => ({
    id,
    name: 'sp' + id,
    genres: [...(traits.get(id)?.genres || [])],
  }))
  return rank(entries, library, signals, focus)
    .filter((x) => !['hide', 'played'].includes(x.signal))
    .map((x) => x.id)
}
const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
const unique = (a) => [...new Set(a.map(norm).filter(Boolean))]
const descriptors = new Map(routes.map(([label]) => [norm(label), label]))
// Session impressions are optional. Two neutral observations soften an isolated result.
function preference(g, now) {
  const i = g.info
  const steamHours =
    Number(i.steamMinutes) >= 2 ? Number(i.steamMinutes) / 60 : 0
  const hours = Math.max(
    steamHours,
    Math.max(0, +i.horas || 0) + Math.max(0, g.ms || 0) / 3600000,
  )
  const grade =
    i.nota != null &&
    String(i.nota).trim() !== '' &&
    Number.isFinite(+i.nota) &&
    +i.nota >= 0 &&
    +i.nota <= 10
      ? +i.nota
      : null
  const rated = g.rated || 0
  const mood = (g.points || 0) / (2 * (rated + 2))
  const days = g.playDays || 0
  if (i.estado === 'Abandonado') return { weight: -0.85 }
  const finished = i.estado === 'Historia completada'
  if (
    !hours &&
    !i.fav &&
    (grade === null || grade === 5) &&
    !g.last &&
    !rated &&
    !finished &&
    !(i.estado === 'Rejugando' || (i.estado === 'Jugando' && !i.steamImported))
  )
    return
  if (grade !== null && grade < 5) return { weight: (grade - 5) / 6 }
  const rating = grade === null ? 0 : (grade - 5) / 8
  const repeats = Math.min(0.18, Math.log1p(Math.max(0, days - 1)) * 0.08)
  const recent = g.last
    ? 0.1 * Math.exp(-Math.max(0, now - g.last) / 2592000000)
    : 0
  const time = Math.min(0.21, Math.log1p(hours) / 20)
  const explicit = rating + (i.fav ? 0.52 : 0) + (finished ? 0.25 : 0)
  const habit = 0.1 + time + repeats + recent
  const weight = Math.max(
    -1,
    Math.min(1.6, explicit + habit * (1 + Math.min(0, mood)) + mood * 0.78),
  )
  const reasons = []
  if (i.fav) reasons.push('Está entre tus favoritos')
  if (grade >= 7) reasons.push('Le diste un ' + grade + '/10')
  if (mood > 0 && g.enjoyed)
    reasons.push(
      rated === 1
        ? 'Valoraste bien una sesión'
        : g.enjoyed === rated
          ? 'Valoraste bien tus últimas ' + rated + ' sesiones puntuadas'
          : 'Valoraste bien ' +
            g.enjoyed +
            ' de las últimas ' +
            rated +
            ' sesiones puntuadas',
    )
  else if (finished) reasons.push('Completaste la historia')
  else if (days >= 3 && mood >= 0)
    reasons.push('Jugaste en ' + days + ' días distintos')
  return { weight, insight: reasons.slice(0, 2).join(' · ') }
}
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
    id: g.id,
    name: g.name,
    weight: g.weight,
    insight: g.insight,
    fav: g.fav,
    genres: unique(
      (g.genres || []).flatMap((x) => String(x || '').split(/[,;·/]/)),
    ).filter((x) => !['free', 'freetoplay', 'gratis'].includes(x)),
    labels: [
      ...new Set([
        ...(traits.get(g.appid || g.id)?.labels || []),
        ...[...(g.tags || []), ...(g.genres || []), ...(g.labels || [])]
          .map((tag) => descriptors.get(norm(tag)))
          .filter(Boolean),
      ]),
    ],
    tags: unique(g.tags || []).filter(
      (t) => !['unjugador', 'singleplayer', 'multijugador'].includes(t),
    ),
    studio: norm(g.studio),
    series: norm(g.seriesId || g.series),
    hint: norm(series),
  }
}
// One snapshot per consumer. Keep time-dependent weights stable for at most a minute.
function createRanker() {
  const memo = {}
  return (rows, library, signals, focus, now = Date.now()) => {
    if (memo.at == null || now < memo.at || now - memo.at >= 60000)
      memo.at = now
    return affinity(rows, library, signals, focus, memo.at, memo)
  }
}
function affinity(rows, library, signals, focus, now = Date.now(), memo) {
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
    const taste = preference(g, now)
    if (!taste) continue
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
        seriesId: i.seriesId || d?.seriesId,
        ...taste,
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
  const context = memo && JSON.stringify([focus, history])
  const previous = memo && memo.context === context ? memo.scores : null
  const scores = memo && new Map()
  const buckets = previous ? memo.buckets : new Map()
  const traitsOf = (h) =>
    [...h.genres, ...h.tags, ...h.labels, h.series, h.studio, h.hint].filter(
      Boolean,
    )
  if (!previous)
    for (const item of history)
      for (const key of traitsOf(item)) {
        if (!buckets.has(key)) buckets.set(key, [])
        buckets.get(key).push(item)
      }
  const seen = new Set(names),
    out = []
  for (const row of rows) {
    const name = norm(row.name)
    if (owned.has(row.id) || seen.has(name) || focus === row.id) continue
    seen.add(name)
    // Offers and artwork change independently of similarity and review scores.
    const key =
      memo &&
      JSON.stringify([
        row.name,
        row.appid,
        row.genres,
        row.tags,
        row.labels,
        row.studio,
        row.seriesId,
        row.series,
        row.reviews,
        row.rating,
      ])
    const saved = previous?.get(row.id)
    if (saved && saved.key === key) {
      scores.set(row.id, saved)
      out.push({ ...row, ...saved.value, signal: signals[row.id] })
      continue
    }
    const c = features(row)
    let pos = 0,
      neg = 0,
      best = 0,
      reason = '',
      insight = '',
      fav = false,
      genre = false
    const neighbors = [
      ...new Set(traitsOf(c).flatMap((key) => buckets.get(key) || [])),
    ]
    for (const h of neighbors) {
      if (h.id === row.id) continue
      const common = c.genres.filter((t) => h.genres.includes(t))
      const shared = c.labels.filter((label) => h.labels.includes(label))
      const tags = c.tags.filter((t) => h.tags.includes(t))
      const studio = c.studio && c.studio === h.studio,
        series = !!c.series && c.series === h.series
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
          (series ? 0.5 : c.hint && c.hint === h.hint ? 0.035 : 0),
      )
      const match = sim * h.weight * (focus && h.id !== focus ? 0.25 : 1)
      if (match < 0) neg = Math.max(neg, -match)
      else pos += match * match
      if (match > 0.06 && h.fav) fav = true
      if (common.length && match > 0.03) genre = true
      if (match > best) {
        best = match
        insight = h.insight ? h.name + ' · ' + h.insight : ''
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
    const value = {
      labels: c.labels,
      insight,
      score,
      reason:
        reason ||
        (history.some((h) => h.id !== row.id)
          ? 'Para explorar fuera de tus preferencias habituales'
          : 'Afinidad inicial según el catálogo y las reseñas disponibles'),
      fav,
      genre,
      match: neighbors.some(
        (h) =>
          !h.id &&
          h.weight > 0 &&
          (c.labels.some((t) => h.labels.includes(t)) ||
            h.genres.some((t) => c.genres.includes(t)) ||
            (h.studio && c.studio === h.studio) ||
            (h.series && c.series === h.series)),
      ),
    }
    scores?.set(row.id, { key, value })
    out.push({ ...row, ...value, signal: signals[row.id] })
  }
  if (memo) Object.assign(memo, { context, scores, buckets })
  return out.sort((a, b) => b.score - a.score || b.reviews - a.reviews)
}
module.exports = { affinity, shortlist, createRanker }
