import { inspect } from './achievement-groups.cjs'

interface Library {
  active(): unknown
  preferences(): { offline?: boolean }
  nextInspection(id?: number): { juego: number; externo: string } | undefined
  steamData(
    id: number,
  ): { appid: number | string; entries?: { code: string }[] } | null
  ledger: {
    meta(key: string): {
      version?: string
      details?: Parameters<typeof inspect>[3]
      ps?: Parameters<typeof inspect>[4]
    } | null
    detect(id: number): void
  }
  recordGroups(code: string, data: Awaited<ReturnType<typeof inspect>>): void
}
export function inspector(
  db: Library,
  signal: AbortSignal,
  update: () => void,
) {
  let busy = false
  const paused = () => signal.aborted || db.preferences().offline || db.active()
  return async function checkGroups(id?: number) {
    if (busy || paused()) return
    const job = db.nextInspection(id)
    if (!job) return
    const { juego, externo } = job
    const link = db.steamData(juego)
    const version = () => db.ledger.meta('catalog-' + juego)?.version
    const initial = version()
    busy = true
    try {
      const cache = db.ledger.meta('release-' + externo)
      const data = await inspect(
        externo,
        signal,
        String(link?.appid) === externo
          ? link?.entries?.map((x) => x.code)
          : undefined,
        cache?.details,
        cache?.ps,
      ).catch(() => undefined)
      // A concurrent sync may replace the catalog and invalidate this response.
      if (
        paused() ||
        version() !== initial ||
        db.nextInspection(juego)?.externo !== externo
      )
        return
      db.recordGroups(externo, data)
      if (data?.status === 'absent') db.ledger.detect(juego)
      update()
    } finally {
      busy = false
    }
  }
}
