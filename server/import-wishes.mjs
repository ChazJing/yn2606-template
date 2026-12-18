// Import UTF-8 wish files copied to the server using Xftp (admin-only API).
import { readFileSync, statSync } from 'node:fs';
const paths=process.argv.slice(2);
if(!paths.length){console.error('用法：node server/import-wishes.mjs /imports/祝福语.json [...]');process.exit(1)}
if(!process.env.ADMIN_PASSWORD){console.error('容器缺少 ADMIN_PASSWORD');process.exit(1)}
const origin='http://127.0.0.1:'+Number(process.env.PORT||8080);
async function request(path,payload,token){
 const response=await fetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(payload)});
 const body=await response.json();if(!response.ok)throw Error(body.error||'导入失败');return body;
}
try{
 // Validate all filenames and JSON scopes before performing any changes.
 const files=paths.map(path=>{
  if(statSync(path).size>1024*1024)throw Error(path+'：文件不得超过 1 MB');
  const data=JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
  if(!data||data.version!==1||!['newyear','tree'].includes(data.scope)||!Array.isArray(data.items)||!data.items.length)throw Error(path+'：无效的祝福语文件');
  return {path,data};
 });
 const {token}=await request('/api/login',{role:'admin',password:process.env.ADMIN_PASSWORD});
 for(const {path,data} of files){
  const r=await request('/api/'+data.scope+'/import',data,token);
  console.log(path+'：成功追加 '+r.imported+' 条（重复内容均保留）。');
 }
}catch(e){console.error(e.message);process.exitCode=1}
