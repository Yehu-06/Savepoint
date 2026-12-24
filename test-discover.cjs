const { test } = require('node:test')
const assert = require('node:assert/strict')
const { affinity } = require('./affinity.cjs')
const { providers, discovery } = require('./discover.cjs')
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
test('Validación del puente de Descubrir', () => {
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
  assert.ok(svc.link(367520, 'Eneba').endsWith('text=Juego%20367520'))
  assert.ok(svc.link(367520, 'Instant Gaming').endsWith('query=Juego%20367520'))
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
    client: 'id',
    secret: 'test',
    request: async (url, options) => {
      assert.ok(!url.includes('test'))
      const reply = (x) => new Response(JSON.stringify(x))
      if (url.includes('twitch'))
        return reply({ access_token: 'token', expires_in: 3600 })
      if (url.includes('external_games'))
        return reply([{ uid: '2', game: 123 }])
      return reply([{ game_id: 123, hastily: 36000, count: 9 }])
    },
  })
  const r = { ...row, offers: [] }

  await api.times([r])
  assert.equal(r.hours, 10)

  api.close()
})
test('La afinidad prioriza mecánicas específicas y no confunde compras con horas', () => {
  const library = [
    {
      titulo: 'Hollow Knight',
      info: {
        appid: 367520,
        steamMinutes: 2460,
        nota: 9,
        fav: true,
        genero: 'Acción',
      },
    },
  ]
  const rows = [
    {
      id: 1091500,
      name: 'Cyberpunk 2077',
      genres: ['Acción'],
      tags: ['Un jugador'],
      rating: 98,
      reviews: 10000,
    },
    {
      id: 1057090,
      name: 'Ori and the Will of the Wisps',
      genres: ['Acción'],
      rating: 91,
      reviews: 10000,
    },
  ]
  const ranked = affinity(rows, library, {})
  assert.equal(ranked[0].id, 1057090)
  assert.match(ranked[0].reason, /Metroidvania/)
  assert.ok(ranked[0].score > ranked[1].score)
  const untouched = [
    {
      titulo: 'Hollow Knight',
      info: { appid: 367520, steamMinutes: 0, genero: 'Acción' },
    },
  ]
  assert.deepEqual(affinity(rows, untouched, {}), affinity(rows, [], {}))
  const small = { ...rows[0], rating: 100, reviews: 1 }
  assert.ok(
    affinity([small], [], {})[0].score < affinity([rows[0]], [], {})[0].score,
  )
})
test('El lote se adapta a la biblioteca y evita los ya jugados', () => {
  const { shortlist } = require('./affinity.cjs')
  const ids = shortlist(
    [],
    [{ titulo: 'Stardew Valley', info: { appid: 413150, fav: true } }],
    { 1062520: 'played' },
  )
  assert.ok(ids.length > 190)
  assert.ok(!ids.includes(413150) && !ids.includes(1062520))
  assert.ok(ids.slice(0, 10).includes(1158160))
})

test('Instant Gaming solo acepta fichas del dominio exacto y elimina rastreo', () => {
  const { productURL } = require('./generated/instant.cjs')
  const url = 'https://www.instant-gaming.com/es/1-comprar-luna-pc-juego-steam/'
  assert.equal(productURL(url + '?igr=x#id'), url)
  for (const other of [
    'https://www.instant-gaming.com/es/busquedas/?query=Luna',
    url.replace('.com/', '.com.example/'),
    url.replace('https', 'http'),
    url.replace('www', 'user@www'),
    url.replace('/es/', '/en/'),
  ])
    assert.throws(() => productURL(other))
  assert.ok(!accepts('instantPrice', { id: 1, url: 123 }))
  assert.ok(accepts('instantPrice', { id: 1, url }))
})
test('Instant Gaming exige título, precio, stock, región y moneda coherentes', () => {
  const { readPrice } = require('./generated/instant.cjs')
  const url = 'https://www.instant-gaming.com/es/1-comprar-luna-pc-juego-steam/'
  const html =
    '<meta property="og:title" content="Comprar Luna - PC (Steam) - Europe"><meta itemprop="url" content="' +
    url +
    '"><meta itemprop="availability" content="http://schema.org/InStock"><meta itemprop="priceCurrency" content="EUR"><meta content="14.29" itemprop="price">'
  assert.equal(readPrice(html, 'Luna™', url).price, 1429)
  assert.equal(
    readPrice(html.replace('InStock', 'OutOfStock'), 'Luna', url).price,
    null,
  )
  for (const bad of [
    html + html,
    html.replace('InStock', 'PreOrder'),
    html.replace('Luna', 'Luna Deluxe'),
    html.replace('Steam', 'GOG'),
    html.replace('EUR', 'USD'),
    html.replace('Europe', 'USA'),
    html.replace('14.29', '-1'),
    html.replace('1-comprar', '2-comprar'),
  ])
    assert.throws(() => readPrice(bad, 'Luna', url))
})

test('Índice por título, edición, tienda, región y ambigüedad', () => {
  const { lookupIndex } = require('./generated/instant-index.cjs')
  const urls = [
    '1-comprar-luna-pc-mac-juego-steam',
    '2-comprar-luna-pc-steam-latin-america',
    '3-comprar-luna-deluxe-pc-steam',
    '4-comprar-otro-pc-gog',
    '5-comprar-luna-2-pc-steam-europe',
    '6-comprar-luna-2-pc-steam',
  ].map((x) => 'https://www.instant-gaming.com/es/' + x + '/')
  const index = lookupIndex(urls)
  assert.equal(index.find('Luna™'), urls[0])
  assert.equal(index.find('Luna Deluxe'), urls[2])
  assert.equal(index.find('Luna 2'), undefined)
  assert.deepEqual(index.candidates('Luna 2'), [urls[4], urls[5]])
  assert.equal(index.find('Otro'), undefined)
  assert.equal(index.find('Luna 3'), undefined)
})

test('Se verifica el DRM de PC y se descartan regiones incompatibles', () => {
  const { readPrice } = require('./generated/instant.cjs')
  for (const [suffix, drm] of [
    ['gog-com', 'GOG.com'],
    ['rockstar', 'Rockstar'],
  ]) {
    const url =
      'https://www.instant-gaming.com/es/1-comprar-luna-pc-juego-' +
      suffix +
      '/'
    const html =
      '<meta property="og:title" content="Comprar Luna - PC (' +
      drm +
      ')"><meta itemprop="url" content="' +
      url +
      '"><meta itemprop="availability" content="https://schema.org/InStock"><meta itemprop="price" content="10.99"><meta itemprop="priceCurrency" content="EUR">'
    assert.equal(readPrice(html, 'Luna', url).drm, drm)
    assert.throws(() =>
      readPrice(html.replace(')"', ') - North America"'), 'Luna', url),
    )
  }
})

test('Actualización conjunta de precios españoles solo para fichas conocidas', async () => {
  let calls = 0
  const api = providers({
    request: async (url) => {
      calls++
      assert.match(url, /appids=2,3&cc=ES&filters=price_overview/)
      return new Response(
        JSON.stringify({
          2: { data: { price_overview: { currency: 'EUR', final: 325 } } },
          3: { data: { price_overview: { currency: 'USD', final: 199 } } },
        }),
      )
    },
  })
  const db = open(':memory:')
  db.discovery.put(row)
  db.discovery.put({ ...row, id: 3, name: 'Otra' })
  const radar = discovery(db.discovery, api)
  radar.list()
  const fresh = await radar.refreshOffers([2, 3, 4])
  assert.equal(fresh[2].price, 325)
  assert.equal(fresh[3], undefined)
  assert.equal(calls, 1)
  assert.equal(accepts('steamPrice', { ids: Array(13).fill(2) }), false)
  radar.close()
  db.close()
})
