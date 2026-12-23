let roomId = 0,
  releaseModel
const palettes = {
  neon: ['#ffdf31', '#32eaff'],
  ember: ['#ff4a39', '#ffa451'],
  luna: ['#51d9ff', '#596aff'],
  archive: ['#ffc472', '#d578f2'],
  wild: ['#82ff9b', '#ffe392'],
  astral: ['#af91ff', '#57ffe6'],
}
function roomPrefs(g) {
  return data.rooms.find((x) => x.juego === g.id)?.datos || {}
}
function classify(g) {
  const t = g.titulo.toLowerCase(),
    genre = [g.info.genero, g.info.styleTags, g.info.description]
      .join(' ')
      .toLowerCase()
  if (
    /cyberpunk|deus ex|watch dogs|ghostrunner|katana zero|synth|hotline|forza|need for speed|gta|grand theft/.test(
      t,
    )
  )
    return 'neon'
  if (
    /diablo|doom|dark souls|elden ring|bloodborne|resident evil|blasphemous|hades/.test(
      t,
    )
  )
    return 'ember'
  if (/persona|hollow knight|kingdom hearts|final fantasy|shin megami/.test(t))
    return 'luna'
  if (
    /baldur|witcher|skyrim|dragon age|divinity|hogwarts|elder scrolls/.test(t)
  )
    return 'archive'
  if (
    /minecraft|genshin|stardew|zelda|ori and|terraria|animal crossing/.test(t)
  )
    return 'wild'
  if (/warframe|mass effect|starfield|destiny|no man/.test(t)) return 'astral'
  if (/cyberpunk|ne[oó]n|synthwave/.test(genre)) return 'neon'
  if (/espacial|space|galax|sci-fi/.test(genre)) return 'astral'
  if (/luna|moon|dream|sueño/.test(genre)) return 'luna'
  if (/terror|horror|dark fantasy|fantasía oscura/.test(genre)) return 'ember'
  if (/carrer|racing|sport|deport/.test(genre)) return 'neon'
  if (/rpg|rol|estrateg/.test(genre)) return 'archive'
  if (/aventur|casual|simul/.test(genre)) return 'wild'
  return 'astral'
}
function roomFor(g) {
  const prefs = roomPrefs(g)
  const theme = classify(g)
  const [base, secondary] = palettes[theme],
    tint = g.info.tint
  const profile = signatureFor(g, theme)
  const color =
    Array.isArray(tint) &&
    tint.length === 3 &&
    tint.every((x) => Number.isInteger(x) && x >= 0 && x <= 255) &&
    Math.max(...tint) - Math.min(...tint) > 25
      ? '#' +
        tint
          .map((x) =>
            Math.max(
              28,
              Math.round(
                ((x - Math.min(...tint)) * 184) /
                  (Math.max(...tint) - Math.min(...tint)) +
                  71,
              ),
            )
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')
      : base
  const steam = data.steam.find((x) => x.juego === g.id)?.datos.entries || []
  const done = steam.filter((t) => t.done)
  const history = data.eclipses.find((x) => x.juego === g.id)
  const earned = !!(history || (!steam.length && g.info.cien))
  const source = history ? 'steam' : 'personal'
  const seen =
    earned && data.reveals.some((x) => x.juego === g.id && x.origen === source)
  const rank = trophyProgress(done.length, steam.length)
  const manual = data.cards.filter(
    (c) => c.juego === g.id && ['reto', 'logro'].includes(c.tipo),
  )
  const highlights = [
    ...manual
      .filter((c) => c.datos.hecho)
      .sort((a, b) => +!!b.datos.destacado - +!!a.datos.destacado)
      .map((c) => ({
        id: 'm' + c.id,
        title: c.datos.nombre,
        sub: c.datos.comentario,
        origin: c.tipo === 'reto' ? 'Reto personal' : 'Logro manual',
        card: c,
      })),
    ...done.map((t) => ({
      id: 's' + t.code,
      title: t.name,
      origin: 'Steam',
      sub: t.at ? when(t.at) : '',
    })),
  ]
  const feature = highlights.find((t) => t.id === prefs.focus) || highlights[0]
  const photos = data.memories.filter(
    (m) => m.imagen && pathFor(m.aventura).juego === g.id,
  )
  const pic =
    by(photos, prefs.photo) || photos.find((m) => m.favorito) || photos[0]
  return {
    prefs,
    theme,
    profile,
    color: profile.pair?.[0] || color,
    secondary: profile.pair?.[1] || secondary,
    steam,
    done,
    earned,
    source,
    seen,
    rank,
    manual,
    history,
    highlights,
    feature,
    photos,
    pic,
    background: g.imagen ? photo('game', g.id, 'hallBg') : '',
  }
}
function museum() {
  if (game(roomId)) return displayRoom(game(roomId))
  const games = data.games
  if (!games.length)
    return empty(
      'Tu primera vitrina',
      'Añade un juego para crear su sala de trofeos.',
    )
  const list = games.map((g) => ({ g, r: roomFor(g) }))
  const pending = list.filter((x) => x.r.earned && !x.r.seen)
  return (
    `<div class="museumTop"><div>${monogram()}<small>MUSEO PERSONAL</small><h1>Sala de trofeos</h1></div><div><strong>${list.filter((x) => x.r.history).length}</strong> Eclipse · ${games.length} vitrinas</div></div>` +
    (pending.length
      ? '<div class="shelf"><b>Por revelar</b>' +
        pending
          .map(({ g }) => btn('gallery', g.titulo, 'sparkles', g.id))
          .join('') +
        '</div>'
      : '') +
    grid(
      list,
      ({ g, r }) =>
        `<button data-act="gallery" data-id="${g.id}" class="hallTile hall-${r.theme}">${r.background}<span class="hallBadge">${icon(r.earned ? 'trophy' : 'sparkles')}${r.history ? 'Eclipse' : r.earned ? 'Personal' : r.steam.length ? r.rank.name : 'Sin medalla'}</span><strong>${esc(g.titulo)}</strong><span>${r.highlights.length} hitos · ${duration(gameTime(g))}</span></button>`,
      'hallList',
    ) +
    heading(
      'Logros y retos personales',
      `<div class="actions">${btn('new-logro', 'Logro', 'plus')}${btn('new-reto', 'Reto', 'plus')}</div>`,
    ) +
    cardGrid(data.cards.filter((c) => ['reto', 'logro'].includes(c.tipo)))
  )
}
function displayRoom(g) {
  const r = roomFor(g),
    f = r.feature,
    p = r.prefs
  const a = preferred(g),
    person =
      by(cards('personaje', g.id), p.person) || cards('personaje', g.id)[0]
  const rank = r.rank

  const badge = r.history ? 'Eclipse' : r.earned ? 'Personal' : rank.name
  const progress = r.steam.length
    ? `<div class="steamCount">Steam · ${r.done.length} / ${r.steam.length} ${p.hidePct ? '' : ' · ' + rank.percent.toLocaleString('es-ES') + ' %'}<progress max="${r.steam.length}" value="${r.done.length}"></progress>
  ${!p.hidePct && rank.next ? '<p>' + rank.next + (rank.next === 1 ? ' logro' : ' logros') + ' para ' + rank.target + '</p>' : ''}</div>`
    : data.steam.some((x) => x.juego === g.id)
      ? '<p>Sin logros en Steam</p>'
      : '<p>Sin datos de Steam</p>'
  const fixed = ['', 2, 3].map((n) =>
    r.highlights.find((x) => x.id === p['focus' + n]),
  )
  const others = r.highlights.filter((x) => !fixed.includes(x))
  const top = fixed.map((x) => x || others.shift()).filter(Boolean)
  return `<div class="showcase hall-${r.theme}">
 <div class="hallTools">${btn('awards', 'Mis vitrinas', 'arrow-left')}<div class="actions">${btn('roomEdit', 'Personalizar', 'sliders-horizontal')}</div></div>
 <div class="shelf">${data.games.map((x) => `<button data-act="gallery" data-id="${x.id}" aria-pressed="${x.id === g.id}">${x.imagen ? photo('game', x.id) : icon('gamepad-2')}${esc(x.titulo)}</button>`).join('')}</div>
 <div class="stage tier${r.earned ? 4 : rank.level} ${r.seen ? 'won' : ''}">
 <div class="hallTitle"><small>${badge}</small><h1>${esc(g.titulo)}</h1>
 <p>${esc(p.epitaph || g.info.comentario || a.nombre)}</p><span>${duration(gameTime(g))} · ${paths(g.id).length} ${paths(g.id).length === 1 ? 'aventura' : 'aventuras'}</span>
 ${progress}${r.history ? `<div class="record">Eclipse · ${when(r.history.fecha)} · ${r.history.cantidad} logros${r.history.horas_ms != null ? '<br>' + duration(r.history.horas_ms) + ' al registrar el premio' : ''}${r.history.ultimo ? '<br>Último · ' + esc(r.history.ultimo) : ''}</div>` : ''}</div>
 <div class="relic">${piece(g, r)}</div>
 <div class="honor"><small>LOGROS DESTACADOS</small>
 ${
   top
     .map((x, i) => {
       const k = i ? i + 1 : ''
       return `<div class="pin">${x.card?.imagen ? photo('card', x.card.id, 'prizeImg') : icon(['medal', 'star', 'gem'][i])}<div><b>${esc(x.title)}</b><span>${esc((p['focus' + k] === x.id && p['story' + k]) || x.sub || x.origin)}</span></div></div>`
     })
     .join('') || '<p>Tu primer logro o reto completado aparecerá aquí.</p>'
 }
 ${f ? btn('roomEdit', 'Elegir destacados', 'star', '', 'link') : btn('new-logro', 'Añadir logro', 'plus', g.id, 'link')}</div>
 <div class="stageBase">${btn('roomReturn', 'Ficha del juego', 'gamepad-2')}${r.seen ? btn('roomReset', 'Centrar') : ''}<div class="actions">${r.seen ? btn('roomExam', 'Examinar', 'search') + btn('roomPost', 'Guardar postal', 'camera') + btn('roomSpin', 'Repetir', 'trophy') : r.earned ? btn('roomSpin', 'Revelar trofeo', 'sparkles') : r.steam.length ? btn('steam', 'Steam', 'link', g.id) : btn('roomClaim', 'Cierre personal', 'trophy')}</div></div>
 </div>
 <div class="exhibits">
 <button data-act="${r.pic ? 'zoom' : 'note'}" data-id="${r.pic?.id || a.id}">${r.pic ? photo('memory', r.pic.id) : icon('camera')}<span><small>MI RECUERDO</small><strong>${esc(r.pic ? pathFor(r.pic.aventura).nombre : 'Añadir una foto')}</strong>${r.pic ? when(r.pic.fecha) : ''}</span></button>
 <button data-act="${person ? 'card' : 'new-personaje'}" data-id="${person?.id || g.id}">${person?.imagen ? photo('card', person.id) : icon('users')}<span><small>PERSONAJE</small><strong>${esc(person?.datos.nombre || 'Añadir personaje')}</strong>${esc(person?.datos.rol || '')}</span></button>
 </div>
 <div class="row heading"><h2>Logros y retos</h2><div class="actions">${btn('new-logro', 'Logro', 'plus', g.id)}${btn('new-reto', 'Reto', 'plus', g.id)}${btn('steam', 'Steam', 'link', g.id)}</div></div>
 ${r.manual.length ? cardGrid(r.manual) : ''}${r.steam.length ? steamPanel(g.id) : ''}</div>`
}
function editRoom() {
  const g = game(roomId),
    r = roomFor(g),
    p = r.prefs
  const optionsFor = (list, label) => [['', label], ...list]
  modal(
    'Personalizar vitrina',
    `<p>${esc(g.titulo)} · Los cambios solo se aplicarán a esta sala.</p>` +
      input('epitaph', 'Frase de mi aventura', p.epitaph) +
      (r.highlights.length
        ? select(
            'focus',
            'Lugar de honor',
            r.highlights.map((t) => [t.id, t.origin + ' · ' + t.title]),
            r.feature.id,
          ) +
          area(
            'story',
            'Por qué fue especial',
            p.focus === r.feature.id ? p.story : '',
          )
        : '') +
      (r.highlights.length > 1
        ? [2, 3]
            .map(
              (n) =>
                select(
                  'focus' + n,
                  'Destacado ' + n,
                  [
                    ['', 'Automático'],
                    ...r.highlights.map((t) => [t.id, t.title]),
                  ],
                  p['focus' + n],
                ) + input('story' + n, 'Nota personal', p['story' + n]),
            )
            .join('')
        : '') +
      check('surprise', 'Sorpresa total · urna de cristal negro', p.surprise) +
      check('hidePct', 'Ocultar porcentaje y siguiente hito', p.hidePct) +
      select(
        'photo',
        'Recuerdo expuesto',
        optionsFor(
          r.photos.map((m) => [
            m.id,
            pathFor(m.aventura).nombre +
              ' · ' +
              when(m.fecha) +
              ' · ' +
              m.nota.slice(0, 40),
          ]),
          'Automático · primero favoritos',
        ),
        p.photo,
      ) +
      select(
        'person',
        'Personaje',
        optionsFor(
          cards('personaje', g.id).map((c) => [c.id, c.datos.nombre]),
          'Más reciente',
        ),
        p.person,
      ) +
      check('light', 'Modo ligero · sin 3D', p.light),
    (datos) => {
      const ids = [datos.focus, datos.focus2, datos.focus3].filter(Boolean)
      if (new Set(ids).size !== ids.length)
        throw Error('Selecciona un logro distinto en cada lugar.')
      return call('exhibit', { juego: g.id, datos: { ...p, ...datos } })
    },
  )
  for (const n of ['', 2, 3]) {
    const pick = $('form [name=focus' + n + ']')
    if (pick)
      pick.onchange = () => {
        $('form [name=story' + n + ']').value =
          pick.value === p['focus' + n] ? p['story' + n] || '' : ''
      }
  }
}
async function claimRoom() {
  const g = game(roomId)
  if (
    !confirm(
      '¿Marcar el 100 % de ' +
        g.titulo +
        ' como conseguido manualmente? Podrás cambiarlo en Editar juego.',
    )
  )
    return
  await call('game', {
    id: g.id,
    titulo: g.titulo,
    info: { ...g.info, cien: true },
  })
  await refresh()
}
let stopPremiere, autoTimer
function endExhibit() {
  clearTimeout(autoTimer)
  sceneStage = null
  stopPremiere?.()
  stopPremiere = null
  releaseModel?.()
  releaseModel = null
}
function startExhibit() {
  if (document.hidden) return
  const stage = $('.stage')
  if (!stage) return
  const g = game(roomId),
    r = roomFor(g),
    parent = $('.showcase')
  parent.style.setProperty('--beam', r.color)
  parent.style.setProperty('--spark', r.secondary)
  parent.querySelector('[aria-pressed=true]')?.scrollIntoView({
    block: 'nearest',
    inline: 'nearest',
    behavior: 'instant',
  })

  if (active() || r.prefs.light) {
    stage.classList.add('light', 'flat')
    return
  }
  if (!r.seen) {
    if (r.earned && animated())
      autoTimer = setTimeout(() => {
        if (stage.isConnected && !$('dialog').open && !document.hidden)
          ceremony()
      }, 450)
    return
  }
  const controller = new AbortController()
  const canvas = $('.world')
  const close = () => controller.abort()
  releaseModel = close
  loadExhibit()
    .then((view) =>
      view.show(canvas, {
        load: () => call('trophyModel'),
        signal: controller.signal,
        profile: r.profile,
        color: r.color,
        secondary: r.secondary,
        reveal: false,
      }),
    )
    .then((result) => {
      if (controller.signal.aborted) return
      close.reset = result.reset
      stage.classList.add('rendered')
    })
    .catch((err) => {
      if (!controller.signal.aborted) {
        console.warn('Eclipse', err.message)
        stage.classList.add('flat')
      }
    })
}
let sceneStage = null
function piece(g, r) {
  if (!r.seen)
    return (
      '<div class="vault ' +
      (r.prefs.surprise ? 'black' : '') +
      '" aria-hidden="true"><div>' +
      icon('lock') +
      '</div></div><div class="plinth"><small>' +
      (r.earned ? 'Por revelar' : 'Pieza desconocida') +
      '</small><span>' +
      (r.earned
        ? 'Has alcanzado el 100 %'
        : 'Completa el juego para descubrirla') +
      '</span></div>'
    )
  return (
    '<canvas class="world" tabindex="0" aria-label="Eclipse · arrastra a izquierda o derecha para girar"></canvas><div class="flatRelic">' +
    monogram() +
    '</div><div class="plinth"><small>Eclipse</small><span>' +
    (r.history ? '100 % · Steam' : '100 % · Personal') +
    '</span></div>'
  )
}
function ceremony() {
  const stage = $('.stage'),
    g = game(roomId)
  if (!stage || !roomFor(g).earned || sceneStage) return
  if (active())
    return notify('Tu revelación estará disponible al terminar la sesión.')
  sceneStage = stage
  if (!animated() || stage.classList.contains('light')) return finishReveal()
  stopPremiere = premiere(g, roomFor(g), () =>
    finishReveal().catch((e) => notify(e.message)),
  )
}
async function finishReveal() {
  const stage = sceneStage
  if (!stage) return
  sceneStage = null
  stopPremiere?.()
  stopPremiere = null
  const g = game(roomId),
    r = roomFor(g)
  if (!r.seen) await call('revealTrophy', { juego: g.id, origen: r.source })
  if (stage.isConnected) await refresh()
}
async function postcard() {
  const g = game(roomId),
    stage = $('.stage')
  if (!stage || !roomFor(g).seen) return
  if (!stage.matches('.rendered,.flat'))
    return notify('Espera a que termine de cargar la sala.')
  stage.scrollIntoView({ block: 'center', behavior: 'instant' })
  stage.classList.add('printing')
  let foto
  try {
    await Promise.all(
      [...stage.querySelectorAll('img')].map((img) =>
        img.decode().catch(() => {}),
      ),
    )
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    )
    if (!stage.isConnected) return
    const rect = stage.getBoundingClientRect()
    foto = await call('postcard', {
      x: Math.ceil(rect.x),
      y: Math.ceil(rect.y),
      width: Math.floor(rect.width) - 1,
      height: Math.floor(rect.height) - 1,
    })
  } finally {
    stage.classList.remove('printing')
  }
  if (!stage.isConnected) return
  const title =
    (roomFor(g).history ? 'Eclipse' : 'Distinción personal') + ' · ' + g.titulo
  modal(
    'Guardar postal',
    `<img class="postcardPreview" alt="Postal" src="${foto}">` +
      select(
        'aventura',
        'Aventura',
        paths(g.id).map((a) => [a.id, a.nombre]),
        preferred(g).id,
      ) +
      area(
        'nota',
        '¿Qué momento de esta aventura te llevarías contigo?',
        title,
      ),
    async (f) => {
      await call('memory', {
        aventura: +f.aventura,
        fecha: Date.now(),
        nota: f.nota,
        foto,
      })
      notify('Postal guardada en el diario de la aventura')
    },
  )
}
