function medalMonth(time) {
  const date = new Date(time)
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
}
function filterMedals(items, f, spoilers) {
  const list = items.filter(
    (m) =>
      (!f.search ||
        ((m.done || !spoilers) &&
          m.name.toLowerCase().includes(f.search.toLowerCase()))) &&
      (!f.tier ||
        (f.tier === 'unknown'
          ? m.done && !m.tier && m.source !== 'award'
          : m.tier === f.tier)) &&
      (!f.source ||
        f.source ===
          (m.source === 'steam' || m.reference === 'Steam'
            ? 'steam'
            : 'local')) &&
      (!f.state || String(m.done) === f.state) &&
      (!f.method || m.method === f.method) &&
      (!f.star || m.favorite) &&
      (!f.date || (m.at && medalMonth(m.at).startsWith(f.date))) &&
      (!f.rare ||
        (f.rare === 'estimated'
          ? m.source === 'local'
          : m.pct != null && m.pct < Number(f.rare))),
  )
  if (f.sort === 'rare') list.sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101))
  if (f.sort === 'old') list.reverse()
  return list
}
if (typeof module !== 'undefined') module.exports = { filterMedals, medalMonth }
