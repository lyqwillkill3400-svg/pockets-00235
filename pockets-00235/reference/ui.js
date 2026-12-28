(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const {compute,initial,parse,fmt,input}=WeekBudget;
 const sample=February, standard=compute(initial());
 let form=initial(), active, source;
 const amountMessage='金额限 0–99999.99，最多两位小数。';
 const nodes=[];
 const lockIcon='<svg aria-hidden="true" width="14" height="14" viewBox="0 0 22 22"><g fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="9" width="14" height="10" rx="2"/><path d="M7 9V6a4 4 0 1 1 8 0v3m-4 4v2"/></g></svg>';
 function invalidate(el,id) {
   el.setAttribute('aria-invalid','true');
   $(id).textContent=amountMessage;el.focus();el.select();
 }
 function changeInput(){
   $('issue').textContent='';$('applied').textContent='';
   for(const name of ['account','reserve'])$(name).removeAttribute('aria-invalid');
   const dirty=['account','reserve'].some(name=>$(name).value!==input(form[name]));
   $('discard').hidden=!dirty;
   if(dirty)$('issue').textContent='金额尚未应用。更新或撤销后即可调整每周金额和押金。';
   $('inc').disabled=dirty;
   for(const p of nodes){
     p.set.disabled=dirty;p.unset.disabled=dirty;
   }
 }
 function showForm(){
   $('account').value=input(form.account);$('reserve').value=input(form.reserve);
   $('inc').checked=form.include;
   changeInput();paint();
 }
 function dialog(i,button) {
   source=button;active=i;
   $('lockTitle').textContent='固定第 '+(i+1)+' 周的生活费';
   $('desired').value=input(compute(form).weeks[i]);
   $('problem').textContent='';
   $('desired').removeAttribute('aria-invalid');
   $('confirm').textContent=form.locked[i]===null?'固定本周':'保存修改';
   preview();
   $('lockBox').showModal();$('desired').select();
 }
 function preview(){
   const n=parse($('desired').value), out=$('afterLock');
   out.removeAttribute('data-state');
   if(n===null){out.textContent='';return}
   const locked=form.locked.slice();locked[active]=n;
   const r=compute({...form,locked});
   if(r.shortage){
     out.dataset.state='bad';
     out.textContent='固定后还差 '+fmt(r.shortage)+(r.count?'，其他未固定周按零计算。':'，超出可用金额。');
   }else if(!r.count){
     out.textContent=r.unassigned?'固定后还剩 '+fmt(r.unassigned)+' 未分配。':'固定后恰好全部分完。';
   }else{
     const open=r.weeks.filter((_,i)=>locked[i]===null);
     const hi=open[0],lo=open[open.length-1];
     out.textContent='固定后，'+(r.count===1?'剩下的一周分得 '+fmt(hi):r.count+' 个自动周'+(hi===lo?'各得 '+fmt(hi):'各得 '+fmt(lo)+' 至 '+fmt(hi)))+'。';
   }
 }
 sample.dates.forEach((date,i)=>{
   const article=document.createElement('article');article.className='pocket';
   const week='第 '+(i+1)+' 周';
   article.innerHTML='<div class="opening"><h3>'+week+'</h3><span class="flag"></span></div><p class="dates">'+date+'</p>'+
    '<svg class="seam" viewBox="0 0 300 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 3 L141 21 Q150 24 159 21L300 3V28H0Z" fill="white" fill-opacity=".27"/><path d="M2 6 L141 24 Q150 27 159 24L298 6" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="4 3"/></svg>'+
    '<div class="face"><strong class="money"></strong><div class="diff"></div><div class="row"><button class="set" type="button"></button><button class="unset" type="button" hidden>解锁</button></div></div>';
   const get=n=>article.querySelector('.'+n);
   const p={article,flag:get('flag'),money:get('money'),diff:get('diff'),set:get('set'),unset:get('unset')};
   p.set.onclick=()=>dialog(i,p.set);p.unset.onclick=()=>{form.locked[i]=null;paint();p.set.focus()};
   p.unset.setAttribute('aria-label','解锁'+week);
   $('pockets').append(article);nodes.push(p);
 });
 for(const bill of sample.obligations) {
   const li=document.createElement('li');
   for(const v of [bill.day,bill.label,fmt(bill.value)]) {
     const cell=document.createElement('span');cell.textContent=v;li.append(cell);
   }
   $('cost').append(li);
 }
 $('credit').textContent='+'+fmt(sample.expected);
 $('deposit-name').textContent=sample.expectedName.replace(/退回$/,'');
 $('cost-total').textContent=fmt(standard.fixed);
 function paint(){
   const r=compute(form);
   $('net').textContent=fmt(Math.abs(r.available));
   const modified=form.account!==sample.account||form.reserve!==sample.reserve||r.count<4;
   $('mode').textContent=form.include?'含模拟押金':modified?'已调整':'示例试算';
   $('mode').dataset.modified=String(form.include||modified);
   $('inc').closest('.projection').dataset.on=String(form.include);
   $('sumLabel').textContent=r.available<0?'固定支出与预留缺口':'四周可分配';
   $('sum').dataset.deficit=String(r.available<0);
   $('forecast').textContent=form.include?'含假设到账 '+fmt(r.inflow)+' · 模拟结果':'押金未计入 · 按期初余额';
   $('kept').textContent=fmt(form.reserve);$('fixed').textContent=fmt(r.fixed);$('free').textContent=fmt(Math.max(0,r.available));
   const base=r.fixed+form.reserve+Math.max(r.available,0);
   const segments=[r.fixed,form.reserve,Math.max(r.available,0)];
   [...$('bar').children].forEach((n,i)=>n.style.width=(100*segments[i]/base)+'%');
   $('bar').setAttribute('aria-label','计划总额中，固定支出 '+fmt(r.fixed)+'，预留 '+fmt(form.reserve)+'，可用生活费 '+fmt(segments[2]));
   $('lockCount').textContent=r.count===4?'4 周自动平分':!r.count?'4 周已固定':(4-r.count)+' 周固定 · '+r.count+' 周自动';
   nodes.forEach((p,i)=>{
      const locked=form.locked[i]!==null;
      p.article.dataset.locked=locked;
      p.money.textContent=fmt(r.weeks[i]);
      p.flag.innerHTML=locked?lockIcon+'固定':'自动';
      const diff=r.weeks[i]-standard.weeks[i];
      p.diff.textContent=diff===0?'与示例相同':(diff>0?'比示例多 ':'比示例少 ')+fmt(Math.abs(diff));
      p.set.textContent=locked?'修改金额':'固定金额';
      p.set.setAttribute('aria-label',p.set.textContent+'，第 '+(i+1)+' 周');
      p.unset.hidden=!locked;
   });
   $('sum').querySelector('.ornament').hidden=Math.abs(r.available)>=1000000;
   const result=$('result');
   result.dataset.state=r.shortage?'bad':r.unassigned?'free':'ok';
   if(r.shortage)result.textContent='缺口 '+fmt(r.shortage)+'。'+(r.count<4?'固定周金额已保留。':'')+(r.count?'未固定周暂记零。':'请调整计划。');
   else if(r.unassigned)result.textContent='还剩 '+fmt(r.unassigned)+' 未分配。四周均已固定，可解锁任一周接收余款。';
   else {
     const extra=r.count?(r.available-r.locked)%r.count:0;
     const ahead=form.locked.map((n,i)=>n===null?i+1:0).filter(Boolean).slice(0,extra);
     result.textContent='四周合计 '+fmt(r.allocated)+'，已全部分完。'+(extra?'第 '+ahead.join('、')+' 周'+(ahead.length===1?'多分':'各多分')+' 1 分。':'');
   }
   const left=fmt(form.account)+(r.inflow?' + '+fmt(r.inflow):'')+(r.shortage?' + 缺口 '+fmt(r.shortage):'');
   const right='固定支出 '+fmt(r.fixed)+' + 预留 '+fmt(form.reserve)+' + 四周 '+fmt(r.allocated)+(r.unassigned?' + 余款 '+fmt(r.unassigned):'');
   $('formula').textContent=left+' = '+right;
 }
 $('plan').addEventListener('input',changeInput);
 $('plan').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();showForm()}});
 $('plan').onsubmit=e=>{
   e.preventDefault();
   const next={...form};
   for(const name of ['account','reserve']){
     next[name]=parse($(name).value);
     if(next[name]===null)return invalidate($(name),'issue');
   }
   form=next;showForm();$('applied').textContent='已更新。'+$('sumLabel').textContent+' '+$('net').textContent+'。';
 };
 $('discard').onclick=()=>{showForm();$('account').focus()};
 $('adjust').onsubmit=e=>{
   e.preventDefault();
   const n=parse($('desired').value);
   if(n===null)return invalidate($('desired'),'problem');
   form.locked[active]=n;paint();$('lockBox').close();
 };
 $('desired').oninput=()=>{$('problem').textContent='';$('desired').removeAttribute('aria-invalid');preview()};
 $('cancel').onclick=()=>$('lockBox').close();
 $('lockBox').onclose=()=>source?.focus();
 $('restart').onclick=()=>{form=initial();showForm()};
 $('inc').onchange=e=>{form.include=e.target.checked;paint();$('applied').textContent=(form.include?'假设押金已退。':'已排除押金。')+$('sumLabel').textContent+' '+$('net').textContent+'。'};
 showForm();
})();
