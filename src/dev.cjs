'use strict'
const fs=require('node:fs'),path=require('node:path')
function source(f){return fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n')}
const simulator=Function('"use strict";\n'+['data.js','sim.js'].map(source).join('\n')+'\nreturn Sea;')()
const {D,F,route,dist,step,create,summary}=simulator
if(require.main===module){
  let gaps=new Map
  for(let t=0;t<=D.limit*F;t++){
    let places=D.routes.map((a,i)=>({...route(a.path,t),id:a.id,r:D.cargo.r,active:t<=F*a.path.at(-1)[0]})).filter(c=>c.active)
    for(let [i,x] of places.entries())for(let y of [...places.slice(i+1),...D.marks]){
      const k=x.id+'-'+y.id,d=dist(x,y)-x.r-y.r
      if(d<(gaps.get(k)?.[0]??Infinity))gaps.set(k,[d,t/F])
    }
  }
  console.log([...gaps].filter(([k,v])=>v[0]<54).map(([k,v])=>[k,...v.map(x=>x.toFixed(1))]))
  const s=create()
  while(!s.result)step(s)
  console.log(summary(s),s.log.filter(r=>r[1]==='sink'))
}
module.exports={simulator,source}