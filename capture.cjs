const { execFile } = require('node:child_process')
const path = require('node:path')
const { promisify } = require('node:util')
const run = promisify(execFile)
const minute = 60000
function captures(db, helper, update, onSaved = () => {}, space = () => true) {
  let next = 0,
    previous = '',
    busy = false
  async function capture(manual = false) {
    const session = db.active()
    if (!session || busy) return
    const target = db.target(session.aventura)
    if (!target?.exe || !target.info.capturas) return
    const key = session.id + ':' + target.info.capturas
    const delay = () =>
      minute *
      (target.info.capturas === 'azar'
        ? 10 + Math.random() * 30
        : Number(target.info.capturas))
    if (previous !== key) {
      previous = key
      next = Date.now() + delay()
    }
    if (!manual && Date.now() < next) return
    if (!manual) next = Date.now() + delay()
    busy = true
    try {
      if (!space()) return update('No queda espacio para guardar la captura.')
      const limit = () => (Number(db.preferences().limit) || 512) * 1024 * 1024
      if (db.photoSize() >= limit())
        return update('Límite de fotos alcanzado. Revisa los ajustes.')
      const { stdout } = await run(helper, [target.exe], {
        windowsHide: true,
        timeout: 6000,
        maxBuffer: 3600000,
        encoding: 'buffer',
      })
      if (
        db.active()?.id !== session.id ||
        !db.target(session.aventura)?.info.capturas
      )
        return
      if (!stdout.length || stdout[0] !== 255 || stdout[1] !== 216)
        throw Error('JPEG')
      const foto = 'data:image/jpeg;base64,' + stdout.toString('base64')
      if (db.photoSize() + Buffer.byteLength(foto) > limit())
        return update(
          'La captura superaría el límite de fotos. Revisa los ajustes.',
        )
      if (db.lastPhoto(session.aventura) === foto) return
      db.savePhoto(session.id, {
        aventura: session.aventura,
        fecha: Date.now(),
        nota: '',
        foto,
      })
      onSaved(session.aventura)
      update(manual ? 'Captura guardada' : '')
    } catch {
      if (manual)
        update('No se pudo aislar el juego activo o la imagen estaba en negro.')
    } finally {
      busy = false
    }
  }
  return capture
}
module.exports = captures
