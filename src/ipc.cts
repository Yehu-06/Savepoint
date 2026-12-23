// The main process owns the allowlist. Domain-specific checks stay in the services.
const commands = {
  state: [],
  backup: [],
  location: [],
  trophyModel: [],
  postcard: [],
  prefs: [],
  search: [],
  details: [],
  albums: [],
  cardTheme: [],
  steam: ['id'],
  loginSteam: [],
  accountSteam: [],
  ownedSteam: [],
  importSteam: ['id'],
  logoutSteam: [],
  generate: ['id'],
  medal: ['id'],
  plus: ['id'],
  advances: ['id'],
  noticePrefs: [],
  disconnect: ['id'],
  music: ['id'],
  link: ['id'],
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
  game: [],
  adventure: [],
  memory: ['aventura'],
  session: ['id', 'aventura'],
  card: ['juego'],
} as const
export type Command = keyof typeof commands
const diagnostics = new Set([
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
    if (action === 'snapshot') return typeof p === 'string' && p.length <= 32
    if (action === 'trialProgress')
      return typeof p === 'number' && Number.isInteger(p) && p >= 0 && p <= 57
    if (diagnostics.has(action)) return true
  }
  if (!Object.hasOwn(commands, action) || !record(p)) return false
  for (const field of commands[action as Command])
    if (!id(p[field])) return false
  if (p.id !== undefined && !id(p.id)) return false
  if (['search', 'albums', 'cardTheme'].includes(action))
    return typeof p.query === 'string' && p.query.length <= 512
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
    return typeof p.key === 'string' && /^[a-f0-9]{32}$/i.test(p.key)
  if (action === 'generate' && p.edition !== undefined)
    return typeof p.edition === 'string' && p.edition.length <= 100
  if (action === 'pin') return p.aventura === null || id(p.aventura)
  if (action === 'adventure' && !p.id && !id(p.juego)) return false
  if (action === 'game' && (!record(p.info) || typeof p.titulo !== 'string'))
    return false
  if (action === 'steam' && p.key !== undefined && typeof p.key !== 'string')
    return false
  if (
    action === 'prefs' &&
    ['key', 'password', 'token', '__proto__'].some((k) => Object.hasOwn(p, k))
  )
    return false
  return true
}
