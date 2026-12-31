'use strict';
(async()=>{
 const $=elem,cards=[...document.querySelectorAll('article')],canvases=cards.map(e=>e.querySelector('canvas'));
 const scene=new T.Scene(),p={g:group(scene)};
 scene.background=new T.Color(0x1a1d25);
 scene.add(new T.HemisphereLight(0xffeee9,0xad92c0,1.97),sun2.clone());
 panel(scene,0x333340,0,-.018,5,48,34).rotation.x=-Math.PI/2;
 const grid=new T.GridHelper(32,16,0x47455a,0x424050);grid.position.z=5;scene.add(grid);
 cuboid(scene,0x191725,0,.18,-1,12,.36,3.5);cuboid(scene,0xf78367,0,.32,.74,12,.05,.05);
 let angle=2.56,pitch=.49,running=false,ready=false,stamp=0;
 settings.lite=false;
 function camera(){
   const r=20.7;
   cam.position.set(r*Math.sin(angle)*Math.cos(pitch),1+r*Math.sin(pitch),5.6+r*Math.cos(angle)*Math.cos(pitch));
   cam.aspect=1.6;cam.fov=44;cam.lookAt(0,1,5.6);cam.updateProjectionMatrix()
 }
 function draw(i,t){
   settings.crowdMode=i?'full':'slices';
   Performers.audience(p,t,true);
   renderer.render(scene,cam);canvases[i].getContext('2d').drawImage(view,0,0)
 }
 function reset(){
   settings.guests=+$('size').value;
   const w=+$('res').value;
   renderer.setSize(w,w/1.6,false);camera();
   cards.forEach((card,i)=>{
     const c=canvases[i];c.width=w;c.height=w/1.6;
     draw(i,0);
     const b=cost((i?p.crowd:p.sliced).root);
     card.querySelector('.detail').textContent=fmt(b.total)+' GPU estimate ('+fmt(b.images)+' textures + '+fmt(b.meshBytes)+' buffers) · '+b.tri.toLocaleString()+' triangles';
     card.querySelector('output').textContent='— FPS'
   });
   $('report').textContent='Ready to test '+settings.guests+' people.'
 }
 const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 async function test(){
  if(running||!ready)return;
  running=true;
  for(const n of ['size','res','run'])$(n).disabled=true;
  const rates=[];
  try{
    reset();
    for(let i=0;i<2;i++){
      const card=cards[i],out=card.querySelector('output');card.classList.add('active');
      $('report').textContent='Testing '+(i?'full 3D':'depth slices')+' · '+(i+1)+' of 2';
      for(let k=0;k<3;k++){await next();draw(i,0)}
      let start=await next(),end=start,n=0;
      while(end-start<3000||n<4){
        if(document.hidden)throw Error('Test interrupted. Keep this tab visible and rerun.');
        draw(i,(end-start)/1000);end=await next();n++;
        out.textContent=(1000*n/(end-start)).toFixed(1)+' FPS'
      }
      rates.push(1000*n/(end-start));card.classList.remove('active')
    }
    $('report').textContent='Completed · '+settings.guests+' spectators at '+view.width+' × '+view.height+' · '+rates.map(v=>v.toFixed(1)).join(' vs ')+' FPS';
  }catch(e){$('report').textContent=e.message}
  finally{
    for(const n of ['size','res','run'])$(n).disabled=false;
    for(const card of cards)card.classList.remove('active');
    running=false;stamp=performance.now()
  }
 }
 function preview(now){
   if(!running&&ready&&now-stamp>55&&!document.hidden){
     stamp=now;camera();draw(0,now*.001);draw(1,now*.001)
   }
   requestAnimationFrame(preview)
 }
 for(const c of canvases){
  c.onpointerdown=e=>c.setPointerCapture(e.pointerId);
  c.onpointermove=e=>{
   if(running||!c.hasPointerCapture(e.pointerId))return;
   angle-=e.movementX*.013;pitch=clamp(pitch+e.movementY*.007,.02,1.51);
   cards.forEach(card=>card.querySelector('output').textContent='— FPS');$('report').textContent='Angle changed. Run a new test.'
  }
 }
 await Crowd.build(p);
 const start=performance.now();
 while(!Performers.rigs[0]||!Performers.rigs[1]){
   if(performance.now()-start>45000)throw Error('Could not load reference meshes.');
   await next()
 }
 ready=true;reset();$('size').onchange=$('res').onchange=reset;$('run').disabled=false;$('run').onclick=test;
 requestAnimationFrame(preview);await test()
})().catch(e=>{elem('report').textContent=e.message;console.error(e)})
