'use strict'
/* 对两组预录控制按指定逻辑节奏真正提交 WebGL 和 HUD 绘制；不把批处理吞吐率当成交互帧率。 */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const browse=require('./browser.cjs')
const browser=process.argv[2]||'edge',out=process.argv[3]||'gpu-'+browser
const root=path.resolve(process.argv[4]||__dirname)
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
browse({browser,out,root,w:960,h:720,timeout:1200000},async({evaluate,until,click,assert,info,dir,network,exceptions,failed,warnings})=>{
 await until("!!art&&art.fleet.meshes.size>=5")
 await click('#manual')
 const report={browser,product:info.product,utc:new Date().toISOString(),indexSha256:sha(fs.readFileSync(path.join(root,'index.html'))),mode:'logical render cadence, offline GPU batch, 480x270',runs:[]}
 await evaluate(`(()=>{
  const c=document.createElement('canvas'),h=document.createElement('canvas');
  const d=makeDisplay(c,h);d.fit(480);
  const gl=d.fleet.renderer.getContext();
  if(!(gl instanceof WebGL2RenderingContext))throw Error('WebGL2 required')
  window.gpuTest={
    init(key,hz){
      this.key=key;this.hz=hz;this.r=Lab.start(key);this.path=[];this.frames=0;this.timer={credit:0};
      this.pixels=[];this.firstFrame=d.fleet.renderer.info.render.frame;
    },
    batch(limit){
      const r=this.r;
      for(let i=0;i<limit&&!r.s.result;i++){
        Lab.frame(this.timer,1/this.hz,()=>{
          const s=Lab.advance(r);
          if(s.tick%60===0||s.result)this.path.push(Lab.point(s));
          return !s.result;
        });
        d.draw(r.s);this.frames++;
        if(r.s.tick%600===0||r.s.result){
          const b=new Uint8Array(480*270*4);gl.readPixels(0,0,480,270,gl.RGBA,gl.UNSIGNED_BYTE,b);
          let digest=2166136261,bright=0,water=0;
          for(let j=0;j<b.length;j+=4){
            const red=b[j],green=b[j+1],blue=b[j+2];
            if(green>red&&blue>red&&blue>42)water++;
            if(red>185&&green>170)bright++;
            digest=Math.imul(digest^((red<<16)|(green<<8)|blue),16777619)>>>0;
          }
          this.pixels.push([r.s.tick,digest.toString(16),water,bright])
        }
      }
      if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('GPU frame failure')
      return {done:!!r.s.result,frames:this.frames,tick:r.s.tick}
    },
    end(){
      const actual=Lab.capture(this.r.s,this.path)
      return {key:this.key,hz:this.hz,frames:this.frames,renderCalls:d.fleet.renderer.info.render.frame-this.firstFrame,
        pixels:this.pixels,hits:actual.hits,events:actual.events,out:actual.out,firstDifference:Lab.delta(this.r.tape,actual)}
    }
  };
  return true;
 })()`)
 for(const key of ['rescue','miss'])for(const hz of [30,60]){
   const start=Date.now()
   await evaluate('gpuTest.init('+JSON.stringify(key)+','+hz+')')
   let step
   do{
     step=await evaluate('gpuTest.batch(90)')
     if(step.frames>6000)throw Error('Simulation did not end')
     if(step.frames===90||step.frames%900===0)console.log(key,hz,'frames',step.frames,'elapsed',Date.now()-start)
   }while(!step.done)
   const r=await evaluate('gpuTest.end()')
   assert.equal(r.firstDifference,null);assert.equal(r.frames,r.renderCalls)
   assert.equal(r.frames,Math.ceil(r.out.tick*hz/60))
   assert(r.pixels.length&&r.pixels.every(p=>p[2]>36000&&p[3]>45),'empty framebuffer')
   const prior=report.runs.find(a=>a.key===key)
   if(prior){
     assert.deepEqual(prior.hits,r.hits)
     assert.deepEqual(prior.events,r.events)
     assert.deepEqual(prior.out,r.out)
     assert.deepEqual(prior.pixels,r.pixels)
   }
   r.elapsedMs=Date.now()-start
   console.log(key,hz,'complete',r.frames,r.hits.length,r.out.result,r.elapsedMs)
   report.runs.push(r)
   fs.writeFileSync(path.join(dir,'gpu.json'),JSON.stringify(report,null,2))
 }
 assert.deepEqual(exceptions,[]);assert.deepEqual(network,[]);assert.deepEqual(failed,[]);assert.deepEqual(warnings,[])
 Object.assign(report,{httpRequests:network.length,exceptions:exceptions.length,failedLoads:failed.length,consoleErrors:warnings.length,pass:true})
 fs.writeFileSync(path.join(dir,'gpu.json'),JSON.stringify(report,null,2))
}).catch(e=>{console.error(e.stack.slice(0,900));process.exitCode=1})