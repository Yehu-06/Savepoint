const medalsOrder = ['bronze', 'silver', 'eclipse', 'plus', 'gold']
const medalNames = {
  bronze: 'Bronce',
  silver: 'Plata',
  gold: 'Oro',
  eclipse: 'Eclipse',
  plus: 'Eclipse Plus',
}
const metals = {
  bronze: ['#ffd6a2', '#ee9866', '#753b26', '#ffb678'],
  silver: ['#f5feff', '#abbfd4', '#425774', '#d8f6ff'],
  gold: ['#fff7bc', '#f9b938', '#96620c', '#ffda54'],
  eclipse: ['#ecfff9', '#65f5d2', '#13575d', '#90ffe7'],
  plus: ['#fff9ee', '#e6bfff', '#5c3585', '#d8a4ff'],
}
let prizeCounter = 0
function prize(tier, mini = false) {
  const key = metals[tier] ? tier : 'silver'
  const [hi, mid, dark, glow] = metals[key]
  const id = 'met' + ++prizeCounter,
    metal = 'url(#' + id + ')',
    edge = 'url(#' + id + 'e)'
  const ring = (r, angle) =>
    '<ellipse cx="100" cy="90" rx="' +
    r +
    '" ry="28" fill="none" stroke="' +
    edge +
    '" stroke-width="4" transform="rotate(' +
    angle +
    ' 100 90)"/>'
  const diamond = (cx, cy, w, h) =>
    `<g transform="translate(${cx} ${cy}) scale(${w / 50} ${h / 62})"><path d="M0 -62 50 0 0 62 -50 0Z" fill="${mid}" stroke="${hi}" stroke-width="1"/><path d="M0 -62V0L-50 0Z" fill="${hi}"/><path d="M0 62V0L50 0Z" fill="${dark}"/><path d="M-50 0H50L0 9Z" fill="${glow}" opacity=".72"/></g>`
  const special = key === 'eclipse' || key === 'plus'
  const wreath = key === 'gold' || key === 'plus'
  const wings = key === 'silver' || wreath
  const side = `<path fill="${metal}" stroke="${mid}" d="M84 163Q29 130 21 65L52 94 48 109 30 88Q46 135 84 163Z"/>${wings ? '<path fill="' + edge + '" d="M67 146 12 86 31 130 54 145 32 139 71 158Z"/>' : ''}${wreath ? Array.from({ length: 6 }, (_, i) => '<path fill="' + metal + '" d="M24 89Q10 80 13 61Q26 68 24 89" transform="rotate(' + -i * 11 + ' 100 90)"/>').join('') : ''}`
  const frame = `<path fill="${metal}" fill-rule="evenodd" d="M100 9 166 89 100 170 34 89Z M100 26 48 89 100 152 152 89Z" stroke="${hi}" stroke-width="1.2"/><path d="M100 26 48 89 100 152 152 89Z" stroke="${dark}" stroke-width="3" fill="none"/>`
  return `<svg class="prize ${key}" aria-hidden="true" viewBox="0 0 200 215" xmlns="http://www.w3.org/2000/svg"><defs>
 <linearGradient id="${id}" x2="95%" y2="35%"><stop stop-color="${dark}"/><stop offset=".24" stop-color="${hi}"/><stop offset=".41" stop-color="${mid}"/><stop offset=".65" stop-color="${dark}"/><stop offset=".78" stop-color="${hi}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
 <linearGradient id="${id}e" x2="20%" y2="95%"><stop stop-color="#fff"/><stop offset=".45" stop-color="${glow}"/><stop offset=".74" stop-color="${dark}"/><stop offset="1" stop-color="${hi}"/></linearGradient></defs>
 ${special ? ring(93, -34) : ''}
 ${key === 'plus' ? ring(93, 34) + '<path fill="' + metal + '" d="M70 27 59 3 87 18 100 0 113 18 141 3 130 27 100 12Z"/>' : ''}
 ${key !== 'eclipse' ? side + '<g transform="translate(200) scale(-1 1)">' + side + '</g>' : ''}
 ${frame}${special ? '<path fill="none" stroke="' + glow + '" stroke-width="2" d="M100 32 146 89 100 146 54 89Z"/>' : ''}
 ${special ? `<path d="M100 35 114 75 147 90 114 103 100 143 86 103 53 90 86 75Z" fill="${edge}"/>${diamond(100, 89, 21, 30)}<path fill="${hi}" d="M100 36 100 90 53 90 86 75Z"/>` : diamond(100, 89, 30, 39)}
 ${key === 'plus' ? '<path fill="#fff" d="M139 36h9V25h7v11h10v7h-10v10h-7V43h-9Z"/>' : ''}
 ${special ? '<path fill="none" stroke="' + hi + '" stroke-width="2.5" d="M24 142Q45 173 162 75"/>' : ''}
 ${mini ? '' : `<ellipse cx="100" cy="202" rx="74" ry="9" fill="#030609" opacity=".8"/><path d="M85 161H115L123 178H77Z" fill="${metal}"/><path d="M40 187 53 177 147 177 160 187 166 201 147 207 53 207 34 201Z" fill="#141b25" stroke="${mid}"/><path fill="${metal}" d="M40 187 53 177H147L160 187 140 191H60Z"/><path d="M37 196 60 201H140L163 196" stroke="${glow}" stroke-width="2.5" fill="none"/><path d="M79 194H121V199H79Z" fill="${metal}"/>`}
 </svg>`
}
