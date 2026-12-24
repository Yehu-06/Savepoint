import type { Factors, Goal } from './medals.cjs'
export function applyGuide(
  title: string,
  edition: string,
  rows: Goal[],
  basic: Factors,
  mid: Factors,
  high: Factors,
  add: (
    code: string,
    name: string,
    description: string,
    factors: Factors,
    detector?: string,
    source?: string,
  ) => void,
) {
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

export const guideEdition = 1
// Curated bindings only. A different product cannot inherit these by display name.
const bindings: Record<string, string> = {
  '105600': 'Terraria',
  '1091500': 'Cyberpunk 2077',
  '108600': 'Project Zomboid',
  '400': 'Portal',
  '2161700': 'Persona 3 Reload',
  '1030300': 'Hollow Knight: Silksong',
}
export function guideName(title: string, appid?: string) {
  if (!appid) return title
  return bindings[appid] || ''
}
