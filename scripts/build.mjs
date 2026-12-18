// Compile the pinned MIT-licensed WebGL engine plus our independently written adaptations.
// Build output is fully static and self-contained; no third-party runtime service is required.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { join, resolve, relative, sep } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(import.meta.dirname, '..');
const OUT = join(root, 'public'), ASSETS=join(OUT,'assets');
export const UPSTREAM_COMMIT='88eda728a331e36deafcd5948e81aeb0ee06e4bd';
const UPSTREAM_URL='https://github.com/Octy-10/xmas.git';
const vendor=process.env.UPSTREAM_DIR ? resolve(process.env.UPSTREAM_DIR) : join(root,'.vendor/xmas');
const read=p=>readFileSync(p,'utf8');
function git(args,cwd=root) {
  const r=spawnSync('git',args,{cwd,encoding:'utf8'});
  if(r.status!==0) throw new Error(r.stderr||r.error||'git failed');
  return r.stdout.trim();
}
function getVendor(){
  if(!existsSync(join(vendor,'src/page.html'))) {
    if(process.env.UPSTREAM_DIR)throw new Error('UPSTREAM_DIR is missing src/page.html');
    mkdirSync(vendor,{recursive:true});git(['init','--quiet'],vendor);
    git(['fetch','--depth=1',UPSTREAM_URL,UPSTREAM_COMMIT],vendor);
    git(['checkout','--detach','FETCH_HEAD','--quiet'],vendor);
  }
  assert.equal(git(['rev-parse','HEAD'],vendor),UPSTREAM_COMMIT,'Upstream snapshot does not match pinned commit');
}
function only(s,from,to,label=String(from).slice(0,80)){
  let hits=0;
  const result=s.replace(typeof from==='string'?from:new RegExp(from.source,from.flags.includes('g')?from.flags:from.flags+'g'),(...args)=>{
    hits++;return typeof to==='function'?to(...args):to;
  });
  if(typeof from==='string'&&s.indexOf(from)!==s.lastIndexOf(from)) throw new Error('Duplicate patch target '+label);
  assert.equal(hits,1,'Patch must match once: '+label);
  return result;
}
const safeInline=code=>{if(/<\/script|<!--/i.test(code))throw new Error('Unsafe inline script'); return code};
const htmlEscape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function emit(name,ext,bytes){
 const hash=createHash('sha256').update(bytes).digest('hex').slice(0,10),file=name+'.'+hash+ext;
 writeFileSync(join(ASSETS,file),bytes);return './assets/'+file;
}

function patchEngine(html){
 const theme=JSON.stringify(JSON.parse(read(join(root,'src/theme.json'))));
 const materials=read(join(root,'src/ornaments.glsl'));
 // Only edit the actual scene module, not base64-encoded fonts or models.
 const re=/<script type="module">(import\{a as e,i as t,r as n,t as r\}[^]*?)<\/script>/;
 return only(html,re,(_,code)=>{
   // Isolate browser storage from any other site under chazjing.github.io.
   code=only(code,'var ge=`xmas-tree`,','var ge=`yn2606-tree`,');
   code=only(code,'this.#K();let e=this.querySelector(`[data-tree-canvas]`)','let e=this.querySelector(`[data-tree-canvas]`)');
   code=only(code,'xmT={"rose":','xmT={"galaxy":'+theme+',"rose":');
   // Theme-aware, more luminous fine-grained tree; existing 3D motion remains.
   code=only(code,'shell:c(9e3),volume:c(5200),garland:c(1500),glint:c(560)','shell:c(11200),volume:c(6200),garland:c(1700),glint:c(670)');
   code=only(code,'bauble:c(130)','bauble:c(166)');
   code=only(code,'a=n<.3?0:n<.55?1:n<.8?2:3;b(z(e,r()*i,t),a+r(),m(e),p(.2,.3,2),I.ornament)',
     'a=n<.18?0:n<.32?1:n<.43?2:n<.49?3:n<.66?4:n<.80?5:n<.90?6:7,size=a===4?p(.35,.61,1.4):a===5?p(.29,.44,1.3):a===6?p(.36,.52,1.3):a===7?p(.27,.43,1.3):p(.2,.31,2);b(z(e,r()*i,t+(a>=4?.11:0)),a+r(),m(e),size,I.ornament)');
   // GLSL sprite hue and slight floating movement for new ornaments, matched to the same world transform.
   code=only(code,'flat out int vVariant;','flat out int vVariant;\nout float vHue;');
   code=only(code,'flat in int vVariant;','flat in int vVariant;\nin float vHue;\nuniform float uBubblePass;');
   code=only(code,'vVariant = int(phase);','vVariant = int(phase);\n  vHue = fract(phase);');
   code=only(code,'vec3 tree = spinY(aTree, uYaw);','vec3 tree = spinY(aTree, uYaw);\n    if (kind == ORNAMENT && vVariant >= 4) tree += vec3(sin(uTime*.62+phase*TAU)*.035, sin(uTime*.78+phase*TAU)*.055,cos(uTime*.7+phase*TAU)*.025);');
   code=only(code,'vec2 p = vec2(c.x, -c.y);','vec2 p = vec2(c.x, -c.y);\n    '+materials);
   code=only(code,'`uPulse`,`uReflect`]','`uPulse`,`uReflect`,`uBubblePass`]');
   code=only(code,'t.enable(t.SAMPLE_ALPHA_TO_COVERAGE),t.drawArrays(t.POINTS,this.#r.first,this.#r.count)',
     't.uniform1f(o.uBubblePass,0),t.enable(t.SAMPLE_ALPHA_TO_COVERAGE),t.drawArrays(t.POINTS,this.#r.first,this.#r.count)');
   // Draw transmissive soap bubbles separately in the additive pass, behind foreground geometry.
   code=only(code,'t.useProgram(this.#t.particles),t.bindVertexArray(this.#c.particles);for(let n of e.morph<1?[1,0]:[0])',
     't.useProgram(this.#t.particles),t.bindVertexArray(this.#c.particles),t.uniform1f(o.uReflect,0),t.uniform1f(o.uBubblePass,1),t.drawArrays(t.POINTS,this.#r.first,this.#r.count),t.uniform1f(o.uBubblePass,0);for(let n of e.morph<1?[1,0]:[0])');
   // More conservative mobile pixel budget even with extra ornaments.
   code=only(code,'this.#t?.55:1','this.#t?.52:1');
   code=only(code,'this.#f=Math.min(devicePixelRatio,ln)','this.#f=Math.min(devicePixelRatio,this.#t?1.5:ln)');
   // Keep transitions responsive at lower frame rates without unbounded time jumps.
   code=only(code,'this.#n.step(Math.min(t/1e3,.05)),this.#pp(Math.min(t/1e3,.05))','this.#n.step(Math.min(t/1e3,.15)),this.#pp(Math.min(t/1e3,.15))');
   return '<script type="module">'+code+'</script>';
 },'main WebGL module');
}

function configData(){
 const data=JSON.parse(read(join(root,'content/config.json')));
 assert.equal(typeof data.signature,'string');
 assert(Array.isArray(data.photos));assert(data.photos.length<=24,'最多 24 张照片/视频');
 const hash=createHash('sha256').update(JSON.stringify(data));
 for(const file of [...data.photos.map(item=>item.file),...(data.music?[data.music]:[])]){
  assert(typeof file==='string' && file.startsWith('media/'),'素材必须放在 content/media/ 中');
  const full=resolve(root,'content',file),base=resolve(root,'content/media');
  assert(full.startsWith(base+sep),'Invalid media path');
  hash.update(readFileSync(full));
 }
 return {...data,revision:hash.digest('hex').slice(0,14)};
}

function patchRuntime(runtime,config){
 runtime=only(runtime,"const DB = 'xmas-tree';","const DB = 'yn2606-tree';");
 // Scope original preference keys to this project.
 runtime=runtime.replace(/(const (?:GIFT|SETTINGS|GREETING|THEME|PALETTE|CAMERA_COLOR) = ')xmas-/g,'$1yn2606-tree-');
 runtime=only(runtime,/  const RUNTIME = [^]*?\n  const open =/,'  const CONFIG = globalThis.__XMAS_CONFIG;\n  const open =','offline helper removal');
 runtime=only(runtime,/  \/\*\* 礼物来自文件里内嵌的一份[^]*?  globalThis\.__xmasGiftReady = ready;/,()=>read(join(root,'src/tree-content.js')),'server-backed tree content');
 runtime=only(runtime,"const savedTheme = () => useTheme(recall(THEME), recall(PALETTE));","const savedTheme = () => useTheme(recall(THEME) || CONFIG.defaultTheme || 'galaxy', recall(PALETTE));");
 runtime=only(runtime,/  \/\*\* 把树上的照片、视频、字、音乐、祝福语、主题和音乐开关打包成礼物[^]*?\n  document\.addEventListener\('click', \(event\) => \{[^]*?\n  \}\);/,'','remove original sharing');
 return runtime;
}

function build(){
 getVendor();
 const config=configData();
 const source=read(join(vendor,'src/page.html'));
 let html=patchEngine(source);
 html=only(html,/<p data-astro-cid-6jukbrj4>12\.25 <span class="soft" data-countdown data-astro-cid-6jukbrj4><\/span><\/p>/,'','countdown');
 html=only(html,/<button type="button" class="pill" data-action="export" data-astro-cid-h63hbiql>[^<]*<\/button>/,'','offline sharing button');
 html=only(html,'data-credit="2026.12.25"','data-credit="示例班 · 2027"');
 html=only(html,'name="viewport" content="width=device-width, initial-scale=1"','name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"');
 const first='<button type="button" class="preset" data-theme-pick="rose"';
 html=only(html,first,'<button type="button" class="preset" data-theme-pick="galaxy" data-keys="#bca5ed,#ffdbac,#e8a8d2,#57c9ff" aria-pressed="true" data-astro-cid-bwl4645o><span class="swatch" aria-hidden="true" data-astro-cid-bwl4645o></span>炫彩星河</button>'+first);
 html=only(html,'data-theme-pick="rose" data-keys="#f03d99,#ff8f2e,#f03d99,#29a8ff" aria-pressed="true"','data-theme-pick="rose" data-keys="#f03d99,#ff8f2e,#f03d99,#29a8ff" aria-pressed="false"');
 html=html.replace(/<button\b[^>]*data-action="share"[^>]*>[^]*?<\/button>/g,'');
 html=html.replace(/<title>[^]*?<\/title>/,'<title>示例班 · 圣诞树</title>');
 const runtime=patchRuntime(read(join(vendor,'src/runtime.js')),config);
 const json=JSON.stringify(config).replace(/</g,'\\u003c');
 // The config is inline for early initialization without an extra request.
 html=only(html,/<script id="xmas-gift-runtime">[^]*?<\/script>/,()=>'<script>globalThis.__XMAS_CONFIG='+json+';</script><script id="xmas-gift-runtime">'+safeInline(runtime)+'</script>','runtime');
 html=only(html,'</head>','<link rel="stylesheet" href="./overrides.css"></head>');
 html=only(html,'</body>','<script src="./celebration.js" defer></script></body>');
 // All generated URLs are relative: work at /christmas-tree/ as well as a custom domain.
 rmSync(OUT,{recursive:true,force:true}); mkdirSync(ASSETS,{recursive:true});
 const lazy={};
 html=html.replace(/<script type="text\/plain" id="(xmas-asset-\d+)">([^<]*)<\/script>/g,(_,id,data)=>{lazy[id]=emit(id,'.lzma',Buffer.from(data,'base64'));return ''});
 assert.equal(Object.keys(lazy).length,3);
 html=only(html,/globalThis\.__xmasRaw=[^<]*?(?=<\/script>)/,()=>`const __xmasLazy=${JSON.stringify(lazy)};globalThis.__xmasRaw=ids=>Promise.all(ids.map(async id=>{const r=await fetch(__xmasLazy[id]);if(!r.ok)throw new Error("手势资源加载失败 "+r.status);return r.arrayBuffer()}));`,'lazy hand models');
 html=html.replace(/url\(data:font\/(woff2|woff);base64,([A-Za-z0-9+/=]+)\)/g,(_,fmt,data)=>`url(${emit('font','.'+fmt,Buffer.from(data,'base64'))})`);
 html=only(html,/<script type="importmap">([^<]*)<\/script>/,(_,json)=>{
   const map=JSON.parse(json);
   for(const [name,url] of Object.entries(map.imports))map.imports[name]=emit(name.replace('@xmas/','').split('.')[0],'.js',Buffer.from(url.slice(url.indexOf(',')+1),'base64'));
   return '<script type="importmap">'+JSON.stringify(map)+'</script>';
 },'module map');
 // Keep the bundled scene markup and controls; the visible scene title is hidden by overrides.css.
 assert(!/data:font\/|id="xmas-asset-|data:text\/javascript/.test(html));
 assert(!html.includes('data-action="export"'));assert(!html.includes('data-countdown data-astro'));
 writeFileSync(join(OUT,'index.html'),html);
 cpSync(join(root,'src/overrides.css'),join(OUT,'overrides.css'));
 cpSync(join(root,'src/celebration.js'),join(OUT,'celebration.js'));
 mkdirSync(join(OUT,'content'),{recursive:true});
 cpSync(join(root,'content/config.json'),join(OUT,'content/config.json'));
 cpSync(join(root,'LICENSE'),join(OUT,'LICENSE.txt'));
 cpSync(join(root,'licenses'),join(OUT,'licenses'),{recursive:true});
 writeFileSync(join(OUT,'.nojekyll'),'');
 console.log('Built static website:',(Buffer.byteLength(html)/1024).toFixed(1)+' KB HTML',readdirSync(ASSETS).length+' assets');
}
build();

