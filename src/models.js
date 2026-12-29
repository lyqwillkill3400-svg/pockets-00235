/* 原创低多边形艇体。局部 +X 为艇首；每型将甲板、舷板与机件合成同一份几何体。 */
function fleetGeometry(T,kind){
  const verts=[],colors=[],hulls=HARBOR.shapes;
  const deep='#0d2232',rail='#234050',teal='#1abeae',lit='#b5fff0',ivory='#f6f6e8',gray='#97bdc7',ice='#c8ebf0',glass='#136080';
  const hot='#ff5746',gold='#ffba4b',ink='#281831',red='#ab293f';
  const color=(v,k)=>new T.Color(v).multiplyScalar(k);
  function face(points,c){
    for(let v of points){verts.push(v[0],-v[1],v[2]);colors.push(c.r,c.g,c.b)}
  }
  function plate(poly,z,h,tint,side=deep,bevel=.92){
    const center=[0,0];
    for(const p of poly){center[0]+=p[0]/poly.length;center[1]+=p[1]/poly.length}
    const lid=poly.map(([x,y])=>[center[0]+(x-center[0])*bevel,center[1]+(y-center[1])*bevel,z+h]);
    const low=poly.map(([x,y])=>[x,y,z]);
    for(const [i,a] of poly.entries()){
      const j=(i+1)%poly.length;
      const col=color(side,.88+.31*Math.sin(i*2.8+.7));
      face([low[i],low[j],lid[i],low[j],lid[j],lid[i]],col);
    }
    const tris=T.ShapeUtils.triangulateShape(poly.map(p=>new T.Vector2(...p)),[]);
    const col=color(tint,1);
    for(const ids of tris)face(ids.map(i=>lid[i]),col);
  }
  function box(x,y,l,w,z,h,tint,side=deep,k=.91){
    plate([[x-l/2,y-w/2],[x+l/2,y-w/2],[x+l/2,y+w/2],[x-l/2,y+w/2]],z,h,tint,side,k);
  }
  function drum(x,y,r,z,h,c,side=deep,n=12,k=.86){
    plate(Array.from({length:n},(_,i)=>[x+r*Math.cos(2*Math.PI*i/n),y+r*Math.sin(2*Math.PI*i/n)]),z,h,c,side,k);
  }
  const mirror=(list,d)=>list.map(([x,y])=>[x,y*d]);
  if(kind==='player'){
    plate(hulls.player,1,2,gray,deep,.88);
    plate([[24,0],[4,7],[-11,8],[-15,0],[-11,-8],[4,-7]],3,1.6,ivory,rail,.9);
    plate([[22,0],[5,3],[-13,4],[-10,-4],[5,-3]],4.61,.5,teal,glass);
    plate([[18,0],[7,1.3],[7,-1.3]],5.14,.2,lit,ivory);
    box(-9,0,10,10,5,1.3,rail,deep);
    for(let d of [-1,1]){
      plate(mirror([[-2,5],[5,6],[-8,14],[-16,11]],d),1,1.5,rail,deep);
      plate(mirror([[11,8],[2,12],[-18,14],[-21,10],[-11,7]],d),2.5,1.5,ice,rail);
      plate(mirror([[7,9],[-3,11],[-17,12],[-19,10],[-7,9]],d),4,.9,teal,glass);
      box(-13,d*10.3,6,2.8,5,.7,deep);
      for(let k=0;k<3;k++)box(-15+k*1.65,d*10.3,.7,2.1,5.8,.4,gray);
      box(-19,d*10.9,2.5,3.7,5.1,.6,lit,teal);
      box(-13.2,d*2.3,3.2,3.2,6.4,.8,lit,glass);
      box(-6.7,d*2,5.1,2,6.4,.7,teal,glass);
      box(5,d*5.15,10,1.38,5.3,.75,rail,deep);
      box(6.2,d*5.15,6.8,.65,6.1,.25,gray);
      box(10,d*5.15,1.8,1.55,6.1,.5,gold);
      box(-1,d*7.6,4,1,5.2,.5,d>0?hot:lit);
    }
    plate([[10,0],[2,4],[-5,3],[-6,0],[-5,-3],[2,-4]],6,1,deep,rail);
    plate([[8.5,0],[1.2,3],[-3.9,2],[-5,0],[-3.9,-2],[1.2,-3]],7,.8,glass,deep);
    plate([[8,0],[1.8,-2.6],[-3,-1.9],[.6,-1.6]],7.9,.15,ice,glass);
    box(-4.1,0,1.1,4.7,8.15,.23,gray);box(-8,0,2,2,7.8,.5,gold);
  }else if(kind.startsWith('cargo')){
    const n=kind.slice(-1),accent=({A:teal,B:'#3c9bd1',C:'#f89d3c'})[n];
    plate(hulls.cargo,1,2.6,accent,rail,.92);
    plate([[23,0],[18,9],[-17,9],[-21,5],[-21,-5],[-17,-9],[18,-9]],3.61,1,ivory,rail,.95);
    box(-1,0,28,16,4.65,.6,rail);
    for(let d of [-1,1]){
      box(-17,d*5,9,5,5.3,1,accent,deep);
      box(-20,d*5,2,4,6.4,.6,ice,rail);
      box(4,d*8.2,17,.75,5,.45,gray);
      for(let j=0;j<3;j++){
        const x=-7+j*7,y=d*3.7,paint=j===1&&d<0?gold:(j===0&&d>0?'#e25f38':accent);
        box(x,y,6.7,6.5,5.45,1.5,paint,deep,.9);
        for(let row=-1;row<2;row++)box(x+row*1.42,y,.42,5,7,.14,ivory,paint);
      }
    }
    box(-13,0,5,13,6.8,2,ice,glass);
    box(-11.8,0,1.8,10,9,.65,glass);
    drum(-14,0,1.65,9.7,.75,lit,teal);
    drum(15,0,3.4,5,1.5,rail,gray);
    drum(15,0,2.1,6.6,.4,accent);box(20,0,2,2,5,.4,lit);
  }else if(kind==='hunt'){
    plate(hulls.hunt,1,2,red,ink);
    for(let d of [-1,1]){
      plate(mirror([[19,12],[9,4],[-5,3],[-12,8]],d),3,1.5,hot,ink);
      plate(mirror([[18,11],[10,6],[5,7]],d),4.6,.4,'#ffe4b2',red);
      box(-10,d*4.5,6,4,3.5,1,rail,ink);
      box(-13,d*4.5,2.4,3.6,4.7,.9,hot,red);
    }
    plate([[13,0],[0,6],[-12,3],[-16,0],[-12,-3],[0,-6]],5,1.7,'#461f36',ink);
    drum(1,0,4,6.8,1,hot,red,6);box(3,0,2.5,5,7.9,.55,'#fff0c6',hot);
  }else if(kind==='trap'){
    plate(hulls.trap,1,2.6,gold,ink);
    plate([[17,0],[-5,15],[-1,4],[-13,0],[-1,-4],[-5,-15]],3.65,.9,'#db6424',red);
    plate([[14,0],[1,6],[-14,0],[1,-6]],4.6,1.3,'#372438',ink);
    drum(3,0,4.3,6,1,gold,red,4);
    drum(3,0,2,7,1,ivory,hot,4);
    for(let d of [-1,1])box(-5,d*11,2.4,5,6,.8,ivory,red);
  }else if(kind==='mark'){
    drum(0,0,30,.1,1.5,'#10233a','#0b1623',12,.94);
    drum(0,0,27,1.7,1,'#465869',deep,12,.91);
    drum(0,0,23,2.8,1,rail,deep,12,.88);
    for(let i=0;i<12;i++){
      let a=i*Math.PI/6;
      const arc=(r,b)=>[Math.cos(a+b)*r,Math.sin(a+b)*r];
      plate([arc(23,0),arc(23,.5),arc(17,.74),arc(17,.25)],3.9,1,i%2===0?'#ffd076':deep,rail,.99);
    }
    drum(0,0,15,4.5,1.1,deep,rail,8);
    drum(0,0,11.5,5.7,1.1,gray,deep,8);
    drum(0,0,8,7,1.2,'#924725',deep,8);
    drum(0,0,5,8.3,1.4,'#ffdb82',red,8);
    drum(-.8,-.8,2.8,9.8,.65,'#fff6d4',gold,8);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}