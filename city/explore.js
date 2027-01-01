'use strict';
(()=>{
const $=elem;
const symbols={
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 roam:'M5 16a2 2 0 1 0 0 4 2 2 0 1 0 0-4M7 18h10a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h9m-2-3 4 3-4 3',
 drone:'M5 5l14 14M5 19 19 5M2 5a3 3 0 1 1 6 0 3 3 0 1 1-6 0M16 5a3 3 0 1 1 6 0 3 3 0 1 1-6 0M2 19a3 3 0 1 1 6 0 3 3 0 1 1-6 0M16 19a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
 swing:'M11 3a9 9 0 1 1-8 12M10 8l6 4-6 4zM3 10h2M5 6l1 1',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.25Q12 12.5 12 14m0 3h.01',
 tune:'M3 6h7m4 0h7M3 17h12m4 0h2M14 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M19 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 full:'M9 3H3v6M15 3h6v6M3 15v6h6m6 0h6v-6',close:'M5 5l14 14M19 5L5 19',
 walk:'M15 4a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0 M6 13l1-4 5-2 4 5h3M12 8l-2 7-5 6M10 14l5 2 2 6',
 fly:'M3 10L21 3l-7 18-3.5-7.5L3 10zm8 3L21 3',
 orbit:'M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M19 10Q28 16 11 20Q-3 22 5 10Q10 2 17 3l-1 4m1-4-4-1',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16M15 5v16',
 pause:'M8 5v14M16 5v14',play:'M6 4l13 8-13 8z',
 light:'M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zm1 4h4',
};
function icon(n){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(n==='pause'?3:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[n]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(n=>n.insertAdjacentHTML('afterbegin',icon(n.dataset.i)));
const labels={roam:'Free roam',drone:'Cinematic drone',swing:'Window flyby'};
let rail=0,rate=1,bank=0;
const touring=()=>Object.hasOwn(labels,mode);
const modes=['walk','fly','orbit','roam','drone','swing'],held=new Set(),joy=[0,0],params=new URLSearchParams(location.search);
let mode='orbit',yaw=0,tilt=0,az=.52,radius=10,lift=0,stopped=0,last=0,drag=null,tipTimer,auto=true;
let ready=false,frames=0,displayTime=0,scale=1,fps=0;
const pointing=new V3(),forward=new V3(),lateral=new V3(),anchor=new V3();
function tip(text,ms=3300){$('hint').textContent=text;clearTimeout(tipTimer);tipTimer=setTimeout(()=>$('hint').textContent='',ms)}
function togglePause(){
 const b=$('pauseCity');
 const txt=settings.playing?'Pause activity':'Play activity';
 b.innerHTML=icon(settings.playing?'pause':'play');b.title=txt;b.setAttribute('aria-label',txt)
}
settings.playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;togglePause();
$('statepower').onchange=e=>{
 places[focusId].power=e.target.value;
 if(e.target.value==='on'&&!settings.lights)$('light').click();
 redraw()
};
$('devicePower').onchange=e=>{places[focusId].screenOff=e.target.value==='off';redraw()};
function panelInfo(){
 const p=places[focusId],id=p.id;
 $('statepower').value=p.power||'on';
 $('deviceLine').style.display=displays[id]?'':'none';
 $('deviceLabel').textContent=displays[id]?.[0]===2?'Laptop':'Television';
 $('devicePower').value=p.screenOff?'off':'on';
 $('placeName').textContent=p.s.name;
 $('compare').href='compare.html?scene='+(id+1);
 $('summary').textContent=(p.y<1?'Street level':'Level '+(Math.round((p.y-.14)/3.5)+1))+' · '+p.s.group+' · 25 shared camera angles';
 document.title=p.s.name+' · Parallax City';
 const url=new URL(location.href);url.searchParams.set('scene',id+1);if(touring())url.searchParams.set('mode',mode);
 history.replaceState(null,'',url)
}
function selectMode(m,notify=true){
 if(m==='fly'&&mode==='orbit'&&notify){cam.position.y=18;tilt=-.44}
 mode=m;rate=1;bank=0;rail=0;
 $('tourLabel').hidden=!touring();
 if(touring()){
  const start=Tours.shot(m,0);yaw=start.yaw;tilt=start.tilt;bank=start.roll;
  $('sequence').textContent=labels[m];
  if(notify){settings.playing=true;togglePause()}
 }
 const u=new URL(location.href);
 if(touring()||m==='fly'||m==='walk')u.searchParams.set('mode',m);else u.searchParams.delete('mode');
 history.replaceState(null,'',u);
 held.clear();joy.fill(0);drag=null;
 if(m==='walk'){
  const p=cam.position;let ox=p.x,oz=p.z;
  if(blocked(ox,oz,1.79)){
    outer:for(let radius=.5;radius<18;radius+=.5)for(let i=0;i<32;i++){
     let a=TAU*i/32;const x=ox+radius*cos(a),z=oz+radius*sin(a);
     if(!blocked(x,z,1.79)){p.x=x;p.z=z;break outer}
    }
  }
  p.y=1.79;tilt=clamp(tilt,-.21,.21)
 }
 if(m==='orbit'){
  az=.70;radius=10.0;lift=.035;auto=true;stopped=0
 }
 for(let k of modes)$(k).setAttribute('aria-pressed',m===k);
 $('hud').classList.toggle('roam',m==='walk'||m==='fly');
 if(notify)tip(touring()?'Drag or use WASD to take control':m==='fly'?'WASD to fly · E up · Q down · Shift to speed up':m==='walk'?'WASD to walk · Drag to look around':'Drag to orbit · Scroll to zoom')
}
function go(id){
 redraw();
 focusId=(id+places.length)%places.length;panelInfo();selectMode('orbit',false);
 for(let d of document.querySelectorAll('dialog[open]'))d.close();
 updateCamera(0);
}
function blocked(x,z,y){
 if(Math.abs(x)>140||Math.abs(z)>100)return true;
 for(let [cx,cz,w,d,roof] of walls)if(y<roof+1.65&&Math.abs(x-cx)<w+.18&&Math.abs(z-cz)<d+.18)return true;
 return false
}
function step(dx,dy,dz){
 const p=cam.position,ny=mode==='walk'?1.79:clamp(p.y+dy,1.05,77);
 if(!blocked(p.x,p.z,ny))p.y=ny;
 if(!blocked(p.x+dx,p.z,p.y))p.x+=dx;
 if(!blocked(p.x,p.z+dz,p.y))p.z+=dz
}
function updateCamera(dt){
 const down=(...keys)=>keys.some(k=>held.has(k))?1:0;
 const f=down('w','arrowup')-down('s','arrowdown')-joy[1],r=down('d','arrowright')-down('a','arrowleft')+joy[0];
 const up=down('e')-down('q');
 if(touring()&&(f||r||up)){
   const keys=[...held];selectMode(mode==='roam'&&!up?'walk':'fly',false);for(const k of keys)held.add(k)
 }
 if(mode==='orbit'&&(f||r||up)){
  const save=[...held];selectMode(up?'fly':'walk',false);for(let k of save)held.add(k)
 }
 if(mode==='orbit'){
  let p=places[focusId];
  if(auto&&settings.playing&&!drag){
   stopped+=dt;
   az=.72+.90*sin(stopped*.115-.022)
  }
  const a=p.a+az,wide=clamp(1.32/cam.aspect,1,1.82);
  // Never start manual travel from beyond the city limits after zooming out.
  const dist=Math.min(19,radius*wide,139.9-Math.abs(p.x),99.9-Math.abs(p.z));
  anchor.set(p.x,p.y+2.12,p.z);
  cam.position.set(anchor.x+dist*cos(a-Math.PI/2)*cos(lift),anchor.y+dist*sin(lift),anchor.z+dist*cos(a)*cos(lift));
  cam.position.y=Math.max(cam.position.y,.78);
  yaw=a;tilt=Math.atan2(anchor.y-cam.position.y,dist*cos(lift));
 }else{
   let targetId;
   if(touring()){
     const q=Tours.shot(mode,rail);
     if(settings.playing)rail=(rail+dt*q.speed*settings.speed)%Tours.paths[mode].length;
     rate=1-.81*q.ease;
     if(q.ease>.24)targetId=q.stop;
     cam.position.copy(q.pos);
     const mixView=rail===0||!tick?1:settings.playing?1-Math.exp(-dt*7):0;
     yaw+=Math.atan2(sin(q.yaw-yaw),cos(q.yaw-yaw))*mixView;
     tilt+=(q.tilt-tilt)*mixView;bank+=(q.roll-bank)*mixView;
     $('rate').textContent=(rate*settings.speed).toFixed(2)+'×'
   }else{
   let speed=(held.has('shift')?2.5:1)*(mode==='fly'?11:4.5)*settings.speed*dt;
   forward.set(-sin(yaw),mode==='fly'?sin(tilt):0,-cos(yaw));lateral.set(cos(yaw),0,-sin(yaw));
   pointing.copy(forward).multiplyScalar(f).addScaledVector(lateral,r);pointing.y+=up;
   pointing.clampLength(0,1).multiplyScalar(speed);step(pointing.x,pointing.y,pointing.z);
   }
   const distance=p=>Math.hypot(cam.position.x-p.x,cam.position.z-p.z,cam.position.y-p.y-2);
   let nearest=places[focusId],dist=distance(nearest);
   for(let p of places){
    let d=distance(p);
    if(d+.75<dist){dist=d;nearest=p}
   }
   if(targetId!==undefined)nearest=places[targetId];
   if(nearest.id!==focusId){focusId=nearest.id;panelInfo()}
 }
 cam.rotation.set(tilt,yaw,bank,'YXZ');cam.updateMatrixWorld();
 skyDome.position.copy(cam.position)
}
function takeControl(){
 if(touring())selectMode(mode==='roam'?'walk':'fly',false)
}
view.onpointerdown=e=>{takeControl();view.focus();view.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];auto=false;$('hint').textContent=''};
view.onpointermove=e=>{
 if(!drag)return;
 const x=(e.clientX-drag[0])*.005,y=(e.clientY-drag[1])*.005;
 drag=[e.clientX,e.clientY];
 if(mode==='orbit'){
   az=clamp(az-x,-.33,1.89);lift=clamp(lift+y,-.17,.68)
 }else{yaw-=x;tilt=clamp(tilt-y,-1.47,1.47)}
};
view.onlostpointercapture=()=>{drag=null};
view.ondblclick=()=>selectMode('orbit',false);
view.onwheel=e=>{
 e.preventDefault();takeControl();
 if(mode==='orbit'){radius=clamp(radius*Math.exp(.001*e.deltaY),6.86,19)}
 else{let l=clamp(e.deltaY*.012,-2,2);step(l*sin(yaw),mode==='fly'?-l*sin(tilt):0,l*cos(yaw))}
};
const stick=$('stick');
function steer(e){
 const b=stick.getBoundingClientRect();joy[0]=clamp((e.clientX-b.left-52)/35,-1,1);joy[1]=clamp((e.clientY-b.top-52)/35,-1,1);
 stick.firstElementChild.style.transform='translate('+joy[0]*28+'px,'+joy[1]*28+'px)'
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)};
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))steer(e)};
stick.onlostpointercapture=()=>{joy.fill(0);stick.firstElementChild.style.transform=''};
for(let k of modes)$(k).onclick=()=>selectMode(k);
$('prevPlace').onclick=()=>go(focusId-1);$('nextPlace').onclick=()=>go(focusId+1);
function daylight(day){
 settings.day=clamp(day);
 $('day').value=Math.round(settings.day*100);
 $('skyLabel').textContent=settings.day===0?'Night':settings.day===1?'Day':'Daylight '+$('day').value+'%';
 skyDome.material.uniforms.skyDay.value=architecture.skyDay.value=settings.day;
 sun2.intensity=1.61+settings.day*1.08;
 world.children.find(n=>n.isHemisphereLight).intensity=1.69+settings.day*.8;
 world.fog.color.setHex(0x656480).lerp(new T.Color(0xc8d9e8),settings.day);
 redraw()
}
$('wet').oninput=e=>{architecture.wet.value=clamp(+e.target.value/100);redraw()};
$('wet').onchange=()=>{
 const u=new URL(location.href);
 u.searchParams.set('wet',architecture.wet.value);
 history.replaceState(null,'',u)
};
$('day').oninput=e=>daylight(+e.target.value/100);
$('day').onchange=()=>{
 const u=new URL(location.href);
 u.searchParams.set('day',settings.day);
 history.replaceState(null,'',u)
};
$('light').onclick=()=>{$('light').setAttribute('aria-pressed',settings.lights=!settings.lights);redraw()};
$('pauseCity').onclick=()=>{settings.playing=!settings.playing;togglePause();resize()};
$('fullCity').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{tip('Fullscreen unavailable')}};
$('layers').oninput=e=>{settings.layers=+e.target.value;redraw()};
$('moveSpeed').onchange=e=>settings.speed=+e.target.value;
$('resolution').onchange=()=>resize();
$('stats').onchange=e=>$('perf').hidden=!e.target.checked;
function show(id){
 held.clear();drag=null;$(id).showModal()
}
for(let d of document.querySelectorAll('dialog')){
 d.querySelector('.head button').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}})
}
$('openTools').onclick=()=>show('toolsDialog');$('openGuide').onclick=()=>show('guide');
let filter=0;
function populate(){
 let q=$('searchCity').value.trim().toLowerCase();let list=$('results');list.replaceChildren();
 for(let p of places){
  const s=p.s;
  if(filter&&(p.y>1)!==(filter===2))continue;
  const level=p.y>1?'Level '+(Math.round((p.y-.14)/3.5)+1):'Street';
  if(![s.name,s.tags,s.group,level,p.id+1].join(' ').toLowerCase().includes(q))continue;
  const b=document.createElement('button');b.innerHTML='<span class="badge">'+String(p.id+1).padStart(2,'0')+'</span><span><small>'+level+' · '+s.group+'</small>'+s.name+'</span>';
  b.onclick=()=>go(p.id);list.append(b)
 }
 if(!list.childElementCount)list.textContent='No matching places.'
}
[...$('filterCity').children].forEach((b,i)=>b.onclick=()=>{filter=i;for(let btn of $('filterCity').children)btn.setAttribute('aria-pressed',btn===b);populate()});
$('browse').onclick=()=>{populate();show('placesDialog')};
$('searchCity').oninput=populate;
function map(el,large){
 let g=el.getContext('2d'),k=el.width/280;
 g.setTransform(k,0,0,k,el.width/2,el.height/2);g.fillStyle='#151922';g.fillRect(-140,-101,280,202);
 for(let b of cityBlocks){
  g.fillStyle=b.built?'#414452':'#2f3643';g.fillRect(b.x-15,b.z-15,30,30);
  if(b.built){g.fillStyle='#2b303c';g.fillRect(b.x-10,b.z-10,20,20)}
 }
 for(let p of places){
  g.fillStyle=p.id===focusId?'#ff6431':p.y>1?'#65e3b2':'#ffbc77';
  g.beginPath();g.arc(p.x,p.z,large?3.48:(p.id===focusId?3.8:1.53),0,TAU);g.fill();
  if(large){g.fillStyle='#171419';g.font='bold 3.65px Arial';g.textAlign='center';g.fillText(p.id+1,p.x,p.z+1.17)}
 }
 g.save();g.translate(cam.position.x,cam.position.z);g.rotate(-yaw);
 g.fillStyle='#fff';g.beginPath();g.moveTo(0,-7);g.lineTo(-4,4);g.lineTo(0,2.4);g.lineTo(4,4);g.closePath();g.strokeStyle='#18151b';g.lineWidth=1;g.stroke();g.fill();g.restore()
}
$('mapBox').onclick=()=>{show('mapDialog');map($('bigMap'),true)};
function mapNear(e){
 const b=$('bigMap').getBoundingClientRect(),x=280*((e.clientX-b.left)/b.width-.5),z=200*((e.clientY-b.top)/b.height-.5);
 const d=p=>Math.hypot(x-p.x,z-p.z);
 return places.reduce((p,q)=>d(p)<d(q)?p:q)
}
$('bigMap').onmousemove=e=>$('placeTip').textContent=mapNear(e).s.name;
$('bigMap').onclick=e=>go(mapNear(e).id);
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;
 const k=e.key.toLowerCase();
 if(k==='h'){$('hud').classList.toggle('hide');return}
 const btn=({'1':'walk','2':'fly','3':'orbit','4':'roam','5':'drone','6':'swing','?':'openGuide',m:'mapBox',f:'fullCity',' ':'pauseCity','[':'prevPlace',']':'nextPlace',l:'light'})[k];
 if(btn){e.preventDefault();if(!e.repeat)$(btn).click();return}
 if(k.startsWith('arrow'))e.preventDefault();
 held.add(k)
});
window.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{held.clear();drag=null;joy.fill(0)});
function resize(){
 let w=innerWidth,h=innerHeight;
 let factor=+$('resolution').value||(settings.playing?scale:1);
 renderer.setPixelRatio(factor*Math.min(1.35,devicePixelRatio,2048/w,1280/h));
 renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?59:49;cam.updateProjectionMatrix()
}
for(const name of ['click','keydown','keyup','pointermove','change','wheel','resize','visibilitychange'])window.addEventListener(name,redraw,true);
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{last=0;held.clear()});
let shaderError=false;
renderer.debug.onShaderError=(gl,pr,vs,fs)=>{
 shaderError=true;console.error(gl.getProgramInfoLog(pr),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs));
 $('loading').hidden=false;$('loading').textContent='A shader could not compile. '+gl.getShaderInfoLog(fs)
};
function render(ms){
 if(document.hidden){requestAnimationFrame(render);return}
 const seconds=last?(ms-last)/1000:1/60;
 last=ms;if(!settings.playing&&!dirty&&!drag&&!held.size&&!joy[0]&&!joy[1]){requestAnimationFrame(render);return}tick++;let dt=Math.min(.115,seconds);
 const elapsed=dt;
 if(document.querySelector('dialog[open]'))dt=0;
 updateCamera(dt);
 if(settings.playing)clock2+=elapsed*rate;
 architecture.clock.value=clock2;
 architecture.glassTower.uniforms.cityLights.value=+settings.lights;
 Life.update();StreetLife.update();Verges.update();
 renderer.render(world,cam);dirty=false;
 if(!ready&&!shaderError){ready=true;$('loading').hidden=true}
 if(tick%4===1)map($('mini'),false);
 frames++;
 if(ms-displayTime>1000||!$('perf').hidden&&!settings.playing){
   fps=1000*frames/Math.max(1,ms-displayTime);displayTime=ms;frames=0;
   if(!$('perf').hidden){
     const a=Fields.stats();
     $('perf').textContent=(settings.playing?(fps<10?fps.toFixed(1):Math.round(fps))+' fps':'Paused')+' · '+places[focusId].display+' · '+renderer.info.render.calls+' draws · '+renderer.info.render.triangles.toLocaleString()+' scene triangles'
       +' · Window textures ≈ '+fmt(a.bytes+a.shared)+' ('+fmt(a.shared)+' shared · '+a.ready+'/'+a.limit+' close · '+(a.hd||0)+' at 2K · '+a.pending+' loading)'
   }
   if(!$('resolution').value||+$('resolution').value===0){
     let s=scale;
     if(fps<22&&settings.playing)scale=Math.max(.72,scale-.08);else if(fps>49)scale=Math.min(1,scale+.04);
     if(scale!==s)resize()
   }
 }
 requestAnimationFrame(render)
}
if(params.get('stats')==='1'){$('stats').checked=true;$('perf').hidden=false}
if(params.has('wet')){
 architecture.wet.value=clamp(+params.get('wet'));
 $('wet').value=architecture.wet.value*100
}
daylight(+params.get('day')||0);
resize();
go(clamp(((+params.get('scene')||7)-1)|0,0,49));
if(modes.includes(params.get('mode')))selectMode(params.get('mode'),true);
if(mode==='walk'&&params.get('street')==='1'){
 cam.position.set(10.4,1.74,15.9);yaw=1.76;tilt=-.19;updateCamera(0)
}
if(params.get('paused')==='1'){settings.playing=false;togglePause()}
tip(touring()?'Drag or use WASD to take control':'Choose a tour below or drag to look around',3600);requestAnimationFrame(render)
})();
