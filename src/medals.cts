import { applyGuide, guideName } from './optional-guides.cjs'
export { conditionalGoal, advancementEvents } from './optional-guides.cjs'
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
export type Factors = [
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
export type Goal = {
  code: string
  name: string
  description: string
  tier: Medal
  detector: string
  reference: string
  evidence?: string
}
export function generate(
  title: string,
  description: string,
  edition: string,
  reference: string,
  appid?: string,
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
  applyGuide(guideName(title, appid), edition, rows, basic, mid, high, add)
  if (description) {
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
      if (supports(re)) {
        add(key, name, goal, weight)
        rows[rows.length - 1]!.evidence = sentences
          .find((s) => re.test(s))
          ?.slice(0, 180)
      }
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
        for (const [i, [code, name, goal]] of pack.entries()) {
          add(
            prefix + '-' + code,
            name,
            goal,
            i === 0 ? basic : i === 1 ? mid : high,
          )
          rows[rows.length - 1]!.evidence = sentences
            .find((s) => rule.test(s))
            ?.slice(0, 180)
        }
      }
  }
  return rows
}
