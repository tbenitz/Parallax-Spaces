'use strict';
const Life=(()=>{
const hues=[0x123832,0x4d2626,0x213143,0x5b3c2c,0x281c2a,0x393328,0x1a212c];
function title(p){
 // Signage uses a quarter of the previous GPU pixels. Both faces share
 // the same mip chain, including on the closest storefront.
 const t=drawTexture(512,50,(g)=>{
   const w=1024,h=100;
   g.scale(.5,.5);
   g.fillStyle='#'+hues[p.id%7].toString(16).padStart(6,'0');g.fillRect(0,0,w,h);
   g.fillStyle='#e3b978';g.fillRect(8,6,1008,2);g.fillRect(8,h-8,1008,2);
   g.textAlign='center';g.textBaseline='middle';g.shadowBlur=4;g.shadowColor='#ffae5199';g.fillStyle='#ffe6b6';
   g.font=(p.id%3===2?'bold 56px sans-serif':'bold 60px Georgia');
   g.fillText(p.s.name.toUpperCase().split('').join(String.fromCharCode(8202)),w/2,h/2+4,931)
 });
 return new T.MeshBasicMaterial({map:t})
}
function shell(p){
 const exterior=group(staticGroup,p.x,p.y,p.z,p.a),b=architecture.trim;
 const sign=p.y<1?title(p):null;p.sign=sign;
 for(const side of [false,true]){
  let a=side?Math.PI/2:0,w=side?5.6:8;
  const f=group(exterior,side?4:0,0,side?0:2.8,a);
  for(let x of [-w/2,w/2])cuboid(f,b,x,2,.02,.15,4,.18);
  for(let x of (p.id===6?[]:[-w*.279,w*.279])){
    cuboid(f,0x251c23,x,2,.03,.049,4,.12);
    cuboid(f,0xb49262,x-.012,2,.093,.012,4,.008)
  }
  cuboid(f,0x201921,0,.12,.03,w,.24,.24);
  cuboid(f,0xb08b62,0,.24,.03,w,.035,.27);
  cuboid(f,b,0,3.91,.03,w,.16,.16);
  if(sign)panel(f,sign,0,4.32,.187,w*.986,.676);

  cuboid(f,hues[p.id%7],0,3.87,.22,w,.12,.55);
  cuboid(f,0xf6c989,0,3.805,.25,w,.017,.24);
 }
}
for(const p of places){
 shell(p);
 p.panes=[0,1].map(k=>{const pane=Fields.make(k);pane.visible=false;p.g.add(pane);return pane});
}
function update(){
 const sorted=places.slice();
 // A window that fills many pixels deserves a close sheet earlier.
 const focal=Math.max(innerHeight,renderer.domElement?.height||0)/(2*Math.tan(cam.fov*Math.PI/360))||680;
 const range=T.MathUtils.clamp(8*focal/125,30,54);
 const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 // Keep the approaching storefront in focus when nearby displays
 // at the edge of the frame compete for the three close sheets.
 const forward=cam.getWorldDirection(new V3());
 for(const p of sorted){
   const dx=p.x-cam.position.x,dz=p.z-cam.position.z,dy=p.y+2-cam.position.y;
   const d=p.distance=Math.hypot(dx,dz,dy);
   const alignment=(dx*forward.x+dz*forward.z+dy*forward.y)/Math.max(d,.01);
   p.priority=d*(1+1.6*(1-alignment))*(p.id===focusId ? .82 : 1)
 }
 sorted.sort((a,b)=>a.priority-b.priority);
 for(const p of sorted){
   if(!p.sphere)p.sphere=new T.Sphere(new V3(p.x,p.y+2,p.z),5.6);
   p.g.visible=frustum.intersectsSphere(p.sphere);
   if(!p.g.visible)continue;
   if(p.sign)p.sign.color.setHex(settings.lights||settings.day>.5?0xffffff:0x666679);
   const dx=cam.position.x-p.x,dz=cam.position.z-p.z;
   if(dx*cos(p.a)-dz*sin(p.a)<4&&dx*sin(p.a)+dz*cos(p.a)<2.8){
     p.g.visible=false;continue
   }
   p.range=range;
   for(const pane of p.panes){
     pane.visible=true;
     Fields.windowPane(pane,p)
   }
   const level=p.panes[0].material.uniforms.region.value.z===1?'close':'district';
   p.display='Photo stack · '+level+' · 2 triangles/window'
 }
 Fields.trim(tick)
}
return {update}
})();
