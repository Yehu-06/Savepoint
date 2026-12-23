function trophyProgress(done, total) {
  const labels = ['Sin medalla', 'Plata', 'Oro', 'Diamante', 'Eclipse']
  const level = total > 0 ? Math.min(4, Math.floor((done * 4) / total)) : 0
  const next =
    total > 0 && level < 4 ? Math.ceil((total * (level + 1)) / 4) - done : 0
  return {
    level,
    name: labels[level],
    next,
    target: labels[level + 1],
    percent: total
      ? Math.min(
          done === total ? 100 : 99.9,
          Math.round((done * 1000) / total) / 10,
        )
      : 0,
  }
}
if (typeof module !== 'undefined') module.exports = trophyProgress
