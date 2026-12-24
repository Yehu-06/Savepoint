const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  { DatabaseSync } = require('node:sqlite'),
  open = require('./store.cjs')
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'univ-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return path.join(dir, 'sample.sqlite')
}
test('B05 migración atómica, copia, reapertura y recuperación', (t) => {
  for (const fail of [false, true]) {
    const f = fixture(t),
      d = new DatabaseSync(f)
    d.exec(
      "CREATE TABLE juegos(id INTEGER PRIMARY KEY,titulo TEXT UNIQUE COLLATE NOCASE); INSERT INTO juegos VALUES(7,'Ñ');" +
        (fail ? 'CREATE TABLE productos(dummy);' : ''),
    )
    d.close()
    if (fail) {
      assert.throws(() => open(f, () => 100))
      const original = new DatabaseSync(f)
      assert.equal(
        original.prepare('PRAGMA user_version').get().user_version,
        0,
      )
      original.exec('DROP TABLE productos')
      original.close()
    } else open(f, () => 100).close()
    fs.copyFileSync(f + '.antes-0.2-100.sqlite', f + '-restore')
    for (const name of [f, f + '-restore']) {
      if (fail && name !== f) {
        const r = new DatabaseSync(name)
        r.exec('DROP TABLE productos')
        r.close()
      }
      for (let i = 0; i < 2; i++) {
        const db = open(name)
        assert.equal(db.snapshot().games[0].id, 7)
        db.close()
      }
    }
  }
})

const owner = { steamid: '12345678901234567' }
test('I01 I02 I03 I04 C04 homónimos, cuentas y arte persistente', (t) => {
  for (const choice of ['confirm', 'ignore', 'separate']) {
    const f = fixture(t)
    let db = open(f)
    const api = db.actions,
      info = { tienda: 'Local' }
    api.game({ titulo: 'Futura Ñ', nombre: 'Uno', info })
    db.link(1, 'demo.exe')
    db.start(1)
    db.end(1)
    const before = db.snapshot()
    api.game({
      id: 1,
      titulo: 'Cambio',
      info: { appid: 91 },
      artRef: 's91',
      foto: 'data:image/jpeg;base64,YQ==',
    })
    db.close()
    db = open(f)
    const after = db.snapshot()
    assert.deepEqual(after.games[0], { ...before.games[0], imagen: 1 })
    for (const k of ['paths', 'sessions', 'medals', 'steam'])
      assert.deepEqual(before[k], after[k])
    const list = [{ id: 5, name: 'Futura Ñ', minutes: 1 }]
    db.reconcileSteam(owner, list)
    assert.equal(db.snapshot().matches.length, 1)
    db.actions.resolveMatch({ id: 5, target: 1, choice })
    db.reconcileSteam(owner, list)
    assert.equal(db.snapshot().games.length, choice === 'separate' ? 2 : 1)
    assert.equal(
      db.snapshot().games.find((x) => x.id === 1).info.appid,
      choice === 'confirm' ? 5 : undefined,
    )
    if (choice === 'confirm') {
      db.cacheHero(1, 5, Buffer.from('x'))
      assert.equal(db.snapshot().games[0].fondo, 0)
      assert.equal(db.artRequest().ref, 's91')
    }
    db.close()
  }
  const db = open(':memory:'),
    list = [1, 2, 3, 4].map((id) => ({ id, name: '同名', minutes: 1 }))
  for (let i = 0; i < 2; i++)
    assert.equal(db.reconcileSteam(owner, list).length, 4)
  assert.equal(db.snapshot().paths.length, 4)
  assert.equal(db.reconcileSteam({ steamid: 'other' }, list).length, 0)
  db.close()
})

test('D01-D04 destino independiente, pérdida de binario, traspaso y cambio de permisos', () => {
  const { platform, status, validGame } = require('./generated/launchers.cjs')
  assert.equal(platform({ info: { appid: 1, tienda: 'Otra' } }).mode, 'local')
  assert.equal(status('steam', false, true, true, true), 'review')
  for (const name of [
    'SpaceService',
    'LauncherQuest',
    'Game_BE',
    'javaw',
    'Game',
    'Overwatch',
  ])
    assert.equal(
      validGame('D:/Games/One/' + name + '.exe'),
      ['Game', 'Overwatch'].includes(name),
    )
  const db = open(':memory:')
  for (let id of [1, 2]) {
    db.actions.game({ titulo: 'Juego', nombre: 'ruta', info: {} })
    db.link(id, id + '.exe')
  }
  db.link(1, 'alt.exe', true)
  const w = require('./generated/tracker.cjs').tracker(db, () => {})
  w.sample(['1.exe', '2.exe'])
  assert.equal(db.active(), undefined)
  w.launch(1, 1)
  w.sample(['loader.exe'])
  w.sample(['1.exe'])
  w.sample([])
  w.sample(['alt.exe', '2.exe'])
  w.sample([])
  w.sample([])
  assert.equal(db.snapshot().sessions.length, 1)
  db.moments.permit(1, true)
  db.changeInstallation(1, { mode: 'local', code: '' })
  assert.equal(db.links().length, 1)
  assert.equal(db.snapshot().games.find((x) => x.id === 1).exe, null)
  db.close()
})

test('L03 datos insuficientes nunca confirman ausencia', async (t) => {
  const { inspect } = require('./generated/achievement-groups.cjs')
  const old = global.fetch
  t.after(() => (global.fetch = old))
  for (const [fields, status] of [
    [{}, 'pending'],
    [{ categories: [{ id: 22 }] }, 'present'],
    [{ achievements: { total: 0 } }, 'pending'],
  ]) {
    global.fetch = async () =>
      Response.json({
        99: { data: { type: 'game', steam_appid: 99, ...fields } },
      })
    const x = await inspect('99', new AbortController().signal)
    assert.equal(x.status, status)
    assert.equal(x.count, status === 'absent' ? 0 : null)
  }
})
test('E01 E02 E03 I06 catálogo, ampliación, retirada, retroceso y fechas', () => {
  const db = open(':memory:')
  db.actions.game({ titulo: 'Futura', info: { appid: 99 }, nombre: 'ruta' })
  const save = (keys, catalog = 'ABC', done = true) =>
    db.saveSteam(1, {
      ...owner,
      appid: '99',
      catalog: [...catalog],
      entries: [...keys].map((code) => ({ code, done, at: 1 })),
    })
  for (const keys of ['A', 'ABX', '']) {
    assert.equal(save(keys), false)
    assert.equal(db.ledger.complete(1), false)
  }
  assert.ok(save('ABC'))
  db.ledger.plus(1)
  db.ledger.reveal(1, 'eclipse')
  assert.equal(save('ABCD', 'ABCD', false), false)
  assert.ok(db.snapshot().games[0].review)
  assert.ok(save('ABCD', 'ABCD', false))
  assert.equal(db.ledger.complete(1), false)
  assert.equal(db.steamData(1).entries[0].done, false)
  assert.equal(db.ledger.list().find((m) => m.code === 'A').at, 1)
  assert.equal(save('ABC'), false)
  assert.equal(db.steamData(1).entries.length, 4)
  assert.ok(save('ABC'))
  assert.equal(db.snapshot().reveals.length, 1)
  assert.equal(db.snapshot().eclipses[0].fecha, 1)
  assert.ok(db.snapshot().medals.some((x) => x.tier === 'plus'))
  db.close()
})

const {
  parseGroups,
  releaseGroups,
  inspect,
} = require('./generated/achievement-groups.cjs')
const payload = (id, code) =>
  JSON.stringify({
    groups: [
      {
        achievements: [{ api_name: code }],
        dlcappid: 91,
        developeronly: false,
        ispublic: true,
        name: 'Capítulo',
        archived: false,
        id: 1,
      },
    ],
    language: 'fr',
    appid: Number(id),
  })
test('L01 L02 L04 L07 grupo único, reordenado, desconocido y límite real', async (t) => {
  for (const id of ['105600', '1091500', '989878']) {
    const html = payload(id, 'X')
    assert.equal(releaseGroups(id, html).get('X'), 'DLC · Capítulo')
    assert.equal(parseGroups(id, html.slice(0, -1)), undefined)
    assert.equal(
      parseGroups(id, html.replace('91,', '0,').replace('Capítulo', ''))[0]
        .kind,
      'Sin clasificar',
    )
  }
  const old = global.fetch
  t.after(() => (global.fetch = old))
  global.fetch = async (url) =>
    url.includes('appdetails')
      ? Response.json({
          99: {
            data: { type: 'game', steam_appid: 99, achievements: { total: 1 } },
          },
        })
      : new Response(payload('99', 'x') + ' '.repeat(5000000))
  assert.equal(
    (await inspect('99', new AbortController().signal)).evidence,
    undefined,
  )
})
for (const title of ['Futura Ñ', 'Книга'])
  test('Integración con restauración · ' + title, (t) => {
    const file = fixture(t),
      id = String(10000000 + Number(process.hrtime.bigint() % 90000000n))
    let db = open(file)
    const sync = (done) =>
      db.saveSteam(1, {
        ...owner,
        appid: id,
        catalog: ['A'],
        entries: [{ code: 'A', done }],
      })
    db.reconcileSteam(owner, [{ id: Number(id), name: title, minutes: 1 }])
    db.actions.game({
      id: 1,
      titulo: title,
      info: {},
      artRef: 's7',
      foto: 'data:image/jpeg;base64,YQ==',
    })
    assert.ok(sync(false))
    assert.equal(db.nextInspection().juego, 1)
    db.recordGroups(id, {
      status: 'present',
      count: 1,
      evidence: parseGroups(id, payload(id, 'A')),
    })
    const medal = db.snapshot().medals[0].id
    db.actions.classify({ id: medal, kind: 'Evento', name: 'Fiesta' })
    db.recordGroups(id, { status: 'present', count: 1 })
    assert.ok(sync(true))
    db.close()
    db = open(file)
    db.backup(file + '.copy')
    db.close()
    db = open(file + '.copy')
    const m = () => db.snapshot().medals.find((x) => x.id === medal)
    assert.equal(m().release, 'Evento · Fiesta')
    assert.equal(m().done, 1)
    db.actions.classify({ id: medal, kind: '' })
    assert.equal(m().release, 'DLC · Capítulo')
    assert.equal(db.snapshot().games[0].titulo, title)
    db.close()
  })
test('G02 G03 objetivo manual, actualización y deshacer', () => {
  const db = open(':memory:')
  db.actions.game({ titulo: 'Futura', info: {}, nombre: 'ruta' })
  db.actions.manualGoals({ id: 1, names: ['Uno', 'Dos', 'Tres'] })
  const prior = db.ledger.list()
  db.ledger.edit({ id: prior[0].id, op: 'star' })
  db.ledger.create(1, '', 'automated factories', 'Ficha', true)
  assert.equal(db.ledger.list().length, 4)
  db.actions.undoGoals({ id: 1 })
  assert.deepEqual(
    db.ledger.list().map((x) => x.id),
    prior.map((x) => x.id),
  )
  db.close()
})

test('B06 B07 diario y restauración independiente con adjuntos verificados', async (t) => {
  const f = fixture(t),
    dir = path.dirname(f),
    source = path.join(dir, 'original'),
    token = require('node:crypto').randomUUID()
  let db = open(f)
  db.actions.game({ titulo: 'Futura', nombre: 'ruta', info: {} })
  db.actions.adventure({ juego: 1, nombre: 'otra', info: {} })
  db.start(1)
  db.end(1)
  db.actions.journal({
    id: 1,
    nota: 'Texto',
    animo: 'Bien',
    foto: 'data:image/jpeg;base64,YQ==',
  })
  const { inicio, fin } = db.snapshot().sessions[0]
  db.actions.session({ id: 1, aventura: 2, inicio, fin })
  db.close()
  const sql = new DatabaseSync(f)
  sql
    .prepare(
      "INSERT INTO momentos(sesion,estado,base,token,fecha,thumb)VALUES(1,'saved',?,?,?,1)",
    )
    .run(source, token, fin)
  sql.close()
  db = open(f)
  await assert.rejects(db.portable(dir))
  for (const [sub, ext] of [
    ['album', '.mp4'],
    ['miniaturas', '.jpg'],
  ]) {
    fs.mkdirSync(path.join(source, sub), { recursive: true })
    fs.writeFileSync(path.join(source, sub, token + ext), 'sample')
  }
  await assert.rejects(db.portable(dir, 1), /Espacio/)
  // Abort a separate writer after the first real media copy, before publication.
  const interrupted = path.join(dir, 'interrupted')
  fs.mkdirSync(interrupted)
  const child = require('node:child_process').spawnSync(
    process.execPath,
    [
      '-e',
      `
    const io=require('node:fs/promises')
    const copy=io.copyFile
    io.copyFile=async(...args)=>{
      await copy(...args)
      if(args[0].endsWith('.mp4'))process.exit(42)
    }
    require('./store.cjs')(process.argv[1]).portable(process.argv[2])
  `,
      f,
      interrupted,
    ],
    { timeout: 10000, windowsHide: true },
  )
  assert.equal(child.status, 42, child.stderr?.toString())
  const partial = path.join(interrupted, fs.readdirSync(interrupted)[0])
  assert.equal(fs.existsSync(path.join(partial, 'manifest.json')), false)
  await assert.rejects(
    require('./generated/export.cjs').restorePortable(partial, dir),
    { code: 'ENOENT' },
  )
  const bundle = await db.portable(dir)
  db.close()
  fs.renameSync(source, source + '.old')
  const { restorePortable } = require('./generated/export.cjs')
  const restored = await restorePortable(bundle, dir)
  const r = open(restored)
  assert.equal(r.snapshot().sessions[0].animo, 'Bien')
  assert.equal(r.snapshot().memories[0].aventura, 2)
  assert.equal(
    fs.readFileSync(
      path.join(path.dirname(restored), 'album', token + '.mp4'),
      'utf8',
    ),
    'sample',
  )
  r.close()
  const manifest = path.join(bundle, 'manifest.json')
  const raw = fs.readFileSync(manifest, 'utf8')
  const incomplete = JSON.parse(raw)
  incomplete.entries = incomplete.entries.filter(
    (e) => !e.name.startsWith('album/'),
  )
  fs.writeFileSync(manifest, JSON.stringify(incomplete))
  await assert.rejects(restorePortable(bundle, dir), /incompleta/)
  fs.writeFileSync(manifest, raw)
  fs.appendFileSync(path.join(bundle, 'album', token + '.mp4'), 'x')
  await assert.rejects(restorePortable(bundle, dir), /dañada/)
})

test('B01 B02 B03 B04 resumen, página aislada y progreso vigente', () => {
  const db = open(':memory:')
  db.reconcileSteam(
    owner,
    [1, 2].map((id) => ({ id, name: 'Card' + id, minutes: 1 })),
  )
  for (let i = 0; i < 53; i++) {
    db.start(1)
    db.end(1)
  }
  db.start(2)
  db.end(2)
  assert.equal(db.historyPage(1).length, 50)
  assert.equal(db.historyPage(1, 4).length, 3)
  assert.equal(db.historyPage(2).length, 1)
  for (const done of [false, true]) {
    db.saveSteam(1, {
      ...owner,
      appid: '1',
      catalog: ['A'],
      entries: [{ code: 'A', done }],
    })
    assert.equal(db.overview().find((x) => x.id === 1).done, +done)
    const s = db.snapshot(true)
    assert.equal(s.steam[0].datos.entries, undefined)
    assert.equal(
      s.medals.some((m) => m.source === 'award'),
      db.ledger.complete(1),
    )
  }
  db.close()
})

test('C06 V01 C10 perfil, firma estable y preferencia aislada por edición', () => {
  const db = open(':memory:')
  db.actions.game({ titulo: 'Futura', info: {}, nombre: 'ruta' })
  db.setRemoved(1, true)
  assert.equal(db.discovery.profile().length, 0)
  db.setRemoved(1, false)
  assert.equal(db.discovery.profile().length, 1)
  const { signatureFor, libraryTheme } = require('./signature.js')
  const game = db.snapshot().games[0]
  assert.equal(
    signatureFor(game).seed,
    signatureFor({ ...game, titulo: 'Otra' }).seed,
  )
  const songs = [1, 2].map((id) => ({
    id,
    tipo: 'cancion',
    juego: id,
    datos: { nombre: 'Tema' },
  }))
  assert.equal(libraryTheme(game, songs, '2'), undefined)
  assert.equal(libraryTheme(game, songs, '1').id, 1)
  assert.equal(libraryTheme(game, []), undefined)
  db.close()
})
test('C02 Unicode y más de 16 productos sin fusionar nombres iguales', async () => {
  const items = Array.from({ length: 20 }, (_, i) => ({
    id: i + 1,
    name: ['Книга', '同名', 'Ñ', 'Книга'][i % 4],
    type: 'app',
  }))
  const catalog = require('./catalog.cjs').catalog(async (url) =>
    Response.json(url.includes('wiki') ? {} : { items }),
  )
  for (const query of ['Книга', '同名', 'Ññ'])
    assert.equal((await catalog.search(query)).items.length, 20)
})

test('C03 C04 reintento conserva el fondo y respeta la selección', () => {
  let time = 1000
  const db = open(':memory:', () => time)
  const row = { titulo: 'A', nombre: 'ruta', info: { appid: 123 } }
  db.actions.game(row)
  db.cacheHero(1, 123, Buffer.from('a'))
  time += 604800001
  assert.equal(db.artRequest().ref, 's123')
  const old = db.image('backdrop', 1)
  db.actions.game({ ...row, id: 1, artRef: 's456' })
  db.deferArt(1)
  assert.equal(db.heroProduct(1), 456)
  assert.equal(db.image('backdrop', 1), old)
  assert.equal(db.artRequest(), undefined)
  time += 3600001
  db.cacheHero(1, 456, Buffer.from('b'))
  assert.notEqual(db.image('backdrop', 1), old)
  db.actions.game({ ...row, id: 1, artRef: 's456', fondo: old })
  db.cacheHero(1, 456, Buffer.from('c'))
  assert.equal(db.image('backdrop', 1), old)
  db.close()
})

test('E01 I07 catálogo verificado por Steam simulado y ausencia de permisos', async () => {
  const db = open(':memory:')
  db.actions.game({ titulo: 'Futura', info: { appid: 99 }, nombre: 'ruta' })
  let mode = 'A'
  const request = async (url) => {
    if (mode === 'network') throw Error('offline')
    const body = url.pathname.includes('GetPlayerAchievements')
      ? {
          playerstats:
            mode === 'private'
              ? { success: false, error: 'Private profile' }
              : {
                  success: true,
                  steamID: owner.steamid,
                  achievements: [...mode].map((apiname) => ({
                    apiname,
                    achieved: 1,
                  })),
                },
        }
      : url.pathname.includes('GetSchema')
        ? {
            game: {
              availableGameStats: {
                achievements: [...'ABC'].map((name) => ({ name })),
              },
            },
          }
        : {}
    return Response.json(body)
  }
  const client = require('./steam.cjs')(
    db,
    () => {},
    request,
    () => {},
  )
  const sync = () =>
    client.sync({ id: 1, ...owner, appid: '99', key: 'a'.repeat(32) })
  try {
    for (mode of ['A', 'ABX', 'private', 'network']) {
      await assert.rejects(sync())
      assert.equal(db.snapshot().eclipses.length, 0)
    }
    mode = 'ABC'
    await sync()
    assert.ok(db.ledger.complete(1))
  } finally {
    client.stop()
    db.close()
  }
})
test('I05 1000 productos, interrupción, prioridad, reanudación, cambio sin minutos', async () => {
  const db = open(':memory:')
  const games = Array.from({ length: 1000 }, (_, i) => ({
    appid: 10000 + i,
    name: 'Juego ' + i,
    playtime_forever: 1,
  }))
  const seen = []
  let stopAt = 10,
    expanded = false,
    client
  async function request(url) {
    const appid = url.searchParams.get('appid')
    const codes = expanded ? ['A', 'B'] : ['A']
    if (url.pathname.includes('GetPlayerSummaries'))
      return Response.json({
        response: { players: [{ ...owner, personaname: 'Test' }] },
      })
    if (url.pathname.includes('GetOwnedGames'))
      return Response.json({ response: { games } })
    if (url.pathname.includes('GetPlayerAchievements')) {
      seen.push(appid)
      if (seen.length === stopAt) client.stop()
      return Response.json({
        playerstats: {
          success: true,
          steamID: owner.steamid,
          achievements: codes.map((apiname) => ({ apiname, achieved: 0 })),
        },
      })
    }
    if (url.pathname.includes('GetSchema'))
      return Response.json({
        game: {
          availableGameStats: { achievements: codes.map((name) => ({ name })) },
        },
      })
    return Response.json({})
  }
  const start = async () => {
    client = require('./steam.cjs')(
      db,
      () => {},
      request,
      () => {},
      { delay: 0, login: async () => owner.steamid },
    )
    await client.login()
    await client.connect('c'.repeat(32))
    for (
      let i = 0;
      i < 200 && client.online() && client.status().checked < 1000;
      i++
    )
      await new Promise((r) => setTimeout(r, 5))
  }
  try {
    await start()
    assert.equal(seen.length, 10)
    db.start(700)
    stopAt = -1
    await start()
    assert.equal(seen[10], '10699')
    assert.equal(new Set(seen).size, 1000)
    assert.equal(seen.length, 1001)
    db.end(700)
    expanded = true
    db.ledger.set('sync-' + owner.steamid + '-10000', { next: 0 })
    await client.checkLibrary(true)
    for (let i = 0; i < 50 && db.steamData(1).entries.length < 2; i++)
      await new Promise((r) => setTimeout(r, 10))
    assert.equal(db.steamData(1).entries.length, 2)
  } finally {
    client.stop()
    db.close()
  }
})
test('C08 mercado y divisa coherentes', async () => {
  let region = 'US'
  const api = require('./discover.cjs').providers({
    region: () => region,
    request: async () =>
      Response.json({
        123: { data: { price_overview: { currency: 'USD', final: 0 } } },
      }),
  })
  try {
    assert.equal((await api.priceBatch([123]))[123].price, 0)
    region = 'DE'
    assert.equal((await api.priceBatch([123]))[123], undefined)
  } finally {
    api.close()
  }
})

test('G01 G02 matriz sin suponer logros por falta de datos', () => {
  const { generate } = require('./generated/medals.cjs')
  const guide = (title) =>
    generate(title, 'automated factories', '', 'Ficha', '105600')
  assert.deepEqual(guide('Terraria'), guide('Alias traducido'))
  assert.equal(generate('Terraria', '', '', '', '777777777').length, 0)
  for (const title of [
    'Elden Ring',
    'Hollow Knight',
    'Persona 5 Royal',
    'Futura Ñ',
    'Книга',
  ]) {
    assert.equal(generate(title, '', '', '').length, 0)
    const rows = generate(title, 'automated factories', '', 'Ficha')
    assert.ok(
      rows.length >= 3 &&
        rows.every((x) => x.evidence === 'automated factories'),
    )
  }
})
test('G03 actualización conserva ganados, editados, favoritos y archivados', () => {
  const db = open(':memory:')
  db.actions.game({ titulo: 'Futura', info: {}, nombre: 'ruta' })
  db.ledger.create(1, '', 'automated factories. fishing. time trial.', '', '')
  const prior = db.ledger.list()
  assert.ok(prior.length >= 5)
  db.ledger.edit({ op: 'confirm', id: prior[0].id })
  db.ledger.edit({
    op: 'edit',
    id: prior[1].id,
    name: 'Propio',
    description: 'Original',
    tier: 'bronze',
  })
  db.ledger.edit({ op: 'star', id: prior[2].id })
  const changed = db.ledger.list()
  assert.throws(() =>
    db.ledger.create(1, '', 'automated factories', '', true, ['invalid']),
  )
  assert.deepEqual(db.ledger.list(), changed)
  db.actions.game({ id: 1, titulo: 'Terraria', info: {} })
  db.ledger.create(1, '', '', '', true)
  const active = db.ledger.list()
  for (const x of prior.slice(0, 3))
    assert.ok(active.find((m) => m.id === x.id))
  assert.ok(!active.find((m) => m.id === prior[4].id))
  db.actions.undoGoals({ id: 1 })
  assert.deepEqual(db.ledger.list(), changed)
  db.close()
})
test('B05 error verificable en copia antes del primer cambio', (t) => {
  const f = fixture(t),
    db = new DatabaseSync(f)
  db.exec('CREATE TABLE juegos(id INTEGER PRIMARY KEY,titulo TEXT UNIQUE);')
  db.close()
  fs.writeFileSync(f + '.antes-0.2-123.sqlite', 'existing')
  assert.throws(() => open(f, () => 123), /cancelada/)
  const current = new DatabaseSync(f)
  assert.equal(current.prepare('PRAGMA user_version').get().user_version, 0)
  assert.equal(current.prepare('PRAGMA table_info(juegos)').all().length, 2)
  current.close()
})
test('L04 L05 seis tipos, corrección independiente y reversible', () => {
  const db = open(':memory:')
  db.actions.game({ titulo: 'A', info: {}, nombre: 'Ruta' })
  db.saveSteam(1, {
    ...owner,
    appid: '123',
    catalog: ['Z'],
    entries: [{ code: 'Z', done: false }],
  })
  const id = db.snapshot().medals[0].id
  for (const kind of require('./generated/achievement-groups.cjs').kinds) {
    db.actions.classify({ id, kind, name: 'Nueva versión' })
    const state = db.snapshot()
    assert.equal(state.medals.length, 1)
    assert.equal(state.medals[0].classification.kind, kind)
    assert.equal(state.medals[0].done, 0)
  }
  db.close()
})

test('C09 URL automática caducada y selección manual protegida', async () => {
  const { resolveOffer } = require('./generated/instant.cjs')
  const find = async () => ['new']
  const check = async (url) => {
    if (url === 'old') throw Error('expired')
    return { price: 250, url }
  }
  assert.equal(
    (await resolveOffer('old', false, find, check, () => false)).url,
    'new',
  )
  await assert.rejects(
    resolveOffer('old', true, find, check, () => false),
    /expired/,
  )
})

test('D01-D05 carpeta residual, cambio de plataforma, ruta ambigua y unidad lenta', async (t) => {
  const {
    containsGame,
    unambiguous,
    lookupCache,
    inspectBatch,
    platform,
    status,
  } = require('./generated/launchers.cjs')
  const dir = path.dirname(fixture(t)),
    file = path.join(dir, 'Game.exe')
  assert.equal(
    platform({ info: { appid: 99 }, launch: { mode: 'epic', code: 'e' } }).mode,
    'epic',
  )
  assert.equal(unambiguous(file, false), false)
  assert.equal(unambiguous(file, true), true)
  fs.writeFileSync(file, 'fixture')
  assert.ok(await containsGame(dir))
  fs.unlinkSync(file)
  assert.equal(await containsGame(dir), false)
  assert.equal(status('epic', false, true, false, true), 'review')
  let requests = 0
  const read = lookupCache(async (key) => {
    requests++
    await new Promise((r) => setTimeout(r, key === 'missing' ? 50 : 3))
    return key !== 'missing'
  })
  const jobs = Array.from({ length: 1000 }, (_, i) => ({ id: i }))
  const start = performance.now()
  const sweep = inspectBatch(
    jobs,
    async (g) => {
      await read(g.id % 10 ? 'common' : 'missing')
    },
    () => false,
  )
  assert.equal(await read('common'), true)
  const single = performance.now() - start
  await sweep
  console.log(
    'D05 solicitudes',
    requests,
    'prioritario ms',
    Math.round(single),
    'barrido ms',
    Math.round(performance.now() - start),
  )
  assert.equal(requests, 2)
})
test('B01 B02 el detalle se limita al producto solicitado', () => {
  const db = open(':memory:')
  const jobs = db.reconcileSteam(
    owner,
    [1, 2].map((id) => ({ id, name: 'A' + id, minutes: 1 })),
  )
  for (const { id, appid } of jobs)
    db.saveSteam(id, {
      ...owner,
      appid,
      catalog: ['A'],
      entries: [{ code: 'A', done: true, description: 'Detalle ' + id }],
    })
  const s = db.snapshot(true, true, 1)
  assert.deepEqual(
    db.medalDetails(1),
    s.medals.filter((m) => m.juego === 1),
  )
  assert.equal(
    s.medals.find((m) => m.juego === 1 && m.source === 'steam').description,
    'Detalle 1',
  )
  assert.ok(!JSON.stringify(s).includes('Detalle 2'))
  assert.equal(s.medals.filter((m) => m.tier === 'eclipse').length, 2)
  db.close()
})
test('V01 persistencia del tema y perfil inédito', (t) => {
  const file = fixture(t)
  let db = open(file)
  db.actions.game({ titulo: 'Futura', nombre: 'ruta', info: {} })
  db.actions.exhibit({ juego: 1, datos: { theme: 'wild' } })
  db.close()
  db = open(file)
  assert.equal(db.snapshot().rooms[0].datos.theme, 'wild')
  db.close()
})
test('B05 versión 1 con relaciones y fechas atraviesa la migración sin duplicar', (t) => {
  const f = fixture(t)
  let db = open(f, () => 12345)
  db.actions.game({ titulo: 'Futura', nombre: 'ruta', info: { appid: 99 } })
  db.start(1)
  db.end(1)
  db.actions.journal({ id: 1, nota: 'texto' })
  db.close()
  const legacy = new DatabaseSync(f)
  legacy.exec(
    'PRAGMA user_version=1;DROP TABLE productos;DROP TABLE coincidencias;DROP TABLE diario;DROP TABLE json_versions;DROP TABLE arte;DROP INDEX sesiones_inicio;DROP INDEX fotos_por_sesion;CREATE UNIQUE INDEX original_title ON juegos(titulo COLLATE NOCASE)',
  )
  legacy.close()
  for (let n = 0; n < 2; n++) {
    db = open(f)
    const s = db.snapshot()
    assert.deepEqual(
      s.memories.map((x) => [x.id, x.sesion, x.fecha, x.nota]),
      [[1, 1, 12345, 'texto']],
    )
    assert.equal(s.sessions[0].aventura, 1)
    assert.equal(s.games[0].info.appid, 99)
    db.close()
  }
})

test('C05 C07 novedad con rasgo compartido y saga verificada', () => {
  const { affinity } = require('./affinity.cjs')
  const library = [
    {
      titulo: 'Hollow Knight',
      info: { appid: 367520, steamMinutes: 500, fav: true, seriesId: 81 },
    },
  ]
  const rows = [
    { id: 1057090, name: 'Referencia' },
    {
      id: 98111111,
      name: 'Novedad',
      tags: ['Metroidvania', 'Plataformas de precisión'],
    },
    { id: 98111112, name: 'Otra saga', seriesId: 81 },
    { id: 98111113, name: 'Hollow Knight coincidencia' },
  ].map((r) => ({ ...r, genres: ['Acción'] }))
  const values = affinity(rows, library, {})
  const score = (id) => values.find((x) => x.id === id).score
  assert.equal(score(1057090), score(98111111))
  assert.ok(score(98111112) > score(98111113))
})
test('G04 archivo incompatible o inaccesible se rechaza sin modificar el diario', async (t) => {
  const dir = path.join(path.dirname(fixture(t)), 'advancements')
  fs.mkdirSync(dir)
  const file = path.join(dir, require('node:crypto').randomUUID() + '.json')
  const adapter = require('./advances.cjs')
  await assert.rejects(adapter.readEvents(file))
  fs.writeFileSync(file, '{}')
  await assert.rejects(adapter.readEvents(file))
  fs.writeFileSync(
    file,
    JSON.stringify({
      'minecraft:story/mine_diamond': {
        done: true,
        criteria: { diamond: 'date' },
      },
    }),
  )
  assert.deepEqual(await adapter.readEvents(file), [
    'minecraft:story/mine_diamond',
  ])
})

test('G01 la guía sigue al producto y admite evidencia nueva', () => {
  const { generate } = require('./generated/medals.cjs')
  const make = (name, id) =>
    generate(name, 'automated factories', '', 'Fuente', id)
  const original = make('Project Zomboid', '108600')
  assert.deepEqual(make('新しい名前', '108600'), original)
  assert.ok(original.some((r) => r.evidence === 'automated factories'))
  const other = make('Project Zomboid', '98765432')
  assert.ok(other.length < original.length && other.length > 0)
  assert.deepEqual(other, make('Futura Ñ', '98765432'))
})
test('L06 L07 caducidad independiente, reintento sin abrir la vitrina y sin duplicados', () => {
  let time = 1000000
  const db = open(':memory:', () => time)
  try {
    db.reconcileSteam(owner, [{ id: 123, name: 'Novedad', minutes: 1 }])
    assert.equal(db.nextInspection().juego, 1)
    db.recordGroups('123', null)
    assert.equal(db.nextInspection(), undefined)
    time += 3600001
    assert.equal(db.nextInspection().juego, 1)
    db.recordGroups('123', {
      status: 'present',
      count: 1,
      evidence: parseGroups('123', payload('123', 'A')),
    })
    const first = time
    time += 86400001
    assert.equal(db.nextInspection().juego, 1)
    db.recordGroups('123', { status: 'present', count: 2 })
    const current = db.ledger.meta('release-123')
    assert.equal(current.count, 2)
    assert.equal(current.at, time)
    assert.equal(current.groupAt, first)
    assert.equal(current.evidence[0].at, first)
    assert.equal(db.nextInspection(), undefined)
  } finally {
    db.close()
  }
})
test('Las acciones de ensayo se rechazan en producción', () => {
  const { accepts } = require('./generated/ipc.cjs')
  for (const [action, value] of [
    ['trialProgress', 57],
    ['trialTracks', {}],
    ['snapshot', 'screen'],
    ['museumTest', {}],
    ['liveTest', {}],
  ]) {
    assert.equal(accepts(action, value, true), true)
    assert.equal(accepts(action, value, false), false)
  }
  assert.equal(accepts('medalDetails', {}), false)
})

test('B01 caché selectiva, reversión, latido, alta y retirada sin contaminar otro diario', () => {
  const db = open(':memory:')
  try {
    const products = [1, 2].map((id) => ({
      id,
      name: 'Mismo nombre',
      minutes: 1,
    }))
    db.reconcileSteam(owner, products)
    const save = (id, done, keys = ['A', 'B']) =>
      db.saveSteam(id, {
        ...owner,
        appid: String(id),
        catalog: keys,
        entries: keys.map((code) => ({
          code,
          name: 'Reto ' + code,
          description: 'Privado ' + id,
          done,
        })),
      })
    save(1, false)
    save(2, false)
    const first = db.navigation()
    const other = first.games.find((g) => g.id === 2)
    assert.equal(first.medals.length, 0)
    assert.equal(first.games[0].progress.total, 2)
    assert.equal(
      db.archivePage({ filters: { state: '0' }, offset: 0 }).count,
      4,
    )
    assert.throws(
      () =>
        db.moments.transaction(() => {
          db.moments.run("UPDATE juegos SET titulo='Cancelado' WHERE id=2")
          throw Error('revertir')
        }),
      /revertir/,
    )
    assert.equal(db.navigation().games, first.games)
    db.reconcileSteam({ ...owner, date: 555 }, products)
    assert.equal(db.navigation().games, first.games)
    assert.equal(db.navigation().steamProfile.date, 555)
    save(1, true)
    const next = db.navigation({ id: 1 })
    assert.equal(
      next.games.find((g) => g.id === 2),
      other,
    )
    assert.equal(next.games.find((g) => g.id === 1).progress.won, 2)
    assert.equal(next.sessions, first.sessions)
    assert.ok(next.medals.some((m) => m.tier === 'eclipse'))
    assert.ok(!JSON.stringify(next).includes('Privado 2'))
    assert.equal(
      db.archivePage({ filters: { state: '0' }, offset: 0 }).count,
      2,
    )
    assert.equal(save(1, true, ['A']), false)
    assert.equal(db.navigation().medals.length, 0)
    assert.ok(save(1, true, ['A']))
    assert.equal(
      db.navigation().games.find((g) => g.id === 1).progress.total,
      1,
    )
    assert.equal(
      db
        .archivePage({ filters: { source: 'steam', state: '1' }, offset: 0 })
        .rows.filter((m) => m.source === 'steam').length,
      1,
    )
    db.setRemoved(1, true)
    assert.deepEqual(
      db.navigation().games.map((g) => g.id),
      [2],
    )
    assert.equal(db.archivePage({ filters: {}, offset: 0 }).count, 2)
    db.setRemoved(1, false)
    assert.equal(db.navigation().games.length, 2)
    db.start(2)
    const playing = db.navigation()
    db.pulse()
    assert.equal(db.navigation().sessions, playing.sessions)
    db.end(2)
    assert.ok(db.navigation().sessions[0].fin)
  } finally {
    db.close()
  }
})

test('B01 historial con empates, resumen, edición local, clasificación y filtros', () => {
  const db = open(':memory:', () => 500000)
  try {
    db.actions.game({ titulo: 'Nueva', nombre: 'ruta', info: {} })
    db.actions.manualGoals({ id: 1, names: ['Primero', 'Segundo', 'Tercero'] })
    assert.equal(db.navigation().games[0].progress.total, 3)
    const m = db.archivePage({ filters: {}, offset: 0 }).rows[0]
    db.ledger.edit({ op: 'confirm', id: m.id })
    assert.equal(db.navigation().games[0].progress.won, 1)
    assert.equal(db.navigation({ view: 'awards' }).hall.achieved, 1)
    db.ledger.edit({ op: 'star', id: m.id })
    assert.equal(
      db.archivePage({ filters: { star: true }, offset: 0 }).count,
      1,
    )
    for (let i = 0; i < 118; i++) {
      db.start(1)
      db.end(1)
    }
    const summary = db.navigation()
    assert.equal(summary.sessions.length, 1)
    assert.equal(summary.sessions[0].sessionCount, 118)
    const allRows = []
    for (let i = 0; i < 3; i++) {
      const last = allRows.at(-1)
      const rows = db.sessionPage(1, last?.inicio, last?.id)
      allRows.push(...rows.slice(0, 50))
    }
    assert.deepEqual(
      allRows.map((r) => r.id),
      Array.from({ length: 118 }, (_, i) => 118 - i),
    )
    assert.equal(db.navigation({ view: 'stats' }).events.length, 118)
    assert.equal(db.navigation({ view: 'history' }).events.length, 61)
    db.setRemoved(1, true)
    assert.deepEqual(db.sessionPage(1), [])
    assert.deepEqual(db.navigation({ view: 'stats' }).events, [])
  } finally {
    db.close()
  }
})

test('B01 IPC de páginas acotado y filtrado', () => {
  const { accepts } = require('./generated/ipc.cjs')
  assert.equal(accepts('medalPage', { ids: Array(41).fill(1) }), false)
  assert.equal(
    accepts('archivePage', {
      filters: { sort: 'rare', star: true },
      offset: 0,
    }),
    true,
  )
  assert.equal(
    accepts('archivePage', { filters: { sql: 'invalid' }, offset: 0 }),
    false,
  )
  assert.equal(accepts('sessionPage', { id: 1, before: -4 }), false)
  assert.equal(accepts('state', { view: 'invalid' }), false)
})

test('B01 recuerdos recientes, detalle por producto y restauración de retirados', () => {
  const db = open(':memory:')
  try {
    for (const id of [1, 2]) {
      db.actions.game({ titulo: 'Juego ' + id, nombre: 'Ruta', info: {} })
      for (let i = 0; i < 50; i++)
        db.moments.run(
          'INSERT INTO recuerdos(aventura,fecha,nota) VALUES(?,?,?)',
          id,
          Date.now() - i * 1000,
          'Nota ' + id + '-' + i,
        )
    }
    const state = db.navigation()
    assert.equal(state.memoryCount, 100)
    assert.equal(state.memories.length, 4)
    assert.equal(db.navigation({ view: 'album' }).memories.length, 100)
    const detail = db.navigation({ id: 1 })
    assert.equal(detail.memories.filter((m) => m.aventura === 1).length, 50)
    assert.equal(detail.memories.filter((m) => m.aventura === 2).length, 2)
    db.setRemoved(1, true)
    assert.equal(db.navigation().memoryCount, 50)
    assert.ok(
      db.navigation({ view: 'album' }).memories.every((m) => m.aventura === 2),
    )
    db.setRemoved(1, false)
    assert.equal(db.navigation({ view: 'album' }).memories.length, 100)
  } finally {
    db.close()
  }
})

test('Clasificación al agregar y sincronizar sin entrar en la vitrina, incluso tras desconexión y partida', async (t) => {
  let time = 1000000,
    calls = 0,
    syncDuring = false
  const db = open(':memory:', () => time)
  const original = global.fetch
  t.after(() => {
    global.fetch = original
    db.close()
  })
  const appid = String(10000000 + Number(process.hrtime.bigint() % 90000000n))
  const check = require('./generated/group-queue.cjs').inspector(
    db,
    new AbortController().signal,
    () => {},
  )
  db.actions.game({
    titulo: 'Juego sin historial',
    info: { appid },
    nombre: 'Ruta',
  })
  const sync = (keys) =>
    db.saveSteam(1, {
      ...owner,
      appid,
      catalog: [...keys],
      entries: [...keys].map((code) => ({ code, done: false })),
    })
  const codes = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
  const group = (name, ids) => ({
    archived: false,
    ispublic: true,
    developeronly: false,
    name,
    achievements: ids.map((api_name) => ({ api_name, name: '"Hola" \\ ★' })),
  })
  global.fetch = async (url) => {
    calls++
    if (url.includes('appdetails')) {
      const id = Number(new URL(url).searchParams.get('appids'))
      return Response.json({
        [id]: {
          data:
            id === Number(appid)
              ? {
                  type: 'game',
                  steam_appid: id,
                  achievements: { total: codes.length },
                }
              : {
                  type: 'dlc',
                  steam_appid: id,
                  fullgame: { appid },
                  short_description:
                    id === 92
                      ? 'This is an expansion for the original game.'
                      : '',
                },
        },
      })
    }
    if (url.includes('/achievements/')) {
      const data = {
        appid: Number(appid),
        groups: [
          group('Base', ['A']),
          group('', codes.slice(1)),
          { ...group('Event', ['C']), ispublic: false },
        ],
      }
      const queryData = JSON.stringify({
        queries: [
          { state: { data: { ...data, appid: 9 } } },
          { state: { data } },
        ],
      })
      return new Response(
        '<script id="valve-ssr-data">' +
          JSON.stringify({ renderContext: { queryData } }) +
          '</script>',
      )
    }
    assert.equal(
      url,
      'https://steamhunters.com/api/GetAchievementGroups/v1?appId=' + appid,
    )
    if (syncDuring) {
      syncDuring = false
      sync('ABCDEFG')
    }
    return Response.json({
      groupBy: 'dlcandupdate',
      groups: [
        { name: 'Update 1.8', achievementApiNames: ['A', 'B', 'G', 'INVALID'] },
        { name: 'Winter Event', achievementApiNames: ['C'] },
        { dlcAppName: 'Pack', dlcAppId: 91, achievementApiNames: ['D'] },
        { dlcAppName: 'Capítulo', dlcAppId: 92, achievementApiNames: ['E'] },
      ],
    })
  }
  db.actions.prefs({ offline: true })
  await check()
  db.actions.prefs({ offline: false })
  db.start(1)
  await check()
  db.end(1)
  assert.equal(calls, 0)
  await check()
  assert.equal(calls, 5)
  assert.equal(db.nextInspection(), undefined)
  assert.equal(db.ledger.meta('release-' + appid).evidence.length, 6)
  await check(1)
  assert.equal(calls, 5)
  assert.ok(sync('ABCDEF'))
  assert.equal(db.nextInspection().juego, 1)
  const byCode = () =>
    Object.fromEntries(db.navigation({ id: 1 }).medals.map((m) => [m.code, m]))
  byCode()
  syncDuring = true
  await check()
  assert.equal(db.nextInspection().juego, 1)
  await check()
  assert.equal(db.nextInspection(), undefined)
  const rows = byCode()
  assert.deepEqual(
    codes.map((k) => rows[k].release),
    [
      'Juego base',
      'Actualización · Update 1.8',
      'Evento · Winter Event',
      'DLC · Pack',
      'Expansión · Capítulo',
      'Sin clasificar',
      'Actualización · Update 1.8',
    ],
  )
  assert.equal(db.medalPage([rows.B.id])[0].release, rows.B.release)
  assert.equal(rows.B.classification.version, '1.8')
  assert.equal(rows.B.classification.source, 'Steam Hunters')
  assert.equal(rows.A.classification.source, 'Steam')
  assert.equal(calls, 11)
  time += 86400001
  global.fetch = async () => new Response('', { status: 503 })
  await check()
  assert.equal(byCode().B.release, 'Actualización · Update 1.8')
  assert.equal(db.nextInspection(), undefined)
  time += 3600001
  assert.equal(db.nextInspection().juego, 1)
})
test('Clasificación sin catálogo externo en retos locales y conflictos comunitarios', () => {
  const db = open(':memory:')
  try {
    db.actions.game({ titulo: 'Creación personal', info: {}, nombre: 'Ruta' })
    db.ledger.create(1, '', 'automated factories', 'Ficha')
    const id = db.medalDetails(1)[0].id
    assert.equal(db.nextInspection(), undefined)
    db.actions.classify({ id, kind: 'Evento', name: 'Invierno' })
    assert.equal(db.medalDetails(1)[0].release, 'Evento · Invierno')
    db.actions.classify({ id, kind: '' })
    assert.equal(db.medalDetails(1)[0].release, undefined)
    const { supplemental } = require('./generated/achievement-groups.cjs')
    const data = {
      groupBy: 'dlcandupdate',
      groups: ['Winter Event', 'Version 3.2'].map((name) => ({
        name,
        achievementApiNames: ['Z', 'unknown'],
      })),
    }
    const matches = supplemental('10', data, new Set(['Z']))
    assert.equal(matches.size, 1)
    assert.equal(matches.get('Z').kind, 'Sin clasificar')
    assert.equal(
      supplemental('10', { ...data, appId: 34 }, new Set(['Z'])),
      undefined,
    )
  } finally {
    db.close()
  }
})

test('Mil altas de Steam sin reglas por título y recuperación de caché antigua', () => {
  const db = open(':memory:')
  try {
    const jobs = db.reconcileSteam(
      owner,
      Array.from({ length: 1000 }, (_, i) => ({
        id: 9000000 + i,
        name: 'Juego ' + i,
        minutes: 1,
      })),
    )
    db.ledger.set('release-' + jobs[0].appid, {
      revision: 2,
      next: Date.now() + 86400000,
    })
    const seen = new Set()
    for (let i = 0; i < 1000; i++) {
      const item = db.nextInspection()
      assert.ok(item)
      seen.add(item.externo)
      db.recordGroups(item.externo, {
        status: 'present',
        count: 1,
        checked: true,
        evidence: [{ code: 'abc', label: 'Evento · Fiesta', kind: 'Evento' }],
      })
    }
    assert.equal(seen.size, 1000)
    assert.equal(db.nextInspection(), undefined)
  } finally {
    db.close()
  }
})
test('Una ficha ajena no puede reclasificar un logro como expansión', async (t) => {
  const oldFetch = global.fetch
  t.after(() => {
    global.fetch = oldFetch
  })
  global.fetch = async (url) => {
    if (url.includes('appdetails?appids=91&'))
      return Response.json({
        91: {
          data: {
            type: 'dlc',
            steam_appid: 91,
            fullgame: { appid: 112 },
            short_description: 'An expansion for another game',
          },
        },
      })
    if (url.includes('appdetails'))
      return Response.json({
        111: {
          data: { type: 'game', steam_appid: 111, achievements: { total: 0 } },
        },
      })
    return new Response(payload(111, 'Z'))
  }
  const result = await inspect('111', new AbortController().signal, ['Z'])
  assert.equal(result.status, 'present')
  assert.equal(result.count, 1)
  assert.equal(result.evidence, undefined)
})

function psFixture() {
  const set = {
    id: 25,
    name: 'Futura™',
    platform: ['PS5'],
    np_communication_id: 'NPWR12345_00',
    defined_trophies: { bronze: 6, silver: 0, gold: 0, platinum: 1 },
  }
  const texts = new Map(
    Array.from({ length: 7 }, (_, i) => [
      'x' + i,
      {
        name: i === 2 ? 'Titulo\u0085' : 'Titulo ' + i,
        description:
          i === 0 ? 'Unlocked all achievements.' : 'Obtain ' + i + ' objects.',
      },
    ]),
  )
  const make = (group, name, indices) => ({
    psn_group_id: group,
    name,
    trophies: indices.map((i) => ({
      np_communication_id: set.np_communication_id,
      psn_group_id: group,
      psn_trophy_id: i,
      type: i ? 'bronze' : 'platinum',
      name: i === 2 ? 'Titulo…' : 'Titulo ' + i,
      detail: i === 0 ? 'Obtained all trophies.' : 'Obtain ' + i + ' objects.',
    })),
  })
  const data = {
    display_language: 'en-US',
    trophy_set: set,
    groups: [
      make('default', 'Futura', [0, 1, 2]),
      make('001', 'Expansion One', [3, 4]),
      make('002', 'Other', [5, 6]),
    ],
  }
  const api = (url) =>
    url.includes('?q=')
      ? { data: [{ ...set, name: 'Futura II', id: 10 }, set] }
      : { data }
  return { texts, data, api }
}
test('PSRay · cruce, caché persistente, prioridades y progreso independiente', async (t) => {
  let time = Date.now(),
    requests = 0
  const original = global.fetch
  let db
  t.after(() => {
    global.fetch = original
    db?.close()
  })
  const f = fixture(t)
  db = open(f, () => time)
  const { texts, api } = psFixture()
  const appid = '12346789'
  db.actions.game({ titulo: 'Nombre privado', info: { appid }, nombre: 'Ruta' })
  const catalog = [...texts.keys()]
  db.saveSteam(1, {
    ...owner,
    appid,
    catalog,
    entries: catalog.map((code) => ({ code, done: code === 'x1' })),
  })
  global.fetch = async (url) => {
    if (url.includes('appdetails'))
      return Response.json({
        [appid]: {
          data: {
            type: 'game',
            steam_appid: Number(appid),
            name: 'Futura',
            achievements: { total: 7 },
          },
        },
      })
    if (url.includes('steamcommunity'))
      return Response.json({
        appid,
        groups: [
          {
            ispublic: true,
            archived: false,
            developeronly: false,
            achievements: [...texts].map(([api_name, item]) => ({
              api_name,
              ...item,
            })),
          },
        ],
      })
    if (url.includes('steamhunters'))
      return Response.json({
        groupBy: 'dlcandupdate',
        groups: [{ name: 'Update 1.0', achievementApiNames: ['x1'] }],
      })
    requests++
    if (
      url !== 'https://api.psray.net/trophies?q=Futura&lang=en' &&
      url !== 'https://api.psray.net/trophies/25?lang=en'
    )
      throw Error('URL inesperada')
    return Response.json(api(url))
  }
  const check = () =>
    require('./generated/group-queue.cjs').inspector(
      db,
      new AbortController().signal,
      () => {},
    )()
  await check()
  const rows = () =>
    Object.fromEntries(db.navigation({ id: 1 }).medals.map((m) => [m.code, m]))
  const a = rows()
  assert.equal(a.x0.release, 'Juego base')
  assert.equal(a.x0.done, 0)
  assert.equal(a.x1.release, 'Actualización · Update 1.0')
  assert.equal(a.x1.done, 1)
  assert.equal(a.x2.classification.psSet, 25)
  assert.equal(a.x3.release, 'Expansión · Expansion One')
  assert.equal(a.x4.classification.psGroup, '001')
  assert.equal(a.x5.release, 'Sin clasificar · Other')
  assert.equal(Object.keys(a).length, 7)
  assert.equal(db.ledger.complete(1), false)
  db.actions.classify({ id: a.x4.id, kind: 'Evento', name: 'Festival' })
  db.close()
  db = open(f, () => time)
  time += 86400001
  await check()
  assert.equal(requests, 2)
  assert.equal(rows().x4.release, 'Evento · Festival')
  texts.get('x3').description = 'Changed condition'
  time += 86400001
  await check()
  assert.equal(requests, 4)
  assert.equal(rows().x3.release, 'Sin clasificar')
  db.actions.classify({ id: a.x4.id, kind: '' })
  assert.equal(rows().x4.release, 'Expansión · Expansion One')
})
test('PSRay · homónimos, versiones, duplicados, platino sin pareja y respuestas incompletas', async () => {
  const { playstation } = require('./generated/psray.cjs')
  const { texts, data, api } = psFixture()
  const run = (q = 'Futura') => playstation(q, texts, api)
  assert.equal((await run('Futura Deluxe')).pairs.length, 0)
  texts.get('x0').description = 'Win the final battle'
  assert.equal(
    (await run()).pairs.some((p) => p.code === 'x0'),
    false,
  )
  assert.equal((await run('Futura — Remastered')).pairs.length, 0)
  texts.set('other', texts.get('x1'))
  assert.equal(
    (await run()).pairs.some((p) => p.code === 'x1'),
    false,
  )
  const trophies = data.groups[1].trophies
  trophies[1].name = trophies[0].name
  trophies[1].detail = trophies[0].detail
  assert.equal((await run()).pairs.length, 0)
  trophies[0].np_communication_id = 'NPWR99999_00'
  await assert.rejects(run(), /trofeo inválido/)
  data.groups.pop()
  data.groups.pop()
  await assert.rejects(run(), /incompleto/)
})

test('Metadatos musicales · prioriza el juego completo sobre secuelas, adaptaciones y versiones', async () => {
  const { musicService } = require('./music.cjs')
  const titles = [
    'Terraria',
    'Cyberpunk 2077',
    'Elden Ring',
    'Hollow Knight',
    'Persona 5 Royal',
    'Creación manual',
    'Estación Ñ ' + Date.now(),
    'Futura Original Sin 2',
    '月の世界',
  ]
  for (const title of titles) {
    const names = [
      title + ' 2 Original Soundtrack',
      title + ' Deluxe Piano Version',
      title + ' Original Motion Picture Soundtrack',
      title + ' (Netflix Original Series Soundtrack)',
      title + ' Remix Soundtrack',
      title + '0 Original Soundtrack',
      'Music from ' + title + ' (Original Video Game Soundtrack)',
    ]
    const service = musicService(async (url) => {
      assert.ok(url.includes('search/album?'))
      return Response.json({
        data: names.map((name, i) => ({
          id: i + 1,
          title: name,
          nb_tracks: i === 6 ? 1 : 80,
        })),
      })
    })
    const rows = await service.search(title)
    assert.equal(rows[0].id, 7, title)
    assert.equal(rows.length, 7)
  }
})
test('Metadatos musicales · una adaptación de cine sola no identifica el videojuego', async () => {
  const service = require('./music.cjs').musicService(async (url) => {
    assert.ok(url.includes('search/album?'))
    return Response.json({
      data: [{ id: 1, title: 'Orbital (Original Motion Picture Soundtrack)' }],
    })
  })
  assert.equal(await service.theme('Orbital'), null)
})

test('DLC · depósitos completos del producto correcto, no confundir archivos con propiedad', () => {
  const { manifest, catalog, mapping, combine } = require('./generated/dlc.cjs')
  const text =
    '"AppState" { "appid" "200" "StateFlags" "4" "InstalledDepots" { "201" { "manifest" "9876" } "202" { "manifest" "9877" "DlcAppID" "302" } "203" { "manifest" "0" "dlcappid" "303" } } "UserConfig" { "DisabledDLC" "304,305" } "StagedDepots" { "206" { "manifest" "1" "dlcappid" "306" } } }'
  const local = manifest('200', text)
  assert.deepEqual(local, {
    depots: ['201', '202'],
    explicit: ['302'],
    disabled: ['304', '305'],
  })
  assert.equal(manifest('299', text), undefined)
  assert.equal(manifest('200', text.slice(0, -1)), undefined)
  assert.equal(manifest('200', text.replace('"4"', '"2"')), undefined)
  const items = catalog('200', {
    status: 1,
    appid: '200',
    dlc: [301, 302, 303, 304, 305, 306].map((id) => ({
      id,
      name: 'Extra ' + id,
    })),
  })
  const payload = {
    status: 'success',
    data: { 200: { appid: '200', depots: { 201: { dlcappid: '301' } } } },
  }
  const depots = mapping('200', payload)
  assert.equal(mapping('299', payload), undefined)
  assert.equal(catalog('200', { status: 1, appid: '299', dlc: [] }), undefined)
  const result = combine(
    { items, depots },
    local,
    new Set(['303']),
    new Set(['306']),
  )
  const rows = Object.fromEntries(result.map((item) => [item.id, item]))
  assert.equal(rows[301].status, 'installed')
  assert.equal(rows[302].status, 'installed')
  assert.equal(rows[301].listed, false)
  assert.equal(rows[303].listed, true)
  assert.equal(rows[303].status, 'unknown')
  assert.equal(rows[304].status, 'disabled')
  assert.equal(rows[306].status, 'unknown')
  assert.equal(rows[306].marked, true)
})
test('DLC · caché sin red, caída y cero confirmado', async (t) => {
  const { refresh } = require('./generated/dlc.cjs')
  const original = global.fetch
  t.after(() => {
    global.fetch = original
  })
  let calls = 0
  global.fetch = async () => {
    calls++
    return Response.json({ status: 1, appid: '115', dlc: [] })
  }
  const signal = new AbortController().signal
  const data = await refresh('115', true, signal)
  assert.deepEqual(data.items, [])
  await refresh('115', true, signal, data)
  assert.equal(calls, 1)
  global.fetch = async () => new Response('', { status: 503 })
  assert.equal(await refresh('116', false, signal, data), undefined)
  const old = { ...data, at: 1, items: [{ id: '119', name: 'A' }] }
  assert.deepEqual((await refresh('115', false, signal, old)).items, old.items)
})
test('DLC · propiedad personal persistente y separada por producto', (t) => {
  const file = fixture(t)
  let db = open(file)
  db.actions.game({ titulo: 'Juego sin tienda', info: {}, nombre: 'Ruta' })
  assert.equal(db.steamProduct(1), undefined)
  const code = String(10000000 + Number(process.hrtime.bigint() % 90000000n))
  db.actions.game({
    titulo: 'Alta nueva',
    info: { appid: code },
    nombre: 'Ruta',
  })
  db.ledger.set('dlc-' + code, {
    appid: code,
    items: [{ id: '412', name: 'Episodio' }],
  })
  assert.throws(() => db.markContent(2, 413, true))
  assert.throws(() => db.markContent(1, 412, true))
  db.markContent(2, 412, true)
  db.close()
  db = open(file)
  assert.deepEqual(db.ledger.meta('dlc-personal-' + code), ['412'])
  db.markContent(2, 412, false)
  assert.deepEqual(db.ledger.meta('dlc-personal-' + code), [])
  db.close()
  const { accepts } = require('./generated/ipc.cjs')
  assert.equal(
    accepts('markContent', { id: 2, extra: 412, marked: '1' }),
    false,
  )
  assert.equal(accepts('gameContent', { id: -1 }), false)
})

test('Arte de Steam tras sincronizar, reabrir, retirar y personalizar', (t) => {
  const file = fixture(t)
  let time = 1000000,
    db = open(file, () => time)
  const list = Array.from({ length: 1000 }, (_, i) => ({
    id: 900000 + i,
    name: 'Juego nuevo ' + i,
    minutes: 1,
  }))
  db.reconcileSteam(owner, list)
  const { juego: id, ref } = db.artRequest(),
    product = Number(ref.slice(1))
  assert.equal(product, Number(db.ledger.game(id).info.appid))
  db.deferArt(id, ref)
  assert.notEqual(db.artRequest().juego, id)
  time += 3600001
  assert.equal(db.artRequest().juego, id)
  const cover = Buffer.from('abc'),
    size = { width: 600, height: 900 }
  db.cacheCover(id, product + 1, cover, size)
  assert.equal(db.image('game', id), null)
  db.cacheCover(id, product, cover, size)
  db.cacheHero(id, product, cover, { width: 1920 })
  db.close()
  db = open(file, () => time)
  const old = 'data:image/jpeg;base64,YWJj'
  assert.equal(db.image('game', id), old)
  assert.equal(db.image('backdrop', id), old)
  time += 604800001
  db.deferArt(id, ref)
  assert.notEqual(db.artRequest().juego, id)
  time += 3600001
  assert.equal(db.artRequest().juego, id)
  db.cacheHero(id, product, Buffer.from('bad'), { width: 460 })
  db.cacheCover(id, product, Buffer.from('bad'), { width: 460, height: 215 })
  assert.equal(db.image('backdrop', id), old)
  assert.equal(db.image('game', id), old)
  const manual = 'data:image/jpeg;base64,YQ=='
  db.actions.game({
    id,
    titulo: 'Mi juego',
    info: {},
    foto: manual,
    fondo: manual,
  })
  time += 604800001
  db.cacheCover(id, product, cover, size)
  db.cacheHero(id, product, cover)
  assert.equal(db.image('game', id), manual)
  assert.equal(db.image('backdrop', id), manual)
  const next = db.artRequest()
  db.setRemoved(next.juego, true)
  assert.notEqual(db.artRequest().juego, next.juego)
  db.cacheCover(next.juego, Number(next.ref.slice(1)), cover, size)
  assert.equal(db.image('game', next.juego), null)
  db.close()
})
test('Arte descarta daños, miniaturas y metadatos ajenos con solicitudes compartidas', async () => {
  for (const matches of [false, true]) {
    const calls = []
    const api = require('./catalog.cjs').catalog(
      async (url) => {
        calls.push(url)
        if (url.includes('appdetails'))
          return Response.json({
            82: {
              success: true,
              data: {
                steam_appid: matches ? 82 : 83,
                screenshots: [
                  {
                    path_full:
                      'https://shared.fastly.steamstatic.com/steam/apps/83/a.jpg',
                  },
                ],
                header_image:
                  'https://shared.fastly.steamstatic.com/steam/apps/82/meta.jpg',
              },
            },
          })
        return new Response(
          url.includes('library_')
            ? url.includes('fastly')
              ? 'bad'
              : 'tiny'
            : url.split('/').pop(),
          { headers: { 'Content-Type': 'image/jpeg' } },
        )
      },
      (b) => {
        if (String(b) === 'bad') throw Error()
        return String(b) === 'tiny'
          ? { width: 1, height: 1 }
          : { width: 460, height: 215 }
      },
    )
    const result = await Promise.all([
      api.steamArt(82, true),
      api.steamArt(82, true),
    ])
    assert.equal(String(result[0]), matches ? 'meta.jpg' : 'header.jpg')
    assert.equal(result[0], result[1])
    assert.equal(calls.length, 4)
    assert.ok(!calls.some((u) => u.includes('/83/')))
  }
})

test('Ausencia oficial exige ficha publicada y esquema vacío del mismo producto antes de Eclipse', async (t) => {
  const original = global.fetch
  let time = 1000000
  const db = open(':memory:', () => time)
  t.after(() => {
    global.fetch = original
    db.close()
  })
  const appid = 7501234
  const game = {
    steam_appid: appid,
    type: 'game',
    categories: [{ id: 2 }],
    release_date: { coming_soon: false },
  }
  const empty = { appid, groups: [], schema_hash: 0, schema_version: 0 }
  const mock = (store, schema) => {
    global.fetch = async (url) =>
      url.includes('appdetails')
        ? Response.json({ [appid]: { success: true, data: store } })
        : schema
          ? Response.json(schema)
          : new Response('', { status: 503 })
  }
  const signal = new AbortController().signal
  for (const [data, schema] of [
    [game, null],
    [game, { ...empty, appid: 9 }],
    [game, { ...empty, schema_hash: 1 }],
    [{ ...game, categories: [] }, empty],
    [{ ...game, achievements: {} }, empty],
    [{ ...game, release_date: { coming_soon: true } }, empty],
    [{ ...game, categories: [{ id: 22 }] }, empty],
    [{ ...game, achievements: { total: 0 } }, JSON.parse(payload(appid, 'A'))],
  ]) {
    mock(data, schema)
    assert.notEqual((await inspect(String(appid), signal))?.status, 'absent')
  }
  mock(game, empty)
  assert.equal((await inspect(String(appid), signal, ['A'])).status, 'present')
  db.actions.game({
    titulo: 'Juego recién incorporado',
    nombre: 'Diario',
    info: { appid },
  })
  db.actions.manualGoals({ id: 1, names: ['Uno', 'Dos', 'Tres'] })
  for (const m of db.medalDetails(1))
    db.ledger.edit({ id: m.id, op: 'confirm' })
  assert.equal(db.ledger.complete(1), false)
  const check = require('./generated/group-queue.cjs').inspector(
    db,
    signal,
    () => {},
  )
  await check()
  assert.equal(db.ledger.complete(1), true)
  assert.ok(db.medalDetails(1).some((m) => m.tier === 'eclipse'))
  assert.match(db.navigation().games[0].achievementAbsenceSource, /Steam/)
  time += 86400001
  mock(game, null)
  await check()
  assert.equal(db.navigation().games[0].achievementStatus, 'pending')
  assert.equal(db.ledger.complete(1), true)
  assert.ok(db.snapshot().medals.some((x) => x.tier === 'eclipse'))
  assert.equal(db.nextInspection(), undefined)
  time += 86400001
  mock({ ...game, achievements: { total: 1 } }, JSON.parse(payload(appid, 'A')))
  await check()
  assert.equal(db.ledger.complete(1), false)
  assert.equal(db.navigation().games[0].achievementStatus, 'present')
  assert.equal(
    db.medalDetails(1).filter((m) => m.source === 'local' && m.done).length,
    3,
  )
})
test('Los fallos de dos DLC no bloquean los siguientes ni acreditan contenido de otro juego', async (t) => {
  const old = global.fetch
  t.after(() => {
    global.fetch = old
  })
  const codes = ['A', 'B', 'C', 'D'],
    appid = 75
  const calls = []
  global.fetch = async (url) => {
    if (url.includes('appdetails')) {
      const id = Number(new URL(url).searchParams.get('appids'))
      if (id === appid)
        return Response.json({
          [id]: {
            success: true,
            data: { steam_appid: id, type: 'game', achievements: { total: 4 } },
          },
        })
      calls.push(id)
      if (id < 93) return new Response('', { status: 503 })
      return Response.json({
        [id]: {
          success: true,
          data: {
            type: 'dlc',
            steam_appid: id,
            fullgame: { appid: id === 93 ? appid : 9 },
            short_description: 'An expansion for the original game',
          },
        },
      })
    }
    if (url.includes('/achievements/'))
      return Response.json({
        appid,
        groups: [
          {
            ispublic: true,
            archived: false,
            developeronly: false,
            name: '',
            achievements: codes.map((api_name) => ({ api_name })),
          },
        ],
      })
    return Response.json({
      appId: appid,
      groupBy: 'dlc',
      groups: codes.map((code, i) => ({
        dlcAppId: 91 + i,
        dlcAppName: 'Pack ' + i,
        achievementApiNames: [code],
      })),
    })
  }
  const signal = new AbortController().signal
  const first = await inspect('75', signal, codes)
  assert.equal(first.retry, true)
  assert.equal(first.evidence, undefined)
  const next = await inspect('75', signal, codes, first.details)
  assert.deepEqual(calls, [91, 92, 93, 94])
  assert.deepEqual(next.rejected, ['D'])
  assert.deepEqual(
    next.evidence.map((x) => [x.code, x.kind]),
    [['C', 'Expansión']],
  )
  const db = open(':memory:')
  t.after(() => db.close())
  db.recordGroups('75', {
    status: 'present',
    evidence: [{ code: 'D', kind: 'DLC', label: 'DLC · Otro' }],
  })
  db.recordGroups('75', next)
  assert.deepEqual(
    db.ledger.meta('release-75').evidence.map((x) => x.code),
    ['C'],
  )
})
