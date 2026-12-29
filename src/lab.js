/* 验收台。只在独立实例上注入边界条件；示范回放从未改动的实战初态开始。 */
const Lab=(()=>{
  const G=Sea,D=G.D,stable=x=>JSON.stringify(x);
  function start(key){return {key,tape:TAPES[key],s:G.create(),index:0}}
  function advance(r){
    const t=r.s.tick+1,inputs=r.tape.inputs;
    while(inputs[r.index+1]&&inputs[r.index+1][0]<=t)r.index++;
    G.step(r.s,inputs[r.index].slice(1));
    return r.s;
  }
  function seek(r,t){
    if(t<r.s.tick){r.s=G.create();r.index=0}
    while(r.s.tick<t&&!r.s.result)advance(r);
    return r.s;
  }
  function point(s){
    return [s.tick,Math.round(s.player.x),Math.round(s.player.y),s.player.hp,s.player.power,s.kills,s.arrived,s.lost];
  }
  function capture(s,path){
    return {hits:s.log.filter(r=>r[1]==='hit').map(([t,_,id,c,h,a])=>[t,id,c,h,a]),
      events:s.log.filter(r=>['safe','sink','send','end'].includes(r[1])),path,out:G.summary(s)};
  }
  function delta(expected,actual){
    const differences=[];
    for(let field of ['hits','events','path']){
      const a=expected[field],b=actual[field];
      for(let i=0;i<Math.max(a.length,b.length);i++){
        if(stable(a[i])!==stable(b[i])){
          differences.push({field,index:i,tick:Math.min(a[i]?.[0]??Infinity,b[i]?.[0]??Infinity),expect:a[i]??null,actual:b[i]??null});break;
        }
      }
    }
    if(stable(expected.out)!==stable(actual.out))differences.push({field:'out',tick:Math.min(expected.out.tick,actual.out.tick),expect:expected.out,actual:actual.out});
    return differences.sort((a,b)=>a.tick-b.tick)[0]||null;
  }
  // 与实战共用累积器。deltaSeconds 是上一帧至当前帧所经过的模拟秒数。
  function frame(timer,deltaSeconds,next){
    timer.credit+=deltaSeconds*D.hz;
    while(timer.credit>=1-1e-8){
      timer.credit-=1;
      if(!next()){timer.credit=0;break}
    }
  }
  function run(key,hz,present){
    const r=start(key),path=[],timer={credit:0};let frames=0;
    while(!r.s.result&&frames<D.limit*hz+2){
      frame(timer,1/hz,()=>{
        const s=advance(r);
        if(s.tick%60===0||s.result)path.push(point(s));
        return !s.result;
      });
      frames++;if(present)present(r.s,frames);
    }
    const actual=capture(r.s,path);
    return {hz,frames,actual,firstDifference:delta(r.tape,actual),scores:score(r.s)};
  }
  const rules=[
    ['R1','提前瞄准','弹道相对目标开火位置偏移超过合并半径，仍命中朝弹道移动的该艇。'],
    ['R2','利用航标','敌弹先撞标。保持撞标时船位不变，按剩余寿命沿原射线再走至多 75 步会穿过己方。'],
    ['R3a','断火回充','至少开火 1 次，随后停火且不输电，观察电量上升。'],
    ['R3b','近距补盾','进入 114 范围，给受损货艇成功补盾一次。'],
    ['R4','守住两船','有两艘货艇抵达出口，艇体耐久大于 0，航窗未关闭。']
  ];
  function score(s){
    const evidence=[null,null,null,null,null];let fired=false;
    for(const r of s.log){
      if(r[1]==='shot'&&r[3]==='P')fired=true;
      let i=({lead:0,cover:1,send:3})[r[1]];
      if(fired&&r[1]==='charge'&&r[3]>r[2])i=2;
      if(r[1]==='end'&&r[2]==='win')i=4;
      if(i!==undefined&&!evidence[i])evidence[i]=r;
    }
    return rules.map(([id,title,rule],i)=>({id,title,rule,score:evidence[i]?1:0,at:evidence[i]?.[0]??null,evidence:evidence[i]}));
  }
  function verify(projection){
    const cases=[],replays={};
    function add(id,name,input,tick,expect,actual,first=null){
      const pass=stable(expect)===stable(actual)&&!first;
      cases.push({id,name,input,tick,expect,actual,pass,firstDifference:pass?null:(first||{tick,expect,actual})});
    }
    let s=G.create(),p=s.player;
    const origin=[p.dirX,p.dirY];
    G.step(s,[16,p.x+300,p.y]);
    add('R1','正北转向正东','初态在艇首右侧 300 px 开火',s.tick,[0,-1,8.75,0,96],[...origin,s.shots[0]?.dx,s.shots[0]?.dy,p.power]);
    G.step(s,[9,700,100]);
    add('R1','斜移归一','W 与 D 同时按下 1 步，悬停在东北',2,[true,true,226],[p.x>264,p.y<360,G.round(Math.hypot(p.vx,p.vy))]);
    const rects=[{left:28,top:67,width:1280,height:720},{left:9.5,top:88.75,width:923.2,height:519.3}];
    if(projection)rects.push(projection.rect);
    let errors=[];
    if(projection)for(const rect of rects){
      const m=D.marks[2],x=rect.left+rect.width*m.x/D.width,y=rect.top+rect.height*m.y/D.height;
      const w=projection.unproject(x,y,rect),xy=projection.project(...w,rect);
      errors.push(G.round(Math.max(Math.hypot(xy[0]-x,xy[1]-y),Math.hypot((w[0]-m.x)*rect.width/D.width,(w[1]-m.y)*rect.height/D.height))));
    }
    add('R1','反投影和缩放','在两个模拟矩形及当前画布上按 M3 的理论屏幕坐标反投影，误差 ≤1 CSS px',0,true,errors.length===3&&errors.every(e=>e<=1));
    for(let [y,want] of [[0,5/16],[3,.5],[4,Infinity]]){
      const hit=G.sweep(-8,y,16,0,3);
      add('R2','相对扫掠 Δy='+y,'x 由 −8 到 8，合并半径 3',1,isFinite(want)?want:'miss',isFinite(hit)?hit:'miss');
    }
    add('R2','动体相向','弹 x=−5→5，目标 x=3→−3，半径分别 1 和 2',1,5/16,
      G.hitTime({x:-5,y:0,dx:10,dy:0,r:1},{ox:3,oy:0,x:-3,y:0,r:2}));
    add('R2','零相对速度','圆内已重叠即 0，圆外平行不碰',1,[0,true],[G.sweep(1,1,0,0,3),G.sweep(4,0,0,0,3)===Infinity]);
    function lane(mark){
      const w=G.create();w.tick=1;
      w.marks=mark?[{id:'M',x:-1,y:0,r:2}]:[];
      w.shots=[{id:1,source:'P',friendly:true,x:-8,y:0,r:1,damage:1,ttl:2,dx:16,dy:0}];
      w.enemies=[{id:'E2',x:4,y:0,r:2,hp:3},{id:'E1',x:0,y:0,r:2,hp:3}];
      G.impacts(w);
      return [w.log[0]?.[3],w.log[0]?.[4],w.enemies[1]?.hp,w.enemies[0]?.hp,w.shots.length,w.log.length];
    }
    add('R2','航标遮挡','一枚脉冲依次经过 M、E1、E2，M 接触时刻 1/4',1,['M',.25,3,3,0,1],lane(true));
    add('R2','先到先中','拿掉航标，两个目标按远到近存入，脉冲只能结算一次',1,['E1',.3125,2,3,0,1],lane(false));
    s=G.create();s.player.power=3;G.step(s,[16,600,360]);
    add('R3','低电量拒射','剩 3 电，按左键',1,[3,0],[s.player.power,s.shots.length]);
    function supply(x,power,shield){
      const a=G.create();a.player.x=x;a.player.power=power;a.cargo[1].shield=shield;
      G.step(a,[32,470,360]);return [a.player.power,a.cargo[1].shield,a.log.filter(v=>v[1]==='send').length];
    }
    for(const [name,x,power,shield,expected] of [
      ['封顶',132,10,3,[0,4,1]],['越界',264,10,3,[10,3,0]],['欠电',132,9,1,[9,1,0]],['满盾',132,10,4,[10,4,0]]
    ])add('R3','供电'+name,'X='+x+'，B 护盾 '+shield+'，电量 '+power+'，按空格',1,expected,supply(x,power,shield));
    s=G.create();s.player.x=132;G.step(s,[48,920,360]);
    add('R3','操作优先级','在 B 旁同时按空格和左键',1,[90,4,0],[s.player.power,s.cargo[1].shield,s.shots.length]);
    s=G.create();G.step(s,[16,710,350]);
    for(let i=0;i<23;i++)G.step(s);
    let e0=s.player.power;G.step(s);
    add('R3','回充延迟','发射一枚，停用两键 23 步后再过 1 步',25,[96,96.4],[e0,s.player.power]);
    s=G.create();s.player.hp=1;s.wave=D.waves.length;
    while(!s.result&&s.tick<G.limit)G.step(s);
    add('R4','两船离港','无敌艇边界夹具，护航艇耐久 1，按原路径从零走完两船',s.tick,[4620,2,1,'win'],[s.tick,s.arrived,s.player.hp,s.result]);
    function lethal(targets){
      const a=G.create();
      for(const id of targets){
        const c=id==='P'?a.player:a.cargo.find(c=>c.id===id);
        c.hp=1;c.shield=0;
        a.shots.push({x:c.x,y:c.y,dx:0,dy:1,id:++a.seq,ttl:2,source:'E0',friendly:false,r:5,damage:1});
      }
      return G.step(a);
    }
    s=lethal(['A','C']);let was=stable(s);
    for(let j=0;j<60;j++)G.step(s,[24,850,400]);
    add('R4','两船沉没并冻结','A、C 分别只剩 1 耐久，各中一弹。之后右移射击 60 步',s.tick,['loss',2,1,5399,true],[s.result,s.lost,s.tick,s.remaining,was===stable(s)]);
    s=lethal(['P']);add('R4','护航艇沉没','耐久 1，受到一次命中',s.tick,['loss',0],[s.result,s.player.hp]);
    s=G.create();s.remaining=0;s.tick=G.limit;G.finish(s);
    add('R4','超时兜底','只测试终局判定，剩余步数置 0，离港 0',s.tick,['loss','航窗关闭'],[s.result,s.reason]);
    // 同一回放只在拦截前一步撤下一座标。对比该枚弹的实际归宿，不把静态射线评分当成必然伤害。
    const blockCase=keep=>{
      const r=start('miss');seek(r,672);
      if(!keep)r.s.marks=r.s.marks.filter(m=>m.id!=='M1');
      seek(r,732);const h=r.s.log.find(e=>e[1]==='hit'&&e[2]===26);
      return h?[h[0],h[3]]:null;
    };
    add('R2','掩体实战对照','失守回放到第 672 步，仅在对照组撤去 M1。保持后续输入，跟踪敌弹 #26',723,[[673,'M1'],[723,'B']],[blockCase(true),blockCase(false)]);
    const input={keys:24,held:true};s=G.create();G.step(s,[input.keys,880,360]);G.interrupt(s,input);
    const frozen=stable(s);G.step(s,[24,880,360]);
    add('R5','中断清键','移动开火时触发与失焦共用的中断，尝试再走 1 步',1,[0,false,true,true],[input.keys,input.held,s.paused,frozen===stable(s)]);
    s.paused=false;for(let i=0;i<60;i++)G.step(s,[input.keys,880,360]);
    add('R5','无按键恢复','恢复后不按键持续 60 步，只有最初一枚己方发射事件',s.tick,1,s.log.filter(r=>r[1]==='shot'&&r[3]==='P').length);
    s=G.create();
    add('R5','重开','恢复初态并核对三船起点、计时、弹量与电量',0,[0,100,0,0,0,5400,[[136,177],[76,360],[121,549]]],[s.tick,s.player.power,s.arrived,s.lost,s.shots.length,s.remaining,s.cargo.map(c=>[c.x,c.y])]);
    for(const k of Object.keys(TAPES)){
      const r30=run(k,30),r60=run(k,60),gold=TAPES[k];
      const divergence=r30.firstDifference||r60.firstDifference||delta(r30.actual,r60.actual);
      const expect=[gold.out.result,gold.out.tick,gold.hits.length,true];
      const actual=[r60.actual.out.result,r60.actual.out.tick,r60.actual.hits.length,!divergence];
      add('R2/R4','跨帧率 · '+gold.label,'同一输入按 30 / 60 逻辑绘制节奏全程重放，逐条比对命中编号、步号、状态与终局',gold.out.tick,expect,actual,divergence);
      replays[k]={input:gold.inputs,expected:{hits:gold.hits,events:gold.events,path:gold.path,out:gold.out},r30,r60};
    }
    return {title:D.title,edition:D.edition,engine:typeof THREE==='object'?THREE.REVISION:null,
      hz:D.hz,pass:cases.every(x=>x.pass),passed:cases.filter(x=>x.pass).length,total:cases.length,
      firstDifference:cases.find(x=>!x.pass)?.firstDifference??null,projectionErrorCSS:errors,
      cases,replays};
  }
  return {start,advance,seek,point,capture,delta,frame,run,rules,score,verify};
})();