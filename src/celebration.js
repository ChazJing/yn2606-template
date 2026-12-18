// Independently implemented celebration cursor; no Pro component or license key required.
(() => {
  const stage = document.querySelector('xmas-tree');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!stage) return;
  const canvas=document.createElement('canvas'); canvas.className='celebration-canvas';canvas.setAttribute('aria-hidden','true');
  stage.append(canvas);
  const ctx=canvas.getContext('2d'); if (!ctx) return;
  const palettes={
    galaxy:['#efd3a2','#d9edff','#e6a3d7','#a4aafa','#9cf3dd','#f7f1e6'],
    rose:['#f8d49c','#f6c3d9','#cce8fd','#eb94bb','#f8eee0'],
    pine:['#f8d496','#94deb1','#fca4a4','#cde8d9'],
    frost:['#a4d7ff','#e0eaff','#bbcaff','#e2fcff'],
    dream:['#e0b3fc','#c5beff','#b0dcff','#ffbae7'],
    champagne:['#ffe2b2','#edc387','#fff4e0','#e8b2a0']
  };
  const particles=[];let raf=0,lastFrame=0,lastPoint=null,W=0,H=0;
  const limit=matchMedia('(pointer:coarse)').matches?100:270;
  const rand=(lo,hi)=>lo+Math.random()*(hi-lo);
  const colors=()=> stage.dataset.theme==='custom' && stage.dataset.palette ? stage.dataset.palette.split(',').concat('#f4e1c0','#f5f5ff') : palettes[stage.dataset.theme]||palettes.galaxy;
  function resize() {
    const rect=stage.getBoundingClientRect();
    W=rect.width;H=rect.height;
    const dpr=Math.min(devicePixelRatio||1,1.75);
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  new ResizeObserver(resize).observe(stage);resize();
  function spawn(x,y,count,burst,vx=0,vy=0){
    if(motion.matches || stage.hasAttribute('data-clean'))return;
    const list=colors();
    for(let i=0;i<count;i++){
      if(particles.length>=limit) particles.shift();
      const angle=rand(0,Math.PI*2),speed=burst?rand(65,310):rand(13,66);
      const width=rand(burst?2.8:2,burst?7.2:5.9);
      particles.push({x,y,vx:Math.cos(angle)*speed+vx*.1,vy:Math.sin(angle)*speed+vy*.08-(burst?55:17),
        w:width,h:width*rand(.32,1.25),rot:rand(0,Math.PI*2),spin:rand(-5,5),flip:rand(0,6.28),flop:rand(3,9),
        color:list[(Math.random()*list.length)|0],life:rand(burst?.85:.5,burst?1.9:1.45),age:0,
        phase:rand(0,6.28),shape:Math.random()<.22?'circle':'strip'});
    }
    if(!raf){lastFrame=performance.now();raf=requestAnimationFrame(frame);}
  }
  function frame(now){
    const dt=Math.min(.05,Math.max(0,(now-lastFrame)/1000));lastFrame=now;
    ctx.clearRect(0,0,W,H);
    if(motion.matches||stage.hasAttribute('data-clean')) {particles.length=0;raf=0;return}
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];p.age+=dt;
      if(p.age>=p.life){particles.splice(i,1);continue;}
      p.vx*=Math.exp(-1.8*dt);p.vy=p.vy*Math.exp(-1.4*dt)+95*dt; p.x+=(p.vx+12*Math.sin(p.age*6+p.phase))*dt;p.y+=p.vy*dt;
      p.rot+=p.spin*dt;p.flip+=p.flop*dt;
      const facing=Math.cos(p.flip),alpha=Math.min(1,(p.life-p.age)/.38);
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.scale(Math.max(.13,Math.abs(facing)),1);ctx.globalAlpha=alpha*(.62+.38*Math.abs(facing));
      ctx.fillStyle=p.color;ctx.shadowBlur=1.8;ctx.shadowColor=p.color;
      if(p.shape==='circle'){ctx.beginPath();ctx.ellipse(0,0,p.w*.48,p.h*.48,0,0,Math.PI*2);ctx.fill();}
      else ctx.fillRect(-p.w*.5,-p.h*.5,p.w,p.h);
      ctx.shadowBlur=0;ctx.globalAlpha=alpha*.35;ctx.fillStyle='#fff';ctx.fillRect(-p.w*.5,-p.h*.5,p.w,Math.min(1,p.h*.35));ctx.restore();
    }
    raf=particles.length?requestAnimationFrame(frame):0;
  }
  function coords(event){const r=stage.getBoundingClientRect();return {x:event.clientX-r.left,y:event.clientY-r.top}}
  stage.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||motion.matches||event.target.closest?.('input,button,[popover]')){lastPoint=null;return;}
    const point=coords(event),now=performance.now();
    if(lastPoint){const dx=point.x-lastPoint.x,dy=point.y-lastPoint.y,dist=Math.hypot(dx,dy);
      if(dist>=8 && now-lastPoint.t>=14){const ms=Math.max(18,now-lastPoint.t);spawn(point.x,point.y,Math.min(7,Math.ceil(dist/10)),false,dx/ms*1000,dy/ms*1000);lastPoint={...point,t:now};}
    } else lastPoint={...point,t:now};
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{lastPoint=null});
  stage.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.target.closest?.('input,button,[popover]'))return;
    const p=coords(event);spawn(p.x,p.y,event.pointerType==='touch'?28:58,true);
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){particles.length=0;lastPoint=null;cancelAnimationFrame(raf);raf=0;ctx.clearRect(0,0,W,H);}});
})();
