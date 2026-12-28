'use strict';
const a=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const base=path.resolve(__dirname,'..');
const rows=fs.readFileSync(path.join(base,'manifest.sha256'),'utf8').trim().split(/\r?\n/);
const seen=new Set();
for(const row of rows){
 const m=/^([a-f0-9]{64})  ((?:[A-Za-z0-9_-]+\/)*[a-zA-Z0-9_-]+\.[a-z0-9]+)$/.exec(row);
 a(m,'Invalid checksum line');
 a(!seen.has(m[2]),'Duplicate checksum entry');
 const file=path.join(base,m[2]);
 a(fs.statSync(file).isFile()&&!fs.lstatSync(file).isSymbolicLink(),'Expected package file');
 a.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),m[1],'Checksum mismatch in '+m[2]);
 seen.add(m[2]);
}
a.equal(seen.size,19);
a(seen.has('input/month.js')&&seen.has('reference/budget.js')&&seen.has('evidence/verify.cjs'));
console.log('Verified '+seen.size+' file checksums.');

const {initial,parse,fmt,input,compute}=require('../reference/budget.js');
const demo=require('../input/month.js');
const scenario=data=>compute({...initial(),...data});
a.equal(scenario({}).available,197113);
a.deepEqual(scenario({}).weeks,[49279,49278,49278,49278]);
a.deepEqual(scenario({include:true}).weeks,[57283,57283,57283,57282]);
a.deepEqual(scenario({locked:[50000,null,null,null]}).weeks,[50000,49038,49038,49037]);
a.deepEqual(scenario({locked:[50000,null,null,null],include:true}).weeks,[50000,59711,59710,59710]);
a.equal(scenario({locked:[50000,0,20000,25000]}).unassigned,102113);
a.equal(scenario({account:90101,reserve:40003,locked:[null,0,20000,25000]}).shortage,65442);
a.deepEqual(scenario({account:70540,reserve:0}).weeks,[0,0,0,0]);
a.deepEqual(scenario({account:70543,reserve:0}).weeks,[1,1,1,0]);
a.equal(parse('1.2'),120);a.equal(parse(' 0.01 '),1);a.equal(parse('99999.99'),9999999);
a.equal(fmt(-100000),'−¥1,000.00');
for(const v of ['',null,'9.009','01','1e4','0.','-0.1','NaN','1,000','100000.00','-1','+1','0.0.2'])a.equal(parse(v),null);
for(const patch of [{locked:[]},{locked:[0,0,0,-1]},{account:1.2},{account:Infinity},{include:1},{reserve:-1}])a.throws(()=>scenario(patch));
// Independent allocation. Start with the residual after fixed amounts.
// Give each eligible week the ceiling of the then remaining share.
function oracle({account,reserve,include,locked}) {
 const fees=demo.obligations.reduce((s,row)=>s+BigInt(row.value),0n);
 let balance=BigInt(account)-fees-BigInt(reserve)+(include?BigInt(demo.expected):0n);
 let free=0n;
 for(const n of locked){
   if(n===null)free++;
   else balance-=BigInt(n);
 }
 const shortage=balance<0n?Number(-balance):0;
 if(balance<0n)balance=0n;
 const weeks=locked.map(n=>{
   if(n!==null)return n;
   const grant=(balance+free-1n)/free;
   balance-=grant;
   free--;
   return Number(grant);
 });
 return {weeks,shortage,unassigned:Number(balance)};
}
a.deepEqual(scenario({locked:[null,0,20000,25000]}).weeks,[152113,0,20000,25000]);
a.deepEqual(scenario({locked:[0,null,null,null]}).weeks,[0,65705,65704,65704]);
a.deepEqual(scenario({locked:[null,0,null,null],reserve:0,account:70542}).weeks,[1,0,1,0]);
a.equal(scenario({locked:[9999999,9999999,9999999,9999999],reserve:9999999,account:0}).shortage,50070535);
a.equal(scenario({account:9999999,reserve:0,include:true}).available,9961477);
a.equal(scenario({account:90101,reserve:40003,locked:[null,0,20000,25000]}).available,-20442);
a.equal(scenario({account:0,reserve:0,locked:[0,0,0,0]}).shortage,70540);
a.equal(scenario({account:70541,reserve:0,locked:[0,0,0,0]}).unassigned,1);
a.equal(parse('0.00'),0);
a.equal(parse('0.1'),10);
a.equal(parse('3.005'),null);
a.equal(parse('-0'),null);
a.equal(parse('100000'),null);

let count=0;
for(let mask=0;mask<16;mask++)for(let i=0;i<512;i++)for(const include of [false,true]){
 const account=(10171*i)%400001;
 const reserve=(613*i)%80001;
 const locked=Array.from({length:4},(_,j)=>(mask&(1<<j))===0?null:(67*i*(j+1))%90001);
 const plan={account,reserve,locked,include},before=JSON.stringify(plan);
 const s=compute(plan);
 const ref=oracle(plan);
 a.deepEqual(s.weeks,ref.weeks);
 a.equal(s.unassigned,ref.unassigned);
 a.equal(s.shortage,ref.shortage);
 a.equal(s.fixed,70540);
 a.equal(s.inflow,include?demo.expected:0);
 a.equal(s.available,account+s.inflow-70540-reserve);
 const actual=s.weeks.reduce((x,y)=>x+y,0);
 a.equal(actual,s.allocated);
 a.equal(account+(include?32018:0)+s.shortage,actual+70540+reserve+s.unassigned);
 a.equal(s.shortage,Math.max(0,locked.reduce((x,y)=>x+(y??0),0)-s.available));
 a.equal(s.unassigned>0&&s.shortage>0,false);
 a(s.weeks.every(x=>Number.isSafeInteger(x)&&x>=0));
 const unlocked=s.weeks.filter((x,j)=>locked[j]===null);
 locked.forEach((n,j)=>{if(n!==null)a.equal(s.weeks[j],n)});
 if(unlocked.length){
   a.equal(s.unassigned,0);
   a(Math.max(...unlocked)-Math.min(...unlocked)<=1);
   for(let k=1;k<unlocked.length;k++)a(unlocked[k]<=unlocked[k-1]);
 }
 a.equal(parse(input(account)),account);
 a.equal(JSON.stringify(plan),before);
 count++;
}
a.equal(count,16384);
console.log('Passed '+count+' deterministic budget scenarios, 16 lock masks, both deposit modes, examples and input guards.');
