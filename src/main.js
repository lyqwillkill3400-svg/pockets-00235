/* 交互与验收界面。所有数据均停留在本机。 */
const $=id=>document.getElementById(id);
const ui=document.querySelector('main'),sheet=$('sheet'),board=$('stage');
const art=(()=>{
  try{return makeDisplay($('ocean'),$('overlay'))}
  catch(err){
    $('issue').textContent=err.message+'\n\n请使用随包的 three@0.160.1 官方发行文件及 LICENSE。详见 README.md。';
    $('issue').hidden=false;
    for(const el of document.querySelectorAll('button'))el.disabled=true;
    return null;
  }
})();
if(art)boot();
function boot(){
  const G=Sea,D=G.D,clock={credit:0},ctrl={keys:0,held:false,x:D.player.x,y:0,client:null};
  const modeNames={intro:'航前准备',game:'护航中',replay:'回放'};
  let mode='intro',session=G.create(),replay=null,playing=false,labReport=null,last=0,lastCover=-1;
  let interruptions=[],inputTape=[],dirty=true;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const current=()=>mode==='replay'?replay.s:session;
  const isLive=()=>mode==='game'&&!session.result&&!session.paused&&!sheet.open;
  const maskNames=['W','A','S','D','左键','空格'];
  const keysText=k=>maskNames.filter((v,i)=>k&(1<<i)).join(' + ')||'松开';
  const trigger=(label,run,primary=false)=>{
    const b=document.createElement('button');b.textContent=label;b.type='button';if(primary)b.className='primary';
    b.onclick=run;return b;
  };
  const write=(id,txt)=>{const e=$(id);if(e.textContent!==String(txt))e.textContent=txt};
  const num=n=>String(n).padStart(2,'0');
  const time=steps=>num(Math.floor(steps/3600))+':'+num(Math.floor(steps/60)%60);
  function syncAim(x,y){
    ctrl.client=[x,y];const r=board.getBoundingClientRect();
    const [u,v]=art.fleet.unproject(x,y,r);
    ctrl.x=G.clamp(u,0,D.width);ctrl.y=G.clamp(v,0,D.height);
  }
  function resize(){
    art.fit();if(ctrl.client)syncAim(...ctrl.client);dirty=true;
  }
  const drop=()=>{
    ctrl.keys=0;ctrl.held=false;ctrl.taps=0;
    if(ctrl.pointer!==undefined&&board.hasPointerCapture(ctrl.pointer))board.releasePointerCapture(ctrl.pointer);
    ctrl.pointer=undefined;
  };
  function clockReset(){clock.credit=0;last=performance.now();dirty=true}
  function pause(reason='manual'){
    if(mode==='replay'){playing=false;clockReset();update();return}
    if(mode!=='game'||session.result||session.paused)return;
    const before=ctrl.keys|(ctrl.held?16:0);
    G.interrupt(session,ctrl);drop();
    interruptions.push({tick:session.tick,reason,before,after:ctrl.keys|(ctrl.held?16:0)});
    clockReset();update();
  }
  function resume(){
    if(mode!=='game'||session.result||sheet.open)return;
    drop();session.paused=false;clockReset();update();
  }
  function begin(){
    if(sheet.open)sheet.close();
    drop();Object.assign(ctrl,{x:D.player.x,y:0,client:null});
    mode='game';session=G.create();replay=null;playing=false;interruptions=[];inputTape=[];
    document.activeElement?.blur();clockReset();update();
  }
  function menu(){
    drop();mode='intro';replay=null;playing=false;session=G.create();inputTape=[];interruptions=[];clockReset();update();
  }
  function update(){
    const game=mode==='game',intro=mode==='intro',r=mode==='replay',s=current();
    ui.className=intro?'intro':r?'review':'';
    board.classList.toggle('live',isLive());
    $('welcome').hidden=!intro;$('readout').hidden=$('dash').hidden=intro;
    $('pause').hidden=!game||!!s.result;$('transport').hidden=!r;
    $('hold').hidden=!game||(!s.paused&&!s.result);
    write('pause',s.paused?'继续':'暂停');
    write('stateText',game&&s.result?'任务结束':game&&s.paused?'已暂停':modeNames[mode]);
    if(!$('hold').hidden){
      const done=!!s.result;
      write('holdType',done?'任务结算　 /　'+time(s.tick):'已冻结航道　 /　'+time(s.tick));
      write('holdTitle',done?(s.result==='win'?'船队已离港':s.reason):'航行暂停');
      write('holdDesc',done?
        '离港 '+s.arrived+' 艘　损失 '+s.lost+' 艘　击退 '+s.kills+' 名猎手\n'+
        (s.result==='win'?'护航艇剩余耐久 '+s.player.hp+'，成功守住航线。':'优先处理红色猎手，松开射击和供电回充。'):
        '计时、弹道和船队均已暂停。\n恢复后需重新按键，才会移动、开火或补盾。');
      $('holdActions').replaceChildren(...(done?[trigger('重新护航',begin,true)]:[trigger('继续护航',resume,true),trigger('重开',begin)]),
        trigger('本局评分',scoreSheet),trigger('主界面',menu));
    }
    if(r)write('play',playing?'暂停':s.result?'重播':'播放');
    resize();
  }
  function segments(id,max){
    $(id).replaceChildren(...Array.from({length:max},()=>document.createElement('i')));
  }
  segments('battery',20);segments('heart',8);
  for(let c of D.routes){
    const box=document.createElement('div');box.className='cargo';box.style.setProperty('--c',c.color);
    box.innerHTML='<div class="itemline"><b>'+c.id+'</b>'+c.name+'<small id="hp'+c.id+'"></small></div><div class="shields" id="sh'+c.id+'"><span></span><span></span><span></span><span></span></div>';
    $('ships').append(box);
  }
  function bars(id,n){const list=$(id).children;for(let i=0;i<list.length;i++)list[i].classList.toggle('on',i<n)}
  function status(s){
    const p=s.player,sec=Math.ceil(s.remaining/60);
    board.dataset.tick=s.tick;
    $('readout').className=p.y<90?(p.x<235?'left':p.x>1045?'right':'low'):'';
    write('time',num(Math.floor(sec/60))+':'+num(sec%60));write('goal',s.arrived+' / 2');
    write('fallen',s.lost?'　损失 '+s.lost:'');
    write('power',Math.floor(p.power));write('hp',p.hp+' / 8');
    write('powerHint',s.result||s.paused?'':s.inputs[0]&32?'供电优先':s.inputs[0]&16?'射击':p.power>=100?'已充满':s.tick-p.last>=24?'回充中':'蓄能');
    $('power').classList.toggle('warn',p.power<10);
    bars('battery',Math.floor(p.power/5));bars('heart',p.hp);
    for(const c of s.cargo){
      const k='hp'+c.id;
      write(k,c.mode==='safe'?'已离港':c.mode==='lost'?'沉没':'艇体 '+c.hp);
      $(k).className=c.mode==='safe'?'safe':c.hp<=2?'warn':'';
      bars('sh'+c.id,c.mode==='sea'?c.shield:0);
    }
    const neighbour=G.nearest(s),held=s.inputs[0];
    const msg=s.result?(s.result==='win'?'完成护航':s.reason):
      p.power<4?'电量不足 · 松开左键与空格':
      held&32&&p.power<10?'供电需要 10 电量':
      s.effects.some(e=>e.kind==='send')?'已为友艇补盾':
      neighbour?'空格 · 给 '+neighbour.id+' 补盾　−10 电量':
      held&32?'靠近缺盾货艇 · 范围 114':
      s.tick<145?'挡住猎手，护送至少两艘货艇到右侧出口':
      s.tick>4020&&!s.arrived&&s.cargo[0].mode==='sea'?'首船即将离港':'';
    write('banner',msg);
  }
  function eventText(r){
    if(!r)return '起始状态';
    const v={lead:'提前量',cover:'航标掩护',send:'补盾',end:'终局',hit:'命中',sink:'沉没',lock:'锁定',shot:'发射',spawn:'来袭',charge:'回充',safe:'离港'};
    return '第 '+r[0]+' 步 '+v[r[1]]+' '+r.slice(2,4).join(' › ');
  }
  function replayHud(){
    const s=replay.s,[k,x,y]=s.inputs;
    write('tick',s.tick+' / '+replay.tape.out.tick);
    $('seek').value=s.tick;$('back').disabled=!s.tick;$('step').disabled=$('next').disabled=!!s.result;
    const e=s.log.at(-1);
    write('transportNote',keysText(k)+'　瞄准 ('+Math.round(x)+', '+Math.round(y)+')　最近事件　'+eventText(e));
    write('play',playing?'暂停':s.result?'重播':'播放');
  }
  function openTape(k,tick=0){
    if(sheet.open)sheet.close();
    if(mode==='game'&&!session.result)pause();
    drop();mode='replay';replay=Lab.start(k);playing=false;
    $('seek').max=replay.tape.out.tick;write('tapeName',replay.tape.label);
    Lab.seek(replay,tick);clockReset();update();
  }
  function jump(t){
    playing=false;Lab.seek(replay,G.clamp(t,0,replay.tape.out.tick));clockReset();replayHud();
  }
  function tapePlay(){
    if(replay.s.result)jump(0);playing=!playing;clockReset();replayHud();
  }
  function leaveTape(){
    playing=false;replay=null;
    mode=session.paused||session.result?'game':'intro';clockReset();update();
  }
  $('seek').oninput=()=>jump(Number($('seek').value));
  $('back').onclick=()=>jump(replay.s.tick-1);$('step').onclick=()=>jump(replay.s.tick+1);
  $('play').onclick=tapePlay;$('leave').onclick=leaveTape;$('tapeScore').onclick=scoreSheet;
  $('next').onclick=()=>{
    let n=replay.s.log.length,t=replay.s.tick;
    do{Lab.advance(replay)}while(replay.s.log.length===n&&!replay.s.result&&replay.s.tick<t+300);
    jump(replay.s.tick);
  };
  function openSheet(title){
    if(!sheet.open){pause('panel');drop();sheet.showModal()}
    write('sheetTitle',title);$('contents').replaceChildren();sheet.scrollTop=0;
    dirty=true;
  }
  function actions(...buttons){
    const row=document.createElement('div');row.className='actions';row.append(...buttons);$('contents').append(row);
  }
  function add(tag,txt){
    const v=document.createElement(tag);v.textContent=txt;$('contents').append(v);return v;
  }
  function save(filename,obj){
    const data=typeof obj==='string'?obj:JSON.stringify(obj,null,2);
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json;charset=utf-8'}));
    a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
  }
  function starter(){
    save('first-light-start.json',{...D,initial:G.create(),format:{route:'[秒,x,y]',wave:'[秒,H 或 T,x,y,预定目标]',shape:'局部原点居中，+X 为艇首'}});
  }
  function table(head,rows){
    const t=document.createElement('table');
    for(const [i,row] of [head,...rows].entries()){
      const tr=document.createElement('tr');
      for(const v of row){const cell=document.createElement(i?'td':'th');cell.textContent=v;tr.append(cell)}
      t.append(tr);
    }
    $('contents').append(t);
  }
  function manual(){
    openSheet('任务指南');
    add('h3','逆向通航 · 90 秒航窗');
    add('p','驾驶带青色箭头的护航艇，护送 A、B、C 穿过交叉航道，进入右侧绿线。B 出发时缺两格护盾。至少两艘离港且你仍存活即胜。失去两艘、护航艇耐久归零或超时即败。');
    table(['操作','效果与代价'],[
      ['W A S D','移动。斜向不加速。鼠标控制艇首，移动和瞄准相互独立。'],
      ['左键','按住每 10 步发射一枚脉冲，耗 4 电量。瞄向目标运动方向的前方。'],
      ['空格','在虚线圈内为最近的缺盾艇补 2 格，耗 10 电量，最多 4 格。长按可连续供电，间隔 33 步。与开火同时按时只供电。'],
      ['松开两键','距上次实际耗电达到 24 步后，每秒恢复 24 电量。空电或无有效目标时，长按也不会回充。'],
      ['Esc / P','暂停或继续。失去焦点会清除按键，回到窗口后手动继续。暂停或结算后 R 重开。']
    ]);
    add('h3','识别水面信号');
    add('p','红色双叉艇追击当前船位，琥珀色三角艇抢占未来航线。闪线显示敌人的锁定方向，线亮后立即横移。黑黄航标能挡住双方弹药，护航艇无法穿过。边缘箭头提示即将出现的敌人。');
    add('p','货艇周围的四段光环表示护盾，字母旁的短条表示艇体耐久。弹药先破盾，再伤艇体。补盾不能修复艇体。友军弹药不会误伤。');
    add('h3','Agent 试玩路线');
    add('p','开局按 A 靠近 B，进圈后按空格。放开空格，向北侧红艇行进方向前方短点射。退到黑黄航标后观察一次拦截，再停火回充。中段跟随最弱货艇，末段留在出口附近，重点保住 A 和 B。');
    actions(trigger('查看评分',scoreSheet,true),trigger('导出起始素材',starter),trigger('校验 R1–R5',checks),trigger('选择回放',tapes));
  }
  function scoreSheet(){
    openSheet('Agent 试玩 · 五项评分');
    const s=current(),scores=Lab.score(s);
    add('p',(mode==='intro'?'尚未开局':mode==='replay'?'回放 · '+replay.tape.label:'手动护航')+'　'+s.tick+' 步　得分 '+scores.reduce((n,o)=>n+o.score,0)+' / 5。只计本次实际出现的事件，每项最多 1 分。');
    table(['编号','达标条件','得分','证据'],scores.map(o=>[o.id+' '+o.title,o.rule,o.score,o.at?'第 '+o.at+' 步':'未触发']));
    add('p','R5 单独核对失焦、暂停和重开，不额外计分。R2 计静态射线被挡，目标随后仍可能移动。校验页另提供撤掉航标的实战对照。');
    if(mode==='replay')add('p','回放记录含截至当前步的命中与关键事件对照。要对比两种完整绘制节奏，请点校验并导出校验 JSON。');
    actions(trigger('导出本局记录',()=>{
      const records=mode==='replay'?replay.tape.inputs.filter(r=>r[0]<=s.tick):(mode==='game'?inputTape:[]);
      let comparison=null;
      if(mode==='replay'){
        const cut=a=>a.filter(row=>row[0]<=s.tick);
        const expected={hits:cut(replay.tape.hits),events:cut(replay.tape.events),path:[],out:s.result?replay.tape.out:null};
        const actual=Lab.capture(s,[]);if(!s.result)actual.out=null;
        comparison={through:s.tick,expected,actual,firstDifference:Lab.delta(expected,actual)};
      }
      save('first-light-play.json',{source:mode==='replay'?replay.key:mode,controls:D.controls,inputs:records,summary:G.summary(s),scores,events:s.log,interruptions:mode==='game'?interruptions:[],comparison});
    },true),trigger('操作指南',manual),trigger('校验',checks));
  }
  function tapeButtons(){
    actions(trigger('通关 · 晨光归港',()=>openTape('rescue'),true),trigger('失守 · 防线失守',()=>openTape('miss')));
  }
  function tapes(){
    openSheet('选择回放');
    add('p','两段预录键鼠输入都从同一初态开始。打开后按 +1 或方向键逐步检查，也可拖动滑块。每次模拟步长为 1/60 秒。退出回放后可继续原局。');
    tapeButtons();
    add('h3','定位实战证据');
    actions(...[['rescue',25,'近距补盾'],['rescue',113,'松键回充'],['rescue',960,'提前命中'],['miss',673,'航标挡弹'],['rescue',4620,'两船离港']].map(([k,t,name])=>trigger(name+' · '+t,()=>openTape(k,t))));
    if(mode!=='intro')actions(trigger('当前画面评分',scoreSheet));
  }
  function checks(){
    openSheet('可执行校验 · R1–R5');
    const r=board.getBoundingClientRect();
    labReport=Lab.verify({unproject:art.fleet.unproject,project:art.fleet.project,rect:{left:r.left,top:r.top,width:r.width,height:r.height}});
    labReport.viewport={width:r.width,height:r.height,devicePixelRatio:window.devicePixelRatio};
    const a=labReport;
    add('h3',(a.pass?'全部通过':'发现偏差')+'　'+a.passed+' / '+a.total+'　·　Three.js r'+a.engine+'　WebGL2');
    add('p','30 / 60 逻辑绘制节奏各走完两局，比较每次命中、每秒状态与结局。回放基线来自预录输入。边界校验使用独立测试局，不会改动实战。');
    actions(trigger('导出校验 JSON',()=>save('first-light-verification.json',a),true),trigger('起始素材 JSON',starter),trigger('本局评分',scoreSheet));
    tapeButtons();
    for(const [id,title] of [['R1','指向与移动'],['R2','扫掠、遮挡与回放'],['R3','电量与补盾'],['R4','胜负与冻结'],['R5','失焦与重开']]){
      const group=a.cases.filter(o=>o.id.split('/').includes(id));
      const d=add('details',''),h=document.createElement('summary');
      h.textContent=(group.every(o=>o.pass)?'通过　':'失败　')+id+'　'+title+'　('+group.length+' 项)';
      d.append(h);d.open=!group.every(o=>o.pass);
      const pre=document.createElement('pre');
      pre.textContent=group.map(o=>(o.pass?'✓ ':'× ')+o.name+' · 第 '+o.tick+' 步\n'+o.input+'\n预期 '+JSON.stringify(o.expect)+'　实际 '+JSON.stringify(o.actual)+'\n首个偏差 '+(o.pass?'无':JSON.stringify(o.firstDifference))).join('\n\n');
      d.append(pre);
    }
    add('p','R2/R4 的两段回放同时核对拦截与胜负，总数按唯一用例计。屏幕反投影最大误差 '+Math.max(...a.projectionErrorCSS)+' CSS px。');
  }
  $('start').onclick=begin;$('manual').onclick=manual;$('tapes').onclick=tapes;$('checks').onclick=checks;
  $('pause').onclick=()=>session.paused?resume():pause();$('close').onclick=()=>sheet.close();
  sheet.addEventListener('close',()=>{clockReset();update()});
  board.addEventListener('pointermove',e=>{if(isLive())syncAim(e.clientX,e.clientY)});
  board.addEventListener('pointerdown',e=>{
    if(!isLive()||e.button!==0)return;
    e.preventDefault();document.activeElement?.blur();syncAim(e.clientX,e.clientY);
    ctrl.pointer=e.pointerId;board.setPointerCapture(e.pointerId);ctrl.held=true;ctrl.taps|=16;
  });
  function release(e){
    if(e.pointerId===ctrl.pointer){if(e.type==='pointercancel')ctrl.taps&=~16;ctrl.held=false;ctrl.pointer=undefined}
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,release);
  const binding={KeyW:1,KeyA:2,KeyS:4,KeyD:8,Space:32};
  window.addEventListener('keydown',e=>{
    if(sheet.open||e.ctrlKey||e.metaKey||e.altKey)return;
    const k=e.code;
    if(mode==='intro'&&k==='Enter'&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();begin();return}
    if(mode==='replay'){
      if(k==='Escape'){leaveTape();return}
      if(['Space','ArrowLeft','ArrowRight'].includes(k)){
        e.preventDefault();if(k==='Space'){if(!e.repeat)tapePlay()}else jump(replay.s.tick+(k==='ArrowLeft'?-1:1));
      }
      return;
    }
    if(mode!=='game')return;
    if(k==='Escape'||k==='KeyP'){
      e.preventDefault();if(!e.repeat&&!session.result)session.paused?resume():pause();return;
    }
    if((session.result||session.paused)&&k==='KeyR'&&!e.repeat){begin();return}
    if(isLive()&&binding[k]){e.preventDefault();if(!e.repeat){ctrl.keys|=binding[k];if(k==='Space')ctrl.taps|=32}}
  });
  window.addEventListener('keyup',e=>{if(binding[e.code])ctrl.keys&=~binding[e.code]});
  window.addEventListener('blur',()=>pause('blur'));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('hidden');else clockReset()});
  window.addEventListener('resize',resize);
  new ResizeObserver(resize).observe(board);
  $('ocean').addEventListener('webglcontextlost',e=>{
    e.preventDefault();pause();$('issue').hidden=false;write('issue','图形设备暂时不可用，航行已暂停。');
  });
  $('ocean').addEventListener('webglcontextrestored',()=>{$('issue').hidden=true;resize()});
  function increment(){
    if(mode==='replay'){
      if(!playing)return false;
      Lab.advance(replay);if(replay.s.result)playing=false;return playing;
    }
    // 极短点按也占一个输入步；暂停时清空未消费的点按，不会补发。
    const a=[ctrl.keys|ctrl.taps|(ctrl.held?16:0),ctrl.x,ctrl.y];
    ctrl.taps=0;
    if(!inputTape.length||a.some((q,i)=>inputTape.at(-1)[i+1]!==q))inputTape.push([session.tick+1,...a]);
    G.step(session,a);
    if(session.result){drop();update();return false}
    return true;
  }
  function draw(ts){
    const elapsed=last?G.clamp((ts-last)/1000,0,.25):0;last=ts;
    if(mode==='intro'){
      if(dirty||(!sheet.open&&!motion.matches&&ts-lastCover>41)){
        art.cover(motion.matches?1:ts/1000);lastCover=ts;dirty=false;
      }
    }else{
      if(isLive()||mode==='replay'&&playing){
        Lab.frame(clock,elapsed,increment);dirty=true;
      }
      if(dirty){
        const s=current();art.draw(s);status(s);if(mode==='replay')replayHud();dirty=false;
      }
    }
    requestAnimationFrame(draw);
  }
  update();requestAnimationFrame(draw);
}