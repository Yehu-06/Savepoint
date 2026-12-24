import { backup, DatabaseSync } from 'node:sqlite'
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

import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import {
  statfs,
  lstat,
  mkdir,
  writeFile,
  readFile,
  rename,
} from 'node:fs/promises'
async function fingerprint(file: string) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}
type Entry = { name: string; bytes: number; hash: string }
function verifyDatabase(db: DatabaseSync) {
  if (
    db.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok' ||
    db.prepare('PRAGMA foreign_key_check').get()
  )
    throw Error('Base no válida')
}
export async function portable(
  db: DatabaseSync,
  parent: string,
  limit = Infinity,
) {
  const dir = await mkdtemp(path.join(parent, 'Savepoint-'))
  const dest = path.join(dir, 'biblioteca.sqlite')
  await exportCopy(db, dest)
  const snapshot = new DatabaseSync(dest)
  const jobs: { file: string; name: string; bytes: number }[] = []
  const entries: Entry[] = []
  try {
    verifyDatabase(snapshot)
    const queue = async (file: string, name: string) => {
      const stat = await lstat(file)
      if (!stat.isFile()) throw Error('Falta un adjunto válido')
      jobs.push({ file, name, bytes: stat.size })
    }
    for (const r of snapshot
      .prepare(
        "SELECT token,base,estado,thumb FROM momentos WHERE estado IN ('pending','saved')",
      )
      .all()) {
      if (!/^[a-f0-9-]{36}$/.test(String(r.token)))
        throw Error('Clip incorrecto')
      const name =
        (r.estado === 'saved' ? 'album/' : 'temporales/') + r.token + '.mp4'
      await queue(path.join(String(r.base), name), name)
      if (r.thumb)
        await queue(
          path.join(String(r.base), 'miniaturas/' + r.token + '.jpg'),
          'miniaturas/' + r.token + '.jpg',
        )
    }
    for (const r of snapshot
      .prepare('SELECT id,clip FROM medals WHERE clip IS NOT NULL')
      .all()) {
      const ext = path.extname(String(r.clip))
      if (!/^\.(mp4|webm|mov)$/i.test(ext))
        throw Error('Formato de clip incompatible')
      const name = 'trofeos/' + r.id + ext
      await queue(String(r.clip), name)
      snapshot
        .prepare('UPDATE medals SET clip=? WHERE id=?')
        .run(path.join(dir, name), Number(r.id))
    }
    const space = await statfs(dir)
    const required = jobs.reduce((sum, j) => sum + j.bytes, 1048576)
    if (required > Math.min(space.bavail * space.bsize, limit))
      throw Error('Espacio necesario para adjuntos en bytes: ' + required)
    for (const name of ['album', 'temporales', 'miniaturas', 'trofeos'])
      await mkdir(path.join(dir, name))
    for (const j of jobs) {
      const output = path.join(dir, j.name)
      const hash = await fingerprint(j.file)
      await copyFile(j.file, output, constants.COPYFILE_EXCL)
      if (
        (await lstat(output)).size !== j.bytes ||
        (await fingerprint(output)) !== hash
      )
        throw Error('Adjunto incompleto')
      entries.push({ name: j.name, hash, bytes: j.bytes })
    }
    snapshot.prepare('UPDATE momentos SET base=?').run(dir)
    verifyDatabase(snapshot)
  } finally {
    snapshot.close()
  }
  entries.push({
    name: 'biblioteca.sqlite',
    bytes: (await lstat(dest)).size,
    hash: await fingerprint(dest),
  })
  await writeFile(
    path.join(dir, 'manifest.tmp'),
    JSON.stringify({ version: 1, entries }),
  )
  await rename(path.join(dir, 'manifest.tmp'), path.join(dir, 'manifest.json'))
  return dir
}
export async function restorePortable(dir: string, parent: string) {
  const data = JSON.parse(
    await readFile(path.join(dir, 'manifest.json'), 'utf8'),
  )
  if (
    data.version !== 1 ||
    !Array.isArray(data.entries) ||
    !data.entries.some((e: Entry) => e.name === 'biblioteca.sqlite')
  )
    throw Error('Copia incompleta')
  const target = await mkdtemp(path.join(parent, 'Restaurada-'))
  for (const name of ['album', 'temporales', 'miniaturas', 'trofeos'])
    await mkdir(path.join(target, name))
  for (const e of data.entries as Entry[]) {
    if (
      !/^(biblioteca\.sqlite|(?:album|temporales|miniaturas|trofeos)\/[a-f0-9-]+\.(?:jpg|mp4|webm|mov))$/i.test(
        e.name,
      )
    )
      throw Error('Archivo desconocido')
    const dest = path.join(target, e.name)
    await copyFile(path.join(dir, e.name), dest, constants.COPYFILE_EXCL)
    if (
      (await lstat(dest)).size !== e.bytes ||
      (await fingerprint(dest)) !== e.hash
    )
      throw Error('Copia dañada')
  }
  const result = path.join(target, 'biblioteca.sqlite')
  const restored = new DatabaseSync(result)
  try {
    verifyDatabase(restored)
    const names = new Set<string>(
      data.entries.map((entry: Entry) => entry.name),
    )
    const requireFile = (name: string) => {
      if (!names.has(name)) throw Error('Copia incompleta: falta un adjunto')
    }
    for (const r of restored
      .prepare(
        "SELECT token,estado,thumb FROM momentos WHERE estado IN ('pending','saved')",
      )
      .all()) {
      requireFile(
        (r.estado === 'saved' ? 'album/' : 'temporales/') + r.token + '.mp4',
      )
      if (r.thumb) requireFile('miniaturas/' + r.token + '.jpg')
    }
    for (const r of restored
      .prepare('SELECT id,clip FROM medals WHERE clip IS NOT NULL')
      .all())
      requireFile('trofeos/' + r.id + path.extname(String(r.clip)))
    restored.prepare('UPDATE momentos SET base=?').run(target)
    for (const r of restored
      .prepare('SELECT id,clip FROM medals WHERE clip IS NOT NULL')
      .all())
      restored
        .prepare('UPDATE medals SET clip=? WHERE id=?')
        .run(
          path.join(target, 'trofeos', r.id + path.extname(String(r.clip))),
          Number(r.id),
        )
  } finally {
    restored.close()
  }
  return result
}
