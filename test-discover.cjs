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
  assert.ok(accepts('instantPrice', { id: 1, automatic: true }))
  assert.ok(!accepts('instantPrice', { id: 1, automatic: true, url: 'link' }))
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

test('C08 mercado separado, caducidad, fallo de red y retirada de oferta', async () => {
  const db = open(':memory:')
  let region = 'ES',
    mode = 'ok'
  const api = providers({
    region: () => region,
    request: async () => {
      if (mode === 'error') throw Error('offline')
      return Response.json(
        mode === 'missing'
          ? {}
          : {
              2: {
                data: {
                  price_overview: {
                    currency: region === 'US' ? 'USD' : 'EUR',
                    final: region === 'US' ? 0 : 325,
                  },
                },
              },
            },
      )
    },
  })
  db.discovery.put({
    ...row,
    offers: [
      { name: 'Steam', price: 99, product: 3 },
      { name: 'Steam', price: 1, at: Date.now() - 4000000 },
    ],
  })
  const radar = discovery(db.discovery, api)
  const current = () => radar.list().rows.find((x) => x.id === 2)
  try {
    assert.deepEqual(current().offers, [])
    await radar.refreshOffers([2])
    assert.equal(current().offers[0].price, 325)
    region = 'US'
    assert.deepEqual(current().offers, [])
    await radar.refreshOffers([2])
    assert.equal(current().offers[0].price, 0)
    region = 'ES'
    assert.equal(current().offers[0].price, 325)
    mode = 'missing'
    await radar.refreshOffers([2])
    assert.equal(current().priceStatus, 'missing')
    assert.deepEqual(current().offers, [])
    mode = 'error'
    await radar.refreshOffers([2])
    assert.equal(current().priceStatus, 'error')
    assert.deepEqual(current().offers, [])
  } finally {
    radar.close()
    db.close()
  }
})

test('Descubrir conserva el orden al ampliar y renovar el catálogo y el perfil', () => {
  const rank = require('./affinity.cjs').createRanker()
  const profile = [structuredClone(g)]
  const rows = [
    row,
    { ...row, id: 3, name: 'Sol' },
    { ...row, id: 4, name: 'Luna II™' },
  ]
  const signals = {}
  let time = 10000000000
  function check(focus) {
    const result = rank(rows, profile, signals, focus, time)
    assert.deepEqual(result, affinity(rows, profile, signals, focus, time))
    return result
  }
  const first = check()
  rows.push({ ...row, id: 5, name: 'Inédito' })
  rows[0] = { ...row, offers: [{ price: 10 }] }
  const more = check()
  assert.equal(
    more.find((r) => r.id === 2).labels,
    first.find((r) => r.id === 2).labels,
  )
  for (const change of [
    { rating: 5, reviews: 1000 },
    { genres: ['Rol'], studio: 'Otro' },
    { name: 'Cambio' },
    { seriesId: 'abc' },
    { tags: ['Cooperativo'] },
  ]) {
    Object.assign(rows[0], change)
    check()
  }
  signals[3] = 'wish'
  const wish = check()
  rows[1].offers = [{ price: 15 }]
  assert.equal(check()[0].labels, wish[0].labels)
  check(5)
  delete signals[3]
  profile[0].info.estado = 'Abandonado'
  check()
  profile[0].info.appid = 2
  check()
  profile[0].info.estado = 'Jugando'
  profile[0].last = time
  check()
  time += 2592000000
  check()
  profile.length = 0
  check()
  rows.splice(0, 2)
  check()
})

test('C07 retira recomendaciones al dar de alta juegos manualmente sin depender de DLC o logros', () => {
  const db = open(':memory:')
  const radar = discovery(db.discovery, { close() {} })
  try {
    const titles = [
      'Terraria',
      'Cyberpunk 2077',
      'Elden Ring',
      'Hollow Knight',
      'Persona 5 Royal',
      'Ensayo sin DLC',
      'Ensayo sin logros',
      'Manual',
      require('node:crypto').randomUUID(),
    ]
    for (const [i, name] of titles.entries())
      db.discovery.put({ ...row, id: 9000000 + i, name })
    assert.equal(radar.list().rows.length, titles.length)
    for (const [i, titulo] of titles.entries()) {
      db.actions.game({ titulo, nombre: 'ruta', info: {} })
      const current = radar.list().rows
      assert.equal(current.length, titles.length - i - 1)
      assert.ok(!current.some((r) => r.name === titulo))
    }
  } finally {
    radar.close()
    db.close()
  }
})

test('Diario · señales recientes, sin contar aperturas accidentales, texto privado ni sesiones abiertas', () => {
  let now = Date.UTC(2026, 1, 1, 12)
  const db = open(':memory:', () => now)
  const rank = require('./affinity.cjs').createRanker()
  try {
    db.actions.game({
      titulo: 'Creación ' + now,
      nombre: 'Ruta',
      info: { studio: 'Orbe', genero: 'Aventura' },
    })
    const read = () => db.discovery.profile()[0]
    const pick = () => rank([row], [read()], {}, undefined, now)[0]
    const initial = pick().score
    const session = (seconds, mood) => {
      db.start(1)
      now += seconds * 1000
      db.end(1)
      if (mood)
        db.actions.journal({
          id: db.snapshot().sessions[0].id,
          animo: mood,
          nota: 'texto privado',
        })
    }
    session(10)
    assert.equal(pick().score, initial)
    db.start(1)
    now += 600000
    assert.equal(pick().score, initial)
    db.end(1)
    const neutral = pick().score
    assert.ok(neutral > initial)
    session(45, 'Genial')
    assert.equal(read().playDays, 1)
    assert.equal(read().rated, 1)
    assert.ok(pick().score > neutral)
    assert.match(pick().insight, /Valoraste bien/)
    assert.ok(!JSON.stringify(read()).includes('texto privado'))
    for (let i = 0; i < 8; i++) {
      now += 86400000
      session(600, 'Mal')
    }
    assert.equal(read().rated, 8)
    assert.equal(read().points, -16)
    assert.equal(read().playDays, 9)
    assert.ok(pick().score < initial)
    assert.equal(pick().insight, '')
    assert.deepEqual(pick(), affinity([row], [read()], {}, undefined, now)[0])
  } finally {
    db.close()
  }
})
test('Afinidad · pocas horas bien valoradas superan muchas con mala nota y la pausa no implica abandono', () => {
  const candidate = {
    ...row,
    genres: ['Rol'],
    studio: 'Estudio',
    name: 'Otro título',
  }
  const base = {
    titulo: 'Juego sin historial',
    info: { studio: 'Estudio', genero: 'Rol' },
  }
  const points = (info, activity = {}) =>
    affinity(
      [candidate],
      [{ ...base, info: { ...base.info, ...info }, ...activity }],
      {},
      undefined,
      500000,
    )[0].score
  const initial = points({})
  const long = { horas: 1500, estado: 'Historia completada' }
  assert.ok(points({ ...long, nota: 2 }) < initial)
  assert.ok(points({ estado: 'Abandonado', fav: true, nota: 10 }) < initial)
  assert.ok(points({ estado: 'En pausa', horas: 1 }) > initial)
  assert.ok(points({ horas: 0.5, nota: 9 }) > points(long))
  assert.ok(
    points({ horas: 3 }, { playDays: 3 }) >
      points({ horas: 3 }, { playDays: 1 }),
  )
  assert.ok(
    points({ horas: 3 }, { rated: 1, points: -2 }) >
      points({ estado: 'Abandonado' }),
  )
})
test('Afinidad · el cambio de valoraciones invalida la caché sin cambiar la duración', () => {
  const rank = require('./affinity.cjs').createRanker()
  const profile = {
    titulo: 'Ensayo',
    info: { studio: 'Orbe' },
    ms: 600000,
    rated: 4,
    points: 8,
    enjoyed: 4,
  }
  const pick = () => rank([row], [profile], {}, undefined, 100)[0]
  const good = pick()
  profile.points = -8
  profile.enjoyed = 0
  const bad = pick()
  assert.ok(good.score > bad.score)
  assert.match(good.insight, /últimas 4 sesiones/)
  assert.equal(bad.insight, '')
  assert.deepEqual(bad, affinity([row], [profile], {}, undefined, 100)[0])
})

test('Afinidad universal · todas las altas usan las mismas señales sin depender de títulos, logros ni DLC', () => {
  const candidate = {
    ...row,
    name: 'Horizonte',
    id: 9000146,
    studio: 'Origen',
    genres: ['Estrategia'],
  }
  const score = (game) => affinity([candidate], [game], {}, undefined, 1234)[0]
  const initial = affinity([candidate], [], {}, undefined, 1234)[0].score
  for (const titulo of [
    'Terraria',
    'Cyberpunk 2077',
    'Elden Ring',
    'Hollow Knight',
    'Persona 5 Royal',
    'Sin expansiones',
    'Sin logros',
    'Manual',
    require('node:crypto').randomUUID(),
  ]) {
    const game = { titulo, info: { studio: 'Origen', genero: 'Estrategia' } }
    assert.equal(
      score({
        ...game,
        info: {
          ...game.info,
          steamImported: true,
          estado: 'Jugando',
          steamMinutes: 1,
        },
      }).score,
      initial,
    )
    const happy = score({ ...game, rated: 5, points: 10, enjoyed: 5 })
    const unhappy = score({ ...game, rated: 5, points: -10, enjoyed: 0 })
    assert.ok(happy.score > initial && initial > unhappy.score)
    assert.ok(happy.insight.includes(titulo))
  }
})

test('Instant Gaming · apóstrofos, separadores y validación de la edición y la plataforma', () => {
  const { lookupIndex } = require('./generated/instant-index.cjs')
  const { readPrice } = require('./generated/instant.cjs')
  const url =
    'https://www.instant-gaming.com/es/184-comprar-moon-s-end-and-sun-pc-steam-europe/'
  const title = 'Moon’s End & Sun'
  const index = lookupIndex([url])
  assert.equal(index.find(title), url)
  assert.deepEqual(index.candidates(title + ' II'), [])
  const page = (u, n) =>
    '<meta property="og:title" content="Comprar ' +
    n +
    ' - PC (Steam)"><meta itemprop="url" content="' +
    u +
    '"><meta itemprop="price" content="12.34"><meta itemprop="priceCurrency" content="EUR"><meta itemprop="availability" content="https://schema.org/InStock">'
  assert.equal(
    readPrice(page(url, 'Moon&#39;s End and Sun'), title, url).price,
    1234,
  )
  assert.equal(
    readPrice(page(url, 'Moon&#39;s End and Sun'), title, url).area,
    'Europa',
  )
  for (const slug of [
    'steam-latin-america',
    'gog-com',
    'steam-usa',
    'steam-uk',
  ]) {
    const other = url.replace('steam-europe', slug)
    assert.throws(() => readPrice(page(other, title), title, other))
  }
  for (const suffix of [' Deluxe', ' 2', ' Remastered', ' DLC'])
    assert.throws(() => readPrice(page(url, title + suffix), title, url))
})
test('Instant Gaming · agotado automático reintenta, respeta la selección manual y acota la consulta', async () => {
  const { resolveOffer } = require('./generated/instant.cjs')
  const seen = []
  const check = async (url) => {
    seen.push(url)
    return { url, price: url === 'available' ? 1250 : null }
  }
  const choices = async () => ['saved', 'other', 'other', 'available']
  assert.equal(
    (await resolveOffer('saved', false, choices, check, () => false)).price,
    1250,
  )
  assert.deepEqual(seen, ['saved', 'other', 'available'])
  seen.length = 0
  assert.equal(
    (await resolveOffer('saved', true, choices, check, () => false)).price,
    null,
  )
  assert.deepEqual(seen, ['saved'])
  seen.length = 0
  await resolveOffer(
    'saved',
    false,
    async () => ['a', 'b', 'c', 'd'],
    check,
    () => false,
  )
  assert.equal(seen.length, 4)
  assert.equal(
    (
      await resolveOffer(
        'saved',
        false,
        async () => {
          throw Error('offline')
        },
        check,
        () => false,
      )
    ).price,
    null,
  )
})
test('Instant Gaming · distingue índice inaccesible de juego ausente', async (t) => {
  const { productIndex } = require('./generated/instant-index.cjs')
  const prior = global.fetch
  let calls = 0
  const idx = productIndex('', () => false)
  t.after(() => {
    global.fetch = prior
    idx.close()
  })
  global.fetch = async () => {
    calls++
    return new Response('', { status: 503 })
  }
  await assert.rejects(idx.find('Juego nuevo'), /índice/)
  await assert.rejects(idx.find('Otro'), /índice/)
  assert.equal(calls, 1)
})
