const explore = (() => {
  let result = { rows: [] },
    busy = false,
    focus,
    section = 0,
    visibleCount = 12,
    filters = {},
    sort = 'Afinidad',
    error = '',
    serial = 0
  const stores = ['Steam', 'Instant Gaming', 'Eneba']
  let todayIndex = 0,
    todayGenre = ''
  const sections = [
    'Para ti',
    'Porque jugaste',
    'Tus favoritos',
    'Tus géneros',
    'Joyas ocultas',
    'Algo diferente',
    'En oferta',
    'Deseados',
    'Apartados',
  ]
  const regionLabel = () =>
    ({
      ES: 'España',
      GB: 'Reino Unido',
      US: 'Estados Unidos',
      FR: 'Francia',
      DE: 'Alemania',
    })[data.prefs.market] || 'España'
  const currency = () => ({ GB: 'GBP', US: 'USD' })[data.prefs.market] || 'EUR'
  const priceKey = (id) => [data.prefs.market || 'ES', currency(), id].join('/')
  const validPrice = (x, id) =>
    x &&
    (x.product == null || x.product === id) &&
    (x.region || 'ES') === (data.prefs.market || 'ES') &&
    (x.currency || 'EUR') === currency()
  const euro = (n) =>
    n == null
      ? 'Sin precio'
      : n === 0
        ? 'Gratis'
        : (n / 100).toLocaleString('es-ES', {
            style: 'currency',
            currency: currency(),
          })
  const art = (r) =>
    '<img alt="" loading="lazy" src="album://discover/' + r.id + '">'
  const offer = (r) =>
    r.offers.find(
      (x) =>
        validPrice(x, r.id) &&
        Date.now() - (x.at ?? r.checked) < 3600000 &&
        (!x.expiry || x.expiry > Date.now()),
    )
  const action = (key, label, id, cls = '') =>
    btn('ds-' + key, label, '', id, cls)
  function selectBox(key, title, values, current) {
    return (
      '<select aria-label="' +
      esc(title) +
      '" data-discover="' +
      key +
      '">' +
      (title ? '<option value="">' + esc(title) + '</option>' : '') +
      values
        .map(
          (x) =>
            '<option ' +
            (String(current) === String(x) ? 'selected' : '') +
            '>' +
            esc(String(x)) +
            '</option>',
        )
        .join('') +
      '</select>'
    )
  }
  function selected() {
    const f = filters
    return result.rows
      .filter((r) => {
        const o = offer(r),
          apart = ['hide', 'played'].includes(r.signal)
        return (
          (section === 8 ? apart : !apart) &&
          [
            true,
            r.match,
            r.fav,
            r.genre,
            r.reviews >= 100 && r.reviews < 25000 && r.rating >= 85,
            !r.genre && !r.fav,
            o?.cut > 0,
            r.signal === 'wish',
            true,
          ][section] &&
          (!f.genre || r.genres.includes(f.genre)) &&
          (!f.max || o?.price <= 100 * f.max) &&
          (!f.score || r.score >= +f.score) &&
          (!f.year || r.year === +f.year) &&
          (!f.rating || r.rating >= +f.rating) &&
          (!f.hours || r.hours <= +f.hours) &&
          (!f.sale || o?.cut > 0) &&
          (!f.free || o?.price === 0)
        )
      })
      .sort(
        (a, b) =>
          ({
            Precio:
              (offer(a)?.price ?? Infinity) - (offer(b)?.price ?? Infinity),
            Popularidad: b.reviews - a.reviews,
            Valoración: b.rating - a.rating,
            Descuento: (offer(b)?.cut || 0) - (offer(a)?.cut || 0),
          })[sort] || b.score - a.score,
      )
  }
  function prices(r) {
    const best = offer(r)
    return (
      '<div class="dsPrice">' +
      (best?.cut ? '<b>−' + best.cut + '%</b>' : '') +
      '<strong>' +
      euro(best?.price) +
      '</strong><span>Steam</span></div>'
    )
  }
  const meta = (r) =>
    [
      r.year,
      r.genres.slice(0, 2).join(' · '),
      r.rating != null ? r.rating + '% positivas' : '',
      r.hours ? r.hours + ' h' : '',
    ]
      .filter(Boolean)
      .map(esc)
      .join(' · ')
  const heart = (r) =>
    btn(
      'ds-wish',
      r.signal === 'wish' ? 'Quitar de deseados' : 'Guardar en deseados',
      'heart',
      r.id,
      'mini ' + (r.signal === 'wish' ? 'on' : ''),
    )
  function card(r, hero = false) {
    return (
      '<article class="' +
      (hero ? 'dsHero' : 'dsCard') +
      '"><button class="dsOpen" data-act="ds-open" data-id="' +
      r.id +
      '">' +
      art(r) +
      '<div class="dsCopy"><span class="dsScore">' +
      sign('memory') +
      r.score +
      '% de afinidad</span><h2>' +
      esc(r.name) +
      '</h2><small>' +
      meta(r) +
      '</small><p>' +
      esc(r.reason) +
      '</p>' +
      prices(r) +
      '</div></button>' +
      heart(r) +
      (hero
        ? '<div class="dsHeroActions">' +
          action('open', 'Ver ficha y ofertas', r.id, 'primary') +
          action('similar', 'Más como este', r.id) +
          '</div>'
        : '') +
      '</article>'
    )
  }
  function today() {
    focus = undefined
    queueMicrotask(() => load())
    return '<section id="discover" class="todayPick"><div class="dsLoad" role="status">Buscando afinidades…</div></section>'
  }
  // Rotate only nearby options so the first pick and the catalog ranking stay intact.
  function alternate(rows) {
    const repeats = (a, b) =>
      (a.seriesId && a.seriesId === b.seriesId) ||
      (a.studio && a.studio === b.studio)
    for (let i = 1; i < rows.length; i++) {
      const prev = rows[i - 1]
      if (!repeats(prev, rows[i])) continue
      for (let j = i + 1; j < Math.min(rows.length, i + 6); j++) {
        const option = rows[j]
        if (rows[i].score - option.score > 5) break
        if (!repeats(prev, option) && (option.studio || option.seriesId)) {
          for (let k = j; k > i; k--) rows[k] = rows[k - 1]
          rows[i] = option
          break
        }
      }
    }
  }
  function paintToday(dest) {
    const pool = result.rows.filter(
      (x) => !['played', 'hide'].includes(x.signal),
    )
    const genres = [...new Set(pool.flatMap((r) => r.genres))].sort()
    if (!genres.includes(todayGenre)) todayGenre = ''
    const rows = pool.filter(
      (x) => !todayGenre || x.genres.includes(todayGenre),
    )
    alternate(rows)
    const index = todayIndex % Math.max(1, rows.length)
    const pick = rows[index]
    const online = !data.prefs.offline && !active()
    dest.innerHTML =
      '<div class="dsTop"><div><div class="eyebrow">' +
      sign('orbit') +
      ' FUERA DE TU BIBLIOTECA</div><h1>Prueba algo nuevo</h1></div>' +
      selectBox('todayGenre', 'Todos los géneros', genres, todayGenre) +
      '</div>' +
      (pick
        ? card(pick, true)
        : busy
          ? '<div class="dsLoad" role="status">Buscando juegos…</div>'
          : empty(
              'Sin propuestas disponibles',
              online
                ? 'Carga otra tanda para encontrar más juegos.'
                : 'Necesitas una primera consulta con conexión.',
            )) +
      '<div class="todayNext">' +
      (pick
        ? '<span>' +
          (index + 1) +
          ' de ' +
          rows.length +
          ' · ' +
          (pick.insight
            ? esc(pick.insight)
            : pick.match
              ? 'Según tu biblioteca'
              : 'Sugerencia para explorar') +
          '</span>'
        : '') +
      (rows.length > 1 ? action('next', 'Otra propuesta') : '') +
      (online && result.more
        ? action('more', busy ? 'Consultando…' : 'Cargar más juegos')
        : '') +
      action('browse', 'Ver en Descubrir') +
      '</div><p role="status">' +
      esc(error || result.warning || '') +
      '</p>'
  }
  const checkedPrices = new Map()
  async function fillPrices(rows, container) {
    const missing = rows
      .filter(
        (r) =>
          !offer(r) &&
          Date.now() - (checkedPrices.get(priceKey(r.id)) || 0) > 600000,
      )
      .slice(0, 12)
    if (!missing.length) return
    for (const r of missing) checkedPrices.set(priceKey(r.id), Date.now())
    const offers = await call('steamPrice', { ids: missing.map((r) => r.id) })
    for (const row of missing) {
      const o = offers?.[row.id]
      if (!validPrice(o, row.id)) {
        row.priceStatus = offers?.status?.[row.id]
        continue
      }
      row.offers = [o]
      row.checked = o.at
      const tag = container.querySelector(
        '.dsOpen[data-id="' + row.id + '"] .dsPrice',
      )
      if (tag) tag.outerHTML = prices(row)
    }
  }
  function paint() {
    const dest = $('#discover')
    if (!dest) return
    if (dest.classList.contains('todayPick')) return paintToday(dest)
    const rows = selected(),
      all = result.rows
    const vals = (k) =>
      [...new Set(all.flatMap((r) => r[k]).filter(Boolean))].sort().reverse()
    const f = filters
    const isOpen = $('#dsFilters')?.open
    const number = (k, l) =>
      '<label>' +
      l +
      '<input type="number" min="0" data-discover="' +
      k +
      '" value="' +
      esc(f[k] || '') +
      '"></label>'
    const box = (k, l) =>
      '<label><input type="checkbox" data-discover="' +
      k +
      '" ' +
      (f[k] ? 'checked' : '') +
      '>' +
      l +
      '</label>'
    const loading = busy && !rows.length
    const local = data.prefs.offline || active()
    dest.innerHTML =
      '<div class="dsTop"><div><div class="eyebrow">' +
      sign('orbit') +
      ' TU RADAR · ES / EUR</div><h1>' +
      (focus
        ? 'Más como ' + esc(result.focusName || 'tu elección')
        : 'Tu próxima aventura') +
      '</h1></div><div class="actions">' +
      (focus ? action('reset', 'Volver a mi perfil') : '') +
      selectBox(
        'sort',
        '',
        ['Afinidad', 'Precio', 'Valoración', 'Popularidad', 'Descuento'],
        sort,
      ) +
      '</div></div>' +
      '<div class="dsTabs">' +
      sections
        .map((s, i) => action('section', s, i, section === i ? 'on' : ''))
        .join('') +
      '</div>' +
      '<details id="dsFilters" ' +
      (isOpen ? 'open' : '') +
      '><summary>Filtros · ' +
      rows.length +
      ' juegos ' +
      (busy ? ' · Actualizando…' : '') +
      '</summary><div>' +
      selectBox('genre', 'Género', vals('genres'), f.genre) +
      selectBox('year', 'Año', vals('year'), f.year) +
      number('max', 'Hasta €') +
      number('score', 'Afinidad mín. %') +
      number('rating', 'Positivas mín. %') +
      (result.times ? number('hours', 'Hasta horas') : '') +
      box('sale', 'En oferta') +
      box('free', 'Gratis') +
      action('clear', 'Limpiar') +
      '</div></details>' +
      (local
        ? '<p>Consulta local · Las actualizaciones se reanudan al volver a entrar con conexión y sin partida activa.</p>'
        : '') +
      (error || result.warning
        ? '<p role="status">' + esc(error || result.warning) + '</p>'
        : '') +
      (loading
        ? '<div class="dsLoad"></div>'
        : rows.length
          ? card(rows[0], true) +
            '<div class="dsGrid">' +
            rows
              .slice(1, visibleCount)
              .map((r) => card(r))
              .join('') +
            '</div>'
          : empty(
              'Sin coincidencias',
              section === 7
                ? 'Marca un corazón para guardar un juego.'
                : 'Prueba otra selección o carga más juegos.',
            )) +
      '<div class="dsFoot">' +
      (rows.length > visibleCount
        ? action('expand', 'Mostrar 12 más')
        : !local && (result.more || error)
          ? action('more', busy ? 'Consultando Steam…' : 'Cargar más juegos')
          : '') +
      '<p>La afinidad es una estimación. ' +
      (!data.games.length
        ? 'Empieza con las reseñas y se adapta a tus elecciones. '
        : '') +
      'Precios de Steam para ' +
      regionLabel() +
      '. ' +
      (result.times ? 'Duración de IGDB.' : '') +
      '</p></div>'
    if (!local && !busy)
      fillPrices(rows.slice(0, visibleCount), dest).catch(() => {})
  }
  async function load(more = false) {
    if (more && busy) return
    const ticket = ++serial
    busy = true
    error = ''
    try {
      if (!more) {
        const previous = await call('discover', { focus })
        if (ticket === serial) result = previous
      }
      if (ticket !== serial) return
      paint()
      if (
        !data.prefs.offline &&
        !active() &&
        (more ||
          !result.rows.length ||
          result.rows.some((r) => Date.now() - r.checked >= 3600000))
      ) {
        let next = await call('discoverMore', { focus })
        for (
          let retry = 0;
          retry < 2 &&
          !next.rows.length &&
          !next.warning &&
          next.more &&
          ticket === serial &&
          (page === 'discover' || page === 'choose');
          retry++
        )
          next = await call('discoverMore', { focus })
        if (ticket === serial) result = next
      }
    } catch {
      error = 'No se pudo actualizar el catálogo. Vuelve a intentarlo.'
    } finally {
      if (ticket === serial) {
        busy = false
        paint()
      }
    }
  }
  function view() {
    queueMicrotask(() => load())
    return '<section id="discover"><div role="status" class="dsLoad">Preparando recomendaciones…</div></section>'
  }
  document.addEventListener('change', (e) => {
    const k = e.target.dataset.discover
    if (!k) return
    if (k === 'todayGenre') {
      todayGenre = e.target.value
      todayIndex = 0
      return paint()
    }
    if (k === 'sort') sort = e.target.value
    else
      filters[k] =
        e.target.type === 'checkbox' ? e.target.checked : e.target.value
    paint()
  })
  async function displayInstant(id, url, automatic = false) {
    const box = $('#instantQuote')
    if (!box || box.dataset.game !== String(id)) return
    const output = box.querySelector('output')
    const controls = box.querySelector('details')
    const input = box.querySelector('input')
    controls.inert = true
    output.textContent = 'Buscando la ficha de PC…'
    try {
      const value = await call('instantPrice', { id, url, automatic })
      if (!box.isConnected) return
      output.textContent = value
        ? (value.price === null ? 'Agotado' : euro(value.price)) +
          ' · ' +
          (value.drm || 'Steam') +
          ' PC · ' +
          value.area +
          ' · ' +
          new Date(value.checked).toLocaleString('es-ES')
        : 'Sin ficha vinculada'
      input.value = value?.url || ''
      controls.open = false
      controls.querySelector('summary').textContent = value
        ? 'Cambiar ficha'
        : 'Vincular ficha'
      box.querySelector('[data-act=ds-unlinkIG]').hidden = !value
    } catch (error) {
      output.textContent =
        error.message === 'fetch failed'
          ? 'Instant Gaming no responde.'
          : error.message
      controls.open = !!url
    } finally {
      controls.inert = false
    }
  }
  function details(r) {
    const lowest = offer(r)
    const shopRow = (s, o) => {
      const i = stores.indexOf(s)
      return (
        '<div class="dsDeal ' +
        (o && o === lowest ? 'best' : '') +
        '"><b><img alt="" src="assets/shop' +
        i +
        ([1, 3, 5, 6].includes(i) ? '.png' : '.ico') +
        '">' +
        esc(s) +
        '</b><span>' +
        (o
          ? 'Consultado · ' +
            esc(o.drm || 'Activación sin confirmar') +
            ' · ' +
            new Date(o.at).toLocaleString('es-ES')
          : r.priceStatus === 'error'
            ? 'Consulta fallida'
            : r.checked
              ? 'Sin precio vigente · ' +
                new Date(r.checked).toLocaleString('es-ES')
              : 'Precio no disponible') +
        '</span>' +
        (o
          ? '<div>' +
            (o.cut ? '<s>' + euro(o.original) + '</s> −' + o.cut + '% ' : '') +
            action('shop' + i, euro(o.price), r.id) +
            '</div>'
          : s === 'Steam'
            ? action('shop0', 'Ver tienda', r.id)
            : '') +
        '</div>'
      )
    }
    modal(
      r.name,
      '<div class="dsDetail">' +
        art(r) +
        '<div><b>' +
        r.score +
        '% de afinidad</b><p>' +
        esc(r.reason) +
        (r.insight ? '</p><p class="dsInsight">' + esc(r.insight) : '') +
        '</p><small>' +
        meta(r) +
        '</small><p>' +
        esc(
          [
            r.studio && 'Desarrollo · ' + r.studio,
            r.publisher && 'Distribución · ' + r.publisher,
          ]
            .filter(Boolean)
            .join(' / '),
        ) +
        '</p>' +
        esc([...r.genres, ...(r.labels || []), ...r.tags].join(' · ')) +
        '</div></div><p>' +
        esc(r.description || '') +
        '</p>' +
        '<div class="actions">' +
        action('add', 'Añadir a mi biblioteca', r.id, 'primary') +
        heart(r) +
        action('similar', 'Más similares', r.id) +
        (['played', 'hide'].includes(r.signal)
          ? action('undo', 'Volver a recomendar', r.id)
          : action('hide', 'No me interesa', r.id) +
            action('played', 'Ya lo he jugado', r.id)) +
        '</div>' +
        heading(
          'Precio en ' + regionLabel(),
          '<div class="actions">' +
            action('db', 'Historial en SteamDB', r.id, 'link') +
            '</div>',
        ) +
        shopRow('Steam', lowest) +
        '<section class="igPrice" id="instantQuote" data-game="' +
        r.id +
        '"><b>Instant Gaming</b><output aria-live="polite"></output><details><summary>Vincular ficha</summary><label>URL española del mismo juego de PC<input type="url" autocomplete="off" maxlength="720" placeholder="https://www.instant-gaming.com/es/…"></label><p>Savepoint busca por nombre en el índice público y guarda el precio una hora. Puedes indicar otra ficha si falta una coincidencia. El precio publicado puede variar con los impuestos. Comprueba la región.</p><div class="actions">' +
        action('checkIG', 'Consultar precio', r.id) +
        action('autoIG', 'Buscar automáticamente', r.id) +
        action('unlinkIG', 'Desvincular', r.id) +
        '</div></details></section>' +
        '<div class="dsExternal"><span>Consultar en otras tiendas</span>' +
        action('shop1', 'Instant Gaming ↗', r.id) +
        action('shop2', 'Eneba ↗', r.id) +
        '</div><p>Se abrirá una búsqueda por título. Comprueba la edición, la región y el precio final.</p>',
    )
  }
  async function act(k, id) {
    const r = result.rows.find((x) => x.id === id)
    if (k === 'checkIG') {
      const input = $('#instantQuote input')
      if (!input?.value.trim()) {
        input?.focus()
        return
      }
      return displayInstant(id, input.value.trim())
    }
    if (k === 'autoIG') return displayInstant(id, undefined, true)
    if (k === 'unlinkIG') return displayInstant(id, '')
    if (k === 'open') {
      r.offers = r.offers.filter(
        (o) =>
          validPrice(o, id) &&
          Date.now() - (o.at ?? r.checked) < 3600000 &&
          (!o.expiry || o.expiry > Date.now()),
      )
      details(r)
      const current = $('#instantQuote')
      if (!r.offers.length && !active() && !data.prefs.offline)
        call('steamPrice', { ids: [id] })
          .then((offers) => {
            const o = offers?.[id]
            if (!validPrice(o, id)) {
              if (current?.isConnected && offers?.status?.[id]) {
                r.priceStatus = offers.status[id]
                $('.dsDeal span').textContent =
                  r.priceStatus === 'error'
                    ? 'Consulta fallida'
                    : 'Sin oferta disponible'
              }
              return
            }
            r.offers = [o]
            r.checked = o.at
            if (current?.isConnected) {
              const row = $('.dsDeal')
              if (row) {
                row.querySelector('span').textContent =
                  'Steam · ' +
                  regionLabel() +
                  ' · ' +
                  new Date(o.at).toLocaleString('es-ES')
                row.lastElementChild.textContent = euro(o.price)
              }
            }
          })
          .catch(() => {})
      return displayInstant(id)
    }
    if (k === 'next') {
      todayIndex++
      return paint()
    }
    if (k === 'browse') {
      section = 0
      filters = { genre: todayGenre }
      sort = 'Afinidad'
      return go('discover')
    }
    if (k === 'expand') {
      visibleCount += 12
      return paint()
    }
    if (k === 'more') return load(true)
    if (k === 'section') {
      visibleCount = 12
      section = id
      return paint()
    }
    if (k === 'clear') {
      filters = {}
      return paint()
    }
    if (k === 'db' || k.startsWith('shop'))
      return call('discoverShop', {
        id,
        shop: k === 'db' ? 'SteamDB' : stores[Number(k.slice(4))],
      })
    const opened = $('dialog').open
    if (opened) $('dialog').close()
    if (k === 'add')
      return chooseCatalog({
        ref: 's' + id,
        name: r.name,
        appid: id,
        source: 'Steam',
      })
    if (k === 'reset' || k === 'similar') {
      focus = k === 'similar' ? id : undefined
      section = 0
      filters = {}
      sort = 'Afinidad'
      if (focus && !r.signal)
        await call('discoverSignal', { id, signal: 'like' })
    } else
      await call('discoverSignal', {
        id,
        signal: k === 'undo' || r.signal === k ? '' : k,
      })
    if (k === 'similar' && page === 'choose') return go('discover')
    result = await call('discover', { focus })
    paint()
    if (opened && k === 'wish') {
      const item = result.rows.find((x) => x.id === id)
      if (item) {
        details(item)
        await displayInstant(id)
      }
    }
  }
  return { view, act, load, today }
})()
const discoverView = explore.view,
  discoverAction = explore.act
