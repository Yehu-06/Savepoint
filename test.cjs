const test = require('node:test')
function saveVerified(db, value) {
  return db.saveSteam(1, {
    ...value,
    steamid: '12345678901234567',
    appid: '1',
    catalog: value.entries.map((x) => x.code),
  })
}
test('Vitrina personal y primer Eclipse conservado tras una ampliación', (t) => {
  const { db, api } = example(t)
  api.exhibit({ juego: 1, datos: { theme: 'luna', story: 'Mi partida' } })
  assert.throws(() => api.exhibit({ juego: 1, datos: { photo: 999 } }), /foto/)
  saveVerified(db, { entries: [{ done: false, code: 'A' }], date: 5 })
  assert.equal(db.snapshot().eclipses.length, 0)
  saveVerified(db, { entries: [{ done: true, code: 'A', at: 10 }], date: 100 })
  saveVerified(db, {
    entries: [
      { done: true, code: 'A', at: 10 },
      { done: false, code: 'DLC' },
    ],
    date: 200,
  })
  const state = db.snapshot()
  assert.equal(state.rooms[0].datos.theme, 'luna')
  assert.equal(state.eclipses[0].fecha, 10)
  assert.equal(state.eclipses[0].cantidad, 1)
})
test('Steam simulado: importación silenciosa, avisos únicos y fallo sin pérdida', async (t) => {
  const { db } = example(t)
  const steamid = '12345678901234567',
    key = 'A'.repeat(32)
  let done = 0,
    fail = false
  const messages = []
  const client = require('./steam.cjs')(
    db,
    (msg) => {
      if (msg) messages.push(msg)
    },
    async (url, params) => {
      assert.equal(url.searchParams.has('key'), false)
      assert.equal(params.headers['x-webapi-key'], key)
      if (fail) throw Error()
      if (url.pathname.includes('GetSchemaForGame'))
        return {
          ok: true,
          json: async () => ({
            game: {
              availableGameStats: {
                achievements: [{ name: 'A' }, { name: 'B' }],
              },
            },
          }),
        }
      return {
        ok: true,
        json: async () => ({
          playerstats: {
            success: true,
            steamID: steamid,
            achievements: [
              { apiname: 'A', achieved: 1 },
              { apiname: 'B', achieved: done },
            ],
          },
        }),
      }
    },
  )
  await client.sync({ id: 1, appid: '1', steamid, key })
  assert.equal(messages.length, 0)
  done = 1
  await client.sync({ id: 1 })
  await client.sync({ id: 1 })
  assert.equal(messages.length, 1)
  fail = true
  await assert.rejects(client.sync({ id: 1 }))
  assert.equal(db.steamData(1).entries.length, 2)
  assert.equal(JSON.stringify(db.snapshot()).includes(key), false)
  client.disconnect(1)
  await assert.rejects(client.sync({ id: 1 }))
})
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const { tracker, monitor } = require('./generated/tracker.cjs')
const open = require('./store.cjs')
const folder = () =>
  fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'savepoint-test-'))
function example(t) {
  let now = 100000
  const db = open(':memory:', () => now)
  t.after(() => db.close())
  const api = db.actions
  api.game({ titulo: 'Juego', nombre: 'Primera', info: {} })
  api.adventure({ juego: 1, nombre: 'Segunda', info: {} })
  return { db, api, advance: (ms) => (now += ms) }
}
test('migración desde 0.0.1, copia previa y recuperación del último pulso', () => {
  const dir = folder(),
    file = path.join(dir, 'datos.sqlite')
  const old = require('./biblioteca.cjs')(file, () => 1000)
  old.crear('Juego', 'A')
  old.guardar(1, 'Nota', '')
  old.iniciar(1)
  old.cerrar()
  const db = open(file, () => 5000)
  assert.equal(db.snapshot().memories[0].nota, 'Nota')
  assert.equal(db.snapshot().sessions[0].fin, 1000)
  assert.equal(db.snapshot().sessions[0].revisar, 1)
  const before = new DatabaseSync(file + '.antes-0.2-5000.sqlite', {
    readOnly: true,
  })
  assert.equal(before.prepare('PRAGMA user_version').get().user_version, 0)
  before.close()
  db.start(1)
  db.pulse()
  db.close()
  const again = open(file, () => 100000)
  assert.equal(again.snapshot().sessions[0].fin, 5000)
  again.close()
})
test('copia íntegra, sin sobrescribir una copia anterior', (t) => {
  const { db, api } = example(t)
  const file = path.join(folder(), 'copia.sqlite')
  api.memory({ aventura: 1, fecha: 100, nota: 'Texto' })
  db.backup(file)
  assert.throws(() => db.backup(file))
  api.remove({ kind: 'memory', id: 1 })
  const copy = open(file)
  assert.equal(copy.snapshot().memories[0].nota, 'Texto')
  copy.close()
})
test('revertir creación parcial y rechazar fotos inválidas', (t) => {
  const { db, api } = example(t)
  assert.throws(() => api.game({ titulo: 'Otro', nombre: ' ', info: {} }))
  assert.equal(db.snapshot().games.length, 1)
  assert.throws(() =>
    api.memory({
      aventura: 1,
      fecha: 100,
      nota: 'Texto',
      foto: 'https://example.org',
    }),
  )
})
test('reasignación sin duplicar, solapar ni cruzar juegos', (t) => {
  const { api, db, advance } = example(t)
  db.start(1)
  assert.throws(() => db.start(2))
  advance(1000)
  db.end(1)
  api.session({ id: 1, aventura: 2, inicio: 100000, fin: 101000 })
  assert.equal(db.snapshot().sessions.length, 1)
  assert.equal(db.snapshot().sessions[0].aventura, 2)
  api.game({ titulo: 'Otro', nombre: 'A', info: {} })
  assert.throws(() =>
    api.session({ id: 1, aventura: 3, inicio: 100000, fin: 101000 }),
  )
  db.start(2)
  advance(2000)
  db.end(2)
  assert.throws(() =>
    api.session({ id: 1, aventura: 1, inicio: 100000, fin: 102000 }),
  )
})
test('detección por ruta, pausa manual y tolerancia a una lectura vacía', (t) => {
  const { db, advance } = example(t)
  db.link(1, 'E:/juego.exe')
  const w = tracker(db, () => {})
  w.sample(['C:/juego.exe'])
  assert.equal(db.active(), undefined)
  w.sample(['e:/Juego.exe'])
  assert.equal(db.active().auto, 1)
  w.sample([])
  advance(5000)
  w.sample(['E:/juego.exe'])
  w.sample([])
  assert.ok(db.active())
  w.sample([])
  assert.equal(db.active(), undefined)
  w.sample(['E:/juego.exe'])
  w.ignore(2)
  db.end(2)
  w.sample(['E:/juego.exe'])
  assert.equal(db.active(), undefined)
})
test(
  'Windows detecta el proceso Node de prueba por su ruta',
  { timeout: 14000 },
  async (t) => {
    await new Promise((resolve, reject) => {
      const stop = monitor(
        [{ exe: process.execPath }],
        (paths) => {
          if (
            paths.some(
              (p) => p.toLowerCase() === process.execPath.toLowerCase(),
            )
          )
            resolve()
          else reject(Error('Proceso no detectado'))
        },
        () => reject(Error('Monitor no disponible')),
      )
      t.after(stop)
    })
  },
)

const { catalog, safeImage } = require('./catalog.cjs')
test('el catálogo no admite imágenes de rutas locales ni dominios ajenos', () => {
  for (const bad of [
    'file:///C:/Users/',
    'http://upload.wikimedia.org/file',
    'https://upload.wikimedia.org.ejemplo.com/img',
    'https://example.com/image.jpg',
  ]) {
    assert.equal(safeImage(bad), '')
  }
  assert.ok(safeImage('https://upload.wikimedia.org/file'))
})
test('ordena ediciones, elimina duplicados y tolera proveedores desconectados', async () => {
  const client = catalog(async (url) => {
    if (url.includes('wikipedia'))
      return Response.json({
        query: {
          pages: [
            { pageid: 1, title: 'Prueba', description: '2018 video game' },
            {
              pageid: 2,
              title: 'Prueba Classic',
              description: '2001 video game',
            },
          ],
        },
      })
    return Response.json({
      items: [
        { type: 'app', id: 55, name: 'Prueba DLC' },
        { type: 'app', id: 12, name: 'Prueba™' },
      ],
    })
  })
  const rows = await client.search('Prueba')
  assert.deepEqual(
    rows.items.map((x) => x.ref),
    ['s12', 'w1', 'w2', 's55'],
  )
  const offline = await catalog(async () => {
    throw Error()
  }).search('abcxyz')
  assert.equal(offline.offline, true)
  assert.equal(offline.items.length, 0)
})
test('portada y panorama se conservan en SQLite sin conexión al cambiar la valoración', () => {
  const file = path.join(folder(), 'fotos.sqlite')
  const db = open(file)
  const foto = 'data:image/jpeg;base64,/9j/2Q=='
  const id = db.actions.game({
    titulo: 'Prueba',
    info: { ref: 's8' },
    foto,
    fondo: foto,
    nombre: 'Inicio',
  })
  db.actions.game({ id, titulo: 'Prueba', info: { ref: 's8', nota: '9' } })
  db.close()
  const again = open(file)
  assert.equal(again.image('game', id), foto)
  assert.equal(again.image('backdrop', id), foto)
  assert.equal(again.snapshot().games[0].fondo, 1)
  again.close()
})

test('bandas sonoras: orden, paginación y muestras sin guardar URL temporal', async () => {
  const { musicService } = require('./music.cjs')
  const client = musicService(async (url) => {
    if (url.includes('search/'))
      return Response.json({
        data: [
          { id: 2, title: 'Nocturno Piano Cover', nb_tracks: 6 },
          { id: 1, title: 'Nocturno (Original Soundtrack)', nb_tracks: 35 },
        ],
      })
    const next = url.includes('index=0')
    return Response.json({
      data: [
        {
          id: next ? 22 : 29,
          title: 'Tema',
          preview: 'https://example.com/temporary',
        },
      ],
      total: 2,
      next,
    })
  })
  const albums = await client.search('Nocturno')
  assert.equal(albums[0].id, 1)
  assert.equal(albums.length, 2)
  const tracks = await client.tracks(1)
  assert.equal(tracks.length, 2)
  assert.equal(JSON.stringify(tracks).includes('temporary'), false)
  await assert.rejects(client.tracks(-1))
})
test('un favorito se puede vincular solo a un recuerdo del mismo juego', () => {
  const file = path.join(folder(), 'ecos.sqlite')
  const db = open(file)
  for (const titulo of ['A', 'B'])
    db.actions.game({ titulo, nombre: 'Mi partida', info: {} })
  db.actions.memory({ aventura: 1, fecha: 100, nota: 'Una noche' })
  const track = {
    id: 5,
    title: 'V',
    artist: 'Artista',
    album: { id: 123 },
    available: true,
  }
  db.actions.songFavorite({ juego: 1, track })
  db.actions.echo({ recuerdo: 1, juego: 1, track })
  assert.throws(() => db.actions.echo({ recuerdo: 1, juego: 2, track }))
  db.close()
  const again = open(file)
  assert.equal(again.snapshot().favorites[0].datos.title, 'V')
  assert.equal(again.snapshot().echoes.length, 1)
  again.actions.remove({ kind: 'memory', id: 1 })
  assert.equal(again.snapshot().echoes.length, 0)
  assert.equal(again.snapshot().favorites.length, 1)
  again.close()
})

test('fijar una aventura prevalece sobre la sesión más reciente sin modificarla', (t) => {
  const { db, api, advance } = example(t)
  db.link(1, 'E:/juego.exe')
  const w = tracker(db, () => {})
  db.start(2)
  api.pin({ juego: 1, aventura: 1 })
  assert.equal(db.active().aventura, 2)
  advance(4000)
  db.end(2)
  w.sample(['E:/juego.exe'])
  assert.equal(db.active().aventura, 1)
  assert.equal(db.snapshot().games[0].elegida, 1)
  assert.throws(() => api.pin({ juego: 2, aventura: 1 }))
  api.pin({ juego: 1, aventura: null })
  assert.equal(db.snapshot().games[0].elegida, null)
})
test('la cápsula conserva una copia, oculta la carta y respeta la fecha', (t) => {
  const { api, db, advance } = example(t)
  const foto = 'data:image/jpeg;base64,/9j/2Q=='
  api.memory({ aventura: 1, nota: '', fecha: 500, foto })
  const input = {
    aventura: 1,
    carta: 'Para el futuro',
    fecha: 110000,
    recuerdo: 1,
  }
  assert.throws(() => api.seal({ ...input, aventura: 2 }))
  assert.throws(() => api.seal({ ...input, fecha: 500 }))
  const id = api.seal(input)
  api.remove({ kind: 'memory', id: 1 })
  assert.equal(JSON.stringify(db.snapshot()).includes(input.carta), false)
  assert.throws(() => api.reveal({ id }))
  advance(10000)
  assert.equal(api.reveal({ id }).foto, foto)
  assert.equal(api.reveal({ id }).carta, input.carta)
  assert.equal(db.snapshot().capsules[0].abierta, 110000)
})

test('Rareza centralizada con umbrales exactos y sin inventar porcentajes', () => {
  const { rarity } = require('./generated/medals.cjs')
  for (const [pct, tier] of [
    [100, 'bronze'],
    [30, 'bronze'],
    [29.99, 'silver'],
    [10, 'silver'],
    [9.99, 'gold'],
    [0, 'gold'],
    [-1, null],
    [null, null],
    [undefined, null],
    [101, null],
  ])
    assert.equal(rarity(pct), tier)
})
test('Revelar requiere premio y repetir conserva una sola distinción', (t) => {
  const { db, api } = example(t)
  const show = () => api.revealTrophy({ juego: 1, origen: 'steam' })
  assert.throws(show)
  saveVerified(db, {
    entries: [{ done: true, code: 'A', at: 10, name: 'Final' }],
  })
  assert.equal(db.snapshot().reveals.length, 0)
  show()
  show()
  saveVerified(db, {
    entries: [
      { done: true, code: 'A' },
      { done: false, code: 'B' },
    ],
  })
  assert.equal(db.snapshot().reveals.length, 1)
  assert.equal(db.snapshot().eclipses[0].ultimo, 'Final')
})

test('Cerrar y abrir conserva tanto la revelación pendiente como la vista', (t) => {
  const file = path.join(folder(), 'premio.sqlite')
  let db = open(file)
  db.actions.game({ titulo: 'Juego', nombre: 'Aventura', info: {} })
  saveVerified(db, {
    entries: [{ done: true, code: 'A', at: 10, name: 'Final' }],
  })
  db.close()
  db = open(file)
  assert.equal(db.snapshot().reveals.length, 0)
  assert.equal(db.snapshot().eclipses.length, 1)
  db.actions.revealTrophy({ juego: 1, origen: 'steam' })
  db.close()
  db = open(file)
  t.after(() => db.close())
  assert.equal(db.snapshot().reveals.length, 1)
  assert.equal(db.snapshot().eclipses.length, 1)
})
test('Steam no otorga Eclipse con un catálogo incompleto', async (t) => {
  const { db } = example(t),
    steamid = '12345678901234567'
  const client = require('./steam.cjs')(
    db,
    () => {},
    async (url) => ({
      ok: true,
      json: async () =>
        url.pathname.includes('GetSchemaForGame')
          ? {
              game: {
                availableGameStats: {
                  achievements: [{ name: 'A' }, { name: 'B' }],
                },
              },
            }
          : {
              playerstats: {
                success: true,
                steamID: steamid,
                achievements: [{ apiname: 'A', achieved: 1 }],
              },
            },
    }),
  )
  await assert.rejects(
    client.sync({ id: 1, steamid, appid: '1', key: 'A'.repeat(32) }),
  )
  assert.equal(db.snapshot().eclipses.length, 0)
})

for (const name of ['eclipse']) {
  test('Modelo GLB válido, autónomo y con geometría · ' + name, async () => {
    const bytes = fs.readFileSync(path.join(__dirname, 'assets', name + '.glb'))
    const report = await require('gltf-validator').validateBytes(bytes)
    assert.equal(report.issues.numErrors, 0)
    assert.equal(report.issues.numWarnings, 0)
    const gltf = JSON.parse(
      bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
    )
    assert.ok(gltf.meshes.length > 50)
    assert.ok(gltf.buffers.every((b) => !b.uri))
  })
}

test('Eclipse elige temas disponibles por popularidad y descarta secuelas y versiones', async () => {
  const service = require('./music.cjs').musicService(async (url) => {
    if (url.includes('search/album'))
      return {
        ok: true,
        json: async () => ({
          data: [
            { id: 1, title: 'Orbital 2 (Original Soundtrack)' },
            { id: 2, title: 'Orbital (Original Soundtrack)' },
            { id: 3, title: 'Orbital (Piano Version)' },
          ],
        }),
      }
    assert.match(url, /album\/2\//)
    return {
      ok: true,
      json: async () => ({
        data: [
          { id: 11, title: 'Intro', rank: 4, preview: 'ok' },
          { id: 12, title: 'Final', rank: 80, preview: 'ok' },
          { id: 13, title: 'Final Remix', rank: 200, preview: 'ok' },
          { id: 14, title: 'Invisible', rank: 500 },
        ],
      }),
    }
  })
  assert.equal((await service.theme('Orbital')).id, 12)
  assert.equal(await service.theme('Sin coincidencia'), null)
})

test('Firmas reproducibles para títulos nuevos y estilos diferentes con igual paleta', () => {
  const { signatureFor, repeatable } = require('./signature.js')
  const signature = (titulo) => signatureFor({ titulo, info: {} }, 'neon')
  assert.equal(signature('Hollow Knight: Silksong').motif, 'silk')
  assert.equal(signature('Cyberpunk 2077').motif, 'signal')
  assert.equal(signature('GTA V').motif, 'street')
  assert.equal(signature('Grand Theft Auto V').motif, 'street')
  const seed = signature('Un nuevo juego').seed
  assert.notEqual(seed, signature('Otro juego').seed)
  assert.equal(repeatable(seed)(), repeatable(seed)())
})

test('Exportación asíncrona íntegra y exclusiva', async (t) => {
  const { db, api } = example(t)
  const file = path.join(folder(), 'copia.sqlite')
  api.memory({ aventura: 1, fecha: 100, nota: 'Prueba de exportación' })
  await db.exportCopy(file)
  api.remove({ kind: 'memory', id: 1 })
  await assert.rejects(db.exportCopy(file), /nuevo/)
  const copy = open(file)
  t.after(() => copy.close())
  assert.equal(copy.snapshot().memories[0].nota, 'Prueba de exportación')
})
test('El detector respeta la última partida y la fijada sin cargar la biblioteca', (t) => {
  const { db, api, advance } = example(t)
  db.link(1, 'E:/juego.exe')
  db.start(1)
  advance(1000)
  db.end(1)
  db.snapshot = () => {
    throw Error('lectura completa')
  }
  const w = tracker(db, () => {})
  w.sample(['E:/juego.exe'])
  assert.equal(db.active().aventura, 1)
  advance(1000)
  db.end(1)
  api.pin({ juego: 1, aventura: 2 })
  w.sample(['E:/juego.exe'])
  assert.equal(db.active().aventura, 2)
})
test('El puente rechaza operaciones desconocidas, datos inválidos y pruebas fuera de su perfil', () => {
  const { accepts } = require('./generated/ipc.cjs')
  for (const action of [
    '__proto__',
    'constructor',
    'snapshot',
    'trialProgress',
    'small',
    'museumTest',
    'exportCopy',
  ])
    assert.equal(accepts(action, {}), false)
  assert.equal(accepts('trialProgress', 57, true), true)
  assert.equal(accepts('prefs', { key: 'secreto' }), false)
  assert.equal(accepts('start', { id: -1 }), false)
  assert.equal(accepts('end', { id: '1' }), false)
  assert.equal(accepts('steam', { id: 1, key: [] }), false)
  assert.equal(accepts('state'), true)
  assert.equal(accepts('pin', { juego: 1, aventura: null }), true)
})

test('Sin catálogo no se concede Eclipse ni Plus', (t) => {
  const { db } = example(t)
  assert.throws(() => db.ledger.plus(1))
  assert.equal(db.snapshot().eclipses.length, 0)
  assert.throws(() => db.ledger.reveal(1, 'eclipse'))
})
test('Steam conserva fecha y rareza al ganar, excluye edición manual y aguanta un DLC', (t) => {
  const { db } = example(t)
  const save = (percent, done = true, extra = []) =>
    saveVerified(db, {
      entries: [{ code: 'a', name: 'A', done, percent, at: 33 }, ...extra],
    })
  save(45, false)
  const { id } = db.ledger.list()[0]
  for (const op of ['edit', 'remove', 'confirm'])
    assert.throws(() => db.ledger.edit({ id, op }))
  assert.throws(() => db.ledger.plus(1))
  save(6)
  save(70, true, [{ code: 'b', name: 'B', done: false }])
  const first = db.ledger.read(id)
  assert.equal(first.tier, 'gold')
  assert.equal(db.ledger.list().find((x) => x.id === id).pct, 6)
  assert.equal(db.ledger.list().filter((x) => x.tier === 'eclipse').length, 1)
  assert.throws(() => db.ledger.plus(1))
  assert.equal(
    db.snapshot().medals.some((x) => x.tier === 'eclipse'),
    false,
  )
  save(70, true, [{ code: 'b', name: 'B', done: true }])
  db.ledger.plus(1)
  assert.equal(db.ledger.list().length, 4)
})
function legacyGoals(t) {
  const file = path.join(folder(), 'legacy-goals.sqlite')
  const old = open(file, () => 100000)
  old.actions.game({ titulo: 'Juego', nombre: 'Primera', info: {} })
  old.actions.adventure({ juego: 1, nombre: 'Segunda', info: {} })
  old.close()
  const raw = new DatabaseSync(file)
  raw.exec("INSERT INTO collections(juego,edition) VALUES(1,'A')")
  for (const [code, detector] of [
    ['map', 'manual'],
    ['journal', 'journal'],
    ['intent', 'intent'],
    ['close', 'manual'],
  ]) {
    raw
      .prepare(
        "INSERT INTO medals(juego,source,code,name,tier,method,detector,reference) VALUES (1,'local',?,?,'silver',?,?,'Ficha')",
      )
      .run(code, code, code === 'journal' ? 'auto' : 'manual', detector)
  }
  raw.close()
  const db = open(file, () => 100000)
  t.after(() => db.close())
  return { db, api: db.actions }
}
test('Catálogo permanente, recuerdos por partida y cierre de Savepoint', (t) => {
  const { db, api } = legacyGoals(t)
  const items = db.ledger.list()
  assert.equal(items.length, 4)
  assert.ok(items.every((m) => m.pct === null))
  db.ledger.create(1, 'B', 'puzles', 'Otro')
  assert.equal(db.ledger.list().length, 4)
  api.game({ titulo: 'Segundo juego', info: {}, nombre: 'A' })
  const manual = items.find((m) => m.code === 'map')
  assert.throws(() =>
    db.ledger.edit({ id: manual.id, op: 'confirm', adventure: 3 }),
  )
  db.ledger.edit({
    id: manual.id,
    op: 'edit',
    name: 'Editado',
    description: 'Metas',
    tier: 'silver',
  })
  db.ledger.edit({
    id: manual.id,
    op: 'confirm',
    adventure: 2,
    at: 80000,
    note: 'Recuerdo',
    difficulty: 'Media',
  })
  assert.throws(() => db.ledger.edit({ id: manual.id, op: 'remove' }))
  assert.throws(() => db.ledger.plus(1))
  const memory = items.find((m) => m.code === 'journal')
  assert.throws(() => db.ledger.edit({ id: memory.id, op: 'confirm' }))
  api.memory({ aventura: 1, fecha: 100, nota: 'Día' })
  db.ledger.detect(1)
  assert.equal(db.ledger.read(memory.id).done, 1)
  assert.equal(db.ledger.list().find((m) => m.code === 'intent').method, 'semi')
  for (const m of db.ledger.list().filter((m) => !m.done))
    db.ledger.edit({ id: m.id, op: 'confirm' })
  db.ledger.plus(1)
  db.ledger.detect(1)
  assert.equal(db.ledger.list().length, 6)
  assert.equal(
    db.ledger.list().find((m) => m.id === manual.id).note,
    'Recuerdo',
  )
})
test('Avances Java se leen sin escribir y solo se desbloquean eventos observados', async (t) => {
  const { db, api } = example(t)
  api.game({ id: 1, titulo: 'Minecraft', info: {} })
  db.ledger.create(1, 'Java', '', '')
  const dir = path.join(folder(), 'advancements')
  fs.mkdirSync(dir)
  const file = path.join(dir, '12345678-1234-1234-1234-123456789012.json')
  const raw = JSON.stringify({
    'minecraft:story/mine_diamond': {
      done: true,
      criteria: { diamond: '2025' },
    },
    'minecraft:end/kill_dragon': { done: false, criteria: {} },
  })
  fs.writeFileSync(file, raw)
  const { readEvents } = require('./providers.cjs')
  const events = await readEvents(file)
  db.ledger.attach(1, file)
  db.ledger.detect(1, events, 1)
  db.ledger.detect(1, events, 1)
  assert.deepEqual(
    db.ledger
      .list()
      .filter((m) => m.done)
      .map((m) => m.code),
    ['diamond'],
  )
  assert.equal(fs.readFileSync(file, 'utf8'), raw)
  await assert.rejects(readEvents(path.join(dir, 'random.json')))
})
test('OpenID exige confirmación directa, nonce reciente, endpoint y retorno firmados', async () => {
  const { verify } = require('./openid.cjs')
  const id = '76561198000000000',
    identity = 'https://steamcommunity.com/openid/id/' + id
  const origin = 'http://127.0.0.1:1234/steam/nonce'
  const p = new URLSearchParams()
  const fields = {
    op_endpoint: 'https://steamcommunity.com/openid/login',
    return_to: origin,
    claimed_id: identity,
    identity,
    response_nonce: new Date().toISOString().slice(0, 19) + 'Znonce',
    assoc_handle: 'test',
  }
  for (const [k, v] of Object.entries({
    ...fields,
    ns: 'http://specs.openid.net/auth/2.0',
    signed: Object.keys(fields).join(','),
    mode: 'id_res',
    sig: 'signature',
  }))
    p.set('openid.' + k, v)
  const reply = async (url, { body }) => {
    assert.equal(body.get('openid.mode'), 'check_authentication')
    return { ok: true, text: async () => 'is_valid:true\n' }
  }
  assert.equal(await verify(p, origin, reply), id)
  await assert.rejects(verify(p, origin + 'other', reply))
  await assert.rejects(
    verify(p, origin, async () => ({
      ok: true,
      text: async () => 'is_valid:false',
    })),
  )
  p.set('openid.response_nonce', '2020-01-01T00:00:00Zabc')
  await assert.rejects(verify(p, origin, reply))
})
test('Borrar el último reto pendiente no concede Eclipse', (t) => {
  const { db } = example(t)
  assert.throws(() => db.ledger.create(1, '', '', ''), /tres retos/)
  assert.equal(db.ledger.collections().length, 0)
  db.ledger.create(
    1,
    '',
    'mundo abierto y coleccionables con puzles y múltiples finales',
    'Ficha',
  )
  const items = db.ledger.list()
  for (const x of items.slice(1)) db.ledger.edit({ id: x.id, op: 'confirm' })
  assert.throws(
    () => db.ledger.edit({ id: items[0].id, op: 'remove' }),
    /pendiente/,
  )
  assert.equal(db.snapshot().eclipses.length, 0)
})
test('La migración conserva un Eclipse personal antiguo sin confundirlo con Steam', () => {
  const file = path.join(folder(), 'old.sqlite')
  let db = open(file)
  db.actions.game({
    titulo: 'Histórico',
    info: { cien: true },
    nombre: 'Origen',
  })
  db.close()
  const legacy = new DatabaseSync(file)
  legacy.exec("DELETE FROM trophy_meta WHERE k='version'")
  legacy.close()
  db = open(file)
  assert.equal(db.ledger.list()[0].reference, 'Legado personal')
  db.close()
  db = open(file)
  assert.equal(db.ledger.list().length, 1)
  db.close()
})

test('Steam combina esquema español y porcentajes, conserva premios y rechaza duplicados entre fichas', async (t) => {
  const { db, api } = example(t),
    steamid = '76561198000000000'
  let unlocked = false,
    percent = 11,
    requests = 0
  const notices = []
  const service = require('./steam.cjs')(
    db,
    () => {},
    async (url) => {
      let payload
      if (url.pathname.includes('GetGlobalAchievement')) {
        requests++
        payload = {
          achievementpercentages: {
            achievements: [{ name: 'a', percent: String(percent) }],
          },
        }
      } else if (url.pathname.includes('GetSchema')) {
        assert.equal(url.searchParams.get('l'), 'spanish')
        payload = {
          game: {
            availableGameStats: {
              achievements: [
                {
                  name: 'a',
                  displayName: 'Victoria',
                  description: 'Descripción',
                  icon: 'https://cdn.cloudflare.steamstatic.com/steamcommunity/public/a.jpg',
                },
              ],
            },
          },
        }
      } else
        payload = {
          playerstats: {
            steamID: steamid,
            success: true,
            achievements: [
              {
                apiname: 'a',
                achieved: +unlocked,
                unlocktime: unlocked ? 123 : 0,
              },
            ],
          },
        }
      return { ok: true, json: async () => payload }
    },
    (_, items) => notices.push(items),
  )
  const credentials = { id: 1, appid: '7', steamid, key: 'c'.repeat(32) }
  await service.sync(credentials)
  await service.sync({ id: 1 })
  assert.equal(requests, 1)
  assert.equal(db.ledger.list()[0].tier, 'silver')
  unlocked = true
  percent = 1
  await service.sync({ id: 1 })
  assert.equal(requests, 2)
  const a = db.ledger.list().find((m) => m.code === 'a')
  assert.equal(a.name, 'Victoria')
  assert.equal(a.description, 'Descripción')
  assert.equal(a.at, 123000)
  assert.ok(a.icon)
  assert.equal(a.tier, 'gold')
  assert.equal(notices.length, 1)
  assert.equal(notices[0].length, 2)
  unlocked = false
  await service.sync({ id: 1 })
  assert.equal(db.steamData(1).entries[0].done, true)
  api.game({ titulo: 'Otra edición', nombre: 'B', info: {} })
  await assert.rejects(service.sync({ ...credentials, id: 2 }))
})
test('El modo local genera sin red y evita mezclar juegos con nombres parecidos', async (t) => {
  const { db, api } = example(t)
  api.prefs({ offline: true })
  api.game({ id: 1, titulo: 'Minecraft Dungeons', info: {} })
  const p = require('./providers.cjs').providers(
    db,
    () => {},
    () => {},
    {
      search() {
        assert.fail('Consulta inesperada')
      },
    },
  )
  await p.generate(1, 'Local')
  assert.equal(
    db.ledger.list().some((x) => x.code === 'dragon'),
    false,
  )
  assert.ok(db.ledger.list().every((x) => x.pct === null))
})

test(
  'El observador Java registra un cambio en sesión y se detiene al salir',
  { timeout: 9000 },
  async (t) => {
    const { db, api } = example(t)
    api.game({ id: 1, titulo: 'Minecraft', info: {} })
    db.ledger.create(1, 'Java', '', '')
    const dir = path.join(folder(), 'advancements')
    fs.mkdirSync(dir)
    const file = path.join(dir, '12345678-1234-1234-1234-123456789012.json')
    const write = (d, n) =>
      fs.writeFileSync(
        file,
        JSON.stringify({
          'minecraft:story/mine_diamond': {
            done: d,
            criteria: { diamond: '2025' },
          },
          'minecraft:story/enter_the_nether': {
            done: n,
            criteria: { newWorld: '2025' },
          },
        }),
      )
    write(false, false)
    const notices = []
    const p = require('./providers.cjs').providers(
      db,
      () => {},
      (_, items) => notices.push(items),
      {},
    )
    t.after(() => p.stop())
    await p.link(1, file)
    db.start(2)
    p.watch()
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    await wait(200)
    write(true, false)
    for (let i = 0; i < 30 && !notices.length; i++) await wait(100)
    assert.equal(notices.length, 1)
    assert.equal(
      db.ledger.list().find((m) => m.code === 'diamond').adventure,
      2,
    )
    db.end(2)
    p.watch()
    write(true, true)
    await wait(1100)
    assert.equal(notices.length, 1)
    assert.equal(db.ledger.list().find((m) => m.code === 'nether').done, 0)
  },
)

test('Una cuenta incorpora toda la biblioteca, mezcla por AppID confirmado y conserva el diario', async (t) => {
  const { db, api } = example(t)
  const steamid = '76561198000000000',
    key = 'c'.repeat(32)
  api.game({ id: 1, titulo: 'Juego', info: { appid: 1 } })
  api.memory({ aventura: 1, fecha: 100, nota: 'Nota original' })
  api.game({
    titulo: 'Mi nombre local',
    nombre: 'Mi partida',
    info: { appid: 2, fav: true },
  })
  let saved,
    logins = 0
  const vault = {
    save: async (id, k, valid) => {
      if (valid()) saved = { id, k }
    },
    load: async (id) => (saved?.id === id ? saved.k : undefined),
    forget: () => (saved = undefined),
  }
  const login = async () => {
    logins++
    return steamid
  }
  const queried = []
  const request = async (url) => {
    let payload
    if (url.pathname.includes('GetPlayerSummaries'))
      payload = { response: { players: [{ steamid, personaname: 'Cuenta' }] } }
    else if (url.pathname.includes('GetOwnedGames'))
      payload = {
        response: {
          games: [
            { appid: 1, name: 'JUEGO', playtime_forever: 100 },
            { appid: 2, name: 'Otro nombre' },
            { appid: 3, name: 'Nuevo' },
            { appid: 3, name: 'Nuevo' },
            { appid: 4, name: 'Sin catálogo' },
          ],
        },
      }
    else if (url.pathname.includes('GetGlobalAchievement'))
      payload = {
        achievementpercentages: {
          achievements: [{ name: 'a', percent: '12' }],
        },
      }
    else if (url.pathname.includes('GetSchema'))
      payload = {
        game: {
          availableGameStats: {
            achievements: [
              { name: 'a', displayName: 'Victoria' },
              { name: 'b' },
            ],
          },
        },
      }
    else {
      const appid = url.searchParams.get('appid')
      queried.push(appid)
      if (appid === '4') throw Error('Sin catálogo')
      payload = {
        playerstats: {
          steamID: steamid,
          success: true,
          achievements: [
            { apiname: 'a', achieved: 1, unlocktime: 123 },
            { apiname: 'b', achieved: 0 },
          ],
        },
      }
    }
    return { ok: true, json: async () => payload }
  }
  const client = () =>
    require('./steam.cjs')(
      db,
      () => {},
      request,
      () => assert.fail('Importación histórica con avisos'),
      { vault, login, delay: 0 },
    )
  const wait = async (s) => {
    for (let i = 0; i < 100 && s.status().checked !== 4; i++)
      await new Promise((r) => setTimeout(r, 5))
    assert.equal(s.status().checked, 4)
  }
  const s = client()
  await s.login()
  await s.connect(key, true)
  await wait(s)
  assert.deepEqual(queried, ['1', '2', '3', '4'])
  assert.equal(s.status().loaded, 3)
  assert.equal(s.status().unavailable, 1)
  const state = db.snapshot()
  assert.equal(state.games.length, 4)
  assert.equal(state.paths.length, 5)
  assert.equal(state.games.find((g) => g.id === 2).info.fav, true)
  assert.equal(state.games.find((g) => g.id === 1).info.steamMinutes, 100)
  assert.equal(state.memories[0].nota, 'Nota original')
  assert.equal(state.medals.filter((m) => m.done).length, 3)
  assert.equal(state.medals.filter((m) => !m.done).length, 3)
  assert.equal(JSON.stringify(state).includes(key), false)
  s.stop()
  const restored = client()
  await restored.restore()
  await wait(restored)
  assert.equal(logins, 1)
  assert.equal(restored.online(), true)
  await restored.refresh()
  await wait(restored)
  assert.equal(db.snapshot().games.length, 4)
  assert.equal(db.snapshot().medals.length, 6)
  restored.logout()
  assert.equal(saved, undefined)
  assert.equal(restored.online(), false)
  assert.equal(db.snapshot().medals.length, 6)
})
test('Steam deja sin asociar títulos ambiguos y no cambia de cuenta en fichas existentes', () => {
  const { plan } = require('./generated/steam-library.cjs')
  const owned = [
    { id: 1, name: 'A' },
    { id: 2, name: 'A' },
    { id: 3, name: 'B' },
    { id: 4, name: 'C' },
  ]
  const local = [
    { id: 1, titulo: 'A', info: {} },
    { id: 2, titulo: 'B', steamid: 'otro', linked: '3', info: {} },
    { id: 3, titulo: 'C', info: { appid: 88 } },
  ]
  assert.equal(plan(owned, local, 'yo').length, 0)
})
test('Cerrar la cuenta cancela una descarga pendiente y el modo local conserva el progreso', async (t) => {
  const { db } = example(t)
  const steamid = '76561198000000000',
    key = 'b'.repeat(32)
  db.actions.game({ id: 1, titulo: 'Juego', info: { appid: 1 } })
  let resolve
  const request = async (url) => {
    if (url.pathname.includes('GetPlayerSummaries'))
      return {
        ok: true,
        json: async () => ({ response: { players: [{ steamid }] } }),
      }
    if (url.pathname.includes('GetOwnedGames'))
      return {
        ok: true,
        json: async () => ({
          response: { games: [{ appid: 1, name: 'Juego' }] },
        }),
      }
    if (url.pathname.includes('GetPlayerAchievements'))
      await new Promise((r) => (resolve = r))
    return {
      ok: true,
      json: async () => ({
        playerstats: {
          success: true,
          steamID: steamid,
          achievements: [{ apiname: 'a', achieved: 1 }],
        },
        game: { availableGameStats: { achievements: [{ name: 'a' }] } },
      }),
    }
  }
  const s = require('./steam.cjs')(
    db,
    () => {},
    request,
    () => {},
    { login: async () => steamid },
  )
  await s.login()
  await s.connect(key)
  s.logout()
  resolve()
  await new Promise((r) => setTimeout(r, 25))
  assert.equal(db.steamData(1), null)
  assert.equal(s.ids().length, 0)
})

test('Borrado reversible, segunda sincronización y recuperación de vínculos', (t) => {
  const { db, api } = example(t),
    profile = { steamid: '76561198000000000' },
    list = [{ id: 12, name: 'Juego', minutes: 1 }]
  api.memory({ aventura: 1, fecha: 100, nota: 'Mi recuerdo' })
  api.game({ id: 1, titulo: 'Juego', info: { appid: 12 } })
  db.link(1, 'game.exe')
  db.reconcileSteam(profile, list)
  db.cacheHero(1, 12, Buffer.from('abc'))
  assert.equal(db.snapshot().games[0].fondo, 1)
  db.start(1)
  assert.throws(() => db.setRemoved(1, true), /sesión/)
  db.end(1)
  db.setRemoved(1, true)
  assert.deepEqual(db.reconcileSteam(profile, list), [])
  const state = db.snapshot()
  for (const key of ['games', 'sessions', 'paths', 'memories'])
    assert.equal(state[key].length, 0)
  assert.equal(db.links().length, 0)
  db.setRemoved(1, false)
  assert.equal(db.reconcileSteam(profile, list)[0].id, 1)
  assert.equal(db.snapshot().memories[0].nota, 'Mi recuerdo')
  assert.equal(db.links().length, 1)
})
test('Steam recoge altas y minutos en segundo plano sin rescatar retirados', async (t) => {
  const { db } = example(t),
    steamid = '76561198000000000',
    games = [{ appid: 2, name: 'Juego' }]
  db.actions.game({ id: 1, titulo: 'Juego', info: { appid: 2 } })
  const request = async (url) => ({
    ok: true,
    json: async () =>
      url.pathname.includes('GetOwnedGames')
        ? { response: { games } }
        : url.pathname.includes('GetPlayerSummaries')
          ? { response: { players: [{ steamid }] } }
          : {
              playerstats: {
                steamID: steamid,
                success: true,
                achievements: [],
              },
            },
  })
  const s = require('./steam.cjs')(
    db,
    () => {},
    request,
    () => {},
    { login: async () => steamid, delay: 0 },
  )
  t.after(() => s.stop())
  await s.login()
  await s.connect('f'.repeat(32))
  games.push({ appid: 3, name: 'Nuevo' })
  games[0].playtime_forever = 65
  await s.checkLibrary(true)
  assert.equal(
    db.snapshot().games.find((g) => g.id === 1).info.steamMinutes,
    65,
  )
  assert.equal(db.snapshot().games.length, 2)
  db.setRemoved(1, true)
  s.exclude(1)
  await s.checkLibrary(true)
  assert.equal(db.snapshot().games.length, 1)
  assert.deepEqual(s.ids(), [2])
})
test('Knox reemplaza metas genéricas una sola vez y conserva favoritas', (t) => {
  const { db, api } = legacyGoals(t)
  const first = db.ledger.list()[0]
  db.ledger.edit({ id: first.id, op: 'star' })
  api.game({ id: 1, titulo: 'Project Zomboid', info: {} })
  for (let i = 0; i < 2; i++) db.ledger.create(1, '', '', '', true)
  const list = db.ledger.list()
  assert.equal(list.filter((m) => m.code.startsWith('knox-')).length, 14)
  assert.ok(list.find((m) => m.id === first.id)?.favorite)
  assert.equal(list.length, 15)
})
test('Red Dead Redemption II elige la grabación del álbum oficial', async () => {
  const service = require('./music.cjs').musicService(async (url) => {
    assert.ok(url.endsWith('/track/688442482'))
    return {
      ok: true,
      json: async () => ({
        id: 688442482,
        preview: 'ok',
        title: 'Unshaken',
        artist: { name: "D'Angelo" },
        album: { id: 123, title: 'The Music of Red Dead Redemption 2' },
      }),
    }
  })
  for (const title of [
    'Red Dead Redemption 2',
    'Red Dead Redemption II',
    'Red Dead Redemption 2: Ultimate Edition',
  ])
    assert.equal((await service.theme(title)).title, 'Unshaken')
})

test('La selección musical descarta imitaciones, álbumes homónimos y secuelas', async () => {
  const service = require('./music.cjs').musicService(async (url) => {
    if (url.includes('search/album'))
      return {
        ok: true,
        json: async () => ({
          data: [
            'Orbital Soundtrack Type',
            'Music from Orbital 2 Soundtrack',
            'Orbital',
            'The Music of Orbital (Original Soundtrack)',
          ].map((title, i) => ({ id: i + 1, title })),
        }),
      }
    if (!url.includes('album/4/')) throw Error('Álbum ajeno')
    return {
      ok: true,
      json: async () => ({
        data: [
          { id: 88, title: 'Main Theme', preview: 'ok', rank: 4 },
          { id: 89, title: 'Other', preview: 'ok', rank: 99999 },
        ],
      }),
    }
  })
  assert.equal((await service.theme('Orbital')).id, 88)
})

test('Retos por mecánica, negaciones, edición y variantes', () => {
  const { generate } = require('./generated/medals.cjs')
  const goals = (title, text = '', mode = '') =>
    generate(title, text, mode, 'Ficha')
  assert.equal(
    goals('Sin ficha', 'No hay jefes finales ni misiones secundarias.').length,
    0,
  )
  assert.equal(goals('Juego', 'Mundo abierto y coleccionables').length, 2)
  assert.equal(goals('Factorio', 'Building automated factories').length, 3)
  assert.equal(goals('Grand Theft Auto V Enhanced').length, 5)
  assert.ok(
    goals('Minecraft', '', 'Bedrock').every((x) => x.detector === 'manual'),
  )
  assert.ok(
    goals('Minecraft: Java Edition').some(
      (x) => x.detector === 'minecraft:end/kill_dragon',
    ),
  )
  assert.ok(
    !goals('Project Zomboid', '', 'Helicóptero desactivado').some(
      (x) => x.code === 'knox-heli',
    ),
  )
})
test('El borrador no escribe hasta confirmar y rechaza códigos ajenos', async (t) => {
  const { db, api } = example(t)
  api.prefs({ offline: true })
  api.game({ id: 1, titulo: 'Project Zomboid', info: {} })
  const p = require('./providers.cjs').providers(
    db,
    () => {},
    () => {},
    {},
  )
  const { goals, token } = await p.preview(1, '')
  assert.equal(db.ledger.list().length, 0)
  assert.throws(() => p.accept(1, token, ['x', 'y', 'z'], false))
  assert.equal(db.ledger.collections().length, 0)
  const codes = goals.filter((x) => !x.optional).map((x) => x.code)
  p.accept(1, token, codes, false)
  assert.equal(db.ledger.list().length, 9)
  assert.throws(() => p.accept(1, token, codes, false))
})

test('Configuración y protocolos de lanzamiento sin aceptar argumentos arbitrarios', async (t) => {
  const { db } = example(t)
  const {
    validGame,
    validFolder,
    config,
    play,
  } = require('./generated/launchers.cjs')
  const uris = []
  for (const mode of ['steam', 'epic'])
    await play(
      config(mode, mode === 'steam' ? '1234' : 'a:b:c'),
      null,
      async (url) => uris.push(url),
    )
  assert.deepEqual(uris, [
    'steam://rungameid/1234',
    'com.epicgames.launcher://apps/a%3Ab%3Ac?action=launch&silent=true',
  ])
  for (const mode of ['steam', 'gog', 'epic', 'other'])
    assert.throws(() => config(mode, 'id&action=install'))
  db.configure(1, config('gog', '231'))
  assert.deepEqual(
    db.snapshot().games.find((g) => g.id === 1).launch,
    db.registrations().find((g) => g.id === 1).launch,
  )
  assert.equal(validFolder('D:\\'), false)
  assert.equal(validFolder('D:\\Steam\\steamapps\\common'), false)
  assert.ok(validGame('D:\\Juego\\game-Win64-Shipping.exe'))
  for (const name of [
    'Steam',
    'GameLauncher',
    'CrashReportClient',
    'unins000',
    'EasyAntiCheat',
    'updater',
    'GalaxyClient',
  ])
    assert.equal(validGame('D:\\Juego\\' + name + '.exe'), false)
})
test('Detección opcional, sesión única y asociación de fotos', (t) => {
  const { db, advance } = example(t)
  let enabled = false
  const path = 'D:\\Juego\\game.exe'
  db.link(1, path)
  const w = tracker(
    db,
    () => {},
    () => enabled,
  )
  w.sample([path])
  assert.equal(db.active(), undefined)
  enabled = true
  w.sample([path, path])
  const s = db.active()
  advance(15000)
  db.pulse()
  db.savePhoto(s.id, {
    aventura: s.aventura,
    fecha: s.inicio,
    nota: '',
    foto: 'data:image/jpeg;base64,/9j/2Q==',
  })
  assert.equal(db.snapshot().memories[0].sesion, s.id)
  w.sample([path])
  assert.equal(db.active().id, s.id)
  w.sample([])
  w.sample([])
  assert.equal(db.active(), undefined)
  assert.equal(db.snapshot().sessions.length, 1)
})

test('Actualización de seguimiento con copia legible y preferencias persistentes', () => {
  const file = path.join(folder(), 'anterior.sqlite')
  const old = open(file)
  old.actions.game({ titulo: 'Prueba', nombre: 'Ruta', info: {} })
  old.actions.prefs({ detect: true, clipKey: 'Control+Shift+F11' })
  old.close()
  const previous = new DatabaseSync(file)
  previous.exec('DROP TABLE fotos_sesion')
  previous.close()
  const next = open(file, () => 2500)
  assert.equal(next.preferences().clipKey, 'Control+Shift+F11')
  next.close()
  const backup = new DatabaseSync(file + '.antes-automatico-2500.sqlite', {
    readOnly: true,
  })
  assert.equal(
    backup.prepare('PRAGMA integrity_check').get().integrity_check,
    'ok',
  )
  assert.equal(
    backup.prepare('SELECT titulo FROM juegos').get().titulo,
    'Prueba',
  )
  backup.close()
})

test('Jugar abre inmediatamente y espera al lanzador sin duplicar la sesión', (t) => {
  const { db, advance } = example(t)
  const changes = []
  const w = tracker(db, (id) => changes.push(id))
  w.launch(1, db.launchPath(1))
  const s = db.active()
  assert.equal(s.inicio, 100000)
  for (let i = 0; i < 5; i++) {
    advance(3000)
    w.sample([])
  }
  assert.equal(db.active().id, s.id)
  assert.throws(() => w.launch(1, 2))
  w.sample([], [1])
  assert.equal(w.waiting(1), false)
  db.link(1, 'D:\\Prueba\\Juego.exe')
  w.sample(['D:\\Prueba\\Juego.exe'])
  advance(5000)
  w.sample([])
  w.sample([])
  assert.deepEqual(changes, [undefined, s.id])
  assert.equal(db.snapshot().sessions.length, 1)
  db.actions.journal({ id: s.id, nota: 'Genial' })
  const m = db.snapshot().memories[0]
  assert.equal(m.sesion, s.id)
  assert.equal(m.aventura, s.aventura)
  assert.equal(m.fecha, 120000)
})
test('Agrupación por códigos oficiales, independiente del idioma y orden', () => {
  const { releaseGroups } = require('./generated/achievement-groups.cjs')
  const terraria = releaseGroups('105600')
  assert.equal(terraria.size, 137)
  assert.equal(new Set(terraria.values()).size, 5)
  assert.match(terraria.get('BENCHED'), /1\.4\.0\.1/)
  assert.match(terraria.get('BOOK_WORM'), /1\.4\.5\.0/)
  const cyber = releaseGroups('1091500')
  assert.equal(
    [...cyber.values()].filter((x) => x.startsWith('DLC')).length,
    13,
  )
  assert.equal(cyber.size, 57)
  const groups = [
    ['Base', 0, 'MAIN'],
    ['Extra', 99, 'BONUS'],
  ].map(([name, dlcappid, code], id) => ({
    id,
    name,
    archived: false,
    ispublic: true,
    developeronly: false,
    dlcappid,
    order: id,
    achievements: [{ api_name: code }],
  }))
  const result = releaseGroups(
    '123',
    JSON.stringify({ appid: 123, language: 'english', groups }),
  )
  assert.equal(result.get('BONUS'), 'DLC · Extra')
})
test('La selección musical puede saltar una muestra fallida del mismo álbum', async () => {
  const service = require('./music.cjs').musicService(async (url) => ({
    ok: true,
    json: async () => ({
      data: url.includes('search/album')
        ? [{ id: 1, title: 'Orbital (Original Game Soundtrack)' }]
        : [
            { id: 8, title: 'Main Theme', preview: 'a' },
            { id: 9, title: 'Dawn', preview: 'b' },
          ],
    }),
  }))
  assert.equal((await service.theme('Orbital', [8])).id, 9)
  assert.equal(await service.theme('Orbital', [8, 9]), null)
})

test('Steam externo sin exe exige dos señales de un único producto y respeta el cierre manual', (t) => {
  const { db, advance } = example(t)
  const changes = []
  let enabled = false
  const w = tracker(
    db,
    (id) => changes.push(id),
    () => enabled,
  )
  const sample = () => w.sample([], [1])
  sample()
  sample()
  assert.equal(db.active(), undefined)
  enabled = true
  sample()
  w.sample([])
  w.sample([], [1, 2])
  sample()
  assert.equal(db.active(), undefined)
  sample()
  const s = db.active()
  assert.equal(s.aventura, db.launchPath(1))
  assert.equal(db.moments.approved(1), undefined)
  advance(40000)
  w.sample([])
  sample()
  assert.equal(db.active().id, s.id)
  w.sample([])
  w.sample([])
  assert.deepEqual(changes, [undefined, s.id])
  assert.equal(db.snapshot().sessions[0].fin - s.inicio, 40000)
  sample()
  sample()
  const a = db.active().aventura
  w.ignore(a)
  db.end(a)
  sample()
  sample()
  assert.equal(db.active(), undefined)
  w.sample([])
  sample()
  sample()
  assert.ok(db.active()?.auto)
})
test('Steam excluye identificadores inválidos, duplicados, ignorados y no instalados', () => {
  const { steamTargets } = require('./generated/tracker.cjs')
  const rows = Array.from({ length: 1000 }, (_, i) => ({
    id: i + 1,
    code: String(900000 + i),
    installed: true,
  }))
  rows[1].ignored = true
  rows[2].installed = false
  rows[3].code = rows[0].code
  rows[4].code = '4294967296'
  rows[5].code = '../x'
  const targets = steamTargets(rows)
  assert.equal(targets.size, 994)
  assert.equal(targets.get('900999'), 1000)
  assert.ok(!targets.has('900000'))
})
