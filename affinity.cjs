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
    genres: unique(g.genres || []),
    tags: unique(g.tags || []),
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
      (+i.horas || 0) + g.ms / 3600000,
    )
    const rating =
      i.nota !== '' && i.nota != null && Number.isFinite(+i.nota)
        ? (+i.nota - 5) / 10
        : 0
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
      const tags = c.tags.filter((t) => h.tags.includes(t))
      const studio = c.studio && c.studio === h.studio,
        series = c.series.length >= 4 && c.series === h.series
      const sim = Math.min(
        1,
        common.length * 0.18 +
          Math.min(0.19, tags.length * 0.065) +
          (studio ? 0.36 : 0) +
          (series ? 0.5 : 0),
      )
      const match = sim * h.weight
      if (match < 0) neg -= match
      else pos += match
      if (match > 0.1 && h.fav) fav = true
      if (common.length && match > 0.1) genre = true
      if (match > best) {
        best = match
        reason =
          (series
            ? 'De la misma saga que '
            : studio
              ? 'Del mismo estudio que '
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
    const prior = row.rating == null ? 32 : 20 + 0.22 * row.rating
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
          (h.genres.some((t) => c.genres.includes(t)) ||
            (h.studio && c.studio === h.studio) ||
            (h.series.length >= 4 && c.series === h.series)),
      ),
      signal: signals[row.id],
    })
  }
  return out.sort((a, b) => b.score - a.score || b.reviews - a.reviews)
}
module.exports = { affinity }
