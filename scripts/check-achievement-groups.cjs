// Opt-in network check. Use only public game IDs and an in-memory library.
// All completion flags are test values. No Steam account or user files are read.
const { strict: assert } = require('node:assert')
const open = require('../store.cjs')
const { inspector } = require('../generated/group-queue.cjs')
const { parseGroups } = require('../generated/achievement-groups.cjs')
async function check(appid) {
  assert.match(appid, /^[1-9]\d{0,9}$/)
  const db = open(':memory:')
  try {
    const signal = AbortSignal.timeout(60000)
    const page = await fetch(
      'https://steamcommunity.com/achievements/' + appid + '?l=english',
      { redirect: 'error', signal },
    )
    assert.ok(page.ok)
    const codes =
      parseGroups(appid, await page.text())?.map((m) => m.code) || []
    db.actions.game({
      titulo: 'Prueba ' + appid,
      info: { appid },
      nombre: 'Sesión',
    })
    if (codes.length)
      assert.ok(
        db.saveSteam(1, {
          steamid: '12345678901234567',
          appid,
          catalog: codes,
          entries: codes.map((code) => ({ code, done: false })),
        }),
      )
    const run = inspector(db, signal, () => {})
    await run()
    const cache = db.ledger.meta('release-' + appid)
    assert.ok(cache)
    const rows = db.navigation({ id: 1 }).medals
    assert.equal(rows.length, codes.length)
    assert.ok(rows.every((m) => !m.done))
    const evidence = cache.evidence || []
    const active = new Set(codes)
    assert.ok(!codes.length || evidence.every((m) => active.has(m.code)))
    const kinds = [...new Set(evidence.map((m) => m.kind))]
    const unknown = rows.filter(
      (m) =>
        m.release === 'Sin clasificar' ||
        m.classification?.kind === 'Sin clasificar',
    ).length
    console.log(
      appid,
      cache.status,
      'catálogo',
      codes.length,
      'PSRay',
      cache.ps?.set,
      cache.ps?.pairs?.length,
      'aplicados',
      evidence.filter((x) => x.psSet).length,
      'dinámicos',
      evidence.length,
      'sin clasificar',
      unknown,
      kinds.join(', '),
      Object.fromEntries(
        [...new Set(rows.map((m) => m.release))]
          .map((label) => [
            label,
            rows.filter((m) => m.release === label).length,
          ])
          .slice(0, 8),
      ),
    )
  } finally {
    db.close()
  }
}
async function main() {
  const ids = process.argv.slice(2)
  assert.ok(ids.length, 'Indica uno o varios AppID públicos')
  for (const id of ids) {
    if (id !== ids[0]) await new Promise((resolve) => setTimeout(resolve, 4500))
    try {
      await check(id)
    } catch (error) {
      console.error(id, error.message)
      process.exitCode = 1
    }
  }
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
