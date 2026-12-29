/* 显示层只读取模拟，不决定碰撞、资源或胜负。 */
function makeDisplay(canvas,hud){
  const fleet=buildFleet(canvas),g=hud.getContext('2d'),D=HARBOR,F=Sea.F;
  const mint='#86ffdd',green='#72f7d0',cream='#ffde9a',berry='#ff726c',warning='#ffb552',white='#efffff';
  const tau=2*Math.PI,rand=i=>Math.abs(Math.sin(i*34.87)*4268.795)%1;
  function fit(forceWidth){
    const rect=hud.getBoundingClientRect(),density=Math.min(window.devicePixelRatio||1,2);
    const w=forceWidth||Math.min(2400,Math.round(rect.width*density)),h=Math.round(w*9/16);
    if(!w||!h)return;
    if(hud.width!==w||hud.height!==h){hud.width=w;hud.height=h}
    if(canvas.width!==w||canvas.height!==h)fleet.resize(w,h);
  }
  function line(x,y,u,v,color,w=1){
    g.beginPath();g.strokeStyle=color;g.lineWidth=w;g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  function ring(x,y,r,c,w=1,a=0,b=tau){
    g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  function circle(x,y,r,c){
    g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill();
  }
  function light(x,y,r,c){
    const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,c);grad.addColorStop(1,'transparent');
    g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function text(t,x,y,c=white,size=14,align='center'){
    g.textAlign=align;g.textBaseline='middle';
    g.font='bold '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';g.fillStyle=c;g.fillText(t,x,y);
  }
  function pill(x,y,w,h,color='#071c2beb'){
    g.fillStyle=color;g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,5);g.fill();
  }
  function point(x,y,angle,size,color,outline=true){
    g.save();g.translate(x,y);g.rotate(angle);g.fillStyle=color;g.beginPath();
    g.moveTo(size,0);g.lineTo(-size*.66,size*.74);g.lineTo(-size*.28,0);g.lineTo(-size*.66,-size*.74);g.closePath();
    if(outline){g.strokeStyle='#072134';g.lineWidth=2.7;g.stroke()}g.fill();g.restore();
  }
  function shimmer(t,large){
    g.save();
    for(let i=0;i<(large?134:60);i++){
      const phase=rand(i+52)*tau+t*2.1,y=rand(i+51)*705+7;
      const x=1050+rand(i+3)*225-.8*y+Math.cos(phase)*7;
      const strength=Math.max(0,Math.sin(phase))**4;
      if(strength<.04)continue;
      g.globalAlpha=strength*(large?.9:.48)*(1-y/880);
      const w=rand(i+6)*8+2;
      line(x-w,y,x+w,y-w*.1,'#fffdd0',1.3);
      if(i%4===0){line(x,y-w*.5,x,y+w*.5,white,1.1);light(x,y,w*1.8,'#fffdbc8a')}
    }
    g.restore();
  }
  function foam(x,y,a,k,t,run,hero,c){
    if(run<=0)return;
    g.save();g.translate(x,y);g.rotate(a);g.scale(k,k);
    const len=(hero?69:49)*run;
    for(const d of [-1,1]){
      for(let j=0;j<(hero?160:12);j++){
        const u=(rand(j+19)+t*(.46+rand(j)*.26))%1;
        const xx=-13-u*len,yy=d*(8+u*(6+rand(j+288)*(hero?13:9))+Math.sin(t*6+rand(j*8)*7)*1.6);
        g.globalAlpha=(1-u)*(.2+rand(j+4)*.7);
        line(xx,yy,xx-u*4-1,yy+d*u*.56,white,.15+rand(j+8)*.43);
      }
      g.globalAlpha=.85;
      const cx=-18,cy=d*9.7;
      const grad=g.createLinearGradient(cx,0,cx-17,0);grad.addColorStop(0,c);grad.addColorStop(1,'transparent');
      line(cx,cy,cx-22,cy+d*1.3,grad,2.5);
      light(cx-2,cy,6,c);
    }
    g.restore();
  }
  function clear(){
    g.setTransform(hud.width/1280,0,0,hud.height/720,0,0);g.clearRect(0,0,1280,720);
    g.lineCap='round';g.lineJoin='round';g.globalAlpha=1;
  }
  function cover(t){
    const f=Math.sin(t*.65),z=Math.sin(t*.95),v=Math.cos(t*.74);
    const list=[
      ['c1','cargoA',734+f*6,147+v*5,-.41,2.32],
      ['c2','cargoB',574+f*7,555+z*3,-.4,2.62],
      ['c3','cargoC',1027+v*4,540+f*5,-.39,2.92],
      ['ce1','hunt',1140+f*11,170+v*23,2.65,2.25],
      ['ce2','trap',1213+v*7,375+f*21,3.04,1.65],
      ['hero','player',848+z*7,343+f*6,-.44+f*.017,6.6]
    ];
    fleet.show(list,true);clear();shimmer(t,true);
    for(let [id,type,x,y,a,k] of list){
      const bad=type==='hunt'||type==='trap';
      if(!bad)foam(x,y,a,k,t,1,true,id==='hero'?mint:cream);
      if(bad){
        light(x,y,48,'#ff4c3850');
        for(let j=0;j<4;j++)ring(x,y,k*24,'#ff8a6faa',1.6,j*Math.PI/2+.4,j*Math.PI/2+.95);
      }
    }
    const [, ,x,y,a]=list.at(-1);
    g.save();g.translate(x,y);g.rotate(a);g.globalCompositeOperation='lighter';
    for(let d of [-1,1]){
      light(-129,71*d,50,'#00ffc57a');light(-120,70*d,19,'#08ffd88a');
      light(67,d*34,17,'#ffae437c');
    }
    for(let j=0;j<2;j++){
      const u=((t*.44+j*.5)%1),b=176+u*121;
      g.globalAlpha=Math.sin(Math.PI*u);
      line(b-27,-6,b+16,-6,'#22ffd773',7);line(b-26,-6,b+14,-6,'#eafff8',2.6);light(b+7,-6,18,'#15efbca1');
    }
    g.restore();
    for(let i=0;i<12;i++)ring(x,y,218,'#9dffdf67',1.5,i*tau/12+.02,i*tau/12+.075);
    for(let k=0;k<4;k++)ring(x,y,232,'#a1ffea63',1,k*Math.PI/2+.3,k*Math.PI/2+.65);
  }
  function navigation(s,t){
    g.save();
    for(const [i,c] of s.cargo.entries()){
      if(c.mode!=='sea')continue;
      g.beginPath();g.moveTo(c.x,c.y);
      for(let [z,x,y] of D.routes[i].path)if(z>t)g.lineTo(x,y);
      g.setLineDash([5,9]);g.lineDashOffset=-t*7;
      g.strokeStyle=D.routes[i].color+'6c';g.lineWidth=1.6;g.stroke();g.setLineDash([]);
      const [,x,y]=D.routes[i].path.at(-1);
      circle(x,y,4,D.routes[i].color);ring(x,y,8,D.routes[i].color+'bc',1.5);
      point(x+20,y,0,5,D.routes[i].color);
    }
    g.setLineDash([7,6]);line(1190,114,1190,594,'#99ffddaf',2);g.setLineDash([]);
    for(let y of [116,591]){
      light(1190,y,23,'#65ffd970');circle(1190,y,3.2,mint);
    }
    g.translate(1248,365);g.rotate(Math.PI/2);text('出 港  →',0,0,'#b7f5df',14);g.restore();
    for(let m of s.marks){
      const f=Math.sin(t*3+m.y);
      light(m.x,m.y,m.r*(.84+f*.21),'#ffbd4c78');circle(m.x,m.y,m.r*.11,'#fff4cc');
      ring(m.x,m.y,m.r+4,'#ffd78154',1.1);ring(m.x,m.y,m.r+5,'#ffeab289',1,t,t+1.3);
    }
    // 画出 2 秒内从边缘进入的威胁，出场点另有圈形标记。
    for(let i=s.wave;i<D.waves.length;i++){
      const [at,k,x,y]=D.waves[i],color=k==='H'?berry:warning;
      if(at-t>2)break;
      const dx=x-640,dy=y-360,v=Math.min(614/Math.abs(dx),329/Math.abs(dy));
      point(640+v*dx,360+v*dy,Math.atan2(-dy,-dx),10,color);
      ring(x,y,10+(at-t)*12,color+'a5',1.8);text('!',x,y,color,17);
    }
  }
  function draw(s){
    const t=s.tick/F,p=s.player,angle=Math.atan2(p.dirY,p.dirX);
    const items=s.marks.map(m=>[m.id,'mark',m.x,m.y,0,m.r/30]);
    for(let c of s.cargo)if(c.mode==='sea')items.push([c.id,'cargo'+c.id,c.x,c.y,Math.atan2(c.vy,c.vx),1.13,c.flash>4,12]);
    for(let e of s.enemies)items.push([e.id,e.kind,e.x,e.y,Math.atan2(e.ay,e.ax),1.14,e.flash>4,25]);
    if(p.hp>0)items.push(['P','player',p.x,p.y,angle,1.34,p.flash>4,39]);
    fleet.show(items,false);clear();
    const dawn=Sea.clamp((t-12)/65,0,1);
    const grade=g.createLinearGradient(650,680,1100,-80);
    grade.addColorStop(0,'#26488700');
    grade.addColorStop(1,'rgba(255,208,97,'+(.21*dawn)+')');
    g.fillStyle=grade;g.fillRect(0,0,1280,720);
    shimmer(t,false);navigation(s,t);
    const near=Sea.nearest(s);
    if(p.hp>0){
      g.setLineDash([3,9]);ring(p.x,p.y,D.power.range,near?'#96ffc388':'#a1d7ea2b',1.35);g.setLineDash([]);
      foam(p.x,p.y,Math.atan2(p.vy,p.vx),1.28,t,Math.min(1,Math.hypot(p.vx,p.vy)/200),false,mint);
      const [ux,uy]=[p.dirX,p.dirY];
      point(p.x+ux*40,p.y+uy*40,angle,7.5,mint);
      for(let i=0;i<4;i++)ring(p.x,p.y,30,mint,2,angle+i*tau/4+.43,angle+i*tau/4+1.14);
      const [k,tx,ty]=s.inputs;
      if(Math.hypot(tx-p.x,ty-p.y)>55){
        const length=Math.max(45,Math.min(145,Math.hypot(tx-p.x,ty-p.y)-15));
        const col=p.power>=4?'#c8fff8a6':'#ffbe819e';
        g.setLineDash([3,6]);line(p.x+ux*50,p.y+uy*50,p.x+ux*length,p.y+uy*length,col,1.3);g.setLineDash([]);
      }
    }
    for(let e of s.enemies){
      const shade=e.kind==='hunt'?berry:warning;
      if(e.wind){
        const v=D.hostile[e.kind],x=e.x+e.ax*20,y=e.y+e.ay*20,d=v.v*D.hostile.shell.lifetime/F;
        g.setLineDash([7,6]);line(x,y,e.x+e.ax*d,e.y+e.ay*d,shade+'cc',1.8);g.setLineDash([]);
        ring(e.x,e.y,23,shade,2.5,-Math.PI/2,-Math.PI/2+tau*(1-e.wind/v.warn));
        light(x,y,14,shade+'b0');
      }
      for(let j=0;j<D.hostile[e.kind].hp;j++){
        const x=e.x-(D.hostile[e.kind].hp-1)*5+j*10;
        line(x-3.6,e.y-26,x+3.6,e.y-26,'#0b1b2c',6);
        line(x-3,e.y-26,x+3,e.y-26,j<e.hp?shade:'#603d42',3.4);
      }
    }
    for(let [i,c] of s.cargo.entries())if(c.mode==='sea'){
      const color=D.routes[i].color;
      foam(c.x,c.y,Math.atan2(c.vy,c.vx),1.04,t,.57,false,'#e0feff9a');
      ring(c.x,c.y,30,'#032c4099',5);
      for(let j=0;j<4;j++)ring(c.x,c.y,30,j<c.shield?color:'#80a6b963',j<c.shield?2.75:1.8,j*Math.PI/2+.07,(j+1)*Math.PI/2-.07);
      if(c===near){
        line(p.x,p.y,c.x,c.y,'#82ffc971',2.3);
        ring(c.x,c.y,35,'#9affdebd',1.5,t*2,t*2+4.5);
      }
      const labelY=c.y+(p.y<c.y&&Sea.dist(c,p)<86?47:-46);
      pill(c.x,labelY,60,20);
      text(c.id,c.x-18,labelY,color,14);
      for(let j=0;j<5;j++)line(c.x-5+j*6,labelY-3,c.x-5+j*6,labelY+3,j<c.hp?(c.hp<=2?berry:white):'#466479',3.8);
    }
    for(let q of s.shots){
      const a=q.friendly?mint:berry,b=q.friendly?white:'#ffe9a3';
      const [dx,dy]=Sea.unit(q.dx,q.dy),k=q.friendly?22:13;
      light(q.x,q.y,15,a+'70');line(q.x,q.y,q.x-dx*k,q.y-dy*k,a+'aa',q.friendly?5:6);
      line(q.x,q.y,q.x-dx*k*.68,q.y-dy*k*.68,b,2.7);circle(q.x,q.y,q.friendly?3:4,b);
    }
    for(let e of s.effects){
      const u=(s.tick-e.born)/e.duration,x=e.x,y=e.y;
      g.save();g.globalAlpha=(1-u);
      if(e.kind==='send'){
        line(e.detail.x,e.detail.y,x,y,'#84fdda',6*(1-u));ring(x,y,31+u*26,mint,3);
        text('补盾 +',x,y-56-u*13,mint,16);
      }else if(e.kind==='safe'){ring(x,y,30+u*60,mint,3);text('离港',x,y-38-u*12,mint,19)}
      else if(e.kind==='entry')ring(x,y,24+u*37,e.detail==='hunt'?berry:warning,2);
      else if(e.kind==='spark')light(x,y,14,e.detail?mint:berry);
      else{
        const big=e.kind==='sink',col=e.kind==='block'?cream:e.detail?'#ff996c':'#ffe7a3';
        const radius=big?52:23;
        light(x,y,radius,col+'c2');ring(x,y,6+u*radius,col,2);
        for(let k=0;k<(big?18:7);k++){
          const a=k*2.4,d=radius*(.21+u)*(.57+rand(k)*.72);
          line(x+Math.cos(a)*d,y+Math.sin(a)*d,x+Math.cos(a)*(d+5),y+Math.sin(a)*(d+5),k%2?white:col,2.1);
        }
      }
      g.restore();
    }
    if(s.tick&&!s.result){
      const [,x,y]=s.inputs,c=p.power>=4?white:cream;
      for(let j=0;j<4;j++)ring(x,y,11,c,1.8,j*tau/4+.25,(j+1)*tau/4-.25);
      circle(x,y,1.9,c);ring(x,y,12,'#0b273877',.8);
    }
    if(p.flash>0){g.strokeStyle='rgba(255,99,68,'+(p.flash*.073)+')';g.lineWidth=26;g.strokeRect(0,0,1280,720)}
  }
  return {fit,cover,draw,fleet};
}