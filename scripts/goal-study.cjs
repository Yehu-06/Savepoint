// Ejecutar después del build. Solo se consulta el catálogo público de Steam con --steam.
const { generate } = require('../generated/medals.cjs')
const base = new Set(['journal', 'chapters', 'intent', 'close'])
function probe(title, description = '', edition = '') {
  const goals = generate(title, description, edition, 'Prueba')
  const specific = goals.filter((g) => !base.has(g.code))
  console.log(
    [
      title,
      edition,
      goals.length,
      specific.length,
      goals.filter((g) => g.detector === 'manual').length,
      specific.map((g) => g.code).join(','),
    ].join(' | '),
  )
}
async function study() {
  console.log(
    'Título | edición | total | fuera de diario/cierre | manual | códigos',
  )
  for (const game of [
    'Project Zomboid',
    'Minecraft',
    'Silksong',
    'Cyberpunk 2077',
    'Diablo IV',
    'Grand Theft Auto V',
    'Persona 3 Reload',
    'Grand Theft Auto V Enhanced',
    'Juego sin ficha',
  ])
    probe(game)
  probe('Minecraft', '', 'Bedrock')
  probe('Project Zomboid', '', 'Helicóptero desactivado')
  probe('Sin combates', 'No hay jefes finales ni misiones secundarias.')
  probe('Dos señales', 'Mundo abierto y coleccionables')
  probe('Tres señales', 'Mundo abierto y coleccionables con puzles')
  if (!process.argv.includes('--steam')) return
  for (const appid of [
    108600, 413150, 227300, 427520, 294100, 105600, 440, 730, 892970, 244850,
    400, 270880,
  ]) {
    try {
      const res = await fetch(
        'https://store.steampowered.com/api/appdetails?appids=' +
          appid +
          '&l=spanish&cc=ES',
        { redirect: 'error', signal: AbortSignal.timeout(6000) },
      )
      const g = (await res.json())[appid]?.data
      if (!g || Number(g.steam_appid) !== appid) throw Error()
      probe(
        g.name,
        [g.short_description, g.about_the_game]
          .join(' ')
          .replace(/<[^>]*>/g, ' ')
          .slice(0, 20000),
        'Steam ' + appid,
      )
    } catch {
      console.log('Sin ficha', appid)
    }
    await new Promise((resolve) => setTimeout(resolve, 450))
  }
}
study()
