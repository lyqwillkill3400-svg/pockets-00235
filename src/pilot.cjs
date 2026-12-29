// 离线采录。控制器只能输出与键鼠相同的掩码与目标坐标，不改动艇、弹、货船或终局。
const {simulator:G,source}=require('./dev.cjs'),fs=require('node:fs')
const {D,F,dist,unit,route,clamp,round}=G
function controls(s,aid,mode=0){
 const p=s.player,ships=s.cargo.filter(c=>c.mode==='sea')
 const line=(q)=>s.marks.some(m=>G.sweep(p.x-m.x,p.y-m.y,q.x-p.x,q.y-p.y,m.r+D.pulse.r)<1)
 const candidates=s.enemies.map(e=>{
   let t=dist(p,e)/D.pulse.speed,lead=Math.min(t,.46)*(e.wind?0:.94)
   const aim={x:clamp(e.x+e.vx*lead,0,D.width-1),y:clamp(e.y+e.vy*lead,0,D.height-1)}
   return {e,aim,d:dist(p,e),blocked:line(aim),priority:dist(p,e)*.8+e.hp*24+line(aim)*345+(e.wind?-35:0)}
 }).sort((a,b)=>a.priority-b.priority)
 const foe=candidates[0]
 let keys=0
 const nearby=G.nearest(s),needs=ships.filter(c=>c.shield<3).sort((a,b)=>dist(a,p)-dist(b,p)+(a.shield-b.shield)*37)
 const dest=needs[0]||ships[0]
 let target={x:ships.reduce((x,c)=>x+c.x,0)/ships.length+74,y:ships.reduce((y,c)=>y+c.y,0)/ships.length}
 let tail=foe?.e
 if(foe&&foe.d>182){target={x:tail.x+25,y:tail.y+Math.sin(s.tick/70)*52}}
 if(needs[0]&&(!foe||foe.d>415||needs[0].shield===0))target=dest
 if(nearby&&nearby.shield<3&&s.tick>=p.sendAt&&p.power>=10)keys|=32
 if(p.power<4)aid.rest=true
 if(p.power>=64||p.power>=28&&foe?.d<230)aid.rest=false
 if(!(keys&32)&&foe&&(!foe.blocked||foe.d<90)&&!aid.rest&&foe.d<470)keys|=16
 let x=target.x-p.x,y=target.y-p.y
 if(foe&&foe.d<170){x+=Math.sin(s.tick/29)*62;y+=Math.cos(s.tick/29)*73}
 for(const m of s.marks){
   if(dist(p,m)>m.r+72)continue
   let [dx,dy]=unit(p.x-m.x,p.y-m.y),k=x*dy-y*dx>0?1:-1
   if(x*dx+y*dy<0){const w=Math.hypot(x,y);x+=w*(.69*dx+dy*k*.82);y+=w*(.69*dy-dx*k*.82)}
 }
 for(const q of s.shots){
   if(q.friendly||dist(p,q)>110)continue
   const [a,b]=unit(q.dx,q.dy)
   if((q.x-p.x)*a+(q.y-p.y)*b>1)continue
   const off=(p.x-q.x)*b-(p.y-q.y)*a
   if(Math.abs(off)<41){x+=b*Math.sign(off||1)*285;y-=a*Math.sign(off||1)*285}
 }
 if(y<-13)keys|=1;if(x<-13)keys|=2;if(y>13)keys|=4;if(x>13)keys|=8
 return [keys,Math.round(foe?.aim.x??target.x),Math.round(foe?.aim.y??target.y)]
}
function drive(ticks,style='rescue'){
 let s=G.create(),aux={},u=G.empty,inputs=[],path=[],hits=[],events=[]
 while(!s.result){
  if(s.tick%ticks===0){
    u=style==='rescue'?controls(s,aux):style==='idle'?G.empty:
      s.tick<56?[9,538,215]:s.tick<130?[16,480,304]:s.tick<195?[6,520,300]:s.tick<277?[16,660,368]:[0,660,368]
    if(!inputs.length||u.some((v,i)=>inputs.at(-1)[i+1]!==v))inputs.push([s.tick+1,...u])
  }
  G.step(s,u)
  if(s.tick%60===0||s.result)path.push([s.tick,Math.round(s.player.x),Math.round(s.player.y),s.player.hp,s.player.power,s.kills,s.arrived,s.lost])
 }
 hits=s.log.filter(r=>r[1]==='hit').map(([t,_,id,c,h,a])=>[t,id,c,h,a])
 events=s.log.filter(r=>['safe','sink','send','end'].includes(r[1]))
 return {ticks,style,out:G.summary(s),inputs,path,hits,events,log:s.log}
}
if(require.main===module){
 for(let a of [5,8,10,12,15,18,24]){
   const {out,inputs,log,hits}=drive(a)
   console.log(a,out.result,out.tick,out.hull,out.kills,out.ships.map(c=>c.slice(2).join('/')).join(' '),inputs.length,'shot',log.filter(r=>r[1]==='shot'&&r[3]==='P').length,'send',log.filter(r=>r[1]==='send').length,'mark',hits.filter(r=>r[2].startsWith('M')).length)
 }
 console.log('loss',drive(10,'miss').out)
}
module.exports={drive}