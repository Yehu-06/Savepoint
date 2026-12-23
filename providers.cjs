const fs = require('node:fs')
const { advancementEvents } = require('./generated/medals.cjs')
async function readEvents(file) {
  if (
    !/^[a-z]:\\.*\\advancements\\[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.json$/i.test(
      file,
    )
  )
    throw Error(
      'Selecciona el JSON de jugador de la carpeta advancements de Minecraft Java.',
    )
  const stat = await fs.promises.lstat(file)
  if (!stat.isFile() || stat.size > 8 * 1024 * 1024)
    throw Error('Archivo de avances no admitido.')
  const contents = JSON.parse(await fs.promises.readFile(file, 'utf8'))
  if (!Object.keys(contents).some((k) => k.startsWith('minecraft:')))
    throw Error('No hay avances reconocibles en este archivo.')
  return advancementEvents(contents)
}
const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f™®]/g, '')
    .trim()
async function research(g, offline, catalog) {
  const fallback = {
    description: String(g.info.description || ''),
    reference: 'Ficha de la biblioteca',
  }
  if (offline) return fallback
  try {
    let id = String(g.info.appid || '')
    if (!/^\d+$/.test(id)) {
      const results = (await catalog.search(g.title)).items.filter(
        (x) => /^s\d+$/.test(x.ref) && normalize(x.name) === normalize(g.title),
      )
      if (results.length !== 1) return fallback
      id = results[0].ref.slice(1)
    }
    const r = await fetch(
      'https://store.steampowered.com/api/appdetails?appids=' +
        id +
        '&l=spanish&cc=ES',
      { redirect: 'error', signal: AbortSignal.timeout(6000) },
    )
    if (!r.ok || Number(r.headers.get('content-length')) > 2000000)
      return fallback
    const item = (await r.json())[id]?.data
    if (
      !item ||
      String(item.steam_appid) !== id ||
      normalize(item.name) !== normalize(g.title)
    )
      return fallback
    return {
      description: [item.short_description, item.about_the_game]
        .join(' ')
        .replace(/<[^>]*>/g, ' ')
        .slice(0, 20000),
      reference: 'Ficha de Steam · AppID ' + id,
    }
  } catch {
    return fallback
  }
}
function providers(db, update, announce, catalog) {
  const ledger = db.ledger
  const { generate, conditionalGoal } = require('./generated/medals.cjs')
  let draft,
    sequence = 0
  async function prepare(id, edition, automatic = false) {
    const game = ledger.game(id)
    edition = String(edition || '')
      .trim()
      .slice(0, 100)
    const local = generate(game.title, '', edition, '')
    const facts =
      local.length || automatic
        ? { description: '', reference: '' }
        : await research(
            game,
            db.preferences().offline || !!db.active(),
            catalog,
          )
    const goals = generate(
      game.title,
      facts.description,
      edition,
      facts.reference,
    )
    return {
      id,
      title: game.title,
      edition,
      ...facts,
      goals: goals.map((goal) => ({
        ...goal,
        optional: conditionalGoal(goal.code),
      })),
    }
  }
  let watcher,
    timer,
    current,
    revision = 0
  function changes(id, fn, silent = false) {
    const before = new Set(ledger.won(id))
    fn()
    const fresh = ledger.diff(id, before)
    if (fresh.length && !silent) announce(id, fresh)
    return fresh
  }
  function watch() {
    const s = db.active(),
      id = s && db.target(s.aventura)?.id
    const file = id && ledger.source(id)
    const key = file && [file, s.id].join('|')
    if (key === current) return
    stop()
    if (!file) return
    current = key
    const token = revision
    const lost = () => {
      if (token === revision) {
        stop()
        update(
          'Revisa la vinculación de avances de Minecraft. Se conserva tu progreso.',
        )
      }
    }
    async function read() {
      try {
        const events = await readEvents(file)
        if (
          token === revision &&
          changes(id, () => ledger.detect(id, events, s.aventura)).length
        )
          update('')
      } catch {
        if (token === revision)
          update('No se pudieron leer los avances. Se conserva el progreso.')
      }
    }
    try {
      watcher = fs.watch(file, { persistent: false }, () => {
        clearTimeout(timer)
        timer = setTimeout(read, 700)
      })
      watcher.on('error', lost)
      read()
    } catch {
      lost()
    }
  }
  function stop() {
    revision++
    watcher?.close()
    watcher = null
    clearTimeout(timer)
    current = null
  }
  return {
    watch,
    stop,
    changes,
    async link(id, file) {
      const events = file ? await readEvents(file) : []
      ledger.attach(id, file)
      if (file) ledger.detect(id, events)
      watch()
    },
    async preview(id, edition) {
      if (ledger.official(id) || db.removed(id))
        throw Error('El juego ya tiene logros de Steam o no está disponible.')
      const token = ++sequence
      const result = await prepare(id, edition)
      if (token !== sequence) throw Error('La selección ha cambiado.')
      draft = { ...result, token }
      return { token, goals: result.goals }
    },
    accept(id, token, codes, upgrade) {
      if (
        !draft ||
        draft.token !== token ||
        draft.id !== id ||
        db.removed(id) ||
        ledger.official(id) ||
        ledger.game(id).title !== draft.title
      )
        throw Error('La ficha ha cambiado. Vuelve a preparar los retos.')
      const existing = ledger.collections().some((c) => c.juego === id)
      if (existing !== upgrade)
        throw Error('El catálogo ha cambiado. Reabre la vitrina.')
      ledger.create(
        id,
        draft.edition,
        draft.description,
        draft.reference,
        upgrade,
        codes,
      )
      draft = undefined
    },
    async generate(id, edition) {
      if (
        ledger.collections().some((x) => x.juego === id) ||
        ledger.official(id)
      )
        return
      const result = await prepare(id, edition, true)
      const selected = result.goals
        .filter((x) => !x.optional)
        .map((x) => x.code)
      if (
        selected.length < 3 ||
        result.title !== ledger.game(id).title ||
        db.removed(id) ||
        result.reference
      )
        return
      ledger.create(
        id,
        result.edition,
        result.description,
        result.reference,
        false,
        selected,
      )
    },
    memory(adv) {
      const id = db.target(adv)?.id
      if (id && ledger.collections().some((x) => x.juego === id))
        changes(id, () => ledger.detect(id))
    },
  }
}
const icons = new Map()
async function medalIcon(db, id, signal) {
  const url = db.ledger.icon(id)
  if (
    !url ||
    !/^https:\/\/(?:[a-z0-9-]+\.)*(?:steamstatic\.com|steamcontent\.com|akamaihd\.net|steamcommunity\.com)\//i.test(
      url,
    )
  )
    return
  const cached = db.ledger.cached(url)
  if (cached) return cached
  if (db.preferences().offline) return
  if (!icons.has(url))
    icons.set(
      url,
      (async () => {
        const response = await fetch(url, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
          redirect: 'error',
        })
        const mime = response.headers.get('content-type')?.split(';')[0]
        if (
          !response.ok ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(mime)
        )
          return
        const parts = []
        let size = 0
        for await (const part of response.body) {
          size += part.length
          if (size > 160000) return
          parts.push(part)
        }
        const bytes = Buffer.concat(parts)
        db.ledger.cache(url, bytes, mime)
        return { bytes, mime }
      })().finally(() => icons.delete(url)),
    )
  return icons.get(url)
}
module.exports = { providers, readEvents, research, medalIcon }
