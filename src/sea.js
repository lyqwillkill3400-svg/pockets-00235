/* 以确定性画笔生成海面纹理与沿岸地形；运行时无外部贴图。 */
function makeWater(cover){
  const sheet=document.createElement('canvas');
  sheet.width=1920;sheet.height=1080;
  const g=sheet.getContext('2d');g.scale(1.5,1.5);
  let seed=71509;
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const rand=(a,b)=>a+(b-a)*rnd();
  function line(x,y,u,v,c,w=1){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  function halo(x,y,r,c){
    const t=g.createRadialGradient(x,y,0,x,y,r);t.addColorStop(0,c);t.addColorStop(1,'transparent');
    g.fillStyle=t;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function poly(points,c){
    g.fillStyle=c;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();
  }
  const base=g.createLinearGradient(125,730,1030,-65);
  for(const [n,c] of [[0,'#0a263b'],[.3,'#0b4054'],[.58,'#0f5062'],[.8,'#106073'],[1,cover?'#2b878c':'#1a6170']])base.addColorStop(n,c);
  g.fillStyle=base;g.fillRect(0,0,1280,720);
  halo(780,578,526,'#012239c9');halo(210,347,430,'#025c724d');
  halo(860,96,360,cover?'#2ba194a8':'#2185856b');halo(1262,568,308,'#11847259');
  const glow=g.createLinearGradient(680,0,1380,600);
  glow.addColorStop(0,'#73c4c000');glow.addColorStop(.35,cover?'#83e0c560':'#8ae9de18');glow.addColorStop(1,'#62cabb00');
  g.fillStyle=glow;g.fillRect(0,0,1280,720);
  // 连续的微小色块比一张平面渐变更能表现俯视浪面。
  for(let i=0;i<4900;i++){
    const x=rand(-90,1330),y=rand(-24,744),w=rand(4,115),h=w*rand(.06,.28);
    const z=Math.sin(x*.018+y*.026)*.14-.12;
    poly([[x-w*.55,y-w*z*.55],[x-w*.08,y-h*.7],[x+w*.48,y+w*z*.48],[x+w*.04,y+h*.35]],rnd()>.48?'#69f4d709':'#00182610');
  }
  g.lineCap='round';
  for(let i=0;i<17800;i++){
    const x=rand(-12,1292),y=rand(-13,733),w=rand(1,22),v=Math.sin(x*.022+y*.042)*1.1;
    const k=Math.exp(-Math.pow((x-1165+y*.72+v*32)/(80+y*.13),2))*(1.1-y/800);
    const warm=rnd()<k*(cover?.83:.26);
    g.globalAlpha=warm?rand(.13,.65):rand(.035,.14);
    line(x,y,x+w,y-w*.11+v,warm?(rnd()>.5?'#ffe299':'#d9fff0'):rnd()>.45?'#68d9d8':'#001623',warm?rand(.75,2.25):rand(.5,1.35));
  }
  g.globalAlpha=1;
  function rock(x,y,r){
    const verts=Array.from({length:8},(_,i)=>{
      const a=i*.785+rand(-.13,.13);return [x+r*rand(.65,1.34)*Math.cos(a),y+r*rand(.68,1.14)*Math.sin(a)]
    });
    poly(verts.map(([a,b])=>[x+(a-x)*1.14-4,y+(b-y)*1.15+6]),'#05152290');
    poly(verts,'#112a35');
    for(let i=0;i<8;i++)poly([verts[i],verts[(i+1)%8],[x+r*.14,y-r*.21]],['#193743','#132d37','#0f2635','#153341','#27464e','#37575b','#536a64','#2a4d53'][i]);
    poly(verts.map(([a,b])=>[x+(a-x)*.53,y+(b-y)*.53-r*.19]),'#294951');
    if(r>18)for(let i=0;i<7;i++){
      const u=rand(-.38,.38)*r+x,b=rand(-.47,.16)*r+y;
      poly([[u-2,b+4],[u-5,b-4],[u+2,b-6],[u+5,b+2]],rnd()>.4?'#25575a':'#38655f');
    }
  }
  function shoal(x,y,l,scale){
    g.save();g.translate(x,y);g.scale(scale,scale);
    halo(0,0,l*1.35,'#079c89c0');
    for(let i=0;i<160;i++){
      const a=rand(0,6.283),d=rand(.83,1.37)*l,b=Math.cos(a)*d,h=Math.sin(a)*d*.57;
      line(b,h,b-Math.sin(a)*13,h+Math.cos(a)*8,rnd()>.5?'#9df9e792':'#25bda778',rnd()*1.6);
    }
    for(let i=0;i<42;i++){
      const a=rand(0,6.283),d=rand(.45,1.09)*l;rock(Math.cos(a)*d,Math.sin(a)*d*.54,rand(4,13));
    }
    for(let i=0;i<10;i++)rock((i/5-.92)*l,rand(-.18,.18)*l,rand(.21,.48)*l);
    g.restore();
  }
  if(cover){
    shoal(703,-21,122,1.19);shoal(1193,723,154,1.2);shoal(1332,450,100,1.1);shoal(170,58,212,.76);shoal(476,728,128,.9);
  }else{
    shoal(165,-28,89,.9);shoal(736,-36,114,.81);shoal(916,757,121,.9);shoal(277,750,87,.92);shoal(1303,26,69,.93);shoal(3,732,79,1);
    // 出口隔离墩与泊位。装饰全部在通航带外。
    for(let [x,y,s] of [[1216,92,1],[1216,601,1],[-2,77,1],[-6,630,1]]){
      g.save();g.translate(x,y);g.scale(s,s);
      g.fillStyle='#0317278c';g.fillRect(-4,2,90,25);g.fillStyle='#436372';g.fillRect(0,0,84,20);
      for(let k=0;k<7;k++){
        g.fillStyle=k%2?'#274754':'#2a4f59';g.fillRect(k*12,2,11,17);
        g.fillStyle='#ffd588';g.fillRect(k*12+1,1,5,2);
      }
      halo(5,10,27,'#ffef9350');g.fillStyle='#ffda88';g.fillRect(3,7,5,6);g.restore();
    }
    g.lineWidth=.7;
    for(let i=64;i<1280;i+=64)line(i,0,i,720,'#a8ffff0b',.8);
    for(let i=40;i<720;i+=64)line(0,i,1280,i,'#a8ffff0b',.8);
    for(let i=64;i<1280;i+=128)for(let j=40;j<720;j+=128){
      line(i-3,j,i+3,j,'#d3fafa27',.8);line(i,j-3,i,j+3,'#d3fafa27',.8);
    }
    for(let m of HARBOR.marks){halo(m.x,m.y,m.r*1.9,'#022032bc')}
    const channel=g.createLinearGradient(1160,0,1280,0);
    channel.addColorStop(0,'#30fdcb00');channel.addColorStop(.3,'#52efbd19');channel.addColorStop(1,'#27c4bd52');
    g.fillStyle=channel;g.fillRect(1160,113,120,481);
  }
  return sheet;
}
function buildFleet(canvas){
  const T=window.THREE;
  if(!T || T.REVISION!=='160')throw Error('缺少 Three.js r160。请完整解压，确认 index.html 与 three.min.js 同级。');
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('此浏览器没有可用的 WebGL2 上下文。请检查硬件加速，换用支持 WebGL2 的桌面 Chrome 或 Edge。');
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:true});
  renderer.outputColorSpace=T.SRGBColorSpace;
  const W=1280,H=720,scene=new T.Scene();
  const camera=new T.OrthographicCamera(0,W,H,0,.1,1000);
  camera.position.z=500;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  const water=[false,true].map(c=>{
    const tx=new T.CanvasTexture(makeWater(c));tx.colorSpace=T.SRGBColorSpace;
    tx.minFilter=T.LinearFilter;tx.generateMipmaps=false;return tx;
  });
  const sea=new T.Mesh(new T.PlaneGeometry(W,H),new T.MeshBasicMaterial({map:water[0]}));
  sea.position.set(W/2,H/2,-8);scene.add(sea);
  const meshes=new Map(),objects=new Map();
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const flash=new T.MeshBasicMaterial({color:0xffffdd,side:T.DoubleSide});
  const darkness=new T.MeshBasicMaterial({color:0x072233,side:T.DoubleSide});
  function vessel(id,type,x,y,angle,scale=1,blink=false,z=0){
    if(!meshes.has(type))meshes.set(type,fleetGeometry(T,type));
    if(!objects.has(id)){
      const a=new T.Mesh(meshes.get(type),material),shadow=new T.Mesh(meshes.get(type),darkness);
      objects.set(id,{a,shadow});scene.add(a,shadow);
    }
    const {a,shadow}=objects.get(id);
    shadow.visible=a.visible=true;
    a.position.set(x,H-y,z);a.rotation.z=shadow.rotation.z=-angle;
    a.scale.set(scale,scale,Math.min(2,scale));a.material=blink?flash:material;
    shadow.position.set(x-2*scale,H-y-2.7*scale,-6);shadow.scale.set(scale*1.01,scale*1.01,.03);
  }
  function show(items,cover=false){
    sea.material.map=water[Number(cover)];
    for(const o of objects.values())o.a.visible=o.shadow.visible=false;
    for(let i of items)vessel(...i);
    renderer.render(scene,camera);
  }
  function unproject(x,y,rect){
    const v=new T.Vector3(((x-rect.left)/rect.width)*2-1,1-((y-rect.top)/rect.height)*2,0).unproject(camera);
    return [v.x,H-v.y];
  }
  function project(x,y,rect){
    const v=new T.Vector3(x,H-y,0).project(camera);
    return [rect.left+(v.x+1)*rect.width/2,rect.top+(1-v.y)*rect.height/2];
  }
  function resize(w,h){renderer.setSize(w,h,false);camera.updateProjectionMatrix()}
  return {show,unproject,project,resize,renderer,camera,meshes};
}