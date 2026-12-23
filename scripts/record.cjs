// Capture the test viewport only. Encode locally via Chromium's MediaRecorder.
const fs = require('node:fs')
module.exports = async function record(run, cdp, output, mode) {
  await run(`
  go('library')
  data.prefs.motion='${mode === 'reduced' ? 'reduced' : 'full'}'
  if('${mode}'==='active')data.sessions.push({aventura:1,inicio:Date.now(),fin:null})
  draw()
  window.captureTest=(()=>{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    canvas.width=1366;canvas.height=768
    const stream=canvas.captureStream(30),chunks=[]
    const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:5000000})
    recorder.ondataavailable=e=>chunks.push(e.data)
    recorder.start()
    return {
     async frame(jpg){
      const image=new Image()
      image.src='data:image/jpeg;base64,'+jpg
      await image.decode()
      ctx.drawImage(image,0,0,1366,768)
     },
     finish(){
      return new Promise(resolve=>{
       recorder.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop())
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result.split(',')[1])
        reader.readAsDataURL(new Blob(chunks))
       }
       recorder.stop()
      })
     }
    }
  })()
 `)
  const showcase = mode === 'movement' || mode === 'orbit'
  const plan =
    mode === 'orbit'
      ? [
          [590, '$(\'.bookcase [data-id="1"]\').focus()'],
          [1500, '$(\'.bookcase [data-id="1"]\').click()'],
          [2860, "$('[data-act=note]').click()"],
          [
            3650,
            `$('form [name=nota]').value='Mi primera noche en la ciudad. Volver para ver amanecer.'
      if(samplePhoto){const file=new File([Uint8Array.from(atob(samplePhoto.split(',').pop()),c=>c.charCodeAt(0))],'Ciudad.jpg',{type:'image/jpeg'})
      const dt=new DataTransfer();dt.items.add(file);$('form [name=foto]').files=dt.files}`,
          ],
          [4820, "$('form').requestSubmit()"],
          [
            6700,
            "if(!$('#toast [data-act=savedJournal]')||$('dialog').open)throw Error('Guardado incompleto');go('library')",
          ],
        ]
      : showcase
        ? [
            [0, "go('home');showIntro(true)"],
            [4190, "go('library')"],
            [5250, '$(\'.bookcase [data-id="1"]\').click()'],
            [6430, "await action('tab-profile')"],
            [7250, "await action('tab-diary')"],
            [7990, "await action('journeys')"],
            [9250, "$('dialog').close()"],
            [9720, "go('library')"],
          ]
        : [
            [650, '$(\'.bookcase [data-id="1"]\').focus()'],
            [1050, '$(\'.bookcase [data-id="1"]\').click()'],
            [2150, "$('[data-act=moreGame]').click()"],
            [
              3060,
              "document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))",
            ],
            [3550, "$('#bar [data-act=library]').click()"],
          ]
  const start = Date.now()
  let count = 0,
    drawn = Promise.resolve()
  while (
    Date.now() - start <
    (mode === 'orbit' ? 8100 : showcase ? 10900 : 4650)
  ) {
    if (plan.length && Date.now() - start >= plan[0][0])
      await run(plan.shift()[1])
    const frame = await cdp('Page.captureScreenshot', {
      format: 'jpeg',
      quality: showcase ? 86 : 90,
      optimizeForSpeed: true,
    })
    if (
      mode === 'orbit' &&
      Date.now() - start > 5180 &&
      Date.now() - start < 5240
    )
      fs.writeFileSync(output + '.jpg', Buffer.from(frame.data, 'base64'))
    await drawn
    drawn = run("await captureTest.frame('" + frame.data + "')")
    count++
    if (!showcase) {
      await drawn
      await new Promise((r) => setTimeout(r, 12))
    }
  }
  await drawn
  const video = await run('return await captureTest.finish()')
  fs.writeFileSync(output, Buffer.from(video, 'base64'))
  console.log('video', mode, count)
  if (showcase) {
    const { BrowserWindow } = require('electron')
    const checker = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true, contextIsolation: true },
    })
    try {
      await checker.loadURL('data:text/html,<video muted></video>')
      const size = await checker.webContents.executeJavaScript(
        `(async()=>{const v=document.querySelector('video');v.muted=true;v.src='data:video/webm;base64,${video}';await v.play();return [v.videoWidth,v.videoHeight]})()`,
      )
      if (size[0] !== 1366 || size[1] !== 768) throw Error('Vídeo ilegible')
      console.log('decoded', size)
    } finally {
      checker.destroy()
    }
  }
  await run(
    `delete window.captureTest;data.prefs.motion='full';if('${mode}'==='active')data.sessions.pop();draw()`,
  )
}
