'use strict'
// node verify.cjs。仅标准库。校对文件、实测报告及预录轨迹，另做独立的反例和边界判定。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm'),assert=require('node:assert/strict')
const f=name=>fs.readFileSync(path.join(__dirname,name))
const read=name=>f(name).toString('utf8').replace(/\r\n/g,'\n')
const json=name=>JSON.parse(read(name))
const digest=b=>crypto.createHash('sha256').update(b).digest('hex')
const report=[]
function test(name,condition,values){
 if(!condition)throw Error(name+' '+JSON.stringify(values).slice(0,440))
 report.push([name,values])
}
const rows=read('SHA256SUMS').trim().split('\n')
for(let row of rows){
 const [,expected,file]=row.match(/^([\da-f]{64})  ([a-zA-Z0-9_./-]+)$/)||[]
 assert.ok(file&&!file.includes('..')&&!file.startsWith('/'),'Path')
 assert.equal(digest(f(file)),expected,'File mismatch '+file)
}
test('Package digests',rows.length>=32&&new Set(rows).size===rows.length,rows.length)
test('Three r160 distribution',digest(f('three.min.js'))==='170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa'&&digest(f('LICENSE'))==='852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d','three@0.160.1 + original LICENSE')
const names=['data','sim','tapes','models','sea','display','lab','main']
const inline=names.map(name=>'/* — '+name+'.js — */\n'+read('src/'+name+'.js').trimEnd()).join('\n\n')
const match=read('src/frame.html').replace('/*CSS*/',()=>read('src/rules.css')).replace('<!--SOURCES-->',()=>'<script>\n"use strict";\n'+inline+'\n</script>')+'\n'
test('Bundled source equals readable source',read('index.html')===match,digest(f('index.html')))
const modular=read('src/frame.html').replace('<style>/*CSS*/</style>','<link rel="stylesheet" href="./src/rules.css">').replace('<!--SOURCES-->',()=>names.map(n=>'<script src="./src/'+n+'.js"></script>').join('\n'))+'\n'
test('Modular and bundled entry points share one application',read('modular.html')===modular,names)
const context=vm.createContext({})
const core=['data','sim','tapes','lab'].map(n=>read('src/'+n+'.js')).join('\n')
vm.runInContext(core+';this.api={D:HARBOR,Sea,Lab,TAPES}',context)
const {D,Sea:G,Lab,TAPES}=context.api
const plain=o=>JSON.parse(JSON.stringify(o))
const pack=json('start/harbor.json')
assert.deepEqual(plain(G.create()),pack.initial)
assert.deepEqual(plain(D.routes),pack.routes);assert.deepEqual(plain(D.waves),pack.waves)
test('Start states, routes, waves',pack.routes.length===3&&pack.waves.length===32,[pack.routes.length,pack.waves.length])
let minGap=Infinity,markGap=Infinity
for(let tick=0;tick<=G.limit;tick++){
 const vessels=D.routes.filter(r=>r.path.at(-1)[0]*60>=tick).map(r=>G.route(r.path,tick))
 vessels.forEach((c,i)=>{
   for(const other of vessels.slice(i+1))minGap=Math.min(minGap,G.dist(c,other)-D.cargo.r*2)
   for(const m of D.marks)markGap=Math.min(markGap,G.dist(c,m)-D.cargo.r-m.r)
 })
}
test('Timed navigation clearance at each simulation step',minGap>0&&markGap>0,[G.round(minGap),G.round(markGap)])
for(const key of ['rescue','miss']){
 const run=Lab.run(key,60)
 test(key+' · replay matches frozen event and hit sequence',run.firstDifference===null,{frames:run.frames,hits:run.actual.hits.length,end:run.actual.out.result})
 const copy=plain(run.actual);copy.hits[3][2]='wrong'
 const delta=Lab.delta(TAPES[key],copy)
 test(key+' · negative control flags altered 4th hit',delta&&delta.field==='hits'&&delta.index===3&&delta.tick===copy.hits[3][0],delta)
}
// 独立反例，测试近边界脉冲、供电距离、延长航路和同时毁伤，不修改应用文件。
function transfer(gap){
 const s=G.create(),pos=G.route(D.routes[1].path,1)
 s.player.x=pos.x+gap;s.player.y=pos.y;s.player.power=10;s.cargo[1].shield=3
 G.step(s,[48,900,310]);return [s.player.power,s.cargo[1].shield,s.shots.length]
}
assert.deepEqual(transfer(114),[0,4,0]);assert.deepEqual(transfer(114.0001),[10,3,0])
test('Transfer boundary and input priority',true,[114,114.0001])
const s=G.create();s.wave=D.waves.length;s.player.hp=1;s.tick=4619;s.arrived=1;s.cargo[0].mode='safe'
s.shots.push({id:1,source:'E0',x:s.player.x,y:s.player.y,dx:0,dy:1,friendly:false,r:5,damage:1,ttl:2})
G.step(s)
test('Loss priority at the exact tick of the second exit',s.result==='loss'&&s.arrived===2&&s.player.hp===0,G.summary(s))
const slow=G.create();slow.wave=D.waves.length
for(const r of D.routes)for(const waypoint of r.path)waypoint[0]*=2
while(!slow.result&&slow.tick<=5400)G.step(slow)
test('Only in a separate fixture · double all waypoint times',slow.result==='loss'&&slow.reason==='航窗关闭'&&slow.arrived===0&&slow.tick===5400,G.summary(slow))
for(const browser of ['chrome','edge']){
 const dir='evidence/'+browser+'/',ui=json(dir+'ui.json'),gpu=json(dir+'gpu.json'),r=json(dir+'verification.json')
 assert.equal(ui.indexSha256,digest(f('index.html')));assert.equal(gpu.indexSha256,ui.indexSha256)
 assert.equal(ui.pass,true);assert.equal(ui.checks.length,20);assert(ui.checks.every(a=>a.ok))
 for(const [name,sha,size] of ui.screens){assert.equal(f(dir+name).length,size);assert.equal(digest(f(dir+name)),sha)}
 assert.equal(gpu.pass,true);assert.equal(gpu.runs.length,4)
 for(const key of ['rescue','miss']){
   const [a,b]=gpu.runs.filter(w=>w.key===key)
   assert.equal(a.hz,30);assert.equal(b.hz,60)
   for(const w of [a,b]){
     assert.equal(w.frames,w.renderCalls);assert.equal(w.firstDifference,null)
     assert.deepEqual(w.hits,plain(TAPES[key].hits));assert.deepEqual(w.out,plain(TAPES[key].out))
   }
   assert.deepEqual(a.pixels,b.pixels);assert.deepEqual(a.events,b.events)
 }
 assert(r.pass&&r.total===27&&r.passed===27&&r.firstDifference===null)
 const w=json(dir+'win.json')
 assert(w.scores.every(v=>v.score===1)&&w.scores.length===5&&!w.comparison.firstDifference)
 const idle=json(dir+'idle.json');assert.equal(idle.summary.result,'loss');assert.equal(idle.inputs.length,1)
 test(browser+' · recorded UI and render evidence',true,{version:ui.version,ui:ui.checks.length,lab:r.total,frames:gpu.runs.reduce((sum,v)=>sum+v.frames,0),screens:ui.screens.length})
}
console.log(JSON.stringify({pass:true,checks:report},null,2))