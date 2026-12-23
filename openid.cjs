const http = require('node:http')
const { randomBytes } = require('node:crypto')
const endpoint = 'https://steamcommunity.com/openid/login'
const ns = 'http://specs.openid.net/auth/2.0'
async function verify(params, expected, request = fetch) {
  const get = (k) => params.get('openid.' + k)
  const claim = get('claimed_id')
  const id = /^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(
    claim,
  )?.[1]
  const fields = (get('signed') || '').split(',')
  const nonce = Date.parse(get('response_nonce')?.slice(0, 20))
  if (
    !id ||
    get('ns') !== ns ||
    get('mode') !== 'id_res' ||
    get('op_endpoint') !== endpoint ||
    get('identity') !== claim ||
    get('return_to') !== expected ||
    !get('sig') ||
    !Number.isFinite(nonce) ||
    Math.abs(Date.now() - nonce) > 300000 ||
    ![
      'claimed_id',
      'identity',
      'op_endpoint',
      'return_to',
      'response_nonce',
      'assoc_handle',
    ].every((k) => fields.includes(k) && get(k)) ||
    [...params.keys()].some((k) => params.getAll(k).length !== 1)
  )
    throw Error('Respuesta OpenID inválida.')
  const body = new URLSearchParams(params)
  body.set('openid.mode', 'check_authentication')
  const r = await request(endpoint, {
    method: 'POST',
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  })
  if (!r.ok || !/^is_valid:true\r?$/m.test(await r.text()))
    throw Error('Steam no confirmó la identidad.')
  return id
}
let busy = false
async function login(open) {
  if (busy) throw Error('Ya hay un inicio de sesión en curso.')
  busy = true
  try {
    return await new Promise((resolve, reject) => {
      const route = '/steam/' + randomBytes(32).toString('hex')
      let expected,
        used = false
      const server = http.createServer(async (req, res) => {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Referrer-Policy', 'no-referrer')
        if (
          used ||
          req.method !== 'GET' ||
          req.headers.host !== new URL(expected).host ||
          req.url.split('?')[0] !== route
        ) {
          res.writeHead(404)
          res.end()
          return
        }
        used = true
        try {
          const id = await verify(
            new URL(req.url, expected).searchParams,
            expected,
          )
          res.end(
            'Cuenta verificada. Vuelve a Savepoint y cierra esta pestaña.',
          )
          resolve(id)
        } catch {
          res.end('No se pudo verificar tu cuenta. Vuelve a Savepoint.')
          reject(Error('Inicio de sesión cancelado o inválido.'))
        } finally {
          close()
        }
      })
      const timer = setTimeout(() => {
        close()
        reject(Error('El acceso de Steam ha caducado.'))
      }, 180000)
      function close() {
        clearTimeout(timer)
        server.close()
      }
      server.on('error', () => {
        close()
        reject(Error('No se pudo abrir la conexión local.'))
      })
      server.listen(0, '127.0.0.1', () => {
        const origin = 'http://127.0.0.1:' + server.address().port
        expected = origin + route
        const url = new URL(endpoint)
        for (const [k, v] of Object.entries({
          ns,
          mode: 'checkid_setup',
          return_to: expected,
          realm: origin + '/',
          identity: ns + '/identifier_select',
          claimed_id: ns + '/identifier_select',
        }))
          url.searchParams.set('openid.' + k, v)
        open(url.href).catch(() => {
          close()
          reject(Error('No se pudo abrir el navegador.'))
        })
      })
    })
  } finally {
    busy = false
  }
}
module.exports = { login, verify }
