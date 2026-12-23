const fs = require('node:fs')
const read = (name) => fs.readFileSync(name, 'utf8')
const dir = 'Vista-previa-0.10.0'
fs.mkdirSync(dir, { recursive: true })
const css = read('museum.css')
const bundle = read('assets/exhibit.js')
const profiles = read('signature.js').split('if (typeof module')[0]
const bytes = fs.readFileSync('assets/eclipse.glb').toString('base64')
const page = `<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Savepoint · Eclipse</title><style>
*{box-sizing:border-box}body{display:grid;place-items:center;margin:0;min-height:100vh;background:radial-gradient(ellipse at 50% 30%,#18304a,#040810 70%);font:16px system-ui;color:#e5f4ff;text-align:center}h1{font-size:clamp(48px,8vw,95px);margin:14px;letter-spacing:-.06em}article{padding:24px;max-width:900px}p{color:#b4cadf}small{color:#98f6df;letter-spacing:.35em}section{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;margin:40px 0}button{color:white;background:#0b1528;border:1px solid #fff4;padding:16px 21px;border-radius:12px;cursor:pointer;font:600 16px system-ui}button:hover{background:#153953}section button{border-bottom:3px solid var(--tint)}label{cursor:pointer}input{accent-color:#7dffe3}
${css.slice(css.indexOf('.premiere {'))}</style><article><small>SAVEPOINT</small><h1>Eclipse</h1><p>Elige una revelación para ver el trofeo en movimiento.</p>
<section><button style="--tint:#ff3056">Hollow Knight: Silksong</button><button style="--tint:#ffe12d">Cyberpunk 2077</button><button style="--tint:#89ebb1">Grand Theft Auto V</button></section>
<label><input id="sound" type="checkbox" checked> Efectos de sonido</label><p>Esc para salir · Contiene destellos y efectos de disparos.</p></article>
<script>${bundle}</script><script>
${profiles}
let soundContext,stop
const data={prefs:{}},audio={paused:true},previewAudio=audio,active=()=>false,esc=v=>v,btn=()=>'<button>Saltar</button>',monogram=()=>'<h1>◇</h1>'
const payload=Uint8Array.from(atob('${bytes}'),c=>c.charCodeAt(0)),call=async()=>payload
${read('encore.js')}
for(const button of document.querySelectorAll('section button')){
 button.onclick=()=>{
 const g={titulo:button.textContent},profile=signatureFor(g,'neon')
 data.prefs.mute=!document.querySelector('#sound').checked
 const end=()=>{stop?.();stop=null;button.focus()}
 stop=premiere(g,{profile,color:profile.pair[0],secondary:profile.pair[1]},end)
 document.querySelector('.skip button').onclick=end
 }}
</script></html>`
fs.writeFileSync(dir + '/Eclipse.html', page)
