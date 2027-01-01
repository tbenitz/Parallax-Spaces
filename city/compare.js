'use strict';
(()=>{
const $=elem,params=new URLSearchParams(location.search);
const id=clamp((Number(params.get('scene')||7)|0)-1,0,49);
const assets=cameraFiles[id],scene=new T.Scene(),panes=[Fields.make(0),Fields.make(1)];
scene.add(...panes);
scene.background=new T.Color(0x10141b);
const room={id},mi=1048576,shared=2400*300*4;
const sum=a=>a.reduce((n,m)=>n+m,0);
const disk=o=>o.sheet+sum(o.rows.flat());
const gpu=o=>o.model.buffers+o.model.images;
const link=n=>'compare.html?scene='+(n+1);
$('back').href='index.html?scene='+(id+1);
for(const p of places)$('rooms').add(new Option(p.s.name,p.id,false,p.id===id));
$('rooms').onchange=()=>location.assign(link(+$('rooms').value));
let yaw=43,pitch=5,direction=1,spin=false,last=0,metrics='';
function orbit(b){spin=b;$('auto').setAttribute('aria-pressed',b);redraw()}
for(const [k,a] of [['front',0],['corner',45],['side',90]])$(k).onclick=()=>{yaw=a;pitch=4;orbit(false)};
$('auto').onclick=()=>orbit(!spin);
$('power').onclick=()=>{$('power').setAttribute('aria-pressed',settings.lights=!settings.lights);redraw()};
$('day').oninput=()=>{settings.day=+$('day').value/100;redraw()};
$('level').onchange=redraw;
view.onpointerdown=e=>{orbit(false);view.setPointerCapture(e.pointerId)};
view.onpointermove=e=>{
 if(!view.hasPointerCapture(e.pointerId))return;
 yaw=clamp(yaw-e.movementX*.32,-38,130);
 pitch=clamp(pitch+e.movementY*.27,-45,60);redraw()
};
addEventListener('resize',redraw);
function report(){
 const stats=Fields.stats(),level=+$('level').value;
 const compact=stats.compactBytes||1280*720*(stats.bc1?1.5:4);
 const hd=stats.hdBytes||(stats.bc1?3.375:9)*mi;
 const key=[level,hd,compact,stats.hdAngle,stats.loading,stats.ready,stats.shared].join('/');
 if(key===metrics)return;
 metrics=key;
 const panesBytes=cost(scene).meshBytes;
 const photo=compact+hd+panesBytes,source=gpu(assets);
 const rows=[['2K + compact',photo],['Compact only',compact+panesBytes],['3D source',source]];
 const peak=Math.max(...rows.map(a=>a[1]));
 $('charts').innerHTML=rows.map(([name,b])=>'<div class="bar"><div class="row split"><span>'+name+'</span><strong>'+fmt(b)+'</strong></div><div class="track"><div style="width:'+100*b/peak+'%"></div></div></div>').join('');
 const pct=Math.abs(100*(photo/source-1)).toFixed(1);
 $('saving').textContent='2K uses '+pct+'% '+(photo>source?'more':'less')+' GPU memory than this 3D source ('+assets.model.tri.toLocaleString()+' triangles).';
 $('cap').textContent=fmt(shared+3*compact+hd);
 const [a,b]=stats.hdAngle||[0,0];
 const frame=assets.rows[[-60,-26,0,26,60].indexOf(b)][[-55,0,45,90,145].indexOf(a)];
 $('files').innerHTML=[['Compact sheet',assets.sheet],['One 2K view'+(stats.hd?'':' (front)'),frame],['25 views + compact',disk(assets)],['3D models + materials',assets.model.files]].map(([name,n])=>'<tr><td>'+name+'</td><td>'+fmt(n)+'</td></tr>').join('');
 $('list').innerHTML=cameraFiles.map((o,i)=>'<tr><td><a href="'+link(i)+'">'+SPACES[i].name+'</a></td><td>'+fmt(disk(o))+'</td><td>'+fmt(o.model.files)+'</td><td>'+fmt(photo)+'</td><td>'+fmt(gpu(o))+'</td></tr>').join('');
 const state=level===0?'District · '+fmt(shared)+' shared':stats.hd?'2K · '+a+'° azimuth · '+b+'° elevation · '+(hd<5*mi?'BC1 + R8':'RGBA8'):stats.ready?'Compact':'Loading…';
 $('state').textContent=state+(stats.loading?' · Streaming…':'')+' · 2 triangles per pane'
}
function paint(now){
 const dt=Math.min(80,now-last);last=now;
 if(spin){yaw+=direction*dt*.012;if(yaw>118)direction=-1;if(yaw< -25)direction=1;redraw()}
 if(displays[id]&&now*.001-clock2>.05){clock2=now*.001;redraw()}
 if(dirty){
   dirty=false;tick++;
   const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
   cam.aspect=view.clientWidth/view.clientHeight;cam.fov=40;cam.updateProjectionMatrix();
   const r=11.6*Math.max(1,1.48/cam.aspect);
   cam.position.set(r*sin(a)*cos(b),2+r*sin(b),r*cos(a)*cos(b));cam.lookAt(0,2,0);
   if(view.width!==Math.floor(view.clientWidth*Math.min(2,devicePixelRatio))||view.height!==Math.floor(view.clientHeight*Math.min(2,devicePixelRatio))){renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(view.clientWidth,view.clientHeight,false)}
   const level=+$('level').value;
   room.distance=level?10:100;
   for(const p of panes)Fields.windowPane(p,room,level>0);
   if(level===2)Fields.highView(id,yaw,pitch,panes);
   Fields.trim(tick);
   renderer.render(scene,cam);report();
   if(Fields.stats().hd&&panes[0].material.uniforms.activeView.value.z<1)redraw()
 }
 requestAnimationFrame(paint)
}
requestAnimationFrame(paint)
})();
