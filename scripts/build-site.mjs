import { mkdirSync, cpSync, renameSync, existsSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
const root=resolve(import.meta.dirname,'..');
const pub=join(root,'public');
if(!existsSync(join(pub,'index.html')))throw Error('Build WebGL tree first');
const temporary=join(root,'.tree-build');
rmSync(temporary,{recursive:true,force:true});
renameSync(pub,temporary);
mkdirSync(pub,{recursive:true});
renameSync(temporary,join(pub,'tree'));
cpSync(join(root,'web'),pub,{recursive:true});
const music=join(root,'content/media/music.m4a');
const htmlPath=join(pub,'index.html');
let html=readFileSync(htmlPath,'utf8');
if(existsSync(music))cpSync(music,join(pub,'music.m4a'));
else {
 html=html.replace(' src="./music.m4a"','').replace('<button class="music" id="musicToggle"','<button class="music" id="musicToggle" hidden');
}
if(process.env.STATIC_SITE==='1'){
 html=html.replace('<html lang="zh-CN"','<html lang="zh-CN" data-static-site="1"');
 // Hide unavailable actions in the initial HTML, not just after module execution.
 html=html.replace(/<button\b[^>]*\bdata-upload="[^"]+"[^>]*>/g,tag=>tag.replace('<button','<button hidden'));
 html=html.replace('id="adminOpen"','id="adminOpen" hidden');
}
writeFileSync(htmlPath,html);
console.log('Built three-act website in public/');
