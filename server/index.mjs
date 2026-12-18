import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync, statSync, createReadStream, unlinkSync } from 'node:fs';
import { resolve, join, extname, sep } from 'node:path';
import { randomUUID, randomBytes, timingSafeEqual, createHash } from 'node:crypto';

const dataRoot=resolve(process.env.DATA_ROOT||'data'), publicRoot=resolve(process.env.PUBLIC_ROOT||'public');
const uploadPassword=process.env.UPLOAD_PASSWORD, adminPassword=process.env.ADMIN_PASSWORD;
if(!uploadPassword||!adminPassword||adminPassword.length<12||adminPassword===uploadPassword)throw Error('Set UPLOAD_PASSWORD and a distinct ADMIN_PASSWORD (12+ characters) in the environment.');
const review=(process.env.REQUIRE_APPROVAL??'0')!=='0';
const scopes=['newyear','tree'], stores=new Map(), tokens=new Map(), attempts=new Map();
const maxPhoto=4*1024*1024, maxBody=6*1024*1024;
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8','.m4a':'audio/mp4','.mp3':'audio/mpeg','.woff':'font/woff','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.lzma':'application/octet-stream'};
for(const scope of scopes){
 const dir=join(dataRoot,scope), media=join(dir,'media'); mkdirSync(media,{recursive:true});
 const db=new DatabaseSync(join(dir,'items.sqlite'));
 db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS items(
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('wish','photo')),
 text TEXT NOT NULL DEFAULT '', nickname TEXT NOT NULL DEFAULT '', file TEXT,
 status TEXT NOT NULL CHECK(status IN ('pending','published')), position INTEGER NOT NULL, created INTEGER NOT NULL
 ); CREATE INDEX IF NOT EXISTS ordered_items ON items(status,position,created);`);
 stores.set(scope,{db,media});
}
const digest=s=>createHash('sha256').update(String(s)).digest();
const equals=(a,b)=>timingSafeEqual(digest(a),digest(b));
const fail=(status,msg)=>Object.assign(new Error(msg),{status});
const trimmed=(x,n,name)=>{if(typeof x!=='string')throw fail(400,name+'格式不正确');let s=x.trim().replace(/[\u0000-\u001f\u007f]/g,' ');if(Array.from(s).length>n)throw fail(400,name+'最多'+n+'字');return s};
const item=(scope,r)=>({id:r.id,kind:r.kind,text:r.text,nickname:r.nickname,status:r.status,position:r.position,created:r.created,url:r.file?'/media/'+scope+'/'+r.id:null});
const respond=(res,status,payload)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(payload))};
function body(req){return new Promise((ok,bad)=>{let data=[],size=0;req.on('data',chunk=>{size+=chunk.length;if(size>maxBody){bad(fail(413,'内容过大'));req.resume()}else data.push(chunk)});req.on('end',()=>{try{ok(JSON.parse(Buffer.concat(data).toString('utf8')))}catch{bad(fail(400,'请求格式错误'))}});req.on('error',bad)})}
function throttle(key,limit,period){
 const now=Date.now();let v=attempts.get(key);
 if(!v||now-v.time>period)v={time:now,count:0};
 v.count++;attempts.set(key,v);if(v.count>limit)throw fail(429,'操作过于频繁，请稍后再试');
}
setInterval(()=>{const now=Date.now();for(const [k,v] of attempts)if(now-v.time>3600000)attempts.delete(k);for(const [k,v] of tokens)if(now>v.exp)tokens.delete(k)},60000).unref();
function authenticate(req,role){
 const token=String(req.headers.authorization||'').replace(/^Bearer /,'');
 const session=tokens.get(token);if(!session||session.exp<Date.now()||(role==='admin'&&session.role!=='admin'))throw fail(401,'请先输入正确密码');
 return session;
}
function photoData(value){
 if(typeof value!=='string')throw fail(400,'请选择图片');
 const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value);
 if(!m)throw fail(400,'仅支持 JPEG、PNG 和 WebP');
 const b=Buffer.from(m[2],'base64');if(!b.length||b.length>maxPhoto)throw fail(413,'图片不得超过 4 MB');
 let valid=m[1]==='jpeg'?b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217:m[1]==='png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';
 if(!valid)throw fail(400,'图片文件无效');
 return {bytes:b,ext:m[1]==='jpeg'?'.jpg':'.'+m[1]};
}
function fileResponse(req,res,file,{privateFile=false}={}){
 let stat;try{stat=statSync(file);if(!stat.isFile())throw Error()}catch{throw fail(404,'未找到文件')}
 let headers={'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':privateFile?'no-store':'public, max-age=300','Accept-Ranges':'bytes'};
 if(req.headers.range){
 const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
 if(!m) {res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end()}
 const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),stat.size-1):stat.size-1;
 if(start>end||end>=stat.size){res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end()}
 res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${stat.size}`,'Content-Length':end-start+1});if(req.method==='HEAD')return res.end();return createReadStream(file,{start,end}).pipe(res);
 }
 res.writeHead(200,{...headers,'Content-Length':stat.size});if(req.method==='HEAD')return res.end();createReadStream(file).pipe(res);
}
const app=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','SAMEORIGIN');
 res.setHeader('Permissions-Policy','camera=(self), microphone=(), geolocation=()');
 const method=req.method,ip=(process.env.TRUST_PROXY==='1'&&req.headers['x-real-ip']?String(req.headers['x-real-ip']).slice(0,64):req.socket.remoteAddress)||'unknown';
 try{
 const url=new URL(req.url,'http://localhost'), path=decodeURIComponent(url.pathname);
 if(method==='GET'&&path==='/api/health')return respond(res,200,{ok:true});
 if(method==='POST'&&path==='/api/login'){
  throttle('login:'+ip,12,600000);const p=await body(req),role=p.role==='admin'?'admin':'upload';
  if(typeof p.password!=='string'||p.password.length>256||!equals(p.password,role==='admin'?adminPassword:uploadPassword))throw fail(401,'密码不正确');
  let token=randomBytes(32).toString('hex');tokens.set(token,{role,exp:Date.now()+8*3600000});return respond(res,200,{token,role});
 }
 // Admin-only, atomic bulk import. Append every row, including identical wishes and nicknames.
 const bulk=/^\/api\/(newyear|tree)\/import$/.exec(path);
 if(bulk&&method==='POST'){
  authenticate(req,'admin');const scope=bulk[1],p=await body(req);
  if(!p||p.version!==1||p.scope!==scope||!Array.isArray(p.items)||p.items.length<1||p.items.length>200)throw fail(400,'导入文件不符合当前页面格式（最多 200 条）');
  const rows=p.items.map((r,i)=>{
   if(!r||r.kind!=='wish')throw fail(400,'第 '+(i+1)+' 条不是祝福语');
   const text=trimmed(r.text,50,'第 '+(i+1)+' 条祝福语'),nickname=trimmed(r.nickname??'',20,'第 '+(i+1)+' 条昵称');
   if(!text)throw fail(400,'第 '+(i+1)+' 条祝福语为空');
   return {text,nickname};
  });
  const {db}=stores.get(scope);let imported=0;
  const insert=db.prepare("INSERT INTO items (id,kind,text,nickname,file,status,position,created) VALUES (?,'wish',?,?,NULL,'published',?,?)");
  db.exec('BEGIN IMMEDIATE');
  try{
   let position=db.prepare('SELECT COALESCE(MAX(position),0) AS p FROM items').get().p;
   for(const r of rows){
    insert.run(randomUUID(),r.text,r.nickname,++position,Date.now());imported++;
   }
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e}
  return respond(res,200,{imported,skipped:0});
 }
 const match=/^\/api\/(newyear|tree)(?:\/([0-9a-f-]{36}))?$/.exec(path);
 if(match){
 const [,scope,id]=match,{db,media}=stores.get(scope);
 if(method==='GET'&&!id){
  const admin=url.searchParams.get('admin')==='1';if(admin)authenticate(req,'admin');
  const rows=db.prepare('SELECT * FROM items '+(admin?'':"WHERE status='published'")+' ORDER BY position, created, id').all();
  return respond(res,200,{items:rows.map(r=>item(scope,r))});
 }
 if(method==='POST'&&!id){
  const session=authenticate(req,'upload');throttle('post:'+ip,40,3600000);const p=await body(req);
  if(!['photo','wish'].includes(p.kind))throw fail(400,'请选择内容类型');
  const text=trimmed(p.text??'',50,'祝福语'), nickname=trimmed(p.nickname??'',20,'昵称');
  if(p.kind==='wish'&&!text)throw fail(400,'请填写祝福语');
  const pos=db.prepare('SELECT COALESCE(MAX(position),0)+1 AS p FROM items').get().p;
  const id=randomUUID(), status=session.role==='admin'||!review?'published':'pending';
  let file=null;
  if(p.kind==='photo'){const {bytes,ext}=photoData(p.image);file=id+ext;writeFileSync(join(media,file),bytes,{flag:'wx'})}
  try{db.prepare('INSERT INTO items VALUES (?,?,?,?,?,?,?,?)').run(id,p.kind,text,nickname,file,status,pos,Date.now())}catch(e){if(file)unlinkSync(join(media,file));throw e}
  return respond(res,201,{item:item(scope,db.prepare('SELECT * FROM items WHERE id=?').get(id))});
 }
 if(id&&['PATCH','DELETE'].includes(method)){
  authenticate(req,'admin');const old=db.prepare('SELECT * FROM items WHERE id=?').get(id);if(!old)throw fail(404,'内容不存在');
  if(method==='DELETE'){db.prepare('DELETE FROM items WHERE id=?').run(id);if(old.file)try{unlinkSync(join(media,old.file))}catch{}return respond(res,200,{ok:true})}
  const p=await body(req),text=trimmed(p.text??old.text,50,'祝福语'),nickname=trimmed(p.nickname??old.nickname,20,'昵称'),status=p.status??old.status,position=p.position??old.position;
  if(!['pending','published'].includes(status)||!Number.isSafeInteger(position)||Math.abs(position)>1e8||(old.kind==='wish'&&!text))throw fail(400,'内容或排序无效');
  db.prepare('UPDATE items SET text=?,nickname=?,status=?,position=? WHERE id=?').run(text,nickname,status,position,id);
  return respond(res,200,{item:item(scope,db.prepare('SELECT * FROM items WHERE id=?').get(id))});
 }
 throw fail(405,'不支持的操作');
 }
 const image=/^\/media\/(newyear|tree)\/([0-9a-f-]{36})$/.exec(path);
 if(image&&['GET','HEAD'].includes(method)){const [,scope,id]=image,{db,media}=stores.get(scope),r=db.prepare('SELECT * FROM items WHERE id=?').get(id);if(!r?.file)throw fail(404,'照片不存在');if(r.status!=='published')authenticate(req,'admin');return fileResponse(req,res,join(media,r.file),{privateFile:true})}
 if(!['GET','HEAD'].includes(method))throw fail(405,'不支持的操作');
 if(path.startsWith('/api/')||path.startsWith('/media/'))throw fail(404,'未找到');
 const rel=path==='/'?'index.html':path.replace(/^\//,'')+(path.endsWith('/')?'index.html':'');const file=resolve(publicRoot,rel);
 if(!file.startsWith(publicRoot+sep))throw fail(404,'未找到');
 return fileResponse(req,res,file);
 }catch(e){if(!res.headersSent)respond(res,e.status||500,{error:e.status?e.message:'服务器暂时无法处理'});else res.end();if(!e.status)console.error(e.message)}
});
const port=Number(process.env.PORT||8080);app.listen(port,'0.0.0.0',()=>console.log('2606 server listening on',port));
