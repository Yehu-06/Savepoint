const { spawn, execFileSync, spawnSync } = require('node:child_process'),
  path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict')
const dir = fs.mkdtempSync(path.resolve('.prueba/secondary-'))
const exe = path.join(dir, 'Target.exe')
execFileSync(
  path.join(
    process.env.SystemRoot,
    'Microsoft.NET/Framework64/v4.0.30319/csc.exe',
  ),
  [
    '/nologo',
    '/target:winexe',
    '/out:' + exe,
    path.resolve('scripts/ClipTarget.cs'),
  ],
)
const child = spawn(exe, [], {
  env: { ...process.env, TEST_SWITCH: '1' },
  cwd: dir,
})
function photo(target) {
  return spawnSync(path.resolve('WindowPhoto.exe'), [target])
}
setTimeout(() => {
  try {
    const other = photo(path.join(dir, 'Other.exe'))
    assert.equal(other.status, 2)
    const shot = photo(exe)
    assert.equal(shot.status, 0)
    console.log('Ventana secundaria autorizada, bytes', shot.stdout.length)
  } finally {
    child.kill()
  }
}, 4200)
