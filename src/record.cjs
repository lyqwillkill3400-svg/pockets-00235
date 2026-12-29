'use strict'
const fs=require('node:fs'),path=require('node:path'),{drive}=require('./pilot.cjs')
const table={}
for(const [key,stride,label] of [['rescue',24,'晨光归港'],['miss',10,'防线失守']]){
  const r=drive(stride,key)
  if((r.out.result==='win')!==(key==='rescue'))throw Error('Outcome changed, review the run before recording')
  const verdicts=['lead','cover','send','charge','safe','end']
  console.log(label,r.out.tick,r.hits.length,'hits',r.inputs.length,'controls',verdicts.map(name=>r.log.find(row=>row[1]===name)))
  table[key]={label,entry:'[首次生效步, 按键掩码, 瞄准 X, 瞄准 Y]',inputs:r.inputs,hits:r.hits,path:r.path,events:r.events,out:r.out}
}
fs.writeFileSync(path.join(__dirname,'tapes.js'),'/* 离线预录的正常输入、命中顺序、整秒与终局基线。禁止启动时重新自算期望值。 */\nconst TAPES='+JSON.stringify(table).replaceAll('],[','],\n[')+';\n')