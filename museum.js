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
  const awards = data.medals.filter(
    (x) => x.juego === g.id && x.source === 'award',
  )
  const earned = awards.length > 0
  const seen = awards.every(isRevealed)
  const source = awards.find((x) => !isRevealed(x))?.tier || awards[0]?.tier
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
    manual,
    history,
    highlights,
    feature,
    photos,
    pic,
    background: g.imagen ? photo('game', g.id, 'hallBg') : '',
  }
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
      check('hidePct', 'Ocultar porcentaje de progreso', p.hidePct) +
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
let stopPremiere, autoTimer, sceneStage, showing
function isRevealed(m) {
  return data.reveals.some(
    (x) =>
      x.juego === m.juego &&
      (x.origen === m.tier ||
        (m.tier === 'eclipse' && ['personal', 'steam'].includes(x.origen))),
  )
}
function endExhibit() {
  clearTimeout(autoTimer)
  sceneStage = null
  stopPremiere?.()
  stopPremiere = null
}
function startExhibit() {
  if (document.hidden) return
  const g = game(roomId)
  if (!g || !$('.rostrum')) return
  const r = roomFor(g)
  const shelf = $('.vaultPage .shelf')
  const current = shelf?.querySelector('[aria-pressed=true]')
  if (current)
    shelf.scrollLeft =
      current.offsetLeft -
      shelf.offsetLeft -
      (shelf.clientWidth - current.clientWidth) / 2
  $('.vaultPage').style.setProperty('--beam', r.color)
  $('.vaultPage').style.setProperty('--spark', r.secondary)
  if (r.earned && !r.seen && !active() && animated() && !r.prefs.light)
    autoTimer = setTimeout(() => {
      if (!document.hidden && !$('dialog').open && !active()) ceremony()
    }, 650)
}
function ceremony(tier) {
  const g = game(roomId)
  if (!g || sceneStage) return
  const r = roomFor(g)
  showing = tier || r.source
  if (!data.medals.some((m) => m.juego === g.id && m.tier === showing)) return
  if (active())
    return notify('Tu revelación estará disponible al terminar la sesión.')
  sceneStage = $('.rostrum')
  if (!animated() || r.prefs.light) return finishReveal()
  stopPremiere = premiere(g, { ...r, plus: showing === 'plus' }, () =>
    finishReveal().catch((e) => notify(e.message)),
  )
}
async function finishReveal() {
  const stage = sceneStage
  if (!stage) return
  endExhibit()
  await call('revealTrophy', { juego: roomId, origen: showing })
  if (stage.isConnected) await refresh()
}
async function postcard() {
  const g = game(roomId),
    stage = $('.rostrum')
  if (!stage) return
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
  const title = 'Vitrina · ' + g.titulo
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
