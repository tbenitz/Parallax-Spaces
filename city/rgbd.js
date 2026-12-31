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
// 25 registered RGB-D photographs. Axes and projection match tools/field.h.
// All rays are relative to the centre of the SAME set, including the return pane.
const stackGLSL=`
vec4 projectPhoto(sampler2D photos, vec4 region, vec3 ro, vec3 rd, vec2 tile, bool farView){
 float yaw=radians(tile.x==0.?-55.:tile.x==4.?145.:(tile.x-1.)*45.);
 float pitch=radians(tile.y==0.?-60.:tile.y==4.?60.:(tile.y-2.)*26.);
 float sn=sin(yaw),cs=cos(yaw),s=sin(pitch),c=cos(pitch);
 vec3 axis=vec3(sn*c,s,cs*c);
 float rate=-dot(rd,axis);
 if(rate<.12)return vec4(0.);
 vec3 right=vec3(cs,0.,-sn)/(8.*abs(cs)+5.6*abs(sn));
 vec3 up=vec3(-sn*s,c,-cs*s)/(4.*c+abs(s)*(8.*abs(sn)+5.6*abs(cs)));
 vec2 uv=.5+vec2(dot(ro,right),dot(ro,up));
 vec2 delta=vec2(dot(rd,right),dot(rd,up));
 vec2 scale=region.zw*.2;
 vec2 corner=region.xy+vec2(tile.x,4.-tile.y)*scale;
 vec2 res=vec2(textureSize(photos,0));
 vec2 pad=.5/(scale*res);
 float base=5.5-dot(ro,axis);
 float stride=farView?1.32:.32;
 float t=0.,previous=0.,gap=0.;
 // Trace along the epipolar line. Test recorded first-surface depth, then
 // refine the crossing. A discontinuity can be an occluder in this photo.
 for(int i=0;i<34;i++){
   vec2 q=uv+t*delta;
   if(any(greaterThan(abs(q-.5),vec2(.5001))))break;
   vec2 at=corner+clamp(q,pad,1.-pad)*scale;
   float depth=textureLod(photos,at,0.).a*11.045;
   float diff=depth-(base+t*rate);
   if(depth<11.04&&diff<.025&&gap>=-.025){
     float hit=mix(previous,t,clamp(gap/max(.0001,gap-diff),0.,1.));
     vec2 coord=corner+clamp(uv+hit*delta,pad,1.-pad)*scale;
     float check=texelFetch(photos,ivec2(coord*res),0).a*11.045;
     if(abs(check-base-hit*rate)<(farView?.72:.175)){
       return vec4(textureLod(photos,coord,0.).rgb,hit+.001);
     }
   }
   gap=diff;previous=t;t+=stride;
   if(t>10.65)break;
 }
 return vec4(0.);
}
vec3 traceStack(sampler2D photos, vec4 region, vec3 ro, vec3 rd, float mode){
 bool farView=region.z<.5;
 float yaw=degrees(atan(-rd.x,-rd.z));
 float pitch=degrees(asin(clamp(-rd.y,-1.,1.)));
 float col=yaw< -27.5?0.:yaw<22.5?1.:yaw<67.5?2.:yaw<117.5?3.:4.;
 float row=pitch< -43.?0.:pitch< -13.?1.:pitch<13.?2.:pitch<43.?3.:4.;
 vec2 tile=vec2(col,row);
 vec4 best=projectPhoto(photos,region,ro,rd,tile,farView);
 // Axis-aligned captures cannot see a grazing floor or return. Consult a
 // neighbouring oblique camera when the visible point is occluded there.
 vec2 diagonal=vec2(yaw<0.?0.:yaw>90.?4.:2.,pitch<0.?1.:3.);
 // Pick the other camera on the same side of the target ray, even
 // when the primary already is the diagonal view.
 float nextCol=col==0.?1.:col==4.?3.:col+(yaw<(col-1.)*45.?-1.:1.);
 float nextRow=row==0.?1.:row==4.?3.:row+(pitch<(row-2.)*26.?-1.:1.);
 if(best.a==0.){
   vec2 second=farView?diagonal:vec2(nextCol,row);
   if(second==tile)second=vec2(nextCol,nextRow);
   best=projectPhoto(photos,region,ro,rd,second,farView);
 }
 if(best.a==0.&&!farView){
   best=projectPhoto(photos,region,ro,rd,vec2(col,nextRow),false);
   if(best.a==0.)best=projectPhoto(photos,region,ro,rd,vec2(nextCol,nextRow),false);
   if(best.a==0.)best=projectPhoto(photos,region,ro,rd,vec2(col,clamp(2.*row-nextRow,0.,4.)),false);
 }
 if(mode==2.)return vec3(best.a>0.?clamp(1.-best.a/10.6,0.,1.):0.);
 if(mode==1.)return vec3((tile+.5)*.2,.5);
 return best.a>0.?best.rgb:vec3(.028,.018,.013);
}`;
const photoShader=`
uniform sampler2D stack;
uniform float side,reveal,lum;
uniform vec4 region;
varying vec3 p,eye;
varying float vz;
${stackGLSL}
void main(){
 vec3 ray=normalize(p-eye);
 vec3 origin=side>.5?vec3(4.,p.y,-p.x):vec3(p.xy,2.8);
 vec3 dir=side>.5?vec3(ray.z,ray.y,-ray.x):ray;
 vec3 color=traceStack(stack,region,origin,dir,reveal);
 color=max(1.055*pow(color,vec3(1./2.4))-.055,vec3(0.));
 float glare=.025+.16*pow(1.-abs(ray.z),3.);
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
 if(!district)district=compact(loader2.load('art/fields/district.webp?v=26',redraw));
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
 t.name='art/fields/'+id+'.webp?v=26';t.flipY=false;
 const e={t,controller,bindings:new Set(),tick};detail.set(id,e);
 e.ready=fetch(t.name,{signal:controller.signal}).then(r=>{
   if(!r.ok)throw Error('Stack '+id+' HTTP '+r.status);
   return r.blob()
 }).then(b=>createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})).then(img=>{
   if(detail.get(id)!==e){img.close();return}
   if(img.width!==1280||img.height!==720){img.close();throw Error('Unexpected stack size '+id)}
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
   const uniforms={span:{value:pane.capture.uniforms.span.value},stack:{value:null},region:{value:new T.Vector4()},side:{value:pane.capture.uniforms.kind.value},reveal:{value:0},lum:{value:1}};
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
 u.reveal.value=settings.layers??0;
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
