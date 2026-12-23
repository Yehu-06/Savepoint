const explore = (() => {
  let result = { rows: [] },
    busy = false,
    focus,
    section = 0,
    filters = {},
    sort = 'Afinidad',
    error = '',
    serial = 0
  const stores = [
    'Steam',
    'Epic Games Store',
    'GOG',
    'Humble Store',
    'Fanatical',
    'Green Man Gaming',
    'Instant Gaming',
    'Eneba',
  ]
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
  const euro = (n) =>
    n == null
      ? 'Sin precio'
      : n === 0
        ? 'Gratis'
        : (n / 100).toLocaleString('es-ES', {
            style: 'currency',
            currency: 'EUR',
          })
  const art = (r) =>
    '<img alt="" loading="lazy" src="album://discover/' + r.id + '">'
  const offer = (r) =>
    r.offers.find(
      (x) =>
        (!filters.shop || filters.shop === x.name) &&
        Date.now() - r.checked < 3600000 &&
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
          (!f.shop || o) &&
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
    const s = r.offers.find((o) => o.name === 'Steam'),
      best = offer(r)
    return (
      '<div class="dsPrice">' +
      (best?.cut ? '<b>−' + best.cut + '%</b>' : '') +
      '<strong>' +
      euro(best?.price) +
      '</strong><span>Steam · ' +
      euro(s?.price) +
      '</span></div>'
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
  function paint() {
    const dest = $('#discover')
    if (!dest) return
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
      selectBox('shop', 'Tienda', stores, f.shop) +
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
              .slice(1)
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
      (!local && (result.more || error)
        ? action('more', busy ? 'Consultando Steam…' : 'Cargar más juegos')
        : '') +
      '<p>La afinidad es una estimación. ' +
      (!data.games.length
        ? 'Empieza con las reseñas y se adapta a tus elecciones. '
        : '') +
      'Precios de Steam' +
      (result.compare
        ? ' e IsThereAnyDeal'
        : ' · Comparación externa sin configurar') +
      '. ' +
      (result.times ? 'Duración de IGDB.' : '') +
      '</p></div>'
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
          page === 'discover';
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
    if (k === 'sort') sort = e.target.value
    else
      filters[k] =
        e.target.type === 'checkbox' ? e.target.checked : e.target.value
    paint()
  })
  function details(r) {
    const lowest = r.offers[0]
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
          ? 'Oferta publicada · ' +
            esc(o.drm || 'Activación sin confirmar') +
            ' · ' +
            new Date(o.at).toLocaleString('es-ES')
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
        esc([...r.genres, ...r.tags].join(' · ')) +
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
          'Tiendas oficiales',
          '<div class="actions">' +
            action('itad', 'Comparar en IsThereAnyDeal', r.id, 'link') +
            action('db', 'Historial en SteamDB', r.id, 'link') +
            '</div>',
        ) +
        '<p>España · EUR · ' +
        (lowest
          ? (r.offers.length === 1
              ? 'Único precio verificado en '
              : 'Mejor precio consultado en ') + esc(lowest.name)
          : 'Sin ofertas verificadas') +
        ' · ' +
        new Date(r.checked).toLocaleString('es-ES') +
        '</p>' +
        r.offers.map((o) => shopRow(o.name, o)).join('') +
        stores
          .slice(0, 6)
          .filter((s) => !r.offers.some((o) => o.name === s))
          .map((s) => shopRow(s))
          .join('') +
        heading('Claves y marketplaces') +
        stores
          .slice(6)
          .map((s) => shopRow(s))
          .join('') +
        '<p>' +
        (result.compare
          ? 'Precios externos de IsThereAnyDeal.'
          : 'Puedes comparar otras tiendas en la web de IsThereAnyDeal sin clave.') +
        ' Confirma precio y disponibilidad en la tienda.</p>',
    )
  }
  async function act(k, id) {
    const r = result.rows.find((x) => x.id === id)
    if (k === 'open') {
      r.offers = r.offers.filter(
        (o) =>
          Date.now() - r.checked < 3600000 &&
          (!o.expiry || o.expiry > Date.now()),
      )
      return details(r)
    }
    if (k === 'more') return load(true)
    if (k === 'section') {
      section = id
      return paint()
    }
    if (k === 'clear') {
      filters = {}
      return paint()
    }
    if (k === 'itad' || k === 'db' || k.startsWith('shop'))
      return call('discoverShop', {
        id,
        shop:
          k === 'itad'
            ? 'IsThereAnyDeal'
            : k === 'db'
              ? 'SteamDB'
              : stores[Number(k.slice(4))],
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
    result = await call('discover', { focus })
    paint()
    if (opened && k === 'wish') details(result.rows.find((x) => x.id === id))
  }
  return { view, act, load }
})()
const discoverView = explore.view,
  discoverAction = explore.act
