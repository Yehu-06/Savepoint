export const thresholds = { bronze: 30, silver: 10 } as const
export type Medal = 'bronze' | 'silver' | 'gold'
export function rarity(value: unknown): Medal | null {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  )
    return null
  return value >= thresholds.bronze
    ? 'bronze'
    : value >= thresholds.silver
      ? 'silver'
      : 'gold'
}
type Factors = [
  difficulty: number,
  time: number,
  skill: number,
  complexity: number,
  prerequisites: number,
  chance: number,
  quantity: number,
  progress: number,
]
export function estimate(factors: Factors): Medal {
  const score = factors.reduce((a, b) => a + b, 0)
  return score >= 14 ? 'gold' : score >= 7 ? 'silver' : 'bronze'
}
type Goal = {
  code: string
  name: string
  description: string
  tier: Medal
  detector: string
  reference: string
}
export function generate(
  title: string,
  description: string,
  edition: string,
  reference: string,
) {
  const rows: Goal[] = []
  const add = (
    code: string,
    name: string,
    description: string,
    factors: Factors,
    detector = 'manual',
    source = reference,
  ) =>
    rows.push({
      code,
      name,
      description,
      tier: estimate(factors),
      detector,
      reference: source,
    })
  const basic: Factors = [1, 1, 1, 1, 0, 0, 1, 0]
  const mid: Factors = [2, 2, 1, 2, 1, 0, 1, 1]
  const high: Factors = [3, 3, 3, 2, 2, 0, 1, 3]
  const mc = /^minecraft(?:\s*:?\s*(?:java|bedrock)(?: edition)?)?$/i.test(
    title.trim(),
  )
  if (mc) {
    const source = 'Minecraft · ' + (edition || 'edición sin precisar')
    add(
      'bench',
      'El comienzo',
      'Fabrica una mesa de trabajo.',
      basic,
      'manual',
      source,
    )
    add(
      'diamond',
      'Bajo la superficie',
      'Consigue un diamante.',
      basic,
      'minecraft:story/mine_diamond',
      source,
    )
    add(
      'nether',
      'Al otro lado',
      'Entra en el Nether.',
      mid,
      'minecraft:story/enter_the_nether',
      source,
    )
    add(
      'explore',
      'Cartógrafo',
      'Visita diez biomas distintos.',
      mid,
      'manual',
      source,
    )
    add(
      'dragon',
      'El último vuelo',
      'Derrota al Ender Dragon.',
      high,
      'minecraft:end/kill_dragon',
      source,
    )
    add(
      'music',
      'Discoteca',
      'Reúne todos los discos musicales disponibles en tu versión.',
      [2, 3, 2, 2, 2, 3, 3, 2],
      'manual',
      source,
    )
    if (/hardcore|extremo/i.test(edition))
      add(
        'hardcore',
        'Una sola vida',
        'Sobrevive 100 días en el modo extremo.',
        high,
        'manual',
        source,
      )
  } else {
    // Sólo coincidencias exactas de la edición base. Son retos propios, no copias de logros oficiales.
    const guides: [RegExp, string, [string, string, Factors][]][] = [
      [
        /^cyberpunk 2077(?:[ :]+ultimate edition)?$/i,
        'Night City · Guía de encargos y avistamientos',
        [
          [
            'Frecuencia local',
            'Resuelve un aviso del escáner del NCPD.',
            basic,
          ],
          [
            'Trabajo de campo',
            'Termina tres encargos distintos en Watson.',
            mid,
          ],
          [
            'Expediente abierto',
            'Resuelve un avistamiento de ciberpsicópata y anota dónde fue.',
            mid,
          ],
          [
            'Ciudad en calma',
            'Resuelve todos los avistamientos de ciberpsicópatas del juego base.',
            high,
          ],
          [
            'Distrito central',
            'Completa los encargos y los avisos del NCPD de Centro Urbano.',
            high,
          ],
        ],
      ],
      [
        /^(?:hollow knight[: ]+)?silksong$/i,
        'Pharloom · Hollow Knight Wiki',
        [
          ['Otro estilo', 'Consigue un blasón nuevo y equípalo.', basic],
          ['Eco subterráneo', 'Vence a la Bestia Campana.', mid],
          [
            'Entre estaciones',
            'Viaja entre dos estaciones con la Bestia Campana.',
            basic,
          ],
          ['El rey caído', 'Derrota a Khann, el Rey Crustáceo.', high],
          [
            'La red completa',
            'Abre todas las estaciones de campana de Pharloom.',
            high,
          ],
        ],
      ],
      [
        /^diablo (?:iv|4)$/i,
        'Santuario · Guía de Diablo IV',
        [
          ['Botín de guerra', 'Recicla una pieza de equipo legendaria.', basic],
          ['Primer descenso', 'Termina una mazmorra de Santuario.', basic],
          [
            'Sello arcano',
            'Imprime un aspecto en tu equipo con el ocultista.',
            mid,
          ],
          ['Más allá del umbral', 'Completa tres mazmorras distintas.', mid],
          [
            'Por Santuario',
            'Termina la campaña principal del juego base.',
            high,
          ],
        ],
      ],
      [
        /^(?:grand theft auto|gta) (?:5|v)$/i,
        'Los Santos · Modo historia',
        [
          [
            'Primer oro',
            'Consigue una medalla de oro en una misión de historia.',
            basic,
          ],
          [
            'Un mensaje de lejos',
            'Encuentra un fragmento de la nave espacial con Franklin.',
            mid,
          ],
          [
            'Fuera del guion',
            'Completa tres misiones de extraños y locos con Franklin.',
            mid,
          ],
          [
            'Señal completa',
            'Reúne las cincuenta piezas de la nave espacial.',
            high,
          ],
          [
            'Precisión urbana',
            'Consigue oro en 25 misiones distintas del modo historia.',
            high,
          ],
        ],
      ],
      [
        /^persona 3 reload$/i,
        'Persona 3 Reload · Guía de vínculos',
        [
          ['Después de clase', 'Establece tu primer vínculo social.', basic],
          [
            'De vuelta a casa',
            'Participa en una actividad de la residencia.',
            basic,
          ],
          ['La escalera', 'Avanza diez plantas en el Tártaro.', mid],
          ['Más que la suma', 'Realiza una fusión especial.', mid],
          [
            'Lazos duraderos',
            'Lleva cinco vínculos sociales a su rango máximo.',
            high,
          ],
        ],
      ],
    ]
    const guide = guides.find(([match]) => match.test(title.trim()))
    if (guide)
      guide[2].forEach(([name, goal, weight], i) =>
        add('guide-' + i, name, goal, weight, 'manual', guide[1]),
      )
    const facts: [RegExp, string, string, string, Factors][] = [
      [
        /misiones secundarias|side quests/i,
        'quest',
        'Un desvío',
        'Completa una misión secundaria.',
        mid,
      ],
      [
        /\bjefes? finales?\b|final boss/i,
        'boss',
        'Último obstáculo',
        'Derrota al jefe final.',
        high,
      ],
      [
        /múltiples finales|varios finales|multiple endings/i,
        'ending',
        'Otro destino',
        'Descubre dos finales distintos.',
        high,
      ],
      [
        /coleccionables|collectibles/i,
        'collect',
        'Una pieza más',
        'Encuentra un coleccionable.',
        basic,
      ],
      [
        /mundo abierto|open world/i,
        'map',
        'Fuera del camino',
        'Descubre un lugar nuevo y registra su nombre.',
        basic,
      ],
      [
        /construye tu (?:base|refugio)|build your (?:base|shelter)/i,
        'base',
        'Hogar',
        'Construye tu primera base o refugio.',
        mid,
      ],
      [
        /sube de nivel|level up/i,
        'level',
        'Un paso más',
        'Sube un nivel.',
        basic,
      ],
      [
        /campaña (?:principal|individual)|single.player campaign/i,
        'story',
        'Fin de campaña',
        'Completa la campaña individual.',
        high,
      ],
      [
        /\bpuzles\b|\bpuzzles\b|rompecabezas/i,
        'puzzle',
        'La respuesta',
        'Resuelve un rompecabezas sin consultar una guía.',
        mid,
      ],
    ]
    for (const [re, key, name, goal, weight] of facts)
      if (!guide && re.test(description)) add(key, name, goal, weight)
  }
  add(
    'journal',
    'Primera huella',
    'Guarda una nota o captura de ' + title + ' en el diario.',
    basic,
    'journal',
    'Diario de Savepoint',
  )
  if (rows.length >= 4)
    add(
      'chapters',
      'Tres capítulos',
      'Registra recuerdos en tres días distintos de juego.',
      mid,
      'chapters',
      'Diario de Savepoint',
    )
  add(
    'intent',
    'Un reto propio',
    'Define un objetivo en el diario y confirma que lo has conseguido en ' +
      title +
      '.',
    mid,
    'intent',
    'Diario de Savepoint',
  )
  add(
    'close',
    'Mi final',
    'Alcanza tu objetivo final en ' +
      title +
      ' y guarda un recuerdo de ese momento.',
    high,
    'manual',
    'Cierre personal',
  )
  return rows
}
export function advancementEvents(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw Error('Formato de avances no reconocido.')
  return Object.entries(input)
    .filter(
      ([id, v]) =>
        id.startsWith('minecraft:') &&
        v?.done === true &&
        v.criteria &&
        typeof v.criteria === 'object' &&
        Object.keys(v.criteria).length > 0,
    )
    .map(([id]) => id)
}
