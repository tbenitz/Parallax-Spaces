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
// The capture rectangles are in top-left bake coordinates. The WebGL
// texture is flipped once on upload. Both windows project into this field.
const stackGLSL=`
struct Line {
 vec2 start,stepUV,low,high;
 float base,rate;
};
Line makeLine(vec3 ro,vec3 rd,vec2 angles,vec4 rect,vec4 region,vec2 res){
 vec2 a=radians(angles);
 float sn=sin(a.x),cs=cos(a.x),s=sin(a.y),c=cos(a.y);
 vec3 axis=vec3(sn*c,s,cs*c);
 vec3 right=vec3(cs,0.,-sn)/(8.*abs(cs)+5.6*abs(sn));
 vec3 up=vec3(-sn*s,c,-cs*s)/(4.*c+abs(s)*(8.*abs(sn)+5.6*abs(cs)));
 vec2 size=region.zw*rect.zw/vec2(1280.,720.);
 vec2 corner=region.xy+region.zw*vec2(rect.x,720.-rect.y-rect.w)/vec2(1280.,720.);
 return Line(corner+size*(.5+vec2(dot(ro,right),dot(ro,up))),
             size*vec2(dot(rd,right),dot(rd,up)),corner+.5/res,
             corner+size-.5/res,5.5-dot(ro,axis),-dot(rd,axis));
}
vec2 coordAt(Line l,float t){return clamp(l.start+t*l.stepUV,l.low,l.high);}
const float depthScale=11.*255./254.;
vec4 projectPhoto(highp sampler2D photos,vec4 region,vec3 ro,vec3 rd,vec2 tile,bool farView){
 vec2 angles=vec2(tile.x==0.?-55.:tile.x==4.?145.:(tile.x-1.)*45.,
                  tile.y==0.?-60.:tile.y==4.?60.:(tile.y-2.)*26.);
 vec4 rect=vec4(tile.x*256.,tile.y==1.?0.:tile.y==2.?128.:272.,256.,tile.y==2.?144.:128.);
 if(tile.y==0.||tile.y==4.)rect=vec4((tile.x+(tile.y==4.?5.:0.))*128.,400.,128.,80.);
 vec2 res=vec2(textureSize(photos,0));
 Line l=makeLine(ro,rd,angles,rect,region,res);
 if(l.rate<.12)return vec4(0.);
 // A ray almost parallel to the capture axis crosses fewer texels.
 float stride=farView?1.30:clamp(3.3/max(1.,length(l.stepUV*res)),.15,.52);
 float t=0.,previous=0.,gap=0.;
 for(int i=0;i<72;i++){
   vec2 q=l.start+t*l.stepUV;
   if(any(lessThan(q,l.low-.5/res))||any(greaterThan(q,l.high+.5/res)))break;
   float depth=textureLod(photos,clamp(q,l.low,l.high),0.).a*depthScale;
   float diff=depth-(l.base+t*l.rate);
   if(depth<11.04&&diff<.023&&gap>=-.023){
     float hit=mix(previous,t,clamp(gap/max(.0001,gap-diff),0.,1.));
     vec2 coord=coordAt(l,hit);
     vec4 raw=texelFetch(photos,ivec2(coord*res),0);
     float expected=l.base+hit*l.rate;
     if(abs(raw.a*depthScale-expected)<(farView?.72:.13)){
       vec4 filtered=textureLod(photos,coord,0.);
       // Never blend a foreground color with a distant pixel at a silhouette.
       float edge=.78*smoothstep(.08,.34,abs(filtered.a-raw.a)*depthScale);
       return vec4(mix(filtered.rgb,raw.rgb,farView?0.:edge),hit+.001);
     }
   }
   gap=diff;previous=t;t+=stride;
   if(t>10.65)break;
 }
 return vec4(0.);
}
// Each octant has a clean RGB-D capture. Search its continuous depth
// surface only when the furnished views cannot see the requested point.
vec4 uncovered(highp sampler2D photos,vec4 region,vec3 ro,vec3 rd,bool farView){
 float col=rd.x<0.?(rd.z<0.?0.:1.):(rd.z<0.?3.:2.);
 float row=rd.y<0.?1.:0.;
 vec2 res=vec2(textureSize(photos,0));
 Line l=makeLine(ro,rd,vec2(45.+90.*col,mix(-32.,32.,row)),
                 vec4(col*320.,480.+row*120.,320.,120.),region,res);
 float lo=0.,hi=10.6;
 for(int j=0;j<9;j++){
   float t=(lo+hi)*.5;
   vec2 q=l.start+l.stepUV*t;
   float depth=textureLod(photos,coordAt(l,t),0.).a*depthScale;
   if(any(lessThan(q,l.low))||any(greaterThan(q,l.high))||depth>11.025||depth<=l.base+t*l.rate)hi=t;
   else lo=t;
   if(farView&&j==5)break;
 }
 vec2 at=coordAt(l,lo);
 vec4 pixel=textureLod(photos,at,0.);
 if(pixel.a>.993){
   // The silhouette can be narrower than a district texel.
   at=mix(at,(l.low+l.high)*.5,farView?.15:.025);
   pixel=textureLod(photos,at,0.);
 }
 return vec4(pixel.rgb,lo+.001);
}
vec3 traceStack(highp sampler2D photos,vec4 region,vec3 ro,vec3 rd,float mode){
 bool farView=region.z<.5;
 float yaw=degrees(atan(-rd.x,-rd.z));
 float pitch=degrees(asin(clamp(-rd.y,-1.,1.)));
 // Continuous camera coordinates for the non-uniform angular grid.
 vec2 grid=clamp(vec2(yaw<0.?1.+yaw/55.:yaw>90.?3.+(yaw-90.)/55.:1.+yaw/45.,
          2.+sign(pitch)*(abs(pitch)>26.?1.+(abs(pitch)-26.)/34.:abs(pitch)/26.)),0.,4.);
 vec2 tile=floor(grid+.5),d=grid-tile;
 // Cross-fade across a camera boundary on both axes. Only a close ray
 // at the intersection of two transition bands needs all four photos.
 vec2 w=.5*smoothstep(vec2(.24),vec2(.50),abs(d));
 vec2 first=abs(d.x)>=abs(d.y)?vec2(sign(d.x),0.):vec2(0.,sign(d.y));
 vec2 second=sign(d)-first;
 float a=max(w.x,w.y),b=min(w.x,w.y);
 vec4 best=vec4(0.);
 float sum=0.;
 for(int i=0;i<4;i++){
   if(farView&&i>0&&sum>0.)break;
   if(i>0&&sum>0.&&(i==1?a:b)<.001)break;
   if(i>=(farView?2:3)&&b<.001)break;
   vec2 offset=(i==1||i==3?first:vec2(0.))+(i>=2?second:vec2(0.));
   if(i>0&&offset==vec2(0.))continue;
   vec4 hit=projectPhoto(photos,region,ro,rd,tile+offset,farView);
   if(hit.a==0.)continue;
   float weight=(i==1||i==3?a:1.-a)*(i>=2?b:1.-b);
   if(sum==0.&&weight<.001){best=hit;break;}
   // Close surfaces win an occlusion conflict. Matched depths blend
   // smoothly, so neighboring views do not ghost through chair edges.
   weight/=1.+24.*pow(max(0.,hit.a-best.a-.08),2.)*step(.0001,sum);
   sum/=1.+24.*pow(max(0.,best.a-hit.a-.08),2.);
   sum+=weight;
   best=mix(best,hit,weight/sum);
 }
 if(best.a==0.)best=uncovered(photos,region,ro,rd,farView);
 if(mode==2.)return vec3(clamp(1.-best.a/10.6,0.,1.));
 if(mode==1.)return vec3((tile+.5)*.2,.5);
 return best.rgb;
}`;
const photoShader=`
uniform sampler2D stack,distant;
uniform vec4 districtCell;
uniform float coarseMix;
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
 if(coarseMix>0.&&reveal==0.){
   vec3 coarse=traceStack(distant,districtCell,origin,dir,0.);
   color=mix(color,coarse,coarseMix);
 }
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
 if(!district)district=compact(loader2.load('art/fields/district.webp?v=27',redraw));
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
 t.name='art/fields/'+id+'.webp?v=27';t.flipY=false;
 const e={t,controller,bindings:new Set(),tick};detail.set(id,e);
 e.ready=fetch(t.name,{signal:controller.signal}).then(r=>{
   if(!r.ok)throw Error('Stack '+id+' HTTP '+r.status);
   return r.blob()
 }).then(b=>createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})).then(img=>{
   if(detail.get(id)!==e){img.close();return}
   if(img.width!==1280||img.height!==720){img.close();throw Error('Unexpected stack size '+id)}
   t.image=img;t.needsUpdate=true;e.loaded=performance.now();redraw();return true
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
   const uniforms={span:{value:pane.capture.uniforms.span.value},stack:{value:null},
     distant:{value:null},districtCell:{value:new T.Vector4()},coarseMix:{value:0},
     region:{value:new T.Vector4()},side:{value:pane.capture.uniforms.kind.value},reveal:{value:0},lum:{value:1}};
   pane.windowMat=new T.ShaderMaterial({defines:{WINDOW_QUAD:1},vertexShader,fragmentShader:photoShader,uniforms})
 }
 pane.material=pane.windowMat;
 const u=pane.material.uniforms,id=room.id;
 let entry=detail.get(id);
 if(isolated||room.distance<(entry?17:14)){
   if(!entry&&!(retry.get(id)>performance.now()))entry=reserve(id);
   if(entry)entry.tick=tick
 }
 u.districtCell.value.set(id%10/10,(4-Math.floor(id/10))/5,.1,.2);
 u.coarseMix.value=0;
 u.distant.value=null;
 if(entry&&entry.tick===tick&&(isolated||entry.t.image)){
   entry.bindings.add(u);u.stack.value=entry.t;u.region.value.set(0,0,1,1);
   if(!isolated&&district?.image){
     // Blend only during the handoff. Both samplers reuse resident textures.
     const elapsed=settings.playing?(performance.now()-entry.loaded)/240:1;
     const f=Math.min(1,elapsed,Math.max(0,(17-room.distance)/3));
     u.coarseMix.value=1-f*f*(3-2*f);
     if(f<1)u.distant.value=district
   }
 }else{
   u.stack.value=atlas();u.region.value.copy(u.districtCell.value)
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
