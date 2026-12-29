// 无依赖拼装工具。发行包的 index.html 已生成，可直接双击。
const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n')
const stack=['data','sim','tapes','models','sea','display','lab','main']
const source=stack.map(name=>'/* — '+name+'.js — */\n'+read(name+'.js').trimEnd()).join('\n\n')
if(/<\/script/i.test(source))throw Error('Unexpected script boundary')
const output=read('frame.html').replace('/*CSS*/',()=>read('rules.css')).replace('<!--SOURCES-->',()=>'<script>\n"use strict";\n'+source+'\n</script>')
fs.writeFileSync(path.join(__dirname,'..','index.html'),output+'\n')
if(require.main===module)console.log('HTML',Buffer.byteLength(output+'\n'),'bytes')