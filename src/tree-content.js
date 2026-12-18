  // Only the current batch is cached in IndexedDB for the existing 3D engine.
  // Backend content is authoritative; theme and palette remain local preferences.
  const ready = (async () => {
    const staticSite=new URLSearchParams(location.search).get('static')==='1';
    const batch=Math.max(0,Number.parseInt(new URLSearchParams(location.search).get('batch')||'0',10)||0);
    const card=async(text,nickname,placeholder=false)=>{
      const c=document.createElement('canvas');c.width=504;c.height=620;
      const ctx=c.getContext('2d');
      const gradient=ctx.createLinearGradient(0,0,504,620);gradient.addColorStop(0,'#322242');gradient.addColorStop(.55,'#795160');gradient.addColorStop(1,'#b88983');
      ctx.fillStyle='#f9ead2';ctx.fillRect(0,0,504,620);ctx.fillStyle=gradient;ctx.fillRect(16,16,472,530);
      ctx.strokeStyle='#f8db9a';ctx.lineWidth=2;ctx.strokeRect(28,28,448,506);
      ctx.textAlign='center';ctx.fillStyle='#fbe7b9';ctx.font='30px serif';ctx.fillText('✧  示例班  ✧',252,106);
      const chars=Array.from(text||''),lines=[];while(chars.length)lines.push(chars.splice(0,9).join(''));
      ctx.font='36px "Noto Sans SC", sans-serif';ctx.fillStyle='#fff2dc';let y=300-(lines.length-1)*27;
      for(const line of lines){ctx.fillText(line,252,y,428);y+=55}
      ctx.font='23px sans-serif';ctx.fillText(placeholder?'待填充':nickname?'— '+nickname:'新年快乐',252,480,420);
      ctx.fillStyle='#573f4c';ctx.font='28px serif';ctx.fillText('2027 · 圣诞树',252,591);
      return new Promise(ok=>c.toBlob(ok,'image/jpeg',.86));
    };
    let batchItems=[];
    try{
      const response=await fetch(staticSite?'../data/tree.json':'/api/tree',{cache:'no-store'});
      if(!response.ok)throw Error('内容加载失败');
      const data=await response.json();batchItems=data.items.slice(batch*24,(batch+1)*24);
    }catch(error){console.warn('树的服务端内容暂不可用',error)}
    if(!batchItems.length)batchItems=Array.from({length:8},(_,i)=>({id:'placeholder-'+i,kind:'wish',text:i<4?'照片 '+(i+1):'祝福语 '+(i-3),placeholder:true}));
    const cards=await Promise.allSettled(batchItems.map(async(item,index)=>{
      let blob;
      if(item.kind==='photo'){const r=await fetch(staticSite?new URL(item.url,new URL('../',location.href)):item.url);if(!r.ok)throw Error('照片加载失败');blob=await r.blob()}
      else blob=await card(item.text,item.nickname,item.placeholder);
      if(!blob)throw Error('挂饰生成失败');
      return {id:'yn2606-'+item.id,kind:'photo',blob,caption:item.kind==='photo'?[item.text,item.nickname].filter(Boolean).join(' · '):item.text,added:index};
    }));
    const db=await open();
    try{
      const tx=db.transaction([PHOTOS,MUSIC],'readwrite'),shelf=tx.objectStore(PHOTOS);
      shelf.clear();tx.objectStore(MUSIC).delete(TRACK);
      for(const result of cards)if(result.status==='fulfilled')shelf.put(result.value);
      await new Promise((ok,fail)=>{tx.oncomplete=ok;tx.onerror=tx.onabort=()=>fail(tx.error)});
      remember(GREETING,'');
    }finally{db.close()}
    return {music:false};
  })().catch(error=>{console.warn('树的内容未加载',error);return {music:false}});
  globalThis.__xmasGiftReady = ready;
