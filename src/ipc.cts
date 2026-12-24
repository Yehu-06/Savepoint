// The main process owns the allowlist. Domain-specific checks stay in the services.
const commands = {
  overview: [],
  archivePage: [],
  medalPage: [],
  sessionPage: ['id'],
  medalDetails: ['id'],
  historyPage: ['id'],
  state: [],
  discover: [],
  discoverMore: [],
  discoverSignal: ['id'],
  discoverShop: ['id'],
  localTheme: ['id'],
  themeAlbum: ['id'],
  achievementGroups: ['id'],
  gameContent: ['id'],
  markContent: ['id', 'extra'],
  steamPrice: [],
  instantPrice: ['id'],
  momentSettings: [],
  momentFolder: [],
  momentPermit: ['id'],
  momentDraft: ['id'],
  momentReview: ['id'],
  momentSave: ['id'],
  momentDiscard: ['id'],
  momentEdit: ['id'],
  portable: [],
  backup: [],
  location: [],
  trophyModel: [],
  postcard: [],
  prefs: [],
  search: [],
  details: [],
  albums: [],
  cardTheme: [],
  prioritizeSteam: ['id'],
  loginSteam: [],
  accountSteam: [],
  steamKeyPage: [],
  refreshSteam: [],
  removeGame: ['id'],
  restoreGame: ['id'],
  logoutSteam: [],
  generate: ['id'],
  goalPreview: ['id'],
  goalAccept: ['id'],
  medal: ['id'],
  plus: ['id'],
  advances: ['id'],
  noticePrefs: [],
  music: ['id'],
  link: ['id'],
  playGame: ['id'],
  configureLaunch: ['id'],
  chooseFolder: ['id'],
  saveReplay: [],
  unlink: ['id'],
  songs: ['id'],
  deezer: ['id'],
  reveal: ['id'],
  favorite: ['id'],
  start: ['id'],
  end: ['id'],
  remove: ['id'],
  revealTrophy: ['juego'],
  exhibit: ['juego'],
  pin: ['juego'],
  seal: ['aventura'],
  echo: ['juego', 'recuerdo'],
  songFavorite: ['juego'],
  classify: ['id'],
  manualGoals: ['id'],
  undoGoals: ['id'],
  resolveMatch: ['id'],
  game: [],
  adventure: [],
  memory: ['aventura'],
  journal: ['id'],
  session: ['id', 'aventura'],
  card: ['juego'],
} as const
export type Command = keyof typeof commands
const diagnostics = new Set([
  'discoverTest',
  'momentTest',
  'museumTest',
  'motionTest',
  'journeyTest',
  'soundTest',
  'liveTest',
  'small',
])
function id(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0
}
function record(p: unknown): p is Record<string, unknown> {
  return (
    !!p &&
    typeof p === 'object' &&
    Object.getPrototypeOf(p) === Object.prototype
  )
}
export function accepts(
  action: unknown,
  p: unknown = {},
  test = false,
): boolean {
  if (typeof action !== 'string') return false
  if (test) {
    if (action === 'trialTracks') return true
    if (action === 'snapshot') return typeof p === 'string' && p.length <= 32
    if (action === 'trialProgress')
      return typeof p === 'number' && Number.isInteger(p) && p >= 0 && p <= 57
    if (diagnostics.has(action)) return true
  }
  if (!Object.hasOwn(commands, action) || !record(p)) return false
  for (const field of commands[action as Command])
    if (!id(p[field])) return false
  if (p.id !== undefined && !id(p.id)) return false
  if (action === 'markContent')
    return typeof p.marked === 'boolean' && id(p.extra) && p.extra <= 4294967295
  if (action === 'classify')
    return (
      typeof p.kind === 'string' &&
      p.kind.length <= 32 &&
      (p.name === undefined ||
        (typeof p.name === 'string' && p.name.length <= 120))
    )
  if (action === 'manualGoals')
    return (
      Array.isArray(p.names) &&
      p.names.length === 3 &&
      p.names.every((n) => typeof n === 'string' && n.length <= 100)
    )
  if (action === 'resolveMatch')
    return (
      ['confirm', 'ignore', 'separate'].includes(String(p.choice)) &&
      (p.choice !== 'confirm' || id(p.target))
    )
  if (action === 'archivePage')
    return (
      record(p.filters) &&
      Object.entries(p.filters).every(([key, v]) =>
        key === 'star'
          ? typeof v === 'boolean'
          : [
              'tier',
              'search',
              'source',
              'state',
              'method',
              'date',
              'rare',
              'sort',
            ].includes(key) &&
            typeof v === 'string' &&
            v.length <= 1024,
      ) &&
      (p.offset === 0 || id(p.offset))
    )
  if (action === 'medalPage')
    return Array.isArray(p.ids) && p.ids.length <= 40 && p.ids.every(id)
  if (action === 'sessionPage')
    return (
      (p.before === undefined || id(p.before)) &&
      (p.time === undefined || Number.isSafeInteger(p.time))
    )
  if (action === 'state')
    return (
      (p.revision === undefined || id(p.revision)) &&
      (p.view === undefined ||
        (typeof p.view === 'string' &&
          [
            'awards',
            'album',
            'stats',
            'history',
            'game',
            'music',
            'summary',
          ].includes(p.view))) &&
      (p.limit === undefined || id(p.limit)) &&
      (p.storyGame === undefined || id(p.storyGame)) &&
      (p.summary === undefined || typeof p.summary === 'boolean')
    )
  if (
    action === 'prefs' &&
    p.market !== undefined &&
    !['ES', 'FR', 'DE', 'GB', 'US'].includes(String(p.market))
  )
    return false
  if (action === 'themeAlbum') return p.album === null || id(p.album)
  if (
    action === 'cardTheme' &&
    p.exclude !== undefined &&
    (!Array.isArray(p.exclude) || p.exclude.length > 4 || !p.exclude.every(id))
  )
    return false
  if (['search', 'albums', 'cardTheme'].includes(action))
    return typeof p.query === 'string' && p.query.length <= 512
  if (action === 'configureLaunch')
    return (
      typeof p.mode === 'string' &&
      typeof p.code === 'string' &&
      p.code.length <= 370
    )
  if (action === 'discoverSignal')
    return (
      typeof p.signal === 'string' &&
      ['', 'wish', 'hide', 'played', 'like'].includes(p.signal)
    )
  if (action === 'steamPrice')
    return (
      Array.isArray(p.ids) &&
      p.ids.length > 0 &&
      p.ids.length <= 12 &&
      p.ids.every(id)
    )
  if (action === 'instantPrice')
    return p.automatic === true
      ? p.url === undefined
      : (p.automatic === undefined || p.automatic === false) &&
          (p.url === undefined ||
            (typeof p.url === 'string' && p.url.length <= 720))
  if (action === 'discoverShop')
    return typeof p.shop === 'string' && p.shop.length <= 48
  if (action === 'discover' || action === 'discoverMore')
    return p.focus === undefined || id(p.focus)
  const draft = (row: unknown) =>
    record(row) &&
    typeof row.title === 'string' &&
    row.title.length <= 160 &&
    typeof row.note === 'string' &&
    row.note.length <= 4000 &&
    typeof row.favorite === 'boolean'
  if (action === 'momentSettings')
    return (
      (p.replay === undefined ||
        (typeof p.replay === 'number' &&
          [0, 15, 30, 60, 120].includes(p.replay))) &&
      typeof p.enabled === 'boolean' &&
      typeof p.expire === 'boolean' &&
      typeof p.limit === 'number' &&
      [256, 512, 1024, 2048, 4096].includes(p.limit)
    )
  if (action === 'momentPermit' || action === 'momentReview')
    return typeof p.value === 'boolean'
  if (action === 'momentDraft')
    return (
      Array.isArray(p.rows) &&
      p.rows.length >= 1 &&
      p.rows.length <= 6 &&
      p.rows.every(
        (row: unknown) =>
          record(row) &&
          id(row.id) &&
          typeof row.selected === 'boolean' &&
          draft(row),
      )
    )
  if (action === 'momentEdit') return draft(p)
  if (action === 'details')
    return typeof p.ref === 'string' && p.ref.length <= 256
  if (action === 'medal') {
    if (
      typeof p.op !== 'string' ||
      !['star', 'confirm', 'edit', 'remove'].includes(p.op)
    )
      return false
    if (p.adventure != null && !id(p.adventure)) return false
    if (p.at !== undefined && !Number.isSafeInteger(p.at)) return false
    if (p.clip !== undefined && typeof p.clip !== 'boolean') return false
    if (
      p.foto !== undefined &&
      (typeof p.foto !== 'string' || p.foto.length > 5000000)
    )
      return false
  }
  if (action === 'accountSteam')
    return (
      typeof p.remember === 'boolean' &&
      typeof p.key === 'string' &&
      /^[a-f0-9]{32}$/i.test(p.key)
    )
  if (action === 'goalAccept')
    return (
      id(p.token) &&
      typeof p.upgrade === 'boolean' &&
      Array.isArray(p.codes) &&
      p.codes.length >= 3 &&
      p.codes.length <= 64 &&
      p.codes.every(
        (x: unknown) => typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x),
      ) &&
      new Set(p.codes).size === p.codes.length
    )
  if (
    (action === 'generate' || action === 'goalPreview') &&
    p.edition !== undefined
  )
    return typeof p.edition === 'string' && p.edition.length <= 100
  if (action === 'pin') return p.aventura === null || id(p.aventura)
  if (action === 'adventure' && !p.id && !id(p.juego)) return false
  if (action === 'prefs') {
    for (const key of [
      'detect',
      'sessionsAuto',
      'minimizePlay',
      'startHidden',
      'loginWindows',
      'notifyMedia',
      'tray',
    ])
      if (p[key] !== undefined && typeof p[key] !== 'boolean') return false
    for (const key of ['photoKey', 'clipKey'])
      if (
        p[key] !== undefined &&
        (typeof p[key] !== 'string' ||
          !/^Control\+Shift\+F(?:[1-9]|1[0-2])$/.test(p[key]))
      )
        return false
  }
  if (action === 'journal')
    return (
      typeof p.nota === 'string' &&
      p.nota.length <= 4000 &&
      (p.photos === undefined ||
        (Array.isArray(p.photos) &&
          p.photos.length <= 5 &&
          p.photos.every(
            (v) => typeof v === 'string' && v.length <= 5000000,
          ))) &&
      (p.foto === undefined ||
        (typeof p.foto === 'string' && p.foto.length <= 5000000))
    )
  if (action === 'game' && (!record(p.info) || typeof p.titulo !== 'string'))
    return false
  if (
    action === 'prefs' &&
    ['key', 'password', 'token', '__proto__'].some((k) => Object.hasOwn(p, k))
  )
    return false
  return true
}
