'use strict';
// A sheet holds the view-dependent layer. The large walls, lights, shadows and
// moving actors can be changed without baking again. Alpha is data, never opacity.
const Fields=(()=>{
const vertexShader=`
uniform vec2 span;
varying vec3 p,eye;
varying float vz;
void main(){
 vec4 pt=modelViewMatrix*vec4(position,1.);
 vz=pt.z;
 vec3 delta=cameraPosition-modelMatrix[3].xyz;
 eye=vec3(dot(delta,normalize(modelMatrix[0].xyz)),dot(delta,normalize(modelMatrix[1].xyz)),dot(delta,normalize(modelMatrix[2].xyz)));
 p=vec3((uv-.5)*span,0.);
 gl_Position=projectionMatrix*pt;
}`;
const fragmentShader=`
uniform sampler2D atlas;
uniform float kind,lum,debugDepth;
uniform vec2 span,primary,secondary;
vec2 tile=vec2(0.);
uniform mat3 alignCapture,alternate;
uniform mat4 projectionMatrix;
varying vec3 p,eye;
varying float vz;
// Offset the reference camera to aim through the aperture. The camera for
// a side capture sees -Z as its local right. Exterior cameras rotate in 3D.
vec4 tap(vec3 q,float farZ){
 vec2 uv;
 if(kind>1.5){
  uv=q.xy*32./((32.-q.z)*span);
 }else{
  vec2 cam=vec2((tile.x-kind*5.-2.)*7.7,tile.y<.5?-2.:tile.y<1.5?-.5:tile.y<2.5?1.:tile.y<3.5?3.5:8.);
  uv=(11.*q.xy-cam*q.z)/((11.-q.z)*span);
 }
 uv=uv*vec2(1.,-1.)+.5;
 if(any(greaterThan(abs(uv-.5),vec2(.499)))) return vec4(0.,0.,0.,100.);
 vec2 grid=kind>1.5?vec2(8.,9.):vec2(10.,5.);
 vec4 rgba=texture2D(atlas,(tile+uv)/grid);
 rgba.a=rgba.a>.975?100.:(rgba.a*255.-36.)/207.*farZ;
 return rgba;
}
vec4 resolveView(mat3 rotation){
 bool outSide=kind>1.5;
 float D=outSide?24.:kind>.5?8.:5.6;
 float start=outSide?12.:0.;
 vec3 v=rotation*(p-eye);
 vec3 anchor=rotation*p;
 if(v.z>=-.005)return vec4(0.);
 vec3 slope=v/(-v.z);
 vec3 origin=anchor+slope*(anchor.z-start);
 // Find the first visible point at the recorded depth, with two refinement
 // samples to keep furniture edges from swimming between camera positions.
 float best=100.,quality=1e3;
 vec3 rgb=vec3(0.);
 float steps=eye.z>62.?6.:eye.z>32.?10.:21.;
 float stepSize=D/steps;
 for(int i=0;i<21;i++){
  if(float(i)>=steps)break;
  float d=(float(i)+.5)*stepSize;
  vec4 a=tap(origin+slope*d,D);
  float err=abs(a.a-d);
  if(err>stepSize*1.37||a.a>best)continue;
  for(int j=0;j<2;j++){
   vec4 b=tap(origin+slope*a.a,D);
   if(b.a>50.)break;
   err=abs(b.a-a.a);
   a=b;
  }
  if(err<stepSize*.61&&err<quality+.04){
   quality=err;best=a.a;rgb=a.rgb;
   if(err<.09)break;
  }
 }
 if(best>50.)return vec4(0.);
 float z=vz*(1.+(best-start+anchor.z)/(-v.z));
 if(z>=-.05)return vec4(0.);
 return vec4(rgb,-z);
}
void main(){
 tile=primary;
 vec4 a=resolveView(alignCapture);
 // A neighboring capture can see around edges hidden from the main camera.
 if(a.w==0.&&eye.z<40.){
    tile=secondary;
    a=resolveView(alternate);
 }
 if(a.w==0.)discard;
 float z=-a.w;vec3 rgb=a.rgb;
 gl_FragDepth=.5+.5*(projectionMatrix[2][2]*z+projectionMatrix[3][2])/(-z);
 vec3 color=rgb*lum;
 color=mix(color,vec3(.35,.37,.48),1.-exp(-.000030*z*z));
 if(debugDepth>.5)color=mix(vec3(.08,.26,.43),vec3(1.,.68,.24),clamp(1.-(-z-eye.z+(kind>1.5?12.:0.))/(kind>1.5?24.:kind>.5?8.:5.6),0.,1.));
 gl_FragColor=vec4(color,1.);
}

`;
const unit=new THREE.PlaneGeometry(1,1),V=THREE.Vector3;
function make(kind){
 let w=[8,5.6,22][kind],h=kind===2?15.7142857:4;
 const uniforms={kind:{value:kind},atlas:{value:null},lum:{value:1},debugDepth:{value:0},
    span:{value:new THREE.Vector2(w,h)},primary:{value:new THREE.Vector2()},secondary:{value:new THREE.Vector2()},alternate:{value:new THREE.Matrix3()},alignCapture:{value:new THREE.Matrix3()}};
 let pane=new THREE.Mesh(unit,new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms}));
 pane.scale.set(w,h,1);
 pane.position.set(kind===1?4:0,kind===2?4:2,kind===0?2.8:0);
 if(kind===1)pane.rotation.y=Math.PI/2;
 return pane
}
// Registered photographs. Window-local +Z points out of the glass.
// Both the city facade and individual panes pass metres relative to the opening.
const stackGLSL=`
vec3 traceStack(sampler2D photos, vec4 region, vec3 origin, vec3 rd, vec2 span, float reveal){
 const vec3 glass=vec3(.012,.017,.026);
 if(rd.z>=-.001)return glass;
 vec2 aspect=vec2(600./396.,1.);
 float unit=max(span.x/aspect.x,span.y);
 vec2 frame=aspect*unit*1.16;
 vec2 cell=region.zw/vec2(3.,1.);
 vec2 margin=.5/(vec2(textureSize(photos,0))*cell);
 for(int i=2;i>=0;--i){
   if(float(i)>=reveal)continue;
   float depth=unit*(i==2?.026:i==1?.086:.15);
   float t=(-depth-origin.z)/rd.z;
   if(t<0.)continue;
   vec2 hit=origin.xy+rd.xy*t;
   // Fixed reference lens (eye at 1.8 units). Project all cuts back into
   // registration at that eye. Never fit the picture to a moving camera.
   vec2 uv=hit/(frame*(1.+depth/(1.8*unit)))+vec2(.5,span.x/span.y>1.8?.43:.5);
   if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
   vec2 at=region.xy+cell*(vec2(float(i),0.)+clamp(uv,margin,1.-margin));
   vec4 sampleRGBA=textureLod(photos,at,0.);
   if(sampleRGBA.a>.5){
     vec2 border=min(uv,1.-uv);
     return mix(glass,sampleRGBA.rgb,smoothstep(0.,.035,min(border.x,border.y)));
   }
 }
 return glass;
}`;
const photoShader=`
uniform sampler2D stack;
uniform vec2 span;
uniform float reveal,lum;
uniform vec4 region;
varying vec3 p,eye;
varying float vz;
${stackGLSL}
void main(){
 vec3 ray=normalize(p-eye);
 vec3 color=traceStack(stack,region,p,ray,span,reveal);
 color=max(1.055*pow(color,vec3(1./2.4))-.055,vec3(0.));
 float glare=.035+.24*pow(1.-abs(ray.z),3.);
 color=mix(color*lum,vec3(.26,.32,.4),glare);
 gl_FragColor=vec4(mix(color,vec3(.395,.39,.5),1.-exp(-.00003*vz*vz)),1.);
}`;
const detail=new Map(),retry=new Map(),limit=3;
let district;
function compact(t){
 t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;
 t.minFilter=t.magFilter=T.LinearFilter;
 return t
}
function atlas(){
 if(!district)district=compact(loader2.load('art/room-stacks/district.webp?v=25',redraw));
 return district
}
function release(id,e){
 detail.delete(id);e.controller.abort();
 for(const u of e.bindings)if(u.stack.value===e.t)u.stack.value=null;
 e.t.dispose();e.t.image?.close();e.t.image=null
}
function reserve(id){
 // Life visits visible rooms in ascending distance. Protect only rooms
 // already selected this frame, including requests still in flight.
 if(detail.size>=limit){
   const victim=[...detail].find(([,a])=>a.tick!==tick);
   if(!victim)return;
   release(...victim)
 }
 const t=compact(new T.Texture()),controller=new AbortController();
 t.name='art/room-stacks/'+id+'.webp?v=25';t.flipY=false;
 const e={t,controller,bindings:new Set(),tick};detail.set(id,e);
 e.ready=fetch(t.name,{signal:controller.signal}).then(r=>{
   if(!r.ok)throw Error('Stack '+id+' HTTP '+r.status);
   return r.blob()
 }).then(b=>createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})).then(img=>{
   if(detail.get(id)!==e){img.close();return}
   if(img.width!==1800||img.height!==396){img.close();throw Error('Unexpected stack size '+id)}
   t.image=img;t.needsUpdate=true;redraw();return true
 }).catch(err=>{
   if(detail.get(id)!==e)return;
   retry.set(id,performance.now()+10000);release(id,e);console.warn(err);redraw()
 });
 return e
}
function stats(){
 let bytes=0,ready=0;
 for(const {t} of detail.values())if(t.image){bytes+=textureBytes(t);ready++}
 return {bytes,ready,limit,pending:detail.size-ready,shared:textureBytes(district)}
}
function windowPane(pane,room,isolated=false){
 if(!pane.capture)pane.capture=pane.material;
 if(!pane.windowMat){
   const uniforms={span:{value:pane.capture.uniforms.span.value},stack:{value:null},region:{value:new T.Vector4()},reveal:{value:3},lum:{value:1}};
   pane.windowMat=new T.ShaderMaterial({defines:{WINDOW_QUAD:1},vertexShader,fragmentShader:photoShader,uniforms})
 }
 pane.material=pane.windowMat;
 const u=pane.material.uniforms,id=room.id;
 let entry=detail.get(id);
 if(isolated||room.distance<(entry?17:14)){
   if(!entry&&!(retry.get(id)>performance.now()))entry=reserve(id);
   if(entry)entry.tick=tick
 }
 if(entry&&entry.tick===tick&&(isolated||entry.t.image)){
   entry.bindings.add(u);u.stack.value=entry.t;u.region.value.set(0,0,1,1)
 }else{
   u.stack.value=atlas();u.region.value.set(id%10/10,(4-Math.floor(id/10))/5,.1,.2)
 }
 u.lum.value=settings.lights&&room.power!=='off'?1:.19;
 u.reveal.value=settings.layers??3;
 return entry?.ready
}
const axis=new V(),v=new V(),qc=new THREE.Quaternion(),rot=new THREE.Matrix4(),up=new V(0,1,0),m=new THREE.Matrix4();
function set(pane,tex,camera,lum,depth){
 const u=pane.material.uniforms,k=u.kind.value;
 u.atlas.value=tex;u.lum.value=lum;u.debugDepth.value=+depth;
 if(k===2){
   pane.lookAt(camera.position);pane.getWorldPosition(axis);
   v.subVectors(camera.position,axis).normalize();
   let i=(Math.round(Math.atan2(v.x,v.z)*12/Math.PI)+24)%24,
    j=Math.min(2,Math.max(0,Math.round((Math.asin(v.y)-.085)/.47)));
   pane.getWorldQuaternion(qc);
   const near=frac(Math.atan2(v.x,v.z)*12/Math.PI+24.5)<.5?-1:1;
   function capture(h,row,loc,rotation){
     const at=h+row*24;
     loc.value.set(at%8,Math.floor(at/8));
     rot.makeRotationFromEuler(new THREE.Euler(-(.085+row*.47),h*Math.PI/12,0,'YXZ')).transpose();
     rotation.value.setFromMatrix4(rot.multiply(m.makeRotationFromQuaternion(qc)))
   }
   capture(i,j,u.primary,u.alignCapture);
   let dy=(Math.asin(v.y)-.085)/.47-j;
   if(Math.abs(dy)>.27&&j+Math.sign(dy)>=0&&j+Math.sign(dy)<3)capture(i,j+Math.sign(dy),u.secondary,u.alternate);
   else capture((i+near+24)%24,j,u.secondary,u.alternate)
 }else{
   pane.updateWorldMatrix(true,false);v.copy(camera.position).applyMatrix4(m.copy(pane.matrixWorld).invert());
   const lim=f=>Math.min(4,Math.max(0,Math.round(f+2)));
   const y=v.y*4*11/Math.max(.2,v.z);
   const x=v.x*pane.scale.x*11/(7.7*Math.max(.2,v.z)),a=lim(x),b=y< -1.25?0:y<.25?1:y<2.25?2:y<5.75?3:4;
   u.primary.value.set(5*k+a,b);
   const c=a===0?1:a===4?3:a+(x+2<a?-1:1);
   u.secondary.value.set(5*k+c,b)
 }
}
const queue=[],cache=new Map();let pending=0;
function pump(){
 while(queue.length&&pending<3){
  let q=queue.shift();pending++;
  fetch('city/views/'+q.id+'.webp?v=4').then(r=>{if(!r.ok)throw Error('capture '+q.id);return r.blob()})
   .then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'})).then(img=>{
    const t=new THREE.Texture(img);
    t.generateMipmaps=t.flipY=false;t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;
    q.tex=t;redraw()
   }).catch(e=>{console.warn(e);q.failed=true}).finally(()=>{pending--;pump()})
 }
}
function fetchField(id,tick){
 let a=cache.get(id);
 if(!a){a={id};cache.set(id,a);queue.push(a);pump()}
 a.touch=tick;return a.tex
}
function trim(tick){
 for(const [id,e] of detail)if(e.tick!==tick)release(id,e);
 for(let [id,a] of cache)if(a.tex&&a.touch+16<tick){
   a.tex.dispose();a.tex.image.close();cache.delete(id)
 }
}
return {make,set,fetchField,trim,windowPane,atlas,stackGLSL,stats}
})();
