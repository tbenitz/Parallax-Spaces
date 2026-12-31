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
 const span={value:new T.Vector2(w,h)};
 const material=kind===2?new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
   kind:{value:kind},atlas:{value:null},lum:{value:1},debugDepth:{value:0},span,
   primary:{value:new T.Vector2()},secondary:{value:new T.Vector2()},
   alternate:{value:new T.Matrix3()},alignCapture:{value:new T.Matrix3()}
 }}):new T.ShaderMaterial({defines:{WINDOW_QUAD:1},vertexShader,fragmentShader:photoShader,uniforms:{
   span,stack:{value:null},distant:{value:null},districtCell:{value:new T.Vector4()},
   device:{value:new T.Vector4()},deviceInfo:{value:new T.Vector4()},
   coarseMix:{value:0},region:{value:new T.Vector4()},side:{value:kind},reveal:{value:0},lum:{value:1}
 }});
 const pane=new T.Mesh(unit,material);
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
 vec2 full=region.z<.5?vec2(240.,60.):vec2(1280.,720.);
 vec2 size=region.zw*rect.zw/full;
 vec2 corner=region.xy+region.zw*vec2(rect.x,full.y-rect.y-rect.w)/full;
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
 if(farView){
   if(tile.y==2.)rect=vec4(tile.x*48.,0.,48.,24.);
   else if(tile.y==1.||tile.y==3.)rect=vec4(tile.x*24.+(tile.y==3.?120.:0.),24.,24.,12.);
   else rect=vec4(tile.x*24.+(tile.y==4.?120.:0.),36.,24.,10.);
 }
 vec2 res=vec2(textureSize(photos,0));
 // Hero sheets are 2x the authoring 1280x720 layout. District LODs stay 1x.
 if(!farView&&res.x>2000.)rect*=2.;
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
       // Tighten the district reconstruction kernel continuously around
       // texel centres. Keep depth intersections on the original ray.
       vec2 f=fract(coord*res-.5);
       vec2 sampleUV=farView?coord+.57*(f*f*(3.-2.*f)-f)/res:coord;
       vec4 filtered=textureLod(photos,clamp(sampleUV,l.low,l.high),0.);
       // Never blend a foreground color with a distant pixel at a silhouette.
       float edge=.78*smoothstep(.08,.34,abs(filtered.a-raw.a)*depthScale);
       return vec4(mix(filtered.rgb,raw.rgb,farView?.42*edge:edge),hit+.001);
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
 vec4 cleanRect=farView?vec4((col+4.*row)*30.,46.,30.,14.):
                 vec4(col*320.,480.+row*120.,320.,120.);
 if(!farView&&res.x>2000.)cleanRect*=2.;
 Line l=makeLine(ro,rd,vec2(45.+90.*col,mix(-32.,32.,row)),cleanRect,region,res);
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
// Procedural video loops, shared with the live 3D reference. No video
// decoder, frame texture or extra draw is needed in the explorer.
vec3 programColor(vec2 uv,float kind,float seconds){
 if(kind<.5)return vec3(.005,.008,.012);
 float x=uv.x,y=uv.y,t=seconds;
 if(kind>1.5){
   // Laptop editor, moving caret and scrolling syntax-highlighted text.
   vec3 c=mix(vec3(.012,.025,.055),vec3(.03,.11,.19),y);
   if(x<.22)c=vec3(.03,.056,.097);
   if(y>.89||y<.056)return vec3(.025,.41,.66);
   float line=floor(y*13.)+floor(t*.76);
   float len=fract(sin(line*54.21)*917.41);
   float u=fract(t*.37);
   if(x>.26&&x<.45+.49*len&&fract(y*13.)<.38)
     c=mix(vec3(.23,.91,.93),vec3(1.,.5,.16),step(.52,len));
   if(x<.17&&x>.044&&fract(y*10.)<.36)c=vec3(.21,.35,.52);
   if(y>.18&&y<.27&&abs(x-.3-u*.5)<.02)c=vec3(1.);
   return c;
 }
 // A sunset cruise. Distant ridges, foreground water and a moving sail.
 float day=.5+.5*sin(t*.29);
 float sun=.5+.22*cos(t*.13);
 vec3 c=mix(vec3(1.,.37,.12),vec3(.04,.31,.69),smoothstep(.24,.99,y));
 c=mix(c,vec3(.89,.31,.56),day*.34);
 float r=length((uv-vec2(sun,.61+.08*day))*vec2(1.78,1.));
 c+=vec3(1.,.71,.32)*(.28*exp(-r*6.)+1.-smoothstep(.09,.102,r));
 float ridge=.43+.09*sin(x*12.+t*.23)+.05*cos(x*24.+t*.46);
 if(y<ridge)c=vec3(.055,.082,.183);
 if(y<.35){
   float ripple=sin(131.*y+4.*sin(12.*x+9.*y+t)+t*2.);
   c=mix(vec3(.01,.07,.19),vec3(.2,.52,.77),y*2.8)+vec3(.86,.34,.07)*exp(-16.*abs(x-sun+.075*ripple));
 }
 vec2 p=uv-vec2(fract(t*.069)*1.35-.18,.2+.014*sin(t*2.));
 if(abs(p.x)<.085&&abs(p.y)<.021)c=vec3(.022);
 if(p.y>.03&&p.y<.26&&abs(p.x)<(.26-p.y)*.31)c=vec3(.99,.96,.81);
 return c;
}
float surfaceDistance;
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
 surfaceDistance=best.a;
 if(mode==2.)return vec3(clamp(1.-best.a/10.6,0.,1.));
 if(mode==1.)return vec3((tile+.5)*.2,.5);
 return best.rgb;
}`;
const photoShader=`
uniform sampler2D stack,distant;
uniform vec4 districtCell;
uniform vec4 device,deviceInfo;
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
 float hit=surfaceDistance;
 if(coarseMix>0.&&reveal==0.){
   vec3 coarse=traceStack(distant,districtCell,origin,dir,0.);
   color=mix(color,coarse,coarseMix);
 }
 // Project the embedded screen in room coordinates. Only overwrite
 // samples that agree with its measured depth, including at the corner.
 if(device.w>0.&&reveal==0.){
   vec3 normal=vec3(deviceInfo.x,0.,deviceInfo.y);
   float denom=dot(dir,normal);
   if(denom<-.055){
     float t=dot(device.xyz-origin,normal)/denom;
     vec3 v=origin+dir*t-device.xyz;
     vec2 st=vec2(dot(v,vec3(normal.z,0.,-normal.x)),v.y*16./9.)/device.w+.5;
     if(all(greaterThanEqual(st,vec2(0.)))&&all(lessThanEqual(st,vec2(1.)))&&
        t>0.&&abs(hit-t)*abs(denom)<(region.z>.5?.115:.29))
       color=programColor(st,deviceInfo.z,deviceInfo.w);
   }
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
 if(!district)district=compact(loader2.load('art/fields/district.webp?v=30',redraw));
 return district
}
function release(id,e){
 detail.delete(id);e.controller.abort();
 for(const u of e.bindings)if(u.stack.value===e.t)u.stack.value=null;
 e.t.dispose();e.t.image?.close();e.t.image=null
}
function reserve(id){
 // Life visits visible rooms in priority order. Protect only rooms
 // already selected this frame, including requests still in flight.
 if(detail.size>=limit){
   const victim=[...detail].find(([,a])=>a.tick!==tick);
   if(!victim)return;
   release(...victim)
 }
 const t=compact(new T.Texture()),controller=new AbortController();
 t.name='art/fields/'+id+'.webp?v=30';t.flipY=false;
 const e={t,controller,bindings:new Set(),tick};detail.set(id,e);
 e.ready=fetch(t.name,{signal:controller.signal}).then(r=>{
   if(!r.ok)throw Error('Stack '+id+' HTTP '+r.status);
   return r.blob()
 }).then(b=>createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})).then(img=>{
   if(detail.get(id)!==e){img.close();return}
   if(!((img.width===1280&&img.height===720)||(img.width===2560&&img.height===1440))){img.close();throw Error('Unexpected stack size '+id+' '+img.width+'x'+img.height)}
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
 const u=pane.material.uniforms,id=room.id;
 let entry=detail.get(id);
 // Prefetch by projected width, with a bounded range and hysteresis.
 const range=room.range??34;
 if(isolated||room.distance<(entry?range+6:range)){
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
     const f=Math.min(1,elapsed,Math.max(0,(range+6-room.distance)/6));
     u.coarseMix.value=1-f*f*(3-2*f);
     if(f<1)u.distant.value=district
   }
 }else{
   u.stack.value=atlas();u.region.value.copy(u.districtCell.value)
 }
 const panel=displays[id];
 if(panel){
   const [type,x,y,z,width,yaw]=panel;
   u.device.value.set(x,y-2,z,width);
   u.deviceInfo.value.set(Math.sin(yaw),Math.cos(yaw),room.screenOff?0:type,clock2+id*1.76)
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
