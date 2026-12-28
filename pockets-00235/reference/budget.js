(function(g){
 'use strict';
 const a=g.February||require('../input/month.js');
 const sum=xs=>xs.reduce((s,x)=>s+x,0);
 const fixed=sum(a.obligations.map(i=>i.value));
 function parse(amount) {
   if(typeof amount!=='string')return null;
   const m=amount.trim().match(/^(0|[1-9]\d{0,4})(?:\.(\d{1,2}))?$/);
   if(!m)return null;
   const n=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'));
   return n<=a.limit?n:null;
 }
 function input(n) {
   return Math.floor(n/100)+'.'+String(n%100).padStart(2,'0');
 }
 function fmt(n){
   if(!Number.isSafeInteger(n))throw new TypeError('Integer amount required');
   const s=input(Math.abs(n)).split('.');
   return (n<0?'−':'')+'¥'+s[0].replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+s[1];
 }
 function initial(){
   return {account:a.account,reserve:a.reserve,include:false,locked:[null,null,null,null]};
 }
 function compute(form) {
   const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=a.limit;
   if(!valid(form.account)||!valid(form.reserve)||typeof form.include!=='boolean'||!Array.isArray(form.locked)||form.locked.length!==4||!form.locked.every(n=>n===null||valid(n)))throw new Error('无效的试算参数');
   const inflow=form.include?a.expected:0;
   const available=form.account+inflow-fixed-form.reserve;
   const locked=sum(form.locked.filter(n=>n!==null));
   const count=form.locked.filter(n=>n===null).length;
   const shortage=Math.max(0,locked-available);
   const spare=Math.max(0,available-locked);
   const unassigned=count===0?spare:0;
   const base=count===0?0:Math.floor(spare/count);
   let remainder=count===0?0:spare%count;
   const weeks=form.locked.map(n=>n!==null?n:base+((remainder-- > 0)?1:0));
   const allocated=sum(weeks);
   if(allocated+unassigned-shortage+form.reserve+fixed!==form.account+inflow)throw new Error('试算未平衡');
   return {fixed,inflow,available,allocated,locked,shortage,unassigned,weeks,count};
 }
 const api={compute,initial,parse,fmt,input};
 g.WeekBudget=api;
 if(typeof module!=='undefined')module.exports=api;
})(globalThis);
