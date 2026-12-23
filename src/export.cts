import { backup, type DatabaseSync } from 'node:sqlite'
import { constants } from 'node:fs'
import { mkdtemp, copyFile, unlink, rmdir } from 'node:fs/promises'
import path from 'node:path'

// Copy from a completed SQLite snapshot. Never replace a file chosen earlier.
export async function exportCopy(db: DatabaseSync, destination: string) {
  const folder = await mkdtemp(
    path.join(path.dirname(destination), '.savepoint-'),
  )
  const temp = path.join(folder, 'copy.sqlite')
  try {
    await backup(db, temp, { rate: 128 })
    await copyFile(temp, destination, constants.COPYFILE_EXCL)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw Error('Elige un nombre de archivo nuevo.')
    throw Error(
      'No se pudo guardar la copia. Comprueba el espacio y los permisos.',
    )
  } finally {
    await unlink(temp).catch(() => {})
    await rmdir(folder).catch(() => {})
  }
}
