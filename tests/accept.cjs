'use strict'
// 独立桌面控件验收。键鼠来自浏览器输入接口，结果取自产品导出 JSON 和 DOM。
// node accept.cjs chrome proof-chrome path/to/extracted/game
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const browse=require('./browser.cjs')
const browser=process.argv[2]||'chrome',out=process.argv[3]||'test-'+browser
const root=path.resolve(process.argv[4]||__dirname)
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
const payload=fs.readFileSync(path.join(root,'index.html'))
const engine=fs.readFileSync(path.join(root,'three.min.js'))
const report={browser,utc:new Date().toISOString(),indexSha256:sha(payload),engineSha256:sha(engine),mode:'file · HTTP(S) blocked · fresh profile',checks:[],screens:[]}
browse({browser,out,root,w:1440,h:900,timeout:240000},async tools=>{
 const {evaluate:e,until,click,assert,info,dir,network,exceptions,failed,warnings,shot,key,press,mouse,size,pause,call}=tools
 const log=(name,ok,data)=>{report.checks.push({name,ok:!!ok,data});fs.writeFileSync(path.join(dir,'ui.json'),JSON.stringify(report,null,2));assert(ok,name+' '+JSON.stringify(data)?.slice(0,280))}
 const picture=async(name,all=false)=>{
   if(browser!=='chrome'&&!all)return;
   await shot(name,true);const b=fs.readFileSync(path.join(dir,name+'.jpg'))
   report.screens.push([name+'.jpg',sha(b),b.length])
 }
 const state=()=>e("[$('stateText').textContent,Number($('stage').dataset.tick),$('power').textContent,$('hp').textContent,$('goal').textContent]")
 const view=()=>e("({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,page:document.documentElement.scrollHeight,rect:$('stage').getBoundingClientRect().toJSON()})")
 const download=async(selector,file,newName)=>{
   const dl=path.join(dir,'downloads',path.parse(newName||file).name)
   fs.mkdirSync(dl,{recursive:true})
   const target=path.join(dl,file),cursor=tools.downloads.length
   assert(!fs.existsSync(target),'Use a fresh output directory')
   await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dl,eventsEnabled:true})
   await click(selector)
   for(let i=0;i<130;i++){
     if(tools.downloads.slice(cursor).some(r=>r[1]==='completed')&&fs.existsSync(target)&&fs.statSync(target).size)break
     await pause(65)
   }
   const data=JSON.parse(fs.readFileSync(target,'utf8'))
   if(newName)fs.copyFileSync(target,path.join(dir,newName))
   return data
 }
 const close=async()=>{await click('#close');await until('!sheet.open')}
 const readSession=async(file)=>{
   await click('#holdActions button:nth-last-child(2)');await until("$('sheetTitle').textContent.includes('评分')")
   const res=await download('#contents .actions button','first-light-play.json',file)
   await close();return res
 }
 const toStage=(v,x,y)=>[v.rect.x+v.rect.width*x/1280,v.rect.y+v.rect.height*y/720]
 const tap=async pos=>{await mouse('mouseMoved',...pos);await mouse('mousePressed',...pos,1,'left');await mouse('mouseReleased',...pos,0,'left')}
 const playing=async()=>{
   // 等待浏览器实际绘出重开后的首帧，不能在 keyup 同一个事件循环里采集旧的仪表盘。
   await e("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
   await until("$('stateText').textContent==='护航中' && Number($('stage').dataset.tick)>=2")
 }
 report.version=info.product;report.uaFamily=await e("navigator.userAgent.match(/(?:Edg|HeadlessChrome)\\/[0-9.]+/g)")
 await until("!!art&&art.fleet.meshes.size>4")
 const gl=await e("({version:THREE.REVISION,webgl2:art.fleet.renderer.capabilities.isWebGL2,orthographic:art.fleet.camera.isOrthographicCamera,triangles:art.fleet.renderer.info.render.triangles})")
 log('Startup · Three r160 WebGL2 · orthographic',gl.version==='160'&&gl.webgl2&&gl.orthographic&&gl.triangles>1500,gl)
 log('Original npm dependency',sha(engine)==='170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa',{bytes:engine.length})
 await picture('01-start',true)
 await click('#checks');await until("$('contents').querySelectorAll('details').length===5")
 await picture('02-lab')
 const auto=await download('#contents .actions button:first-child','first-light-verification.json','verification.json')
 log('R1–R5 executable suite and record',auto.pass&&auto.total===27&&auto.passed===auto.total&&!auto.firstDifference&&auto.projectionErrorCSS.every(x=>x<=1),{passed:auto.passed,total:auto.total,projection:auto.projectionErrorCSS,firstDifference:auto.firstDifference})
 const start=await download('#contents .actions button:nth-child(2)','first-light-start.json','starter.json')
 log('Separate starting materials',start.initial.player.power===100&&start.routes.length===3&&start.marks.length===5&&start.waves.length===32&&Object.keys(start.shapes).length===4,{routes:start.routes.length,marks:start.marks.length,waves:start.waves.length})
 await close()
 await click('#start');await playing()
 const a=await view()
 const t1=toStage(a,602,360)
 await tap(t1);await pause(200)
 const m=start.marks[2]
 const ref1=toStage(a,m.x,m.y)
 await mouse('mouseMoved',...ref1);await pause(140)
 await size(1152,768,1.25)
 const b=await view(),ref2=toStage(b,m.x,m.y)
 await mouse('mouseMoved',...ref2)
 await pause(140);await press('Escape');await until("$('stateText').textContent==='已暂停'")
 const aim=await readSession('pointer.json')
 const our=aim.events.filter(row=>row[1]==='shot'&&row[3]==='P')
 log('R1 · short left click faces east',our.length===1&&our[0][6]>8.74&&Math.abs(our[0][7])<.03,our)
 const measurements=aim.inputs.map(row=>({tick:row[0],x:row[2],y:row[3]}))
 const errors=[a,b].map((v,i)=>{
    const evt=measurements.filter(p=>Math.abs(p.x-m.x)<2&&Math.abs(p.y-m.y)<2)
    const match=i?evt.at(-1):evt[0];if(!match)return 10000
    const u=toStage(v,match.x,match.y),r=i?ref2:ref1
    return Math.hypot(u[0]-r[0],u[1]-r[1])
 })
 log('R1 · real pointer + resize + DPR, M3 within 1 CSS pixel',errors.every(n=>n<=1)&&a.rect.width!==b.rect.width,{before:a,after:b,errors,measurements})
 await size(1366,768);await press('KeyR');await playing()
 const v=await view();log('Clean desktop viewport',v.page<=v.height,{w:v.width,h:v.height,page:v.page})
 await key('KeyA');await pause(500);await key('KeyA',false)
 await key('Space');await pause(180);await key('Space',false)
 await until("document.querySelectorAll('#shB .on').length===4")
 const boost=await state()
 log('R3 · move left and supply B',Number(boost[2])>=90&&Number(boost[2])<100,boost)
 await picture('03-supply')
 await key('KeyW')
 const p1=toStage(v,382,91);await mouse('mouseMoved',...p1);await mouse('mousePressed',...p1,1,'left')
 await pause(340)
 const tab=await call('Target.createTarget',{url:'about:blank'})
 await pause(500)
 const wasHidden=await e("({hidden:document.hidden,focus:document.hasFocus(),status:$('stateText').textContent})")
 await call('Target.closeTarget',{targetId:tab.targetId});await call('Page.bringToFront')
 await until("$('stateText').textContent==='已暂停'",5000)
 const frozen=await state()
 await mouse('mouseReleased',...p1,0,'left');await key('KeyW',false);await pause(450)
 const still=await state();log('R5 · native focus loss freezes',frozen[1]===still[1]&&wasHidden.status==='已暂停'&&(!wasHidden.focus||wasHidden.hidden),{wasHidden,frozen,still})
 await picture('04-paused')
 await click('#pause');await until("Number($('stage').dataset.tick)>="+(frozen[1]+61))
 await press('KeyP');const data=await readSession('focus.json')
 const interruption=data.interruptions.find(o=>o.reason==='blur'||o.reason==='hidden')
 const pulses=data.events.filter(r=>r[1]==='shot'&&r[3]==='P')
 const end=data.summary
 log('R3 · actual supply, distance, 10 cost',data.events.some(r=>r[1]==='send'&&r[2]==='B'&&r[3]===2&&r[4]===4&&r[5]===90&&r[6]<=114),data.events.filter(r=>r[1]==='send'))
 log('R5 · clear movement/fire, no ghost shots after focus',interruption&&(interruption.before&17)===17&&interruption.after===0&&pulses.length>0&&pulses.every(r=>r[0]<=interruption.tick)&&end.tick>=interruption.tick+60,{interruption,fireTicks:pulses.map(r=>r[0]),lastTick:end.tick})
 await press('KeyR');await playing()
 const reset=await state()
 log('R5 · real keyboard reset',reset[1]<45&&reset[2]==='100'&&reset[3]==='8 / 8'&&reset[4]==='0 / 2',reset)
 await picture('05-running',true)
 await click('#tapes');await click('#contents .actions button')
 await until("$('stateText').textContent==='回放'&&$('seek').value==='0'")
 await click('#step');await until("$('seek').value==='1'");await click('#back');await until("$('seek').value==='0'")
 await click('#next');await until("Number($('seek').value)>0")
 await click('#play');await until("Number($('seek').value)>8");await click('#play')
 const transport=await e("[$('tick').textContent,$('transportNote').textContent]")
 log('Real replay controls',transport[1].includes('瞄准'),transport)
 async function seek(t){await e("$('seek').value="+t+";$('seek').dispatchEvent(new Event('input'));true");await until("Number($('stage').dataset.tick)==="+t)}
 for(const [step,name] of [[25,'06-link'],[113,'07-recharge'],[960,'08-lead'],[3824,'09-cover'],[4620,'10-win']]){
   await seek(step);await picture(name)
 }
 const win=await state();log('R4 · win replay',win[1]===4620&&win[4]==='2 / 2',win)
 await click('#tapeScore');await until("$('sheetTitle').textContent.includes('评分')")
 const scored=await download('#contents .actions button','first-light-play.json','win.json')
 log('Five graded events',scored.comparison.firstDifference===null&&scored.comparison.expected.hits.length===90&&scored.scores.length===5&&scored.scores.every(o=>o.score===1&&o.at>0),scored.scores.map(o=>[o.id,o.at]))
 await picture('11-scores');await close()
 await click('#tapes');await click('#contents .actions button:nth-child(2)');await seek(673);await picture('12-cover-control')
 await seek(1173);const loss=await state()
 log('R4 · failure replay',loss[1]===1173&&await e("$('banner').textContent==='失去两艘货艇'"),loss)
 await click('#leave');await until("$('stateText').textContent==='已暂停'")
 await press('KeyR');await playing()
 await until("$('stateText').textContent==='任务结束'",68000)
 const idle=await state();await pause(360)
 const idle2=await state();log('R4 · unassisted no-input loss and frozen clock',idle[1]===1173&&idle2[1]===idle[1]&&await e("$('holdTitle').textContent==='失去两艘货艇'"),idle)
 await picture('13-loss',true)
 const noInput=await readSession('idle.json')
 log('No autopilot in normal play',noInput.inputs.length===1&&noInput.inputs[0][1]===0&&noInput.summary.kills===0&&noInput.summary.result==='loss',noInput.summary)
 await click('#holdActions button:last-child');await click('#manual')
 await click('#contents .actions button');await until("$('sheetTitle').textContent.includes('评分')")
 const cleared=await download('#contents .actions button','first-light-play.json','cleared.json')
 log('Menu clears played inputs and interruptions',cleared.summary.tick===0&&!cleared.inputs.length&&!cleared.events.length&&!cleared.interruptions.length,cleared.summary)
 log('No external network requests, errors, or failed loads',!network.length&&!exceptions.length&&!warnings.length&&!failed.length,{http:network.length,exceptions:exceptions.length,failed:failed.length,errors:warnings.length})
 report.pass=report.checks.every(c=>c.ok)
 fs.writeFileSync(path.join(dir,'ui.json'),JSON.stringify(report,null,2))
 console.log(report.version,report.checks.length,'checks, passed',report.pass,report.screens.length,'screens')
}).catch(e=>{console.error(e.stack.slice(0,590));process.exitCode=1})