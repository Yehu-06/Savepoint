// Isolated renderer + IPC integration. Only the identity provider and Valve HTTP responses are fixtures.
const { app } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const root = path.dirname(__dirname)
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'savepoint-account-test-'))
app.setPath('userData', folder)
app.setAppPath(root)
const db = require('../store.cjs')(path.join(folder, 'biblioteca.sqlite'))
db.actions.game({
  titulo: 'Juego local',
  info: { fav: true },
  nombre: 'Original',
})
db.actions.prefs({ mute: true, skipIntro: true })
db.close()
const id = '76561198000000000'
let logins = 0
const service = require('../steam.cjs')
async function fixture(url) {
  let body
  const name = url.pathname.split('/')[2]
  switch (name) {
    case 'GetPlayerSummaries':
      body = {
        response: {
          players: [{ steamid: id, personaname: 'Perfil de prueba' }],
        },
      }
      break
    case 'GetOwnedGames':
      body = {
        response: {
          games: [
            { appid: 101, name: 'Juego local', playtime_forever: 100 },
            { appid: 102, name: 'Segundo título', playtime_forever: 12 },
          ],
        },
      }
      break
    case 'GetPlayerAchievements':
      body = {
        playerstats: {
          success: true,
          steamID: id,
          achievements: [
            { apiname: 'earned', achieved: 1, unlocktime: 1700000000 },
            { apiname: 'next', achieved: 0 },
          ],
        },
      }
      break
    case 'GetSchemaForGame':
      body = {
        game: {
          availableGameStats: {
            achievements: [
              { name: 'earned', displayName: 'Conseguido' },
              { name: 'next', displayName: 'Pendiente' },
            ],
          },
        },
      }
      break
    case 'GetGlobalAchievementPercentagesForApp':
      body = {
        achievementpercentages: {
          achievements: [
            { name: 'earned', percent: 8 },
            { name: 'next', percent: 37 },
          ],
        },
      }
      break
    default:
      throw Error('Unexpected request')
  }
  return { ok: true, json: async () => body }
}
require.cache[require.resolve('../steam.cjs')].exports = (
  db,
  update,
  _request,
  announce,
  options,
) =>
  service(db, update, fixture, announce, {
    ...options,
    delay: 5,
    login: async () => {
      logins++
      return id
    },
  })
const catalog = require('../catalog.cjs').catalog
require('../catalog.cjs').catalog = () => ({
  ...catalog(),
  thumbnail: async () => null,
  steamArt: async () => null,
})
const fail = (e) => {
  console.error(e.message)
  app.exit(1)
}
setTimeout(() => fail(Error('Timeout')), 25000).unref()
app.on('browser-window-created', (_, win) => {
  win.setOpacity(0)
  win.setSkipTaskbar(true)
  win.show = () => win.showInactive()
  win.focus = () => {}
  win.webContents.once('did-finish-load', async () => {
    try {
      await win.webContents.executeJavaScript(`(async()=>{
 await ready
 const wait=async cond=>{for(let i=0;i<120&&!cond();i++)await new Promise(r=>setTimeout(r,40));if(!cond())throw Error('No se completó el paso '+cond)}
 $('.steamAccount').click()
 await wait(()=>$('[data-act="pr-login"]'))
 $('dialog [data-act="pr-login"]').click()
 await wait(()=>$('dialog input[type="password"]'))
 $('dialog input[type="password"]').value='c'.repeat(32)
 $('form').requestSubmit()
 await wait(()=>data.steamOnline&&data.steamStatus.loaded===2&&!$('dialog').open)
 if(data.games.length!==2||data.medals.length!==4||!game(1).info.fav||!data.steamStatus.remembered)throw Error('Datos incompletos')
 $('.steamAccount').click()
 await wait(()=>document.querySelectorAll('#steamRows button').length===2)
 $('#steamFind').value='segundo'
 $('#steamFind').dispatchEvent(new Event('input',{bubbles:true}))
 if(document.querySelectorAll('#steamRows button').length!==1)throw Error('Búsqueda incorrecta')
 $('#steamRows button').click()
 await wait(()=>page==='awards'&&roomId===2)
 if(document.querySelectorAll('.vItem.obtained').length!==1||document.querySelectorAll('.vItem').length!==2)throw Error('Vitrina incorrecta')
 $('.steamAccount').click()
 $('dialog [data-act="pr-logout"]').click()
 await wait(()=>!data.steamOnline)
 if(data.medals.length!==4)throw Error('Pérdida de datos locales')
 })()`)
      if (logins !== 1 || fs.existsSync(path.join(folder, 'steam-session.bin')))
        throw Error('No se cerró la sesión')
      console.log(
        'Cuenta global, importación, búsqueda, progreso y cierre correctos',
      )
      app.quit()
    } catch (e) {
      fail(e)
    }
  })
})
require('../main.cjs')
