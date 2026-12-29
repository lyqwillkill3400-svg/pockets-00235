/* 护航到天亮 | 60 Hz 无 DOM 模拟。所有回放和实战共用本文件。 */
const Sea = (() => {
  "use strict";
  const D=HARBOR,F=D.hz,limit=D.limit*F,empty=[0,264,0];
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function unit(x,y){const n=Math.hypot(x,y)||1;return [x/n,y/n]}
  const round=n=>Math.round(n*1e5)/1e5;
  function route(path,tick){
    const t=tick/F;
    let j=1;
    while(j<path.length-1 && path[j][0]<=t)j++;
    let [s,x,y]=path[j-1],[z,u,v]=path[j];
    const f=clamp((t-s)/(z-s),0,1);
    return {x:x+(u-x)*f,y:y+(v-y)*f,vx:(u-x)/(z-s),vy:(v-y)/(z-s)};
  }
  function create(){
    return {tick:0, remaining:limit, result:'', reason:'', paused:false, wave:0, seq:0,
      player:{...D.player,vx:0,vy:0,last:-1000,fireAt:0,sendAt:0,flash:0},
      cargo:D.routes.map(m=>({...D.cargo,id:m.id,shield:m.shield,mode:'sea',flash:0,...route(m.path,0)})),
      marks:D.marks.map(o=>({...o})),enemies:[],shots:[],log:[],kills:0,arrived:0,lost:0,
      effects:[],armed:false,link:null,inputs:empty.slice()};
  }
  const event=(s,kind,...data)=>s.log.push([s.tick,kind,...data]);
  const effect=(s,kind,o,duration,detail)=>s.effects.push({kind,x:o.x,y:o.y,born:s.tick,duration,detail});
  // 相对位移在 [0,1] 内第一次进入合并圆；已经接触按 0，擦边算命中。
  function sweep(x,y,dx,dy,r){
    const c=x*x+y*y-r*r;
    if(c<=0)return 0;
    const a=dx*dx+dy*dy,b=x*dx+y*dy;
    if(a<1e-20||b>=0)return Infinity;
    const disc=b*b-a*c;
    if(disc < -1e-10*Math.max(1,b*b,a*c))return Infinity;
    const t=c/(-b+Math.sqrt(Math.max(0,disc)));
    return t<=1+1e-10 ? Math.min(t,1) : Infinity;
  }
  function hitTime(q,c){
    const x=c.ox??c.x,y=c.oy??c.y;
    return sweep(q.x-x,q.y-y,q.dx-(c.x-x),q.dy-(c.y-y),q.r+c.r);
  }
  function bump(s,a){
    a.x=clamp(a.x,31,D.width-32);a.y=clamp(a.y,46,D.height-46);
    for(let b of s.marks){
      const r=b.r+a.r+1,d=dist(a,b);
      if(d<r){
        let [x,y]=d>0?unit(a.x-b.x,a.y-b.y):[1,0];
        a.x=b.x+x*r;a.y=b.y+y*r;
      }
    }
  }
  function previous(o){o.ox=o.x;o.oy=o.y;if(o.flash>0)o.flash--}
  function velocity(o){o.vx=(o.x-o.ox)*F;o.vy=(o.y-o.oy)*F}
  function fire(s,a,dx,dy){
    const friendly=a.id==='P',rule=friendly?D.pulse:D.hostile.shell,speed=(friendly?rule.speed:D.hostile[a.kind].v)/F;
    const q={id:++s.seq,source:a.id,x:a.x,y:a.y,dx:dx*speed,dy:dy*speed,r:rule.r,ttl:rule.lifetime,damage:rule.damage,friendly};
    // 记录发射时的敌艇坐标，供试玩评分复核提前量。不会改变飞行或伤害。
    if(friendly)q.atLaunch=s.enemies.map(e=>[e.id,e.x,e.y,e.vx,e.vy]);
    s.shots.push(q);
    event(s,'shot',q.id,a.id,round(q.x),round(q.y),round(q.dx),round(q.dy));
    effect(s,'spark',{x:a.x+dx*18,y:a.y+dy*18},7,friendly);
  }
  function nearest(s){
    return s.cargo.filter(c=>c.mode==='sea'&&c.shield<c.cap&&dist(s.player,c)<=D.power.range)
      .sort((a,b)=>dist(s.player,a)-dist(s.player,b))[0];
  }
  function pilot(s,u){
    const [keys,tx,ty]=u,p=s.player,w=D.power;
    previous(p);
    const [x,y]=unit(!!(keys&8)-!!(keys&2),!!(keys&4)-!!(keys&1));
    p.x+=x*p.speed/F;p.y+=y*p.speed/F;bump(s,p);velocity(p);
    if(Math.hypot(tx-p.x,ty-p.y)>.01)[p.dirX,p.dirY]=unit(tx-p.x,ty-p.y);
    s.armed=false;s.link=null;
    const target=nearest(s);
    // 同时输入时优先供电，避免一次操作误扣两笔；长按无效操作既不扣费也不回充。
    if(keys&32){
      if(target&&p.power>=w.transfer&&s.tick>=p.sendAt){
        const from=target.shield;
        target.shield=Math.min(target.cap,from+w.restore);
        p.power-=w.transfer;p.sendAt=s.tick+w.transferTicks;p.last=s.tick;
        s.link=target.id;effect(s,'send',target,22,{x:p.x,y:p.y});
        event(s,'send',target.id,from,target.shield,round(p.power),round(dist(p,target)));
      }
    }else if(keys&16){
      if(p.power>=w.shot&&s.tick>=p.fireAt){
        p.power-=w.shot;p.fireAt=s.tick+D.pulse.cooldown;p.last=s.tick;
        fire(s,p,p.dirX,p.dirY);s.armed=true;
      }
    }else if(s.tick-p.last>=w.delayTicks && p.power<w.max){
      const prev=p.power;
      p.power=Math.min(w.max,round(p.power+w.rechargePerSecond/F));
      if(s.tick-p.last===w.delayTicks||p.power===w.max||s.inputs[0]&48)event(s,'charge',prev,p.power);
    }
  }
  function spawn(s){
    while(s.wave<D.waves.length && D.waves[s.wave][0]*F<s.tick){
      const [,k,x,y,prey]=D.waves[s.wave++],kind=k==='H'?'hunt':'trap',v=D.hostile[kind];
      const e={id:'E'+s.wave,kind,prey,x,y,vx:0,vy:0,hp:v.hp,r:v.r,flash:0,cool:27,wind:0,ax:-1,ay:0};
      s.enemies.push(e);event(s,'spawn',e.id,kind,prey);
      effect(s,'entry',e,28,kind);
    }
  }
  // 追猎追向当前位置，截击抢占 4 秒后的航路。蓄力一旦开始便锁定方向，留出躲避窗口。
  function hunt(s,e){
    previous(e);
    const v=D.hostile[e.kind],trap=e.kind==='trap',p=s.player;
    let t=e.prey==='P'?p:s.cargo.find(c=>c.id===e.prey&&c.mode==='sea');
    if(!t)t=s.cargo.filter(c=>c.mode==='sea').sort((a,b)=>dist(e,a)-dist(e,b))[0]||p;
    if(dist(e,p)<92&&dist(e,p)<dist(e,t))t=p;
    if(e.wind>0){
      if(!--e.wind){fire(s,e,e.ax,e.ay);e.cool=v.rest}
    }else{
      if(e.cool>0)e.cool--;
      const d=dist(e,t);
      if(!e.cool&&d<v.range){
        const lead=v.lead*(v.warn/F+d/v.v);
        [e.ax,e.ay]=unit(t.x+clamp(t.vx*lead,-76,76)-e.x,t.y+clamp(t.vy*lead,-76,76)-e.y);
        if(!e.ax&&!e.ay)e.ax=1;
        e.wind=v.warn;event(s,'lock',e.id,t.id);
      }else{
        const ahead=trap&&t!==p?route(D.routes.find(m=>m.id===t.id).path,s.tick+240):t;
        let [x,y]=unit(ahead.x-e.x,ahead.y-e.y);
        const sign=(+e.id.slice(1))%2?1:-1;
        const forward=clamp((dist(e,ahead)-v.distance)/48,-.75,1);
        const side=sign*(trap?.72:.5)*(1-Math.abs(forward)*.86);
        let dx=x*forward-y*side,dy=y*forward+x*side;
        // 分离同伴，绕开通航标，避免多艇永久重叠。
        for(let other of [...s.enemies,...s.marks]){
          if(other===e||other.hp===0)continue;
          const gap=dist(e,other)-e.r-other.r;
          if(gap>=24)continue;
          const [a,b]=unit(e.x-other.x,e.y-other.y);
          const pull=(24-gap)/22;
          dx+=pull*(a-b*.72*sign);dy+=pull*(b+a*.72*sign);
        }
        const speed=v.speed/F/Math.max(1,Math.hypot(dx,dy));
        e.x+=dx*speed;e.y+=dy*speed;bump(s,e);
        [e.ax,e.ay]=unit(t.x-e.x,t.y-e.y);
      }
    }
    velocity(e);
  }
  function impacts(s){
    const hits=[],friends=[s.player,...s.cargo.filter(c=>c.mode==='sea')];
    for(const q of s.shots){
      for(const c of s.marks.concat(q.friendly?s.enemies:friends)){
        const t=hitTime(q,c);
        if(t!==Infinity)hits.push({q,c,t,mark:c.id.startsWith('M')});
      }
    }
    // 按真正的步内时刻全局排序；精确同时优先航标，再按发射序号与目标编号。
    hits.sort((a,b)=>a.t-b.t||Number(b.mark)-Number(a.mark)||a.q.id-b.q.id||(a.c.id<b.c.id?-1:a.c.id>b.c.id?1:0));
    for(let {q,c,t,mark} of hits){
      if(!q.ttl||c.hp===0)continue;
      const left=Math.min(75,q.ttl-t);
      q.ttl=0;
      const at={x:q.x+q.dx*t,y:q.y+q.dy*t};
      event(s,'hit',q.id,c.id,round(t),q.source);
      effect(s,mark?'block':'hit',at,14,q.friendly);
      if(mark){
        if(!q.friendly){
          const ray=friends.filter(k=>k.hp>0).map(k=>[k.id,sweep(at.x-k.x,at.y-k.y,q.dx*left,q.dy*left,k.r+q.r)])
            .filter(o=>Number.isFinite(o[1])).sort((a,b)=>a[1]-b[1])[0];
          if(ray)event(s,'cover',q.id,c.id,ray[0],round(ray[1]*left));
        }
        continue;
      }
      if(q.friendly&&q.atLaunch){
        const pos=q.atLaunch.find(a=>a[0]===c.id);
        if(pos){
          const [,x,y,vx,vy]=pos,[nx,ny]=unit(q.dx,q.dy);
          const offset=(y-at.y)*nx-(x-at.x)*ny;
          if(Math.abs(offset)>c.r+q.r && offset*(vy*nx-vx*ny)<0)
            event(s,'lead',q.id,c.id,round(Math.abs(offset)));
        }
      }
      if(c.shield>0)c.shield=Math.max(0,c.shield-q.damage);
      else c.hp=Math.max(0,c.hp-q.damage);
      c.flash=8;
      if(!c.hp){
        if(q.friendly)s.kills++;
        else if(c!==s.player){s.lost++;c.mode='lost'}
        event(s,'sink',c.id,q.source);
        effect(s,'sink',c,40,q.friendly);
      }
    }
    for(let q of s.shots)if(q.ttl){q.x+=q.dx;q.y+=q.dy;q.ttl--}
    s.shots=s.shots.filter(q=>q.ttl&&q.x>=-12&&q.x<=D.width+12&&q.y>=-12&&q.y<=D.height+12);
    s.enemies=s.enemies.filter(e=>e.hp>0);
  }
  function finish(s){
    let reason='';
    if(!s.player.hp)reason='艇体损毁';
    else if(s.lost>=2)reason='失去两艘货艇';
    else if(!s.remaining)reason='航窗关闭';
    else if(s.arrived>=D.target)reason='完成护航';
    if(reason){
      s.reason=reason;s.result=reason==='完成护航'?'win':'loss';
      event(s,'end',s.result,reason,s.arrived,s.lost,s.player.hp);
    }
  }
  function step(s,u=empty){
    if(s.result||s.paused)return s;
    s.tick++;s.remaining=Math.max(0,limit-s.tick);
    s.effects=s.effects.filter(e=>s.tick-e.born<e.duration);
    s.cargo.forEach((c,i)=>{
      previous(c);
      if(c.mode==='sea')Object.assign(c,route(D.routes[i].path,s.tick));
    });
    pilot(s,u);spawn(s);
    for(let e of s.enemies)hunt(s,e);
    impacts(s);
    s.cargo.forEach((c,i)=>{
      if(c.mode==='sea'&&s.tick>=D.routes[i].path.at(-1)[0]*F){
        c.mode='safe';s.arrived++;event(s,'safe',c.id,c.hp,c.shield);effect(s,'safe',c,42);
      }
    });
    s.inputs=u.slice();finish(s);return s;
  }
  function interrupt(s,input){
    input.keys=0;input.held=false;
    if(!s.result){s.paused=true;s.armed=false;s.link=null;s.inputs=[0,s.inputs[1],s.inputs[2]]}
  }
  function summary(s){
    return {tick:s.tick,result:s.result,reason:s.reason,remaining:s.remaining,arrived:s.arrived,lost:s.lost,
      hull:s.player.hp,power:s.player.power,kills:s.kills,ships:s.cargo.map(c=>[c.id,c.mode,c.hp,c.shield])};
  }
  return {D,F,limit,empty,dist,unit,clamp,route,create,step,round,sweep,hitTime,nearest,impacts,finish,summary,interrupt};
})();