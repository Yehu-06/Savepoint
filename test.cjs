const test = require('node:test')
test('Vitrina personal y primer Eclipse conservado tras una ampliación', (t) => {
  const { db, api } = example(t)
  api.exhibit({ juego: 1, datos: { theme: 'luna', story: 'Mi partida' } })
  assert.throws(() => api.exhibit({ juego: 1, datos: { photo: 999 } }), /foto/)
  db.saveSteam(1, { entries: [{ done: false, code: 'A' }], date: 5 })
  assert.equal(db.snapshot().eclipses.length, 0)
  db.saveSteam(1, { entries: [{ done: true, code: 'A', at: 10 }], date: 100 })
  db.saveSteam(1, {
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
    ['s12', 'w2', 's55'],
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

test('Fases exactas, cero logros y porcentaje sin redondear a Eclipse', () => {
  const phase = require('./trophy.js')
  assert.equal(phase(0, 0).level, 0)
  for (const [done, level] of [
    [0, 0],
    [14, 0],
    [15, 1],
    [28, 1],
    [29, 2],
    [42, 2],
    [43, 3],
    [56, 3],
    [57, 4],
  ])
    assert.equal(phase(done, 57).level, level)
  assert.equal(phase(42, 57).next, 1)
  assert.equal(phase(42, 57).percent, 73.7)
  assert.equal(phase(9999, 10000).level, 3)
  assert.equal(phase(3, 3).level, 4)
})
test('Revelar requiere premio y repetir conserva una sola distinción', (t) => {
  const { db, api } = example(t)
  const show = () => api.revealTrophy({ juego: 1, origen: 'steam' })
  assert.throws(show)
  db.saveSteam(1, {
    entries: [{ done: true, code: 'A', at: 10, name: 'Final' }],
  })
  assert.equal(db.snapshot().reveals.length, 0)
  show()
  show()
  db.saveSteam(1, {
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
  db.saveSteam(1, {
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
