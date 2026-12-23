const { test } = require('node:test')
const assert = require('node:assert/strict')
const { affinity } = require('./affinity.cjs')
const { providers, deals, discovery } = require('./discover.cjs')
const open = require('./store.cjs')
const { accepts } = require('./generated/ipc.cjs')
const row = {
  id: 2,
  name: 'Luna II',
  genres: ['Aventura'],
  studio: 'Orbe',
  rating: 90,
  offers: [],
  checked: Date.now(),
}
const g = {
  titulo: 'Luna',
  ms: 0,
  info: { genero: 'Aventura', studio: 'Orbe', fav: true, nota: 9 },
}
test('Afinidad estable, exclusión de cuenta, coincidencias y abandono', () => {
  const rows = [
    row,
    { ...row, id: 3, name: 'Luna' },
    { ...row, id: 4, name: 'Luna™ II' },
  ]
  const calc = (x) => affinity(rows, [x], {})
  const [best] = calc(g)
  assert.equal(calc(g).length, 1)
  assert.deepEqual(calc(g), calc(g))
  assert.match(best.reason, /Luna/)
  assert.ok(
    best.score <= 100 &&
      best.score >
        calc({
          ...g,
          info: { ...g.info, estado: 'Abandonado', horas: 1000 },
        })[0].score,
  )
  assert.equal(calc({ ...g, info: { ...g.info, appid: 2 } }).length, 0)
  assert.equal(
    affinity([row], [], { 2: 'wish' })[0].score,
    affinity([row], [], {})[0].score,
  )
  assert.equal(affinity([row], [], {}, 2).length, 0)
})
test('Ofertas oficiales EUR, redirección controlada y vencimiento', () => {
  const d = {
    shop: { name: 'GOG' },
    price: { currency: 'EUR', amountInt: 999 },
    timestamp: new Date().toISOString(),
    url: 'https://isthereanydeal.com/link/abc/',
  }
  assert.equal(
    deals([
      d,
      { ...d, url: 'https://mal.example/link/abc/' },
      { ...d, price: { amountInt: 1, currency: 'USD' } },
      { ...d, expiry: '2020-01-01' },
    ]).length,
    1,
  )
  assert.equal(deals([{ ...d, expiry: '2020-01-01' }]).length, 0)
  assert.ok(!accepts('discoverSignal', { id: 1, signal: 'delete' }))
  assert.ok(!accepts('discoverMore', { focus: -5 }))
  assert.ok(!accepts('discoverShop', { id: 1, shop: 5 }))
})
test('Concurrencia, caché y preferencias al reabrir SQLite', async (t) => {
  const fs = require('node:fs'),
    path = require('node:path')
  const file = path.join(
    fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sp-radar-')),
    'db.sqlite',
  )
  let db = open(file),
    count = 0
  const api = {
    featured: async () => [],
    game: async (id) => {
      count++
      return { ...row, id, name: 'Juego ' + id }
    },
    close() {},
  }
  const svc = discovery(db.discovery, api)
  await Promise.all([svc.next(), svc.next()])
  assert.equal(count, 6)
  svc.mark(367520, 'wish')
  assert.equal(svc.link(367520, 'SteamDB'), 'https://steamdb.info/app/367520/')
  assert.equal(svc.link(367520, 'https://mal.example'), undefined)
  svc.close()
  db.close()
  db = open(file)
  const local = discovery(db.discovery, api)
  t.after(() => {
    local.close()
    db.close()
  })
  assert.equal(local.list().rows.find((r) => r.id === 367520).signal, 'wish')
  local.mark(367520, 'hide')
  assert.equal(local.list().rows.find((r) => r.id === 367520).signal, 'hide')
  local.mark(367520, '')
  assert.equal(local.list().rows.find((r) => r.id === 367520).signal, null)
  db.discovery.put({
    ...row,
    checked: Date.now() - 4000000,
    offers: [{ name: 'Steam', price: 100 }],
  })
  assert.deepEqual(local.list().rows.find((r) => r.id === 2).offers, [])
})
test('Proveedores opcionales con respuestas controladas y clave fuera de URL', async () => {
  const api = providers({
    key: 'test',
    client: 'id',
    secret: 'test',
    request: async (url, options) => {
      assert.ok(!url.includes('test'))
      const reply = (x) => new Response(JSON.stringify(x))
      if (url.includes('lookup')) return reply({ 'app/2': 'uuid' })
      if (url.includes('prices')) {
        assert.equal(options.headers['ITAD-API-Key'], 'test')
        assert.ok(url.includes('country=ES'))
        return reply([
          {
            id: 'uuid',
            deals: [
              {
                shop: { name: 'Fanatical' },
                price: { currency: 'EUR', amountInt: 123 },
                timestamp: new Date().toISOString(),
                url: 'https://isthereanydeal.com/link/test/',
              },
            ],
          },
        ])
      }
      if (url.includes('twitch'))
        return reply({ access_token: 'token', expires_in: 3600 })
      if (url.includes('external_games'))
        return reply([{ uid: '2', game: 123 }])
      return reply([{ game_id: 123, hastily: 36000, count: 9 }])
    },
  })
  const r = { ...row, offers: [] }
  await api.compare([r])
  await api.times([r])
  assert.equal(r.hours, 10)
  assert.equal(r.offers[0].price, 123)
  api.close()
})
