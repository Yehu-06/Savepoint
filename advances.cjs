const fs = require('node:fs')
const { advancementEvents } = require('./generated/medals.cjs')
async function readEvents(file) {
  if (
    !/^[a-z]:\\.*\\advancements\\[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.json$/i.test(
      file,
    )
  )
    throw Error(
      'Selecciona el JSON de jugador de la carpeta advancements de Minecraft Java.',
    )
  const stat = await fs.promises.lstat(file)
  if (!stat.isFile() || stat.size > 8 * 1024 * 1024)
    throw Error('Archivo de avances no admitido.')
  const contents = JSON.parse(await fs.promises.readFile(file, 'utf8'))
  if (!Object.keys(contents).some((k) => k.startsWith('minecraft:')))
    throw Error('No hay avances reconocibles en este archivo.')
  return advancementEvents(contents)
}

const reader = {
  prefix: 'minecraft:',
  title: 'Minecraft Java · saves / mundo / advancements / UUID.json',
  filters: [{ name: 'Avances de Minecraft Java', extensions: ['json'] }],
  formats: ['Java', 'Java Hardcore', 'Bedrock', 'Bedrock Hardcore'],
  editions(title) {
    if (
      !/^minecraft(?:\s*:?\s*(?:java|bedrock)(?: edition)?)?$/i.test(
        title.trim(),
      )
    )
      return
    return {
      options: this.formats,
      initial: /bedrock/i.test(title) ? 'Bedrock' : 'Java',
    }
  },
  supports(detector) {
    return detector?.startsWith(this.prefix)
  },
  readEvents,
}
module.exports = reader
