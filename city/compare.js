'use strict';
(async()=>{
const $=elem,params=new URLSearchParams(location.search);
const id=clamp((Number(params.get('scene'))|0)-1,0,49),room=places[id];
// Only this separate reference viewer constructs the indoor mesh layouts.
const interior=Interiors.build(id);room.items=interior.items;
const labels=['Photo stack','3D furniture','Two photo panels'],notes=['Two triangles per window · one shared sheet','Source layout · real-time lighting','Legacy artwork and floor'];
const cards=labels.map((name,i)=>{
 const el=document.createElement('article');
 el.innerHTML='<div><h2>'+name+'</h2><small>'+notes[i]+'</small></div><canvas aria-label="'+name+'"></canvas><div><output>…</output><div class="detail"></div><div class="delta"></div></div>';
 $('grid').append(el);return el
});
$('back').href='city.html?scene='+(id+1);
for(const p of places.slice(0,50))$('rooms').add(new Option(p.s.name,p.id,false,p.id===id));
$('rooms').onchange=()=>location.assign('compare.html?scene='+(+$('rooms').value+1));
function stage(){
 const s=new T.Scene();s.background=new T.Color(0x272c37);
 s.add(sun2.clone(),world.children.find(o=>o.isHemisphereLight).clone());return s
}
const scenes=labels.map(stage),solo=stage(),object=group(solo);
let sweeping=false,sweepTime=0,spin=true,detail=false,yaw=.61,pitch=.26,zoom=1,token=0,frame=0;
const names={cafe:'Café set',fold:'Folding stool',low:'Coffee table',office:'Office chair',seat:'Armchair',shelf:'Wood shelf',shelves:'Bookcase',globe:'Globe pendant',tool:'Tool cabinet',bar:'Bar fixture',coat:'Coat rack',parcel:'Shipping box'};
const all=[...new Set(places.slice(0,50).flatMap(p=>Interiors.build(p.id).items.map(o=>o.k)))].filter(k=>dimensions[k]);
for(const k of all)$('pieces').add(new Option(names[k]||k[0].toUpperCase()+k.slice(1),k));
$('pieces').value=room.items.find(o=>dimensions[o.k])?.k||all[0];
async function piece(){
 const k=$('pieces').value,request=++token;
 const [w,h,d]=dimensions[k],r=Math.hypot(w,h,d);
 const g=new T.Group();await Models.add(g,{k,x:0,y:-h/r,z:0,w:2*w/r,h:2*h/r,d:2*d/r,a:0,c:0xffffff});
 if(request!==token)return;
 object.clear();object.add(g);zoom=1;pitch=.26;yaw=.61;
 const b=cost(g);$('pieceInfo').textContent=b.tri.toLocaleString()+' triangles · '+fmt(b.total)+' estimated GPU memory';redraw()
}
$('pieces').onchange=piece;
for(const [k,n] of [['prev',-1],['next',1]])$(k).onclick=()=>{const a=$('pieces');a.selectedIndex=(a.selectedIndex+n+all.length)%all.length;piece()};
function tab(v){
 detail=v;$('comparison').hidden=v;$('furniture').hidden=!v;
 $('itemsTab').setAttribute('aria-pressed',v);$('compareTab').setAttribute('aria-pressed',!v);
 if(v&&!object.children.length)piece();redraw()
}
$('compareTab').onclick=()=>tab(false);$('itemsTab').onclick=()=>tab(true);
$('spin').onclick=()=>$('spin').setAttribute('aria-pressed',spin=!spin);
function setSweep(on){
 sweeping=on;
 sweepTime=Math.asin(clamp((+$('angle').value-45)/55,-1,1));
 $('sweep').setAttribute('aria-pressed',on);redraw()
}
$('sweep').onclick=()=>setSweep(!sweeping);
$('angle').oninput=()=>setSweep(false);
for(const [k,a] of [['front',0],['corner',42],['side',90]])$(k).onclick=()=>{$('angle').value=a;setSweep(false)};
for(const c of document.querySelectorAll('main canvas:not(#city):not(#contact)')){
 c.onpointerdown=e=>{setSweep(false);c.setPointerCapture(e.pointerId);if(detail&&spin)$('spin').click()};
 c.onpointermove=e=>{if(!c.hasPointerCapture(e.pointerId))return;
  if(detail){yaw-=e.movementX*.012;pitch=clamp(pitch+e.movementY*.01,-1.49,1.49)}
  else $('angle').value=+$('angle').value-e.movementX*.38;
  redraw()
 }
}
$('piece').onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.001),.45,2);redraw()};
addEventListener('resize',redraw);
function draw(scene,c,a,b,r){
 const w=Math.round(c.clientWidth*1.25),h=Math.round(c.clientHeight*1.25);if(!w||!h)return;
 if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 if(view.width!==w||view.height!==h)renderer.setSize(w,h,false);
 cam.aspect=w/h;cam.fov=detail?39:37;cam.updateProjectionMatrix();r*=Math.max(1,(detail?1:1.33)/cam.aspect);
 const y=detail?0:2;
 cam.position.set(r*sin(a)*cos(b),y+r*sin(b),r*cos(a)*cos(b));cam.lookAt(0,y,0);
 renderer.render(scene,cam);c.getContext('2d').drawImage(view,0,0)
}
function render(now){
 if(sweeping&&!detail){
   sweepTime+=Math.min(now-frame,80)*.00037;
   $('angle').value=45+55*Math.sin(sweepTime);redraw()
 }
 if(detail&&spin){yaw+=.00053*Math.min(now-frame,80);redraw()}frame=now;
 if(!detail&&displays[id]&&now*.001+id*1.76-seconds.value>=.05){
   seconds.value=now*.001+id*1.76;
   for(const u of layers)u.deviceInfo.value.w=seconds.value;
   redraw()
 }
 if(dirty){
  dirty=false;
  if(detail)draw(solo,$('piece'),yaw,pitch,3.08*zoom);
  else scenes.forEach((s,i)=>draw(s,cards[i].querySelector('canvas'),+$('angle').value*Math.PI/180,.135,11.7))
 }
 requestAnimationFrame(render)
}
let photoReady;
for(const k of [0,1]){
 const pane=Fields.make(k);photoReady=Fields.windowPane(pane,room,true);scenes[0].add(pane)
}
const {wall,finishes,wallMap,floorMap}=interior;
const maps=await Promise.all(['art/'+id+'.webp','art/side/'+id+'.webp',id%3===1?'city/slate_floor_02.jpg':'city/wood.jpg',...finishes.map(f=>'city/'+f+'.jpg')].map(url=>new Promise((resolve,reject)=>{
 const t=picture(url);if(t.image)resolve(t);else{
   // Await the loader's completion without requesting another copy.
   const check=()=>{if(t.image)resolve(t);else if(performance.now()>60000)reject(Error(url));else requestAnimationFrame(check)};check()
 }
})));
room.wallPair={maps,ready:2};
for(const s of scenes.slice(2)){
 for(const side of [0,1]){
  const m=new T.MeshBasicMaterial({map:maps[side],vertexColors:true});
  const n=panel(s,m,side?-4:0,2,side?0:-2.8,side?5.6:8,4,side?Math.PI/2:0);
  n.geometry=RoomPanels.surface(!!side,side?1:room.s.floor)
 }
 const floor=panel(s,new T.MeshBasicMaterial({map:maps[2],color:0xd4b398}),0,0,0,8,5.6);
 floor.rotation.x=-Math.PI/2;floor.geometry=sheet.clone();
 const uv=floor.geometry.attributes.uv;
 for(let j=0;j<4;j++)uv.setXY(j,(uv.getX(j)-.5)*2.24,(.5-uv.getY(j))*1.568);
 panel(s,0x3d3330,0,4,0,8,5.6).rotation.x=Math.PI/2
}
const reference=scenes[1];
const finish=(i,c,gain)=>new T.MeshLambertMaterial({map:maps[i+3],color:new T.Color(c).multiplyScalar(gain)});
const walls=finish(wallMap,wall,4);
panel(reference,walls,0,2,-2.8,8,4);
panel(reference,walls,-4,2,0,5.6,4,Math.PI/2);
panel(reference,finish(floorMap,0xffffff,1),0,0,0,8,5.6).rotation.x=-Math.PI/2;
panel(reference,0x594b42,0,4,0,8,5.6).rotation.x=Math.PI/2;
const seconds={value:0},shapes=new Map(),batches=new Map(),models=[];
for(const o of room.items){
 if(dimensions[o.k]){models.push(Models.add(reference,o,id));continue}
 if(!shapes.has(o.k))shapes.set(o.k,Interiors.shape(T,o.k));
 let material;
 if(o.text)material=new T.MeshBasicMaterial({map:drawTexture(640,128,g=>Interiors.lettering(g,o.text))});
 if(o.finish==='screen')material=new T.ShaderMaterial({
   uniforms:{seconds},
   vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:Fields.stackGLSL+`
   varying vec2 coord;
   uniform float seconds;
   void main(){
     gl_FragColor=vec4(programColor(coord,${displays[id][0]}.0,seconds),1.);
     #include <colorspace_fragment>
   }`
 });
 if(material)mesh(reference,shapes.get(o.k),material,o.x,o.y,o.z,o.w,o.h,o.d,o.a);
 else{
   const key=o.k+'/'+o.finish;
   if(!batches.has(key))batches.set(key,[]);
   batches.get(key).push(o)
 }
}
for(const list of batches.values()){
 const {k,finish:style}=list[0];
 const material=style==='lit'?new T.MeshBasicMaterial():style==='oak'?finish(0,0xffffff,4):
   style==='stone'?finish(3,0xffffff,4):new T.MeshLambertMaterial();
 material.side=T.DoubleSide;
 const batch=new T.InstancedMesh(shapes.get(k),material,list.length),pose=new T.Object3D();
 list.forEach((o,i)=>{
   pose.position.set(o.x,o.y,o.z);pose.rotation.y=o.a;pose.scale.set(o.w,o.h,o.d);pose.updateMatrix();
   batch.setMatrixAt(i,pose.matrix);batch.setColorAt(i,new T.Color(o.c))
 });
 reference.add(batch)
}
await Promise.all(models);
const layers=[];
scenes[0].traverse(n=>{if(n.isMesh)layers.push(n.material.uniforms)});
$('layers').oninput=()=>{
 for(const u of layers)u.reveal.value=+$('layers').value;
 redraw()
};
if(!await photoReady)throw Error('Photo unavailable');
$('layers').oninput();
function inspect(){
 if(!$('captures').open)return;
 const ctx=$('contact').getContext('2d',{willReadFrequently:true});
 ctx.save();ctx.translate(0,720);ctx.scale(1,-1);
 ctx.drawImage(layers[0].stack.value.image,0,0);ctx.restore();
 const depth=$('channel').value==='depth';
 const pixels=ctx.getImageData(0,0,1280,720),data=pixels.data;
 for(let i=0;i<data.length;i+=4){
   if(depth)data[i]=data[i+1]=data[i+2]=255-data[i+3];
   data[i+3]=255
 }
 ctx.putImageData(pixels,0,0)
}
$('captures').ontoggle=$('channel').onchange=inspect;inspect();
const costs=scenes.map(cost);
costs.forEach((b,i)=>{
 const c=cards[i],pct=100*(1-b.total/costs[1].total);
 c.querySelector('output').textContent=fmt(b.total);
 c.querySelector('.detail').textContent=fmt(b.images)+' textures · '+(b.meshBytes/1024).toFixed(1)+' KiB buffers · '+b.tri.toLocaleString()+' triangles';
 c.querySelector('.delta').textContent=i===1?'3D reference':Math.abs(pct).toFixed(1)+'% '+(pct<0?'more':'less')+' than 3D'
});
$('status').hidden=true;tab(params.get('tab')==='furniture');requestAnimationFrame(render)
})().catch(e=>{elem('status').textContent='Could not load comparison. '+e.message;console.error(e)})
