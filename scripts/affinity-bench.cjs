const assert = require('node:assert/strict')
const { affinity, createRanker } = require('../affinity.cjs')
const { discovery } = require('../discover.cjs')
const library = Array.from({ length: 1000 }, (_, i) => ({
  titulo: 'Propio ' + i,
  info: { genero: 'Grupo ' + (i % 8), fav: true, studio: 'Equipo ' + (i % 40) },
}))
const candidate = (i) => ({
  id: 9000000 + i,
  name: 'Candidato ' + i,
  genres: ['Grupo ' + (i % 8)],
  studio: 'Equipo ' + (i % 40),
  offers: [],
  reviews: i,
  rating: i % 100,
})
const rows = Array.from({ length: 1000 }, (_, i) => candidate(i))
const service = discovery(
  {
    rows: () => structuredClone(rows),
    profile: () => structuredClone(library),
  },
  { close() {} },
)
const rank = createRanker()
function measure(fn) {
  const start = performance.now()
  const value = fn()
  return { value, ms: performance.now() - start }
}
const samples = []
for (let page = 0; page <= 10; page++) {
  if (page) for (let j = 0; j < 6; j++) rows.push(candidate(rows.length))
  const full = measure(() => affinity(rows, library, {}))
  const cached = measure(() => rank(rows, library, {}))
  const list = measure(() => service.list().rows)
  assert.deepEqual(cached.value, full.value)
  assert.deepEqual(list.value, full.value)
  samples.push([full.ms, cached.ms, list.ms])
}
service.close()
console.log('ms · cálculo completo, incremental, lista con copias en memoria')
console.log('Primer acceso', samples.shift())
console.log(
  'Mediana de diez lotes de seis',
  [0, 1, 2].map((i) => {
    const sorted = samples.map((s) => s[i]).sort((a, b) => a - b)
    return (sorted[4] + sorted[5]) / 2
  }),
)
