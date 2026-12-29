'use strict'
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{spawn}=require('node:child_process'),assert=require('node:assert/strict')
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function browse({browser='edge',root=__dirname,out='runs',file='index.html',w=1366,h=768,timeout=120000},visit){
 const defaultPath=browser==='chrome'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
 const executable=process.env[browser.toUpperCase()+'_BIN']||defaultPath
 const dir=path.resolve(__dirname,out)
 fs.mkdirSync(dir,{recursive:true})
 const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'firstlight-test-'))
 const args=['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--disable-extensions','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank']
 const instance=spawn(executable,args,{windowsHide:true,stdio:['ignore','ignore','pipe']})
 instance.stderr.on('data',()=>{})
 let sessionId,ws,id=0;const pending=new Map(),exceptions=[],network=[],failed=[],warnings=[],downloads=[]
 const timer=setTimeout(()=>{console.error('Browser test timed out');instance.kill();process.exit(1)},timeout)
 function call(method,params={},sid=sessionId){
  return new Promise((resolve,reject)=>{let n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,sessionId:sid,params}))})
 }
 async function evaluate(expression){
   const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})
   if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
   return r.result.value
 }
 async function until(exp,ms=8000){
   const end=Date.now()+ms
   do{if(await evaluate(exp))return;await pause(80)}while(Date.now()<end)
   throw Error('Timed out waiting for '+exp+' '+exceptions.join(' '))
 }
 async function size(width,height,dpr=1){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:dpr,mobile:false})
   await pause(200)
 }
 async function shot(name,jpeg=false){
   await pause(120)
   const r=await call('Page.captureScreenshot',jpeg?{format:'jpeg',quality:92,fromSurface:true}:{format:'png',fromSurface:true})
   fs.writeFileSync(path.join(dir,name+(jpeg?'.jpg':'.png')),Buffer.from(r.data,'base64'))
 }
 const mouse=(type,x,y,buttons=0,button='none')=>call('Input.dispatchMouseEvent',{type,x,y,buttons,button,clickCount:type==='mouseMoved'?0:1})
 async function click(query){
   let point=await evaluate('(()=>{const e=document.querySelector('+JSON.stringify(query)+');if(!e||!e.offsetWidth)return null;e.scrollIntoView({block:"nearest"});let r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
   assert(point,'No visible element '+query)
   await mouse('mouseMoved',...point);await mouse('mousePressed',...point,1,'left');await mouse('mouseReleased',...point,0,'left')
 }
 const key=(code,down=true)=>call('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',code,key:code==='Space'?' ':code.startsWith('Key')?code.at(-1).toLowerCase():code,windowsVirtualKeyCode:({Space:32,Escape:27,Enter:13})[code]||code.charCodeAt(code.length-1)})
 const press=async code=>{await key(code);await key(code,false)}
 try{
   const port=path.join(profile,'DevToolsActivePort')
   for(let i=0;i<140&&!fs.existsSync(port);i++)await pause(100)
   const [n,p]=fs.readFileSync(port,'utf8').trim().split(/\r?\n/)
   ws=new WebSocket('ws://127.0.0.1:'+n+p)
   ws.onmessage=e=>{
     const m=JSON.parse(e.data),q=pending.get(m.id),v=m.params
     if(q){pending.delete(m.id);return m.error?q.reject(Error(m.error.message)):q.resolve(m.result)}
     if(m.method==='Runtime.exceptionThrown')exceptions.push(v.exceptionDetails.exception?.description?.slice(0,250))
     if(m.method==='Network.requestWillBeSent'&&/^https?:/.test(v.request.url))network.push(v.request.url.slice(0,70))
     if(m.method==='Network.loadingFailed')failed.push([v.type,v.errorText])
     if(m.method==='Log.entryAdded'&&v.entry.level==='error')warnings.push(v.entry.text.slice(0,130))
     if(m.method==='Browser.downloadProgress')downloads.push([v.guid,v.state])
   }
   await new Promise((ok,bad)=>{ws.onopen=ok;ws.onerror=bad})
   const info=await call('Browser.getVersion')
   await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir,eventsEnabled:true})
   const {targetId}=await call('Target.createTarget',{url:'about:blank'})
   sessionId=(await call('Target.attachToTarget',{targetId,flatten:true})).sessionId
   for(let name of ['Page','Runtime','Network','Log'])await call(name+'.enable')
   await call('Network.setBlockedURLs',{urls:['http://*','https://*']})
   await size(w,h)
   await call('Page.navigate',{url:pathToFileURL(path.resolve(root,file)).href})
   await until("document.readyState==='complete'&&location.protocol==='file:'",18000)
   await pause(400)
   if(exceptions.length)throw Error(exceptions.join(' | '))
   const res=await visit({evaluate,until,size,click,mouse,key,press,shot,pause,call,info,network,exceptions,failed,warnings,downloads,dir,assert})
   if(exceptions.length||network.length)throw Error(JSON.stringify({exceptions,network}))
   return res
 }finally{
   clearTimeout(timer)
   if(ws?.readyState===1)ws.send(JSON.stringify({id:++id,method:'Browser.close'}))
   for(let i=0;i<20&&instance.exitCode===null;i++)await pause(100)
   if(instance.exitCode===null)instance.kill()
   const base=path.resolve(require('node:os').tmpdir())
   if(path.dirname(profile)===base&&/^firstlight-test-[a-zA-Z0-9]{6}$/.test(path.basename(profile))&&!fs.lstatSync(profile).isSymbolicLink()){
     try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200})}catch{}
   }
 }
}
module.exports=browse