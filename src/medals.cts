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
  title = title.replace(/[™®]/g, '').trim()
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
  if (
    /^project zomboid(?:\s*[-:]?\s*build\s*\d+(?:\.\d+)*)?$/i.test(title.trim())
  ) {
    const goals: [string, string, string, Factors][] = [
      [
        'night',
        'Que no entre la luz',
        'Cubre todas las ventanas de tu refugio y pasa allí tu primera noche sin que entren zombis.',
        basic,
      ],
      [
        'radio',
        'Parte de emergencia',
        'Encuentra la frecuencia del sistema de emergencia en una radio y escucha el pronóstico del día siguiente.',
        basic,
      ],
      [
        'tv',
        'A tiempo para el programa',
        'Gana experiencia viendo un programa de Life and Living antes del apagón de las emisiones.',
        basic,
      ],
      [
        'books',
        'La biblioteca de Knox',
        'Lee por completo un libro de habilidad y aprovecha su multiplicador para subir un nivel de esa habilidad.',
        basic,
      ],
      [
        'week',
        'Siete amaneceres',
        'Sobrevive siete días completos con el mismo personaje.',
        mid,
      ],
      [
        'fences',
        'Casa tomada',
        'Protege con barricadas todas las ventanas de la planta baja de tu refugio y prepara una segunda salida.',
        mid,
      ],
      [
        'car',
        'Carretera secundaria',
        'Encuentra un coche que funcione, reposta y llega a otra localidad con él.',
        mid,
      ],
      [
        'water',
        'Cuando callan las tuberías',
        'Después del corte de agua, recoge lluvia en un colector y obtén agua potable en tu refugio.',
        mid,
      ],
      [
        'pantry',
        'De la huerta a la mesa',
        'Siembra, recoge tu primera cosecha y prepara una comida con lo que cultivaste.',
        mid,
      ],
      [
        'catch',
        'Cena junto al Ohio',
        'Pesca un pez en el río y cocina tu captura antes de volver a casa.',
        mid,
      ],
      [
        'exit',
        'La alarma',
        'Sobrevive a una alarma doméstica y regresa al mismo edificio otro día para terminar de registrarlo.',
        mid,
      ],
      [
        'heli',
        'El ruido del cielo',
        'Sobrevive al evento del helicóptero y vuelve a tu refugio al día siguiente. Requiere el evento activo.',
        high,
      ],
      [
        'month',
        'El mes más largo',
        'Alcanza los 30 días de supervivencia con un único personaje.',
        high,
      ],
      [
        'winter',
        'El invierno de Knox',
        'Empieza en verano y sobrevive hasta el primer día de enero con el mismo personaje.',
        high,
      ],
    ]
    for (const [code, name, goal, weight] of goals) {
      if (
        code === 'heli' &&
        /(?:sin helic[oó]ptero|helic[oó]ptero desactivado|no helicopter)/i.test(
          edition,
        )
      )
        continue
      add(
        'knox-' + code,
        name,
        goal,
        weight,
        'manual',
        'Savepoint · Project Zomboid · Condado de Knox',
      )
    }
    return rows
  }
  const mc = /^minecraft(?:\s*:?\s*(?:java|bedrock)(?: edition)?)?$/i.test(
    title.trim(),
  )
  if (mc) {
    const java =
      !/bedrock/i.test(title + ' ' + edition) &&
      /java/i.test(title + ' ' + edition)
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
      java ? 'minecraft:story/mine_diamond' : 'manual',
      source,
    )
    add(
      'nether',
      'Al otro lado',
      'Entra en el Nether.',
      mid,
      java ? 'minecraft:story/enter_the_nether' : 'manual',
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
      java ? 'minecraft:end/kill_dragon' : 'manual',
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
        /^(?:grand theft auto|gta) (?:5|v)(?: legacy| enhanced)?$/i,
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
    guides.push(
      [
        /^portal$/i,
        'Aperture Science · Cámaras de prueba',
        [
          [
            'Dos extremos',
            'Cruza por primera vez entre dos portales de una cámara.',
            basic,
          ],
          [
            'Entrega especial',
            'Transporta un cubo a través de un portal y úsalo para accionar un botón.',
            basic,
          ],
          [
            'Velocidad de salida',
            'Aprovecha una caída a través de un portal para alcanzar una plataforma elevada.',
            mid,
          ],
          [
            'Otra perspectiva',
            'Repite una cámara y resuélvela colocando los portales en posiciones distintas.',
            mid,
          ],
          ['Fuera del laboratorio', 'Completa la historia de Portal.', high],
        ],
      ],
      [
        /^terraria$/i,
        'Terraria · Mundo de superficie y cavernas',
        [
          [
            'Primera vivienda',
            'Construye una vivienda válida y comprueba su idoneidad con el menú de alojamiento.',
            basic,
          ],
          [
            'A la luz de una antorcha',
            'Explora una caverna y vuelve a la superficie con mineral.',
            basic,
          ],
          [
            'Más corazones',
            'Encuentra un cristal de vida y úsalo para aumentar tu salud máxima.',
            mid,
          ],
          ['Vecindario', 'Aloja a tres personajes en el mismo mundo.', mid],
          [
            'Un mundo que cambia',
            'Derrota al Muro de Carne y entra en el modo difícil.',
            high,
          ],
        ],
      ],
    )
    const guide = guides.find(([match]) => match.test(title.trim()))
    if (guide)
      guide[2].forEach(([name, goal, weight], i) =>
        add('guide-' + i, name, goal, weight, 'manual', guide[1]),
      )
    if (guide) return rows
    const facts: [RegExp, string, string, string, Factors][] = [
      [
        /pesca(?:r|dores)?\b|\bfishing\b/i,
        'fishing',
        'La colección del muelle',
        'Captura tres peces diferentes en la misma partida.',
        mid,
      ],
      [
        /cultiva (?:tus |los )?cultivos|cultiva (?:tus |tu )?(?:propios |propias )?(?:alimentos|verduras|huerto)|grow (?:your own )?crops/i,
        'harvest',
        'De semilla a cosecha',
        'Completa el ciclo de siembra y cosecha en tu parcela.',
        mid,
      ],
      [
        /carreras contrarreloj|time trial/i,
        'laps',
        'Contra tu fantasma',
        'Mejora tu propia marca dos veces en el mismo circuito contrarreloj.',
        mid,
      ],
      [
        /construye (?:y gestiona )?tu (?:propia )?ciudad|build your (?:own )?city/i,
        'town',
        'Un lugar para vivir',
        'Construye tu primera ciudad y conserva una captura de su expansión.',
        mid,
      ],
      [
        /mazo de cartas|deck.?building|construcci[oó]n de mazos/i,
        'deck',
        'Firma propia',
        'Gana un encuentro usando un mazo que hayas modificado.',
        mid,
      ],
      [
        /muerte permanente|permadeath/i,
        'permadeath',
        'Una sola vida',
        'Supera tu anterior récord de supervivencia sin perder al personaje.',
        high,
      ],
      [
        /construye (?:tu propia |una )?nave espacial|build (?:your own |a )?spaceship/i,
        'space',
        'Primer despegue',
        'Completa tu primer vuelo en una nave que hayas construido.',
        mid,
      ],
      [
        /combate (?:táctico )?por turnos|turn.based combat/i,
        'perfect',
        'Ningún rasguño',
        'Gana un combate por turnos sin recibir daño.',
        high,
      ],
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
    // Una frase negativa, hipotética o relativa a una expansión no demuestra una mecánica del juego base.
    const sentences = description
      .split(/[.!?;\n]+/)
      .filter(
        (s) =>
          !/\b(?:no|sin|nunca|ni|without|never|not|doesn't|won't|planned|upcoming|próximamente|dlc|expansion|expansión|previsto|futuro)\b/i.test(
            s,
          ),
      )
    const supports = (rule: RegExp) => sentences.some((s) => rule.test(s))
    for (const [re, key, name, goal, weight] of facts)
      if (supports(re)) add(key, name, goal, weight)
    const packs: [RegExp, string, [string, string, string][]][] = [
      [
        /automated factories|automatiz[a-z]+ (?:la )?producci[oó]n|fábricas automatizadas/i,
        'factory',
        [
          [
            'line',
            'Primer turno',
            'Automatiza la elaboración de un producto básico.',
          ],
          [
            'chain',
            'Todo encaja',
            'Alimenta una segunda línea de fabricación con la salida de la primera.',
          ],
          [
            'flow',
            'Sin cuellos de botella',
            'Detecta qué etapa frena tu producción, mejórala y comprueba el aumento sin intervenir a mano.',
          ],
        ],
      ],
      [
        /trucker who delivers|deliver (?:various )?cargo|transporta(?:r)? (?:la )?mercancía|entrega(?:r)? (?:la )?carga/i,
        'freight',
        [
          [
            'route',
            'Con la carta de porte',
            'Recoge una carga y completa la entrega en su destino.',
          ],
          [
            'return',
            'Ida y vuelta',
            'Encadena dos entregas con destinos diferentes.',
          ],
          [
            'clean',
            'Una ruta impecable',
            'Completa tres entregas sin accidentes durante los trayectos.',
          ],
        ],
      ],
      [
        /simulador de colonias|colony simulat/i,
        'colony',
        [
          [
            'camp',
            'Un lugar en el mapa',
            'Establece tu primera colonia y mantenla activa durante la primera jornada.',
          ],
          [
            'crisis',
            'Bajo presión',
            'Resuelve una crisis de tu colonia y recupera su funcionamiento normal.',
          ],
          [
            'legacy',
            'Después de la tormenta',
            'Supera dos crisis distintas sin abandonar la misma colonia.',
          ],
        ],
      ],
      [
        /parcela agrícola|granja de tu abuelo|overgrown fields|cultiva tu granja/i,
        'farm',
        [
          [
            'land',
            'De vuelta al campo',
            'Limpia una parcela y siembra allí tu primer cultivo.',
          ],
          [
            'variety',
            'Más de una semilla',
            'Cosecha tres tipos de cultivo en tu granja.',
          ],
          [
            'cycle',
            'La tierra da sus frutos',
            'Vuelve a sembrar un terreno que ya hayas cosechado y completa una segunda cosecha.',
          ],
        ],
      ],
      [
        /creas naves.{0,60}estaciones|build spaceships.{0,60}stations/i,
        'spacecraft',
        [
          [
            'hull',
            'Primer casco',
            'Construye tu primera nave y completa un vuelo de prueba.',
          ],
          [
            'port',
            'Puerto orbital',
            'Construye una estación y llega hasta ella en tu nave.',
          ],
          [
            'roundtrip',
            'Regreso a casa',
            'Parte de tu estación, explora un lugar nuevo y vuelve con la misma nave.',
          ],
        ],
      ],
      [
        /exploraci[oó]n y supervivencia|exploration and survival/i,
        'survival',
        [
          [
            'out',
            'El primer paso',
            'Aléjate del punto de inicio y consigue volver con vida.',
          ],
          [
            'route',
            'Ruta conocida',
            'Traza una ruta entre dos lugares y recórrela de ida y vuelta sin morir.',
          ],
          [
            'scout',
            'Expedición',
            'Visita tres zonas distintas sin morir durante la misma expedición.',
          ],
        ],
      ],
      [
        /nueve clases diferentes|nine distinct classes/i,
        'classes',
        [
          [
            'switch',
            'Cambio de papel',
            'Prueba dos clases distintas durante una partida.',
          ],
          [
            'roles',
            'Adaptación',
            'Completa una partida con cada una de tres clases diferentes.',
          ],
          [
            'roster',
            'El equipo entero',
            'Juega con las nueve clases disponibles.',
          ],
        ],
      ],
    ]
    for (const [rule, prefix, pack] of packs)
      if (supports(rule)) {
        for (const [i, [code, name, goal]] of pack.entries())
          add(
            prefix + '-' + code,
            name,
            goal,
            i === 0 ? basic : i === 1 ? mid : high,
          )
      }
  }
  return rows
}
export const conditionalGoal = (code: string) =>
  [
    'knox-heli',
    'knox-exit',
    'knox-winter',
    'knox-tv',
    'knox-water',
    'hardcore',
  ].includes(code)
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
