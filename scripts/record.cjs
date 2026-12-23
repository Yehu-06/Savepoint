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
  const plan = [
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
  let count = 0
  while (Date.now() - start < 4650) {
    if (plan.length && Date.now() - start >= plan[0][0])
      await run(plan.shift()[1])
    const frame = await cdp('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 90,
      optimizeForSpeed: true,
    })
    await run("await captureTest.frame('" + frame.data + "')")
    count++
    await new Promise((r) => setTimeout(r, 12))
  }
  const video = await run('return await captureTest.finish()')
  fs.writeFileSync(output, Buffer.from(video, 'base64'))
  console.log('video', mode, count)
  await run(
    `delete window.captureTest;data.prefs.motion='full';if('${mode}'==='active')data.sessions.pop();draw()`,
  )
}
