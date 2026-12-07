import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const root=process.cwd();
const fail=m=>{console.error('✗ '+m);process.exitCode=1;};
const pass=m=>console.log('✓ '+m);
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const mapMatch=html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
if(!mapMatch) fail('index.html 缺少 import map');
else { try { const map=JSON.parse(mapMatch[1]); for(const k of ['three','three/addons/']) if(!map.imports?.[k]) fail('import map 缺少 '+k); pass('import map 有效'); } catch(e){fail('import map 无效：'+e.message);} }
for(const asset of ['css/style.css','js/main.js']) if(fs.existsSync(path.join(root,asset))) pass('入口资源存在：'+asset); else fail('入口资源缺失：'+asset);
const jsDir=path.join(root,'js');
for(const name of fs.readdirSync(jsDir).filter(n=>n.endsWith('.js'))){
 const source=fs.readFileSync(path.join(jsDir,name),'utf8');
 const syntax=spawnSync(process.execPath,['--input-type=module','--check'],{input:source,encoding:'utf8'});
 if(syntax.status!==0) fail(name+' 语法检查失败：'+syntax.stderr); else pass(name+' 语法通过');
 for(const m of source.matchAll(/(?:from\s*|import\s*)['"]((?:\.{1,2})\/[^'"]+)['"]/g)) if(!fs.existsSync(path.resolve(jsDir,m[1]))) fail(name+' 引用了不存在的文件：'+m[1]);
}
const main=fs.readFileSync(path.join(jsDir,'main.js'),'utf8');
for(const id of ['canvas-container','greeting']) if(!html.includes('id="'+id+'"')) fail('页面缺少元素：'+id);
if(html.includes('replay-btn')||html.includes('snow-btn')||html.includes('id="webcam"')) fail('纯展示页不应出现按钮或摄像头界面'); else pass('纯展示布局无多余控制按钮');
if(main.includes('gestures.js')||main.includes('initGestures(')||main.includes('getUserMedia')) fail('不应启用摄像头或手势识别'); else pass('未加载摄像头或手势识别');
for(const phrase of ['noel.js','Merry Christmas','TO: 亲爱的你']) if(!html.includes(phrase)) fail('缺少最终祝福内容：'+phrase);
if(!main.includes("'INTRO'")||!main.includes("'NEBULA'")||!main.includes("'TREE'")) fail('缺少光点、星云、粒子树阶段'); else pass('三阶段开场动画已接入');
if(process.exitCode) process.exit(process.exitCode);
console.log('全部静态冒烟检查通过。');
