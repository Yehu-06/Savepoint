const methods = {
  auto: 'Automático',
  manual: 'Manual',
  semi: 'Semiautomático',
  steam: 'Verificado por Steam',
}
let filters = {},
  pageSize = 40
function resetCollection() {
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
function podium(items, title, sub) {
  const won = items.filter((x) => x.done)
  return `<section class="rostrum"><div class="vHeader"><div><small>SAVEPOINT　/　${roomId ? 'VITRINA' : 'COLECCIÓN'}</small><h1>${esc(title)}</h1></div><div class="vCount">${sub}</div></div><div class="vSteps">${medalsOrder
    .map((t) => {
      const count = won.filter((x) => x.tier === t).length
      return `<button data-act="pr-tier-${t}" class="vStep ${t} ${count ? '' : 'veiled'}" aria-pressed="${filters.tier === t}" aria-label="${medalNames[t]} · ${count}"><span class="vRelic">${prize(t)}</span><span class="vBase"><b>${medalNames[t]}</b><strong>${count || '—'}</strong></span></button>`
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
  const f = filters
  const list = items.filter(
    (m) =>
      (!f.tier || m.tier === f.tier) &&
      (!f.source || f.source === (isSteam(m) ? 'steam' : 'local')) &&
      (!f.state || String(m.done) === f.state) &&
      (!f.method || m.method === f.method) &&
      (!f.star || m.favorite) &&
      (!f.date || (m.at && local(m.at).startsWith(f.date))) &&
      (!f.rare ||
        (f.rare === 'estimated'
          ? m.source === 'local'
          : m.pct != null && m.pct < Number(f.rare))),
  )
  if (f.sort === 'rare') list.sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101))
  if (f.sort === 'old') list.reverse()
  return list
}
function medalRows() {
  const list = filtered(trophies(roomId))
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
  return `<section id="medalSection">${heading(roomId ? 'Logros y distinciones' : 'Colección completa', btn('pr-reset', 'Limpiar filtros'))}<div class="vFilters">${pick('tier', 'Categoría', Object.entries(medalNames))}${pick(
    'rare',
    'Rareza',
    [
      ['5', 'Menos del 5 %'],
      ['10', 'Menos del 10 %'],
      ['30', 'Menos del 30 %'],
      ['estimated', 'Estimada'],
    ],
  )}${pick('state', 'Estado', [
    ['1', 'Conseguido'],
    ['0', 'Pendiente'],
  ])}${pick('source', 'Origen', [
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
  )}${check('star', 'Favoritos', f.star)}${check('hidden', 'Sin spoilers', data.prefs.spoilers)}</div><div id="medalList">${medalRows()}</div></section>`
}
function redrawMedals() {
  if (!$('#medalSection')) return
  $('#medalSection').outerHTML = medalSection()
  document
    .querySelectorAll('.vStep')
    .forEach((el) =>
      el.setAttribute(
        'aria-pressed',
        el.classList.contains(filters.tier || 'none'),
      ),
    )
}
document.addEventListener('change', async (e) => {
  const el = e.target
  if (!el.closest('.vFilters')) return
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
 <div class="shelf">${data.games.map((x) => `<button data-act="gallery" data-id="${x.id}" aria-pressed="${x.id === g.id}">${x.imagen ? photo('game', x.id) : icon('gamepad-2')}${esc(x.titulo)}</button>`).join('')}</div>
 ${podium(items, g.titulo, total ? `<strong>${won} / ${total}</strong> · ${hasSteam ? 'Steam' : 'Savepoint'} ${p.hidePct ? '' : ' · ' + pct.toLocaleString('es-ES') + ' %'}<progress value="${won}" max="${total}"></progress>` : 'Sin catálogo')}
 <div class="actions vButtons">${controls}${!plus && (!total || awards.some((x) => x.tier === 'eclipse')) ? btn('pr-plus', 'Conceder Eclipse Plus', 'sparkles') : ''}
 ${!collection && !hasSteam ? btn('pr-generate', 'Generar logros', 'plus', g.id, 'primary') : ''}
 ${btn('steam', data.connected.includes(g.id) ? 'Sincronizar Steam' : 'Vincular Steam', 'link', g.id)}
 ${data.connected.includes(g.id) ? btn('disconnect', 'Desconectar', 'x', g.id) : ''}
 ${collection && !hasSteam && /^minecraft\b/i.test(g.titulo) ? btn('pr-advances', collection.linked ? 'Desvincular avances' : 'Vincular avances Java', 'link') : ''}</div>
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
        list.length +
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
    ...progressOf(byGame.get(g.id)),
    items: byGame.get(g.id),
  }))
  const close = list
    .filter((x) => x.total && !x.items.some((m) => m.tier === 'eclipse'))
    .sort((a, b) => b.pct - a.pct)
  const counts = new Map()
  for (const m of won)
    if (m.at) {
      const month = local(m.at).slice(0, 7)
      for (const period of [month, month.slice(0, 4)])
        counts.set(period, (counts.get(period) || 0) + 1)
    }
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
  const pending = won.filter((m) => m.source === 'award' && !isRevealed(m))
  return `<div class="vaultPage"><div class="hallTools"><div class="actions">${btn('pr-login', data.steamOnline ? 'Actualizar cuenta' : 'Iniciar sesión en Steam', 'link')}${profile ? btn('pr-owned', profile.name + ' · ' + profile.count + ' juegos', 'library') : ''}${data.steamOnline ? btn('pr-logout', 'Desconectar cuenta') : ''}</div>${btn('pr-settings', 'Avisos', 'sliders-horizontal')}</div>
 ${podium(data.medals, 'Sala de trofeos', '<strong>' + won.length + '</strong> trofeos · ' + data.games.length + ' juegos' + (won.some((m) => !m.tier) ? '<br>' + won.filter((m) => !m.tier).length + ' sin rareza publicada' : ''))}
 ${pending.length ? heading('Por revelar') + '<div class="shelf">' + pending.map((m) => btn('gallery', game(m.juego).titulo + ' · ' + m.name, 'sparkles', m.juego)).join('') + '</div>' : ''}
 ${heading('Mis vitrinas', btn('add', 'Añadir juego', 'plus'))}
 <div class="vLibrary">${list.map(({ g, total, won, items }) => `<button data-act="gallery" data-id="${g.id}">${g.imagen ? photo('game', g.id) : icon('gamepad-2')}<span>${esc(g.titulo)}<small>${total ? won + ' de ' + total + ' logros' : 'Abrir vitrina'}${items.some((m) => m.tier === 'plus') ? ' · Eclipse Plus' : items.some((m) => m.tier === 'eclipse') ? ' · Eclipse' : ''}</small></span></button>`).join('')}</div>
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
 <details class="vHistory"><summary>Estadísticas · ${won.filter((x) => x.source === 'steam').length} de Steam · ${won.filter((x) => x.source === 'local').length} de Savepoint</summary>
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
  const m = by(data.medals, id)
  if (key.startsWith('tier-')) {
    const t = key.slice(5)
    filters = filters.tier === t ? {} : { tier: t }
    redrawMedals()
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
    pageSize += 40
    $('#medalList').innerHTML = medalRows()
    return
  }
  if (key.startsWith('show-')) return ceremony(key.slice(5))
  if (key === 'star') {
    await call('medal', { id, op: 'star' })
    return refresh()
  }
  if (key === 'info') {
    const hidden = lockedSpoiler(m)
    const localItem =
      m.source === 'local' &&
      !data.medals.some((x) => x.source === 'steam' && x.juego === m.juego)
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
 ${m.adventure ? '<p>' + esc(pathFor(m.adventure)?.nombre) + '</p>' : ''}${m.difficulty ? '<p>Dificultad · ' + esc(m.difficulty) + '</p>' : ''}<p>${esc(m.note)}</p>${m.picture ? photo('medal', id, 'full') : ''}${m.clip ? '<video controls preload="metadata" class="full" src="album://clip/' + id + '"></video>' : ''}<div class="actions">${actions}</div>`,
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
  if (key === 'generate')
    return modal(
      'Generar logros de Savepoint',
      '<p>' +
        esc(g.titulo) +
        ' · Se conservará un catálogo editable. Si faltan fuentes fiables, solo se propondrán metas personales y de diario.</p>' +
        input('edition', 'Edición, versión o modo', g.info.tienda || '') +
        (data.prefs.offline
          ? '<p>Solo se usarán datos locales.</p>'
          : '<p>Se buscará una coincidencia exacta en el catálogo en línea. El título puede enviarse a sus proveedores.</p>'),
      (f) => call('generate', { id: g.id, edition: f.edition }),
    )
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
  if (key === 'login') {
    notify('Confirma tu cuenta en el navegador de Steam')
    const steamid = await call('loginSteam')
    return modal(
      'Cuenta verificada',
      `<p>SteamID · ${esc(steamid)}</p><p>La contraseña se queda en Steam. Para consultar la biblioteca se utiliza tu clave personal de la Web API solo durante esta ejecución. Tu perfil debe permitir consultar los juegos.</p>` +
        input(
          'key',
          'Clave personal de Steam Web API',
          '',
          'required type="password" autocomplete="off" pattern="[a-fA-F0-9]{32}"',
        ),
      (f) => call('accountSteam', { key: f.key }),
    )
  }
  if (key === 'logout') {
    await call('logoutSteam')
    return refresh()
  }
  if (key === 'owned') {
    const owned = await call('ownedSteam'),
      p = data.steamProfile
    return modal(
      'Biblioteca Steam',
      `<div class="vFocus">${p.avatar && !data.prefs.offline ? '<img src="' + esc(p.avatar) + '" alt="">' : ''}<p>${esc(p.name)} · ${when(p.date)}<br>${data.steamOnline ? 'Al importar se intentarán sincronizar los logros.' : 'Copia local. Inicia sesión para actualizar los logros.'}</p></div>` +
        select(
          'appid',
          'Juego y tiempo acumulado',
          owned
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((x) => [x.id, x.name + ' · ' + duration(x.minutes * 60000)]),
        ) +
        '<p>Importar crea la ficha si falta. Las horas de Steam no se suman a las sesiones locales.</p>',
      async (f) => {
        const target = await call('importSteam', { id: +f.appid })
        roomId = target
        resetCollection()
      },
    )
  }
}
