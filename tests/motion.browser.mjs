import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'

const work=await mkdtemp(join(tmpdir(),'newbiestocks-motion-'))
const server=await createServer({server:{port:0,open:false}})
let browser,socket
try {
  await server.listen()
  const address=server.httpServer.address()
  const page=`http://localhost:${address.port}/tests/fixtures/motion.html`
  browser=spawn(process.env.CONTROL_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-extensions','--remote-debugging-port=0',`--user-data-dir=${join(work,'profile')}`],{windowsHide:true,stdio:'ignore'})
  let launchError,port
  browser.on('error',error=>{launchError=error})
  for(let attempt=0;attempt<100;attempt++){
    if(launchError)throw launchError
    try{port=(await readFile(join(work,'profile','DevToolsActivePort'),'utf8')).split('\n')[0];break}catch{await new Promise(resolve=>setTimeout(resolve,100))}
  }
  assert.ok(port)
  const tab=await(await fetch(`http://localhost:${port}/json/new?${encodeURIComponent(page)}`,{method:'PUT'})).json()
  socket=new WebSocket(tab.webSocketDebuggerUrl)
  await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true})})
  let id=0
  const pending=new Map()
  socket.addEventListener('message',event=>{const message=JSON.parse(event.data);const task=pending.get(message.id);if(task){pending.delete(message.id);clearTimeout(task.timer);message.error?task.reject(Error(JSON.stringify(message.error))):task.resolve(message.result)}})
  const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;const timer=setTimeout(()=>{pending.delete(key);reject(Error('Browser timeout: '+method))},20000);pending.set(key,{resolve,reject,timer});socket.send(JSON.stringify({id:key,method,params}))})
  const evaluate=async expression=>{
    const result=await send('Runtime.evaluate',{expression:`(async()=>{${expression}})()`,awaitPromise:true,returnByValue:true})
    if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails))
    return result.result.value
  }
  await send('Page.enable')
  for(let attempt=0;attempt<150;attempt++){
    if(await evaluate('return !!window.fixtureReady'))break
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  assert.equal(await evaluate('return !!window.fixtureReady'),true)
  for(const theme of ['light','dark']) {
    await evaluate(`document.documentElement.dataset.theme=${JSON.stringify(theme)};`)
    const notice=await evaluate(`document.querySelector('#open-notice').click();await new Promise(r=>setTimeout(r,30));const n=document.querySelector('.global-notification');return {duration:getComputedStyle(n).transitionDuration,role:n.getAttribute('role')}`)
    assert.ok(notice.duration.includes('0.18'))
    assert.equal(notice.role,'status')
    await evaluate(`await new Promise(r=>setTimeout(r,200));document.querySelector('.global-notification button').click();`)
    assert.equal(await evaluate(`return !!document.querySelector('.global-notification')`),true)
    assert.equal(await evaluate(`await new Promise(r=>setTimeout(r,220));return !!document.querySelector('.global-notification')`),false)
    for(const kind of ['detail','confirm']) {
      const opened=await evaluate(`const animations=[];const observer=new MutationObserver(()=>{const p=document.querySelector('.swal2-popup');if(p&&p.classList.contains('ui-modal-enter'))animations.push(getComputedStyle(p).animationName)});observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});document.querySelector('#open-${kind}').focus();document.querySelector('#open-${kind}').click();await new Promise(r=>setTimeout(r,300));observer.disconnect();const p=document.querySelector('.swal2-popup');return {animations,native:document.querySelectorAll('dialog').length,text:p.textContent}`)
      assert.ok(opened.animations.includes('ui-modal-in'),JSON.stringify({kind,...opened}))
      assert.equal(opened.native,0)
      assert.ok(opened.text.includes(kind==='detail'?'TEST':'Konfirmasi'))
      const leaving=await evaluate(`document.querySelector(${JSON.stringify(kind==='detail'?'.detail-close':'.swal2-cancel')}).click();const p=document.querySelector('.swal2-popup');return {connected:!!p,animation:p?getComputedStyle(p).animationName:null}`)
      assert.equal(leaving.connected,true)
      assert.equal(leaving.animation,'ui-modal-out')
      assert.equal(await evaluate(`await new Promise(r=>setTimeout(r,300));return !!document.querySelector('.swal2-popup')`),false)
    }
    console.log(`PASS ${theme}: notification enter/leave and SweetAlert detail/confirmation enter/leave`)
  }
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  const reduced=await evaluate(`document.querySelector('#open-detail').click();await new Promise(r=>setTimeout(r,40));const animation=getComputedStyle(document.querySelector('.swal2-popup')).animationName;document.querySelector('.detail-close').click();await new Promise(r=>setTimeout(r,30));return {animation,closed:!document.querySelector('.swal2-popup')}`)
  assert.equal(reduced.animation,'none')
  assert.equal(reduced.closed,true)
  console.log('PASS reduced motion: modal closes without animation')
  await send('Browser.close').catch(()=>{})
} finally {
  socket?.close();browser?.kill();await server.close()
  await rm(work,{recursive:true,force:true,maxRetries:10,retryDelay:200})
}
