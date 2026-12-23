// Credenciales efímeras por juego. No se escriben en SQLite.
function steam(db, update, request = fetch) {
  const connections = new Map()
  const pending = new Set()
  async function sync({ id, steamid, appid, key }) {
    if (pending.has(id)) return
    if (key) {
      if (
        !/^\d{17}$/.test(steamid) ||
        !/^\d{1,10}$/.test(appid) ||
        !/^[a-f0-9]{32}$/i.test(key)
      )
        throw Error('Comprueba el SteamID64, el AppID y la clave web personal.')
    } else {
      const credentials = connections.get(id)
      if (!credentials) throw Error('Conecta Steam para esta ejecución.')
      ;({ steamid, appid, key } = credentials)
    }
    const old = db.steamData(id)
    if (old && (old.steamid !== steamid || old.appid !== appid))
      throw Error(
        'Esta ficha ya está vinculada a otro juego o cuenta de Steam.',
      )
    pending.add(id)
    try {
      const url = new URL(
        'https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/',
      )
      url.search = new URLSearchParams({ steamid, appid, l: 'spanish' })
      const res = await request(url, {
        headers: { 'x-webapi-key': key },
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
      })
      if (!res.ok) throw Error()
      const { playerstats: s } = await res.json()
      if (
        !s?.success ||
        String(s.steamID) !== steamid ||
        !Array.isArray(s.achievements)
      )
        throw Error()
      const entries = s.achievements.map((a) => {
        if (!a.apiname || ![0, 1].includes(a.achieved)) throw Error()
        return {
          code: a.apiname,
          name: a.name || a.apiname,
          done: a.achieved === 1,
          at: Number(a.unlocktime || 0) * 1000,
        }
      })
      const codes = new Set(entries.map((x) => x.code))
      if (
        codes.size !== entries.length ||
        old?.entries.some((x) => !codes.has(x.code))
      )
        throw Error()
      const complete = entries.length > 0 && entries.every((x) => x.done)
      if (
        complete &&
        (!old ||
          old.entries.length !== entries.length ||
          !old.entries.every((x) => x.done))
      ) {
        const schema = new URL(
          'https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/',
        )
        schema.search = new URLSearchParams({ appid, l: 'spanish' })
        const response = await request(schema, {
          headers: { 'x-webapi-key': key },
          redirect: 'error',
          signal: AbortSignal.timeout(12000),
        })
        if (!response.ok) throw Error()
        const catalog = (await response.json()).game?.availableGameStats
          ?.achievements
        if (
          !Array.isArray(catalog) ||
          catalog.length !== codes.size ||
          new Set(catalog.map((x) => x.name)).size !== codes.size ||
          catalog.some((x) => !codes.has(x.name))
        )
          throw Error()
      }
      const achieved = new Set(
        old?.entries.filter((x) => x.done).map((x) => x.code),
      )
      const fresh = old
        ? entries.filter((x) => x.done && !achieved.has(x.code))
        : []
      db.saveSteam(id, { steamid, appid, entries, date: Date.now() })
      connections.set(id, { steamid, appid, key })
      if (fresh.length)
        update(
          complete
            ? 'Hay algo nuevo en tu vitrina'
            : fresh.length + ' nuevos logros en Steam',
        )
      else update('')
    } catch {
      throw Error(
        'Steam no ha devuelto los logros. Revisa la conexión, los identificadores, la clave y la privacidad del perfil. Se conserva la última consulta válida.',
      )
    } finally {
      pending.delete(id)
    }
  }
  return {
    sync,
    ids: () => Array.from(connections.keys()),
    disconnect: (id) => {
      if (pending.has(id))
        throw Error('Espera a que termine la sincronización.')
      connections.delete(id)
    },
    poll(id) {
      if (connections.has(id))
        sync({ id }).catch(() =>
          update(
            'Steam no ha podido actualizarse. Se conservan los datos anteriores.',
          ),
        )
    },
  }
}
module.exports = steam
