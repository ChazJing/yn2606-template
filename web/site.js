const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const staticSite=document.documentElement.dataset.staticSite==='1';
if(staticSite)document.querySelectorAll('[data-upload],#adminOpen').forEach(el=>{el.hidden=true});
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), small=matchMedia('(max-width:660px)');
let act='welcome', uploadScope='newyear', adminToken='', useAdmin=false, treeBatch=0, treeCount=0, paused=false, viewing=false;
let entries={newyear:[],tree:[]}, wishes=[], photos=[], lastWish=0;
let musicStarted=false;const music=$('#music');music.volume=.72;
const showMusic=()=>{$('#musicLabel').textContent=music.paused?'音乐':'播放中';$('#musicToggle').setAttribute('aria-pressed',String(!music.paused))};
music.addEventListener('play',showMusic);music.addEventListener('pause',showMusic);
function startMusic(){if(!music.getAttribute('src'))return;if(!musicStarted){musicStarted=true;music.play().catch(()=>{musicStarted=false;showMusic()})}}
$('#musicToggle').addEventListener('click',()=>{musicStarted=true;if(music.paused)music.play().catch(()=>{});else music.pause()});
async function api(path,opts={}){
 const response=await fetch(path,{...opts,headers:{...(opts.body?{'Content-Type':'application/json'}:{}),...(opts.token?{Authorization:'Bearer '+opts.token}:{}),...opts.headers}});
 const data=await response.json();if(!response.ok)throw Error(data.error||'操作未完成');return data;
}
async function refresh(scope){
 try{const data=await api(staticSite?'./data/'+scope+'.json':'/api/'+scope);entries[scope]=data.items;return data.items}catch{ return entries[scope]}
}
function activate(id,animate=true){
 if(!['welcome','newyear','tree'].includes(id))return;
 act=id;$$('.act').forEach(el=>{el.hidden=el.id!==id;el.classList.toggle('active',el.id===id)});
 $$('.site-header nav button').forEach(btn=>btn.dataset.go===id?btn.setAttribute('aria-current','page'):btn.removeAttribute('aria-current'));
 if(animate)window.scrollTo({top:0,behavior:'instant'});
 if(id==='newyear'){loadNewyear();resizeFireworks()}else {particles.length=0;rockets.length=0;$('#wishLayer').replaceChildren()}
 if(id==='tree')loadTree(false);else {$('#treeFrame').removeAttribute('src');$('#treeLoading').hidden=false}
 if(id==='welcome')drawStars();
}
$$('[data-go]').forEach(el=>el.addEventListener('click',event=>{event.preventDefault();startMusic();activate(el.dataset.go);history.replaceState(null,'','#'+el.dataset.go)}));
const stars=$('#welcomeSky'), starCtx=stars.getContext('2d');
function drawStars(){
 const r=stars.getBoundingClientRect();if(!r.width||!r.height)return;const d=Math.min(devicePixelRatio,2);stars.width=r.width*d;stars.height=r.height*d;starCtx.scale(d,d);
 let seed=2606;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<Math.min(300,Math.floor(r.width*r.height/3500));i++){let x=rand()*r.width,y=rand()*r.height,radius=.3+rand()*1.5;starCtx.fillStyle=`rgba(248,223,184,${.15+rand()*.65})`;starCtx.beginPath();starCtx.arc(x,y,radius,0,Math.PI*2);starCtx.fill();if(radius>1.7){starCtx.fillRect(x-4,y-.35,8,.7);starCtx.fillRect(x-.35,y-4,.7,8)}}
}
let tracks=[{el:$('#track0'),offset:0,index:0},{el:$('#track1'),offset:0,index:1}];
let logicalPhotoIndex=0;
const placeholders=Array.from({length:30},(_,i)=>({id:'placeholder-'+i,kind:'photo',text:'照片 '+(i+1)}));
function makePolaroid(item,i){
 const el=document.createElement('button');el.className='polaroid';el.type='button';el.style.setProperty('--y',(Math.sin(i*.91)*10)+'px');el.style.setProperty('--r',(Math.sin(i*1.31)*6)+'deg');
 if(item.url){const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.src=item.url;img.alt=item.text||'班级照片';el.append(img);el.addEventListener('click',()=>{startMusic();viewing=true;$('#viewerImage').src=item.url;$('#viewerText').textContent=[item.text,item.nickname&&'— '+item.nickname].filter(Boolean).join(' ');$('#viewer').showModal()});}
 else{const ph=document.createElement('div');ph.className='placeholder';const span=document.createElement('span');span.textContent=item.text;ph.append('✧',span);el.append(ph);if(!staticSite)el.addEventListener('click',()=>openUpload('newyear'));else el.disabled=true}
 const caption=document.createElement('small');caption.textContent=item.nickname||item.text||(item.url?'我们的瞬间':'照片占位');el.append(caption);return el;
}
function nextPhoto(){const list=photos.length?photos:placeholders;return list[(logicalPhotoIndex++)%list.length]}
function fillTracks(){
 logicalPhotoIndex=0;const count=Math.max(6,Math.ceil(innerWidth/(small.matches?105:100)/2)*2+3);
 tracks.forEach(t=>{t.offset=0;t.index=0;t.el.replaceChildren();t.el.style.transform='translateX(0)'});
 // Interleave initial slots so each row consumes the same shared ordering.
 for(let i=0;i<count;i++)for(const t of tracks)t.el.append(makePolaroid(nextPhoto(),t.index++));
}
let signature='';
async function loadNewyear(){
 const items=await refresh('newyear');
 wishes=items.filter(i=>i.kind==='wish');photos=items.filter(i=>i.kind==='photo');
 const sig=photos.map(p=>p.id).join(',');
 if(sig!==signature||!tracks[0].el.children.length){signature=sig;fillTracks()}
}
$('#pausePhotos').addEventListener('click',()=>{paused=!paused;$('#pausePhotos').textContent=paused?'继续滚动':'暂停滚动';$('#pausePhotos').setAttribute('aria-pressed',String(paused))});
$('#viewer').addEventListener('close',()=>{viewing=false;$('#viewerImage').removeAttribute('src')});
function scrollPhotos(dt){
 if(paused||viewing||reduced.matches||act!=='newyear')return;
 for(const t of tracks){
  if(t.el.children.length<2)continue;
  const first=t.el.firstElementChild;const width=first.offsetWidth+parseFloat(getComputedStyle(t.el).gap||'0');
  t.offset+=dt*(small.matches?25:37);
  if(width>0&&t.offset>=width){t.offset-=width;first.remove();t.el.append(makePolaroid(nextPhoto(),t.index++))}
  t.el.style.transform=`translateX(${-t.offset}px)`;
 }
}
const fw=$('#fireworks'),ctx=fw.getContext('2d'),particles=[],rockets=[];
let W=0,H=0,dpr=1,elapsed=0,lane=0;
const colors=['#ffd59b','#ff9fba','#a7d9ff','#b8a9ff','#ffa95c','#9de8ca','#fff6c9'];
function resizeFireworks(){const {width,height}=fw.getBoundingClientRect();if(!width||!height)return;W=width;H=height;dpr=Math.min(devicePixelRatio,small.matches?1.25:1.8);fw.width=W*dpr;fw.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);particles.length=0;rockets.length=0;elapsed=0;if(reduced.matches){for(let i=0;i<3;i++){ctx.fillStyle=colors[i];ctx.font='32px serif';ctx.fillText('✦',W*(i+1)/4,H*.55);showWish(W*(i+1)/4,H*.6)}}}
function random(min,max){return min+Math.random()*(max-min)}
function launch(){
 const lanes=small.matches?3:10, idx=lane++%lanes;
 let x=W*(.06+.88*(idx+.5)/lanes),y=H*random(.37,.66);
 if(idx%2)x+=random(-10,10);
 rockets.push({x0:x+random(-30,30),x,y0:H+15,y,t:0,life:random(.8,1.4),color:colors[idx%colors.length],lane:idx});
}
function showWish(x,y,laneId='static-'+x){
 for(const old of $('#wishLayer').children)if(old.dataset.lane===String(laneId))old.remove();
 const wish=wishes.length?wishes[lastWish++%wishes.length]:{text:'祝福语'+(++lastWish%12||12),nickname:''};
 const el=document.createElement('div');el.className='wish-tag';el.dataset.lane=String(laneId);el.style.left=clamp(x,small.matches?60:118,W-(small.matches?60:118))+'px';el.style.top=Math.min(H-28,y+45)+'px';
 const title=document.createElement('b');title.textContent=wish.text;el.append(title);if(wish.nickname){const sub=document.createElement('small');sub.textContent='— '+wish.nickname;el.append(sub)}
 $('#wishLayer').append(el);setTimeout(()=>el.remove(),4800);
}
function clamp(n,min,max){return Math.max(min,Math.min(n,max))}
function explode(r){
 const count=small.matches?60:115, style=lane%3;
 for(let i=0;i<count;i++){const angle=style===0?i/count*Math.PI*2+random(-.07,.07):random(0,Math.PI*2);const speed=random(35,small.matches?125:170)*(style===2?(.5+.5*Math.abs(Math.sin(angle*5))):1);
 particles.push({x:r.x,y:r.y,px:r.x,py:r.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:random(1.3,2.8),age:0,color:Math.random()<.16?'#fff2d2':r.color,size:random(.7,1.8)});}
 showWish(r.x,r.y,r.lane);
}
function fireStep(dt){
 if(act!=='newyear'||reduced.matches||!W)return;
 elapsed+=dt;const interval=small.matches?1.25:.50;
 if(elapsed>=interval){elapsed=0;launch()}
 ctx.clearRect(0,0,W,H);
 ctx.globalCompositeOperation='screen';
 for(let i=rockets.length-1;i>=0;i--){const p=rockets[i];p.t+=dt;const a=Math.min(1,p.t/p.life),y=p.y0+(p.y-p.y0)*(1-(1-a)**2),x=p.x0+(p.x-p.x0)*a;
 ctx.strokeStyle=p.color;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+18);ctx.stroke();ctx.fillStyle='#fff5ce';ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();
 if(a===1){explode(p);rockets.splice(i,1)}}
 for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.age+=dt;if(p.age>=p.life){particles.splice(i,1);continue}p.px=p.x;p.py=p.y;p.vx*=Math.exp(-.65*dt);p.vy=p.vy*Math.exp(-.65*dt)+27*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;ctx.globalAlpha=(1-p.age/p.life)**.65;ctx.strokeStyle=p.color;ctx.lineWidth=p.size;ctx.beginPath();ctx.moveTo(p.px,p.py);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size)}
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
}
let previous=0;function animate(now){const dt=Math.min(.05,Math.max(0,(now-previous)/1000));previous=now;scrollPhotos(dt);fireStep(dt);requestAnimationFrame(animate)}requestAnimationFrame(animate);
addEventListener('resize',()=>{if(act==='welcome')drawStars();if(act==='newyear'){resizeFireworks();fillTracks()}});
let treeLoadId=0;
async function loadTree(next){
 const id=++treeLoadId,items=await refresh('tree');if(id!==treeLoadId||act!=='tree')return;
 treeCount=Math.max(1,Math.ceil(items.length/24));treeBatch=next?(treeBatch+1)%treeCount:treeBatch%treeCount;
 $('#nextTree').disabled=treeCount===1;$('#nextTree').textContent=treeCount===1?'全部挂饰':`下一组挂饰 ${treeBatch+1}/${treeCount}`;
 $('#treeLoading').hidden=false;
 $('#treeFrame').src='./tree/index.html?batch='+treeBatch+(staticSite?'&static=1':'')+'&v='+Date.now();
}
$('#treeFrame').addEventListener('load',()=>{$('#treeLoading').hidden=true});
$('#nextTree').addEventListener('click',()=>loadTree(true));
setInterval(()=>{if(act==='newyear')loadNewyear()},30000);
const upload=$('#uploadDialog'),form=$('#uploadForm');
function openUpload(scope,admin=false){
 if(staticSite)return;
 uploadScope=scope;useAdmin=admin;form.reset();$('#contentKind').value='wish';$('#photoInput').hidden=true;$('#counter').textContent='0 / 50';$('#uploadStatus').textContent='';
 form.elements.password.required=!admin;form.elements.password.closest('label').hidden=admin;$('#uploadHeading').textContent=scope==='newyear'?'留下新年祝福':'挂上你的心意';upload.showModal()
}
$$('[data-upload]').forEach(b=>b.addEventListener('click',()=>openUpload(b.dataset.upload)));
$$('[data-close]').forEach(b=>b.addEventListener('click',()=>$('#'+b.dataset.close).close()));
$('#contentKind').addEventListener('change',()=>{$('#photoInput').hidden=$('#contentKind').value!=='photo'});
form.elements.text.addEventListener('input',()=>{$('#counter').textContent=Array.from(form.elements.text.value).length+' / 50'});
async function compress(file){
 if(!file||!file.size)throw Error('请选择照片');if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请使用 JPG、PNG 或 WebP 照片');
 // Original file bytes are not capped. Resize and re-encode locally so the server
 // receives a bounded image, even when the selected original is much larger.
 const image=await createImageBitmap(file);
 const scale=Math.min(1,1600/Math.max(image.width,image.height)),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
 const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(image,0,0,canvas.width,canvas.height);image.close();
 const maxBase64=Math.floor(4*1024*1024/3)*4;
 for(const quality of [.83,.72,.58,.42,.25]){
  const url=canvas.toDataURL('image/jpeg',quality);
  if(url.startsWith('data:image/jpeg;base64,')&&url.length-23<=maxBase64)return url;
 }
 throw Error('这张照片暂时无法压缩，请尝试截图或更换照片。');
}
form.addEventListener('submit',async e=>{
 e.preventDefault();const btn=form.querySelector('[type=submit]'),status=$('#uploadStatus');btn.disabled=true;status.textContent='正在提交…';
 try{
 const p={kind:form.elements.kind.value,text:form.elements.text.value.trim(),nickname:form.elements.nickname.value.trim()};
 if(p.kind==='wish'&&!p.text)throw Error('请先写一句祝福');if(Array.from(p.text).length>50)throw Error('祝福语最多 50 字');if(p.kind==='photo')p.image=await compress(form.elements.image.files[0]);
 const token=useAdmin?adminToken:(await api('/api/login',{method:'POST',body:JSON.stringify({role:'upload',password:form.elements.password.value})})).token;
 const {item}=await api('/api/'+uploadScope,{method:'POST',token,body:JSON.stringify(p)});
 status.textContent=item.status==='published'?'心意已收到，已展示！':'心意已收到，审核后展示。';form.elements.password.value='';
 if(useAdmin)await loadAdmin();if(act==='newyear')await loadNewyear();if(act==='tree'&&item.status==='published')await loadTree(false);
 setTimeout(()=>{if(upload.open)upload.close()},1300);
 }catch(err){status.textContent=err.message}finally{btn.disabled=false}
});
const admin=$('#adminDialog');
$('#adminOpen').addEventListener('click',()=>{admin.showModal();if(adminToken)loadAdmin()});
$('#adminLogin').addEventListener('submit',async e=>{e.preventDefault();const status=$('#adminStatus');try{adminToken=(await api('/api/login',{method:'POST',body:JSON.stringify({role:'admin',password:e.target.elements.password.value})})).token;e.target.reset();$('#adminLogin').hidden=true;$('#adminPanel').hidden=false;await loadAdmin()}catch(err){status.textContent=err.message}});
$('#adminLogout').addEventListener('click',()=>{adminToken='';$('#adminLogin').hidden=false;$('#adminPanel').hidden=true;$('#adminList').replaceChildren()});
$('#adminScope').addEventListener('change',loadAdmin);
$('#adminAdd').addEventListener('click',()=>openUpload($('#adminScope').value,true));
$('#adminImport').addEventListener('click',()=>$('#wishFile').click());
$('#wishFile').addEventListener('change',async()=>{
 const input=$('#wishFile'),file=input.files[0],status=$('#adminStatus'),btn=$('#adminImport'),scope=$('#adminScope').value;
 if(!file)return;btn.disabled=true;status.textContent='正在导入祝福语…';
 try{
  if(file.size>1024*1024)throw Error('导入文件不得超过 1 MB');
  let data;try{data=JSON.parse((await file.text()).replace(/^\uFEFF/,''))}catch{throw Error('请选择有效的 JSON 祝福语文件')}
  if(!data||data.scope!==scope)throw Error('文件与当前页面不匹配，请切换到对应页面后再导入');
  const result=await api('/api/'+scope+'/import',{method:'POST',token:adminToken,body:JSON.stringify(data)});
  await loadAdmin();status.textContent='成功追加 '+result.imported+' 条，所有重复内容均保留。';
  if(act==='newyear')await loadNewyear();if(act==='tree')await loadTree(false);
 }catch(e){status.textContent=e.message}finally{input.value='';btn.disabled=false}
});

const node=(tag,txt)=>{const el=document.createElement(tag);if(txt!=null)el.textContent=txt;return el};
async function loadAdmin(){
 const scope=$('#adminScope').value,status=$('#adminStatus'),list=$('#adminList');
 try{const {items}=await api('/api/'+scope+'?admin=1',{token:adminToken});list.replaceChildren();status.textContent=items.length+' 条内容';
 for(const item of items){
 const row=node('article');row.className='admin-item';const preview=node('div');
 if(item.url){const img=node('img');img.alt='照片预览';fetch(item.url,{headers:{Authorization:'Bearer '+adminToken}}).then(r=>r.ok?r.blob():null).then(b=>{if(!b)return;const url=URL.createObjectURL(b);img.onload=()=>URL.revokeObjectURL(url);img.src=url}).catch(()=>{});preview.append(img)}
 else preview.textContent='祝福语';preview.append(node('p',item.status==='pending'?'待审核':'已展示'));row.append(preview);
 const fields=node('div');fields.className='fields';
 const text=node('textarea');text.maxLength=50;text.value=item.text;text.setAttribute('aria-label','祝福语或说明');
 const nick=node('input');nick.maxLength=20;nick.value=item.nickname;nick.setAttribute('aria-label','昵称');nick.placeholder='昵称';
 const pos=node('input');pos.type='number';pos.value=item.position;pos.setAttribute('aria-label','排序');
 const select=node('select');for(const [v,label] of [['published','已展示'],['pending','待审核']]){const opt=node('option',label);opt.value=v;select.append(opt)}select.value=item.status;select.setAttribute('aria-label','审核状态');fields.append(text,nick,pos,select);
 const actions=node('div');actions.className='actions';const save=node('button','保存'),del=node('button','删除');
 save.addEventListener('click',()=>change('PATCH',{text:text.value,nickname:nick.value,position:Number(pos.value),status:select.value}));del.addEventListener('click',()=>{if(confirm('确定删除这条内容？'))change('DELETE')});
 async function change(method,body){try{await api('/api/'+scope+'/'+item.id,{method,token:adminToken,...(body?{body:JSON.stringify(body)}:{})});await loadAdmin();if(act==='newyear')await loadNewyear();if(act==='tree')await loadTree(false)}catch(e){status.textContent=e.message}}
 actions.append(save,del);fields.append(actions);row.append(fields);list.append(row);
 }
 }catch(err){status.textContent=err.message}
}
const initial=location.hash.slice(1);activate(['newyear','tree'].includes(initial)?initial:'welcome',false);
