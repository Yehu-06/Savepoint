const methods = {
  auto: 'Automático',
  manual: 'Manual',
  semi: 'Semiautomático',
  steam: 'Verificado por Steam',
}
let filters = {},
  pageSize = 40
function resetCollection() {
  contentFilter = ''
  filters = {}
  pageSize = 40
}
const trophies = (id) => data.medals.filter((m) => !id || m.juego === id)
const methodLabel = (m) =>
  !m.done && m.method === 'steam' ? 'Sincronización Steam' : methods[m.method]
const isSteam = (m) => m.source === 'steam' || m.reference === 'Steam'
const medalLabel = (m) => medalNames[m.tier] || 'Sin rareza publicada'
const lockedSpoiler = (m) => !m.done && data.prefs.spoilers
const pctLabel = (m) =>
  m.pct != null
    ? m.pct.toLocaleString('es-ES', { maximumFractionDigits: 4 }) + ' % mundial'
    : m.source === 'local'
      ? 'Rareza estimada por Savepoint'
      : ''
function progressOf(items) {
  const hasSteam = items.some((m) => m.source === 'steam')
  const goals = items.filter((m) => m.source === (hasSteam ? 'steam' : 'local'))
  const total = goals.length,
    won = goals.filter((m) => m.done).length
  return {
    hasSteam,
    total,
    won,
    pct: total ? Math.floor((1000 * won) / total) / 10 : 0,
  }
}
function medalCounts(items) {
  const achieved = items.filter((m) => m.done && m.source !== 'award')
  return {
    achieved: achieved.length,
    unknown: achieved.filter((m) => !m.tier).length,
    awards: items.filter((m) => m.source === 'award' && m.done).length,
  }
}
function podium(items, title, sub) {
  const counts = !roomId && data.hall ? data.hall : medalCounts(items)
  const unknown = counts.unknown
    ? '<button class="unknown" data-act="pr-tier-unknown">Sin clasificar · ' +
      counts.unknown +
      '</button>'
    : ''
  const won = items.filter((x) => x.done)
  return `<section class="rostrum"><div class="vHeader"><div><small>SAVEPOINT　/　${roomId ? 'VITRINA' : 'COLECCIÓN'}</small><h1>${esc(title)}</h1></div><div class="vCount">${sub}${unknown}</div></div><div class="vSteps">${[
    'eclipse',
    'plus',
    'bronze',
    'silver',
    'gold',
  ]
    .map((t) => {
      const count = counts.tiers?.[t] ?? won.filter((x) => x.tier === t).length
      return `<button data-act="pr-tier-${t}" class="vStep ${t} ${count ? '' : 'veiled'}" aria-pressed="${filters.tier === t}" aria-label="${medalNames[t]} · ${count}"><span class="vRelic">${prize(t)}</span><span class="vBase"><b>${medalNames[t]}</b><strong>${count || (t === 'eclipse' || t === 'plus' ? 'Bloqueado' : '0')}</strong></span></button>`
    })
    .join('')}</div></section>`
}
function trophyLine(m, global = false) {
  const hidden = lockedSpoiler(m)
  const g = game(m.juego)
  const media =
    !hidden && m.icon
      ? `<img loading="lazy" src="album://medalicon/${m.id}" alt="">`
      : m.tier
        ? prize(m.tier, true)
        : icon('trophy')
  const date = m.done ? (m.at ? when(m.at) : 'Sin fecha') : 'Pendiente'
  const memories = [
    m.picture ? 'Captura' : '',
    m.clip ? 'Clip' : '',
    m.note ? 'Nota' : '',
    m.adventure ? pathFor(m.adventure)?.nombre : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const desc =
    m.source === 'award'
      ? m.tier === 'plus'
        ? 'Todo el contenido completado por decisión personal.'
        : m.reference === 'Legado personal'
          ? 'Reconocimiento personal de una versión anterior.'
          : 'Catálogo completado.'
      : m.description
  return `<article class="vItem ${m.done ? 'obtained' : ''}"><button data-act="pr-info" data-id="${m.id}" class="vBody"><span class="vIcon">${media}</span><span class="vText"><strong>${esc(hidden ? 'Logro oculto' : m.name)}</strong><span>${esc(hidden ? 'Se mostrará al desbloquearlo.' : desc)}</span><small>${global ? esc(g.titulo) + ' · ' : ''}${isSteam(m) ? 'Steam' : 'Savepoint'} · ${methodLabel(m)}${memories ? ' · ' + esc(memories) : ''}</small></span><span class="vTag ${m.tier}">${medalLabel(m)}<small>${pctLabel(m)}</small></span><time>${m.done ? '✓ ' : ''}${date}</time></button>${btn('pr-star', m.favorite ? 'Quitar de favoritos' : 'Favorito', 'heart', m.id, 'mini ' + (m.favorite ? 'on' : ''))}</article>`
}
function filtered(items) {
  return filterMedals(items, filters, data.prefs.spoilers)
}
let archiveRequest = 0
async function getArchive(append = false) {
  const owner = data,
    request = ++archiveRequest
  const previous = append ? owner.archive?.rows || [] : []
  const signature = JSON.stringify([filters, owner.prefs.spoilers])
  let result = await call('archivePage', { filters, offset: previous.length })
  if (data !== owner || request !== archiveRequest || roomId) return
  if (
    append &&
    (result.version !== owner.archive?.version ||
      owner.archive?.signature !== signature)
  )
    return getArchive(false)
  owner.archive = { ...result, signature, rows: previous.concat(result.rows) }
  const el = $('#medalList')
  if (el) el.innerHTML = medalRows()
}
const contentKinds = [
  'Juego base',
  'DLC',
  'Expansión',
  'Actualización',
  'Evento',
  'Sin clasificar',
]
let contentFilter = ''
function achievementKind(m) {
  if (m.source !== 'steam') return ''
  const c = m.classification
  if (contentKinds.includes(c?.kind)) return c.kind
  for (const kind of contentKinds)
    if (m.release === kind || m.release?.startsWith(kind + ' ')) return kind
  return 'Sin clasificar'
}
function contentPanel() {
  if (!roomId) return ''
  const g = game(roomId)
  const rows = trophies(roomId).filter((m) => m.source === 'steam')
  if (!rows.length) return ''
  const counts = new Map(),
    sources = new Map()
  for (const m of rows) {
    const kind = achievementKind(m)
    const group = counts.get(kind) || { total: 0, won: 0 }
    group.total++
    if (m.done) group.won++
    counts.set(kind, group)
    const source = m.classification?.source
    if (source && kind !== 'Sin clasificar')
      sources.set(source, (sources.get(source) || 0) + 1)
  }
  const known = rows.length - (counts.get('Sin clasificar')?.total || 0)
  const state =
    g.groupStatus === 'checked'
      ? 'Consulta completada'
      : g.groupStatus === 'retry'
        ? 'Revisión pendiente'
        : 'Consulta pendiente'
  const controls = contentKinds
    .map((kind, index) => {
      const group = counts.get(kind)
      if (!group && contentFilter !== kind) return ''
      const { won, total } = group || { won: 0, total: 0 }
      return (
        '<button type="button" data-act="pr-content-' +
        index +
        '" aria-pressed="' +
        (contentFilter === kind) +
        '"><span>' +
        kind +
        '</span><strong>' +
        won +
        ' <small>/ ' +
        total +
        '</small></strong><progress aria-label="Conseguidos en ' +
        kind +
        '" max="' +
        (total || 1) +
        '" value="' +
        won +
        '"></progress></button>'
      )
    })
    .join('')
  const detail = [...sources]
    .map(([source, n]) => esc(source) + ' · ' + n)
    .join('　')
  return (
    '<section class="contentBreakdown" aria-label="Progreso por contenido"><div><b>Progreso por contenido</b><span>' +
    known +
    ' de ' +
    rows.length +
    ' clasificados</span></div><div class="contentChoices">' +
    controls +
    '</div><details ' +
    ($('.contentBreakdown details')?.open ? 'open' : '') +
    '><summary>Fuentes y criterio de Eclipse</summary><p>' +
    state +
    (g.achievementCheckedAt ? ' · ' + esc(when(g.achievementCheckedAt)) : '') +
    '</p>' +
    (detail ? '<p>' + detail + '</p>' : '') +
    '<p>Para Eclipse cuentan todos los logros del catálogo de Steam, incluidos los que todavía no tienen grupo. Puedes corregir el grupo en Organizar sin cambiar el progreso.</p></details></section>'
  )
}
const groupPages = new Map()
function medalRows() {
  if (!roomId) {
    const { rows = [], count = 0 } = data.archive || {}
    return (
      '<p>' +
      count +
      ' resultados</p>' +
      rows.map((m) => trophyLine(m, true)).join('') +
      (rows.length < count ? btn('pr-more', 'Mostrar más') : '')
    )
  }
  const list = filtered(trophies(roomId)).filter(
    (m) => !contentFilter || achievementKind(m) === contentFilter,
  )
  if (roomId && list.some((m) => m.source === 'steam' || m.release)) {
    const buckets = new Map()
    for (const m of list) {
      const key =
        m.release ||
        (m.source === 'award'
          ? 'Distinciones'
          : m.source === 'local'
            ? 'Savepoint'
            : 'Sin clasificar')
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key).push(m)
    }
    const unknown = list.filter(
      (m) =>
        m.release === 'Sin clasificar' ||
        m.classification?.kind === 'Sin clasificar',
    ).length
    const status = game(roomId)?.groupStatus
    const hint = unknown
      ? '<p>' +
        unknown +
        ' sin clasificar · ' +
        (status === 'pending'
          ? 'Consulta pendiente'
          : status === 'retry'
            ? 'Se volverá a consultar'
            : 'Puedes organizarlos desde cada logro') +
        '</p>'
      : ''
    return (
      hint +
      [...buckets]
        .sort(([a], [b]) =>
          a === 'Juego base'
            ? -1
            : b === 'Juego base'
              ? 1
              : a.localeCompare(b, 'es', { numeric: true }),
        )
        .map(
          ([key, rows]) =>
            '<details class="releaseGroup"><summary>' +
            esc(key) +
            ' · ' +
            rows.filter((m) => m.done).length +
            ' / ' +
            rows.length +
            '</summary>' +
            rows
              .slice(0, groupPages.get(roomId + '|' + key) || 40)
              .map((m) => trophyLine(m, false))
              .join('') +
            (rows.length > (groupPages.get(roomId + '|' + key) || 40)
              ? btn('pr-nextGroup', 'Ver más', 'plus', rows[0].id)
              : '') +
            '</details>',
        )
        .join('')
    )
  }
  return (
    `<p>${list.length} resultados</p>` +
    list
      .slice(0, pageSize)
      .map((m) => trophyLine(m, !roomId))
      .join('') +
    (list.length > pageSize ? btn('pr-more', 'Mostrar más') : '')
  )
}
function medalSection() {
  const f = filters
  const pick = (k, label, optionsList) =>
    select(k, label, [['', 'Todos'], ...optionsList], f[k])
  const extra = Object.keys(f).filter(
    (k) => !['state', 'search'].includes(k) && f[k],
  ).length
  return `<section id="medalSection">${heading(roomId ? 'Logros y distinciones' : 'Colección completa', btn('pr-reset', 'Limpiar filtros'))}${contentPanel()}<div class="actions medalTools"><input id="findMedal" type="search" aria-label="Buscar logro" placeholder="Buscar logro" value="${esc(f.search)}">${['Todos', 'Conseguidos', 'Pendientes'].map((label, i) => btn('pr-state-' + ['all', '1', '0'][i], label, '', '', (f.state || 'all') === ['all', '1', '0'][i] ? 'on' : '')).join('')}${check('hidden', 'Sin spoilers', data.prefs.spoilers)}${f.tier ? btn('pr-tier-' + f.tier, medalNames[f.tier] || 'Sin clasificar', 'x', '', 'on') : ''}</div><details class="advanced" ${$('.advanced')?.open ? 'open' : ''}><summary>Filtros${extra ? ' · ' + extra : ''}</summary><div class="vFilters">${pick('tier', 'Categoría', [...Object.entries(medalNames), ['unknown', 'Sin clasificar']])}${pick(
    'rare',
    'Rareza',
    [
      ['5', 'Menos del 5 %'],
      ['10', 'Menos del 10 %'],
      ['30', 'Menos del 30 %'],
      ['estimated', 'Estimada'],
    ],
  )}${pick('source', 'Origen', [
    ['steam', 'Steam'],
    ['local', 'Savepoint'],
  ])}${pick('method', 'Método', Object.entries(methods))}${input('date', 'Mes', f.date, 'type="month"')}${select(
    'sort',
    'Orden',
    [
      ['', 'Recientes'],
      ['old', 'Antiguos'],
      ['rare', 'Más raros'],
    ],
    f.sort,
  )}${check('star', 'Favoritos', f.star)}</div></details><div id="medalList">${medalRows()}</div></section>`
}
document.addEventListener('input', (e) => {
  if (e.target.id !== 'findMedal') return
  filters.search = e.target.value
  pageSize = 40
  if (!roomId) return getArchive().catch((e) => notify(e.message))
  $('#medalList').innerHTML = medalRows()
})
function redrawMedals() {
  if (!$('#medalSection')) return
  $('#medalSection').outerHTML = medalSection()
  const pending = !roomId && getArchive().catch((e) => notify(e.message))
  document
    .querySelectorAll('.vStep')
    .forEach((el) =>
      el.setAttribute(
        'aria-pressed',
        el.classList.contains(filters.tier || 'none'),
      ),
    )
  return pending
}
document.addEventListener('change', async (e) => {
  const el = e.target
  if (!el.closest('.vFilters,.medalTools') || el.id === 'findMedal') return
  if (el.name === 'hidden') {
    data.prefs.spoilers = el.checked
    await call('prefs', data.prefs)
  } else filters[el.name] = el.type === 'checkbox' ? el.checked : el.value
  pageSize = 40
  redrawMedals()
})
function displayRoom(g) {
  const r = roomFor(g),
    p = r.prefs,
    items = trophies(g.id)
  const { total, won, pct, hasSteam } = progressOf(items)
  const collection = data.collections.find((x) => x.juego === g.id)
  const awards = items.filter((m) => m.source === 'award')
  const plus = awards.some((x) => x.tier === 'plus')
  const person =
    by(cards('personaje', g.id), p.person) || cards('personaje', g.id)[0]
  const controls = awards
    .map((x) =>
      btn(
        'pr-show-' + x.tier,
        (isRevealed(x) ? 'Repetir ' : 'Revelar ') + x.name,
        'sparkles',
      ),
    )
    .join('')
  const selected = ['', 2, 3]
    .map((n) => {
      const h = r.highlights.find((v) => v.id === p['focus' + n])
      return h
        ? `<p><b>${esc(h.title)}</b> · ${esc(p['story' + n] || h.sub || h.origin)}</p>`
        : ''
    })
    .join('')
  return `<div class="vaultPage showcase hall-${r.theme}"><div class="hallTools">${btn('awards', 'Sala de trofeos', 'arrow-left')}<div class="actions">${btn('roomReturn', 'Ficha del juego', 'gamepad-2')}${btn('roomEdit', 'Personalizar', 'sliders-horizontal')}${btn('roomPost', 'Postal', 'camera')}</div></div>
 <div class="shelf">${data.games
   .slice(Math.max(0, data.games.indexOf(g) - 12), data.games.indexOf(g) + 13)
   .map(
     (x) =>
       `<button data-act="gallery" data-id="${x.id}" aria-pressed="${x.id === g.id}">${x.imagen ? photo('game', x.id) : icon('gamepad-2')}${esc(x.titulo)}</button>`,
   )
   .join('')}</div>
 ${podium(items, g.titulo, total ? `<strong>${won} / ${total}</strong> · ${hasSteam ? 'Steam' : 'Savepoint'} ${p.hidePct ? '' : ' · ' + pct.toLocaleString('es-ES') + ' %'}<progress value="${won}" max="${total}"></progress>` : 'Sin catálogo')}
 <div class="actions vButtons">${controls}${!plus && awards.some((x) => x.tier === 'eclipse') ? btn('pr-plus', 'Conceder Eclipse Plus', 'sparkles') : ''}
 ${g.hasOfficial && !hasSteam ? '<p>Sincroniza los logros de Steam para obtener Eclipse.</p>' : ''}${!collection && !hasSteam && !g.hasOfficial ? btn('pr-generate', 'Generar logros', 'plus', g.id, 'primary') : ''}
 ${collection && !hasSteam ? btn('pr-upgrade', 'Actualizar retos', 'sparkles', g.id) + (g.canUndo ? btn('pr-undo', 'Deshacer actualización', 'arrow-left', g.id) : '') : !hasSteam && !g.hasOfficial ? btn('pr-manual', 'Crear mis objetivos', 'plus', g.id) : ''}
 ${g.info.appid && !hasSteam && !g.hasOfficial && g.achievementStatus !== 'absent' && !awards.length ? '<p>Catálogo de Steam pendiente de verificación. Puedes crear retos, pero Eclipse queda en espera.</p>' : ''}
 ${r.history ? '<p>Eclipse histórico · ' + when(r.history.fecha) + '</p>' : ''} ${g.review ? '<p>Steam ha cambiado el catálogo o el progreso. Pendiente de una segunda lectura.</p>' : g.sync?.status === 'private' ? '<p>Steam indica acceso privado.</p>' : g.achievementStatus === 'absent' ? '<p>Steam no registra logros oficiales. Los retos de Savepoint cuentan para Eclipse.</p>' + (g.achievementAbsenceSource ? '<small>' + esc(g.achievementAbsenceSource) + ' · ' + esc(when(g.achievementCheckedAt)) + '</small>' : '') : g.sync?.status === 'empty' ? '<p>Sin logros recibidos. Comprobando catálogo.</p>' : g.sync?.status === 'unavailable' ? '<p>Sin verificar. Revisa conexión y privacidad.</p>' : ''} ${steamGameStatus(g.id)}
 ${collection && !hasSteam && collection.compatible ? btn('pr-advances', collection.linked ? 'Desvincular avances' : 'Vincular avances Java', 'link') : ''}</div>
 ${p.epitaph ? '<h3>' + esc(p.epitaph) + '</h3>' : ''}
 ${collection ? '<p>' + esc(collection.edition || 'Catálogo de Savepoint') + (hasSteam ? ' · Se conserva el catálogo local. Solo Steam cuenta para el progreso oficial.' : '') + '</p>' : ''}
 ${items.length ? medalSection() : empty('Tu primera meta', 'Sincroniza Steam o genera un catálogo de Savepoint a partir de la ficha y las fuentes disponibles.')}
 ${selected}
 <div class="exhibits"><button data-act="${r.pic ? 'zoom' : 'note'}" data-id="${r.pic?.id || preferred(g).id}">${r.pic ? photo('memory', r.pic.id) : icon('camera')}<span>Mi recuerdo</span></button><button data-act="${person ? 'card' : 'new-personaje'}" data-id="${person?.id || g.id}">${person?.imagen ? photo('card', person.id) : icon('users')}<span>${esc(person?.datos.nombre || 'Añadir personaje')}</span></button></div>
 ${heading('Retos personales', btn('new-logro', 'Logro', 'plus', g.id) + btn('new-reto', 'Reto', 'plus', g.id))}${r.manual.length ? cardGrid(r.manual) : ''}</div>`
}
function trophyTimeline() {
  if (data.prefs.quiet) return ''
  const list = data.medals.filter((m) => m.done)
  return list.length
    ? '<details class="vHistory"><summary>Historial de trofeos · ' +
        (data.wonCount ?? list.length) +
        '</summary>' +
        list
          .slice(0, 20)
          .map((m) => trophyLine(m, true))
          .join('') +
        btn('awards', 'Ver colección') +
        '</details>'
    : ''
}
function museum() {
  if (game(roomId)) return displayRoom(game(roomId))
  const won = data.medals.filter((m) => m.done),
    profile = data.steamProfile
  const byGame = new Map(data.games.map((g) => [g.id, []]))
  for (const m of data.medals) byGame.get(m.juego)?.push(m)
  const list = data.games.map((g) => ({
    g,
    ...(g.progress || progressOf(byGame.get(g.id))),
    items: byGame.get(g.id),
  }))
  const close = list
    .filter((x) => x.total && !x.items.some((m) => m.tier === 'eclipse'))
    .sort((a, b) => b.pct - a.pct)
  const counts = new Map(Object.entries(data.hall.periods))
  const card = (title, rows) =>
    '<article><h3>' +
    title +
    '</h3>' +
    (rows.slice(0, 4).join('') || '<p>Aún sin registros</p>') +
    '</article>'
  const line = (m) =>
    btn(
      'gallery',
      m.name +
        ' · ' +
        game(m.juego).titulo +
        (m.pct != null ? ' · ' + m.pct + ' %' : ''),
      '',
      m.juego,
      'link',
    )
  const awards = (t) =>
    won
      .filter((m) => m.tier === t)
      .map((m) => {
        const h = data.eclipses.find((x) => x.juego === m.juego)
        return btn(
          'gallery',
          game(m.juego).titulo +
            (t === 'eclipse' && h?.horas_ms
              ? ' · ' + duration(h.horas_ms) + ' registradas'
              : ''),
          'sparkles',
          m.juego,
        )
      })
      .join('')
  const totals = data.hall
  const pending = won.filter((m) => m.source === 'award' && !isRevealed(m))
  return `<div class="vaultPage"><div class="hallTools"><div class="actions">${steamAccountSummary()}</div>${btn('pr-settings', 'Avisos', 'sliders-horizontal')}</div>
 ${podium(data.medals, 'Sala de trofeos', '<strong>' + totals.achieved + '</strong> logros conseguidos · ' + totals.awards + ' distinciones')}
 ${pending.length ? heading('Por revelar') + '<div class="shelf">' + pending.map((m) => btn('gallery', game(m.juego).titulo + ' · ' + m.name, 'sparkles', m.juego)).join('') + '</div>' : ''}
 ${heading('Mis vitrinas', btn('add', 'Añadir juego', 'plus'))}
 <div class="vLibrary">${list.map(({ g, total, won, items }) => `<button data-act="gallery" data-id="${g.id}">${g.imagen ? photo('game', g.id) : g.info.appid && !data.prefs.offline && !active() ? photo('steamart', g.id) : icon('gamepad-2')}<span>${esc(g.titulo)}<small>${total ? won + ' de ' + total + ' logros' : 'Abrir vitrina'}${items.some((m) => m.tier === 'plus') ? ' · Eclipse Plus' : items.some((m) => m.tier === 'eclipse') ? ' · Eclipse' : ''}</small></span></button>`).join('')}</div>
 <div class="vStats">${card('Últimos trofeos', won.slice(0, 4).map(line))}${card(
   'Más raros · Steam',
   won
     .filter((x) => x.pct != null)
     .sort((a, b) => a.pct - b.pct)
     .slice(0, 4)
     .map(line),
 )}${card(
   'Cerca del Eclipse',
   close
     .slice(0, 4)
     .map((x) =>
       btn('gallery', x.g.titulo + ' · ' + x.pct + ' %', '', x.g.id, 'link'),
     ),
 )}${card(
   'Favoritos',
   won
     .filter((x) => x.favorite)
     .slice(0, 4)
     .map(line),
 )}</div>
 <details class="vHistory"><summary>Estadísticas · ${totals.steam} de Steam · ${totals.local} de Savepoint</summary>
 <h3>Eclipse · tiempo registrado al conseguirlo</h3><div class="actions">${awards('eclipse') || 'Aún sin Eclipse'}</div><h3>Eclipse Plus</h3><div class="actions">${awards('plus') || 'Aún sin Eclipse Plus'}</div>
 <h3>Evolución anual y mensual</h3><div class="actions">${[...counts.keys()]
   .sort()
   .reverse()
   .map((k) => '<span class="tag">' + k + ' · ' + counts.get(k) + '</span>')
   .join('')}</div></details>
 ${medalSection()}${heading('Retos personales', btn('new-logro', 'Logro', 'plus') + btn('new-reto', 'Reto', 'plus'))}${cardGrid(data.cards.filter((c) => ['reto', 'logro'].includes(c.tipo)))}</div>`
}

async function collectionAction(key, id) {
  const g = game(roomId)
  const m =
    (roomId && by(data.medals, id)) ||
    by(data.archive?.rows || [], id) ||
    by(data.medals, id)
  if (roomId && key.startsWith('content-')) {
    const kind = contentKinds[Number(key.slice(8))]
    if (!kind) return
    contentFilter = contentFilter === kind ? '' : kind
    redrawMedals()
    document
      .querySelector('[data-act="pr-' + key + '"]')
      ?.focus({ preventScroll: true })
    return
  }
  if (key.startsWith('state-')) {
    filters.state = key === 'state-all' ? '' : key.slice(6)
    pageSize = 40
    return redrawMedals()
  }
  if (key.startsWith('tier-')) {
    const t = key.slice(5)
    filters.tier = filters.tier === t ? '' : t
    pageSize = 40
    await redrawMedals()
    $('#medalSection')?.scrollIntoView({
      block: 'start',
      behavior: animated() ? 'smooth' : 'instant',
    })
    return
  }
  if (key === 'reset') {
    resetCollection()
    return redrawMedals()
  }
  if (key === 'more') {
    if (!roomId) return getArchive(true)
    pageSize += 40
    $('#medalList').innerHTML = medalRows()
    return
  }
  if (key.startsWith('show-')) return ceremony(key.slice(5))
  if (key === 'star') {
    await call('medal', { id, op: 'star' })
    return refresh()
  }
  if (key === 'nextGroup') {
    const label =
      m.release || (m.source === 'award' ? 'Distinciones' : 'Savepoint')
    const k = roomId + '|' + label
    groupPages.set(k, (groupPages.get(k) || 40) + 40)
    redrawMedals()
    for (const node of document.querySelectorAll('.releaseGroup'))
      if (node.querySelector('[data-id="' + id + '"]')) node.open = true
    return
  }
  if (key === 'classify')
    return modal(
      'Organizar logro',
      select(
        'kind',
        'Contenido',
        [
          'Automático',
          'Juego base',
          'DLC',
          'Expansión',
          'Actualización',
          'Evento',
          'Sin clasificar',
        ],
        m?.classification?.source === 'Personal'
          ? m.classification.kind
          : 'Automático',
      ) +
        input(
          'name',
          'Nombre o versión',
          m?.classification?.source === 'Personal' ? m.classification.name : '',
        ),
      (f) =>
        call('classify', {
          id,
          kind: f.kind === 'Automático' ? '' : f.kind,
          name: f.name,
        }),
    )
  if (key === 'manual')
    return modal(
      'Objetivos propios',
      [1, 2, 3]
        .map((i) => input('goal' + i, 'Objetivo ' + i, '', 'required'))
        .join(''),
      (f) => call('manualGoals', { id, names: [f.goal1, f.goal2, f.goal3] }),
    )
  if (key === 'undo') {
    await call('undoGoals', { id })
    return refresh()
  }
  if (key === 'info') {
    const hidden = lockedSpoiler(m)
    const localItem = m.source === 'local' && !game(m.juego)?.progress?.hasSteam
    const actions = localItem
      ? btn('pr-edit', 'Editar', 'pencil', id) +
        (!m.done
          ? btn('pr-remove', 'Eliminar', 'trash-2', id) +
            (m.method !== 'auto'
              ? btn(
                  'pr-confirm',
                  m.method === 'semi'
                    ? 'Confirmar indicio'
                    : 'Marcar conseguido',
                  '',
                  id,
                  'primary',
                )
              : '')
          : '')
      : ''
    const date = m.at ? when(m.at) : 'Fecha desconocida'
    return modal(
      hidden ? 'Logro oculto' : m.name,
      `<div class="vFocus ${m.tier}">${m.tier ? prize(m.tier) : ''}<div><h3>${medalLabel(m)}</h3><p>${pctLabel(m)}</p><p>${esc(m.reference)} · ${methodLabel(m)}</p>${m.done ? '✓ ' + date : 'Pendiente'}</div></div><p>${hidden ? 'Se revelará al conseguirlo.' : esc(m.description)}</p>
 ${m.method === 'semi' && !m.done ? '<p>Hay una entrada en tu diario. Comprueba que has cumplido el objetivo antes de confirmarlo.</p>' : ''}
 ${m.adventure ? '<p>' + esc(pathFor(m.adventure)?.nombre) + '</p>' : ''}${m.difficulty ? '<p>Dificultad · ' + esc(m.difficulty) + '</p>' : ''}<p>${esc(m.note)}</p>${m.picture ? photo('medal', id, 'full') : ''}${m.clip ? '<video controls preload="metadata" class="full" src="album://clip/' + id + '"></video>' : ''}<div class="actions">${actions}${['steam', 'local'].includes(m.source) ? esc([m.release, m.classification?.source].filter(Boolean).join(' · ') || (m.source === 'steam' ? 'Sin clasificar' : 'Savepoint')) + ' ' + esc(m.classification?.confidence || '') + btn('pr-classify', 'Organizar', 'sliders-horizontal', id) : ''}</div>`,
    )
  }
  if (['confirm', 'edit', 'remove'].includes(key)) {
    $('dialog').close()
    if (key === 'remove')
      return modal(
        'Eliminar logro',
        `<p>Se retirará «${esc(m.name)}» de este catálogo. El resto del progreso se conserva.</p>`,
        () => call('medal', { op: 'remove', id }),
      )
    if (key === 'edit')
      return modal(
        'Editar logro',
        input('name', 'Nombre', m.name, 'required') +
          area('description', 'Objetivo', m.description) +
          (m.done
            ? ''
            : select(
                'tier',
                'Categoría estimada',
                Object.entries(medalNames).slice(0, 3),
                m.tier,
              )) +
          '<p>Al editarlo, la comprobación pasará a ser manual. Un trofeo ya obtenido conserva su categoría.</p>',
        (f) => call('medal', { op: 'edit', id, ...f }),
      )
    return modal(
      'Confirmar logro',
      `<h3>${esc(m.name)}</h3><p>${esc(m.description)}</p>` +
        input(
          'date',
          'Fecha de obtención',
          local(Date.now()),
          'type="datetime-local"',
        ) +
        select(
          'adventure',
          'Partida',
          [['', 'Sin asignar'], ...paths(m.juego).map((a) => [a.id, a.nombre])],
          preferred(game(m.juego)).id,
        ) +
        file('Captura opcional') +
        check('clip', 'Vincular un clip local al guardar · MP4 o WebM', false) +
        area('note', 'Comentario personal') +
        select('difficulty', 'Dificultad percibida', [
          '',
          'Fácil',
          'Media',
          'Difícil',
          'Extrema',
        ]),
      (f) =>
        call('medal', {
          op: 'confirm',
          id,
          ...f,
          at: f.date ? +new Date(f.date) : undefined,
          adventure: +f.adventure || null,
        }),
    )
  }
  if (key === 'plus')
    return modal(
      'Eclipse Plus',
      `<div class="vFocus plus">${prize('plus')}<p>Solo tú puedes conceder esta distinción. Confirma que has completado todo el contenido de ${esc(g.titulo)}, incluso lo que queda fuera de los logros.</p></div><label class="check"><input type="checkbox" required>He completado todo el juego</label>`,
      () => call('plus', { id: g.id }),
    )
  if (key === 'generate' || key === 'upgrade') {
    const upgrade = key === 'upgrade'
    const edition = g.editions
      ? select(
          'edition',
          'Edición y modo',
          g.editions.options,
          g.editions.initial,
        )
      : input('edition', 'Edición o modo (opcional)', '')
    return modal(
      'Preparar retos · ' + g.titulo,
      (upgrade
        ? '<p>Se archivarán las metas pendientes que no selecciones. Podrás deshacerlo. Se conservan las conseguidas, editadas y favoritas.</p>'
        : '') +
        '<p>Revisa los objetivos antes de guardarlos. Los retos que elijas contarán para Eclipse.</p>' +
        edition +
        '<p>' +
        (data.prefs.offline || active()
          ? 'Se usará solo información local.'
          : 'Si falta una guía, se consultará la ficha de Steam por nombre o AppID.') +
        '</p>' +
        '<div class="actions">' +
        btn('cancel', 'Cancelar') +
        btn(
          upgrade ? 'pr-previewUpgrade' : 'pr-preview',
          'Ver propuesta',
          'sparkles',
          g.id,
          'primary',
        ) +
        '</div>',
    )
  }
  if (key === 'preview' || key === 'previewUpgrade') {
    const upgrade = key === 'previewUpgrade'
    const field = $('form [name=edition]')
    if (!field || g.id !== id) return
    const trigger = $('form .primary')
    field.disabled = true
    trigger.disabled = true
    trigger.textContent = 'Preparando…'
    try {
      const { token, goals } = await call('goalPreview', {
        id,
        edition: field.value,
      })
      if (!field.isConnected || !$('dialog').open || roomId !== id) return
      const enough = goals.length >= 3
      const intro = enough
        ? 'Elige al menos tres retos. Desmarca los que no encajen con tu partida.'
        : 'Faltan mecánicas verificables para crear tres retos. La vitrina se mantiene sin cambios.'
      const list = goals
        .map(
          (x) =>
            '<label class="goalOption"><input type="checkbox" name="goal-' +
            x.code +
            '" ' +
            (x.optional ? '' : 'checked') +
            (enough ? '' : ' disabled') +
            '>' +
            prize(x.tier) +
            '<span><small>' +
            esc(medalNames[x.tier]) +
            ' · ' +
            (x.compatible ? 'Compatible con avances Java' : 'Manual') +
            (x.optional ? ' · Depende de tu partida' : '') +
            '</small><b>' +
            esc(x.name) +
            '</b>' +
            esc(x.description) +
            (x.evidence ? '<small>' + esc(x.evidence) + '</small>' : '') +
            '</span></label>',
        )
        .join('')
      modal(
        'Propuesta · ' + g.titulo,
        '<p>' +
          intro +
          '</p>' +
          (goals.length
            ? '<div class="goalSource">' +
              esc(goals[0].reference) +
              ' · ' +
              goals.length +
              ' retos</div>'
            : '') +
          '<section class="goalOptions">' +
          list +
          '</section>' +
          (!enough ? btn('cancel', 'Volver a la vitrina') : ''),
        enough
          ? async (values) => {
              const codes = goals
                .filter((x) => values['goal-' + x.code])
                .map((x) => x.code)
              if (codes.length < 3)
                throw Error(
                  'Selecciona al menos tres retos para guardar el catálogo.',
                )
              if (upgrade) {
                const archive = trophies(g.id).filter(
                  (m) =>
                    m.source === 'local' &&
                    !m.done &&
                    !m.favorite &&
                    m.reference !== 'Editado por ti' &&
                    !codes.includes(m.code),
                )
                if (
                  archive.length &&
                  !window.confirm(
                    'Se archivarán estos objetivos. Puedes deshacerlo.\n' +
                      archive.map((m) => m.name).join('\n'),
                  )
                )
                  throw Error('Actualización cancelada.')
              }
              await call('goalAccept', { id, token, codes, upgrade })
            }
          : undefined,
      )
    } catch (error) {
      if (field.isConnected) $('#error').textContent = error.message
    } finally {
      field.disabled = false
      trigger.disabled = false
      trigger.textContent = 'Ver propuesta'
    }
    return
  }
  if (key === 'advances') {
    const c = data.collections.find((x) => x.juego === g.id)
    await call('advances', { id: g.id, unlink: !!c?.linked })
    return refresh()
  }
  if (key === 'settings') {
    const n = data.notices
    return modal(
      'Avisos de trofeos',
      check('enabled', 'Mostrar avisos al desbloquear', n.enabled) +
        select(
          'position',
          'Posición',
          [
            ['br', 'Abajo a la derecha'],
            ['bl', 'Abajo a la izquierda'],
            ['tr', 'Arriba a la derecha'],
            ['tl', 'Arriba a la izquierda'],
          ],
          n.position,
        ) +
        select('seconds', 'Duración en segundos', [3, 5, 8, 12], n.seconds) +
        select('size', 'Tamaño en %', [80, 100, 120], n.size) +
        input(
          'volume',
          'Volumen en %',
          n.volume,
          'type="range" min="0" max="100"',
        ) +
        check(
          'capture',
          'Intentar guardar una captura en el diario si el juego permite capturas',
          n.capture,
        ),
      (f) =>
        call('noticePrefs', {
          ...f,
          size: +f.size,
          seconds: +f.seconds,
          volume: +f.volume,
        }),
    )
  }
  if (key === 'account') return steamAccountDialog()
  if (key === 'openSteam') {
    $('dialog').close()
    return data.prefs.quiet ? action('open', id) : action('gallery', id)
  }
  if (key === 'apiKey') return call('steamKeyPage')
  if (key === 'refresh') {
    notify('Consultando tu biblioteca de Steam…')
    $('dialog').close()
    await call('refreshSteam')
    return refresh()
  }
  if (key === 'login') {
    $('dialog').close()
    notify('Confirma tu cuenta en el navegador de Steam')
    await call('loginSteam')
    if ($('dialog').open) $('dialog').close()
    modal(
      'Cuenta verificada',
      '<p>Steam ha verificado tu cuenta. Introduce una única vez la clave personal de la Web API para consultar tu biblioteca y tus logros. No introduzcas tu contraseña.</p>' +
        btn('pr-apiKey', 'Abrir mi clave en Steam', 'link') +
        input(
          'key',
          'Clave personal de Steam Web API',
          '',
          'required type="password" autocomplete="off" pattern="[a-fA-F0-9]{32}"',
        ) +
        check('remember', 'Recordar esta cuenta en Windows', true) +
        '<p>Se añadirán automáticamente los juegos de Steam y se sincronizarán sus logros. Las fichas existentes conservarán tus partidas. Si recuerdas la cuenta, Windows protegerá la clave en este equipo.</p>',
      (f) => call('accountSteam', { key: f.key, remember: f.remember }),
    )
    $('form [type=submit]').textContent = 'Sincronizar mi biblioteca'
    return
  }
  if (key === 'logout') {
    $('dialog').close()
    await call('logoutSteam')
    return refresh()
  }
}

function steamPortrait() {
  const p = data.steamProfile
  return p?.avatar && !data.prefs.offline && data.steamOnline
    ? '<img class="steamAvatar" src="' + esc(p.avatar) + '" alt="">'
    : icon('users')
}
function steamButton() {
  const s = data.steamStatus || {}
  const busy = s.checked < s.total && !s.paused
  const label = data.steamOnline
    ? busy
      ? 'Steam · ' + s.checked + '/' + s.total
      : data.steamProfile?.name || 'Steam'
    : 'Iniciar sesión en Steam'
  return (
    '<button class="steamAccount ' +
    (data.steamOnline ? 'online' : '') +
    '" data-act="pr-account" aria-label="' +
    esc(label) +
    '" title="' +
    esc(label) +
    '">' +
    steamPortrait() +
    '<span>' +
    esc(label) +
    '</span></button>'
  )
}
function steamAccountSummary() {
  const s = data.steamStatus || {},
    p = data.steamProfile
  if (!data.steamOnline)
    return p
      ? 'Steam · Última copia local del ' + when(p.date)
      : 'Steam · Sin cuenta conectada'
  return (
    '<strong>' +
    esc(p?.name) +
    '</strong> · ' +
    (p?.count || 0) +
    ' juegos' +
    (s.total == null
      ? ' · Sin actualizar'
      : s.paused
        ? ' · En pausa'
        : s.checked < s.total
          ? ' · Sincronizando ' + s.checked + ' de ' + s.total
          : ' · ' + s.loaded + ' con logros')
  )
}
function steamAccountPanel() {
  const s = data.steamStatus || {},
    p = data.steamProfile
  return (
    '<article class="pad steamPanel"><div class="steamIdentity">' +
    steamPortrait() +
    '<div>' +
    steamAccountSummary() +
    (data.steamOnline
      ? '<small>Sincronización automática cada 90 segundos y al volver a Savepoint.</small>'
      : '') +
    '</div></div>' +
    (data.steamOnline
      ? (s.checked < s.total
          ? '<progress max="' +
            s.total +
            '" value="' +
            s.checked +
            '"></progress>'
          : '') +
        '<p>' +
        (s.remembered ? 'Cuenta recordada en Windows.' : 'Sesión temporal.') +
        ' ' +
        (data.prefs.offline
          ? 'Desactiva el modo local para sincronizar.'
          : 'Tus juegos, horas y logros se sincronizan automáticamente.') +
        '</p>' +
        (s.empty?.length
          ? '<p>' +
            s.empty.length +
            ' juegos con catálogo vacío en la respuesta de Steam.</p>'
          : '') +
        (s.unavailable
          ? '<p>' +
            s.unavailable +
            ' consultas sin confirmar. Steam no siempre distingue un catálogo vacío de un perfil privado. Se mantienen los datos guardados.</p>'
          : '') +
        (s.skipped
          ? '<p>' +
            s.skipped +
            ' coincidencias dudosas sin asociar para proteger tus partidas.</p>'
          : '') +
        '<div class="actions">' +
        (!data.prefs.offline && !(s.checked < s.total)
          ? btn('pr-refresh', 'Actualizar biblioteca')
          : '') +
        btn('pr-logout', 'Cerrar sesión', 'x') +
        '</div>'
      : '<p>Accede una vez para traer toda tu biblioteca, tus horas y los logros desbloqueados y pendientes. Savepoint asociará los juegos existentes y añadirá los que falten.</p><p>El navegador de Steam verificará tu identidad. Después necesitarás tu clave personal de la Web API y acceso al perfil de juegos.</p>' +
        btn('pr-login', 'Continuar con Steam', 'link', '', 'primary')) +
    (p
      ? '<p>La copia local se conserva al cerrar sesión. Las horas de Steam se muestran aparte de las que registra Savepoint.</p>'
      : '') +
    '</article>'
  )
}
function steamGameStatus(id) {
  const g = game(id),
    status = data.steamStatus || {},
    linked = data.connected.includes(id)
  const hasData = data.steam.some((s) => s.juego === id)
  const time = Number.isFinite(g.info.steamMinutes)
    ? ' · ' + duration(g.info.steamMinutes * 60000) + ' en Steam'
    : ''
  if (!data.steamOnline)
    return (
      '<span class="tag">' +
      (hasData ? 'Steam · Copia local' : 'Steam sin conexión') +
      time +
      '</span>'
    )
  const text = status.empty?.includes(id)
    ? 'Steam ha devuelto un catálogo vacío'
    : hasData
      ? 'Logros de Steam'
      : !linked
        ? 'Sin coincidencia en Steam'
        : status.paused
          ? 'Sincronización en pausa'
          : status.checked < status.total
            ? 'Consultando Steam…'
            : 'Steam no ha confirmado el catálogo'
  return (
    '<span class="tag">' +
    text +
    time +
    '</span>' +
    (!hasData && linked && status.checked >= status.total
      ? btn('pr-refresh', 'Reintentar sincronización', 'repeat-2', '', 'link')
      : '')
  )
}
function steamAccountDialog() {
  modal(
    'Cuenta de Steam',
    '<div id="accountStatus">' +
      steamAccountPanel() +
      '</div>' +
      (data.steamOnline
        ? '<h3>Tu progreso en Steam</h3><input id="steamFind" type="search" placeholder="Buscar en tu biblioteca"><div id="steamRows"></div>'
        : ''),
  )
  steamRows()
}
function steamRows() {
  if (!$('#steamRows')) return
  const q = $('#steamFind').value.trim().toLowerCase()
  const connected = new Set(data.connected)
  const rows = data.games.filter(
    (g) =>
      (connected.has(g.id) ||
        g.info.steamOwner === data.steamProfile?.steamid) &&
      g.titulo.toLowerCase().includes(q),
  )
  rows.sort((a, b) => (b.info.steamMinutes || 0) - (a.info.steamMinutes || 0))
  $('#steamRows').innerHTML =
    rows
      .slice(0, 100)
      .map((g) => {
        return (
          '<button data-act="pr-openSteam" data-id="' +
          g.id +
          '"><span>' +
          esc(g.titulo) +
          '</span><small>' +
          duration((g.info.steamMinutes || 0) * 60000) +
          (g.progress?.hasSteam
            ? ' · ' + g.progress.won + ' / ' + g.progress.total + ' logros'
            : '') +
          '</small></button>'
        )
      })
      .join('') +
    (rows.length > 100 ? '<p>Busca por título para ver más juegos.</p>' : '')
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'steamFind') steamRows()
})
