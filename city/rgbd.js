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
// A single sparse stack is shared by both apertures. Each 8³ block
// contains eight transparent 8x8 images. No furniture mesh is loaded.
const photoShader=`
precision highp sampler3D;
uniform sampler3D directory;
uniform sampler2D slices,photo,returnPhoto,wood,actorMap,effectMap;
uniform vec4 crop,sideCrop,actor;
uniform vec3 feet[4];
uniform float side,lum,floorLine,fxAlpha,actorAlpha,loaded;
varying vec3 p,eye;
varying float vz;
vec3 encode(vec3 c){return max(1.055*pow(c,vec3(1./2.4))-.055,vec3(0.));}
int word(vec2 v){return int(dot(floor(v*255.+.5),vec2(1.,256.)));}
vec3 unpack565(int t){return vec3(t>>11,(t>>5)&63,t&31)/vec3(31.,63.,31.);}
vec3 room(vec3 a){return side>.5?vec3(4.+a.z,a.y+2.,-a.x):a+vec3(0.,2.,2.8);}
void main(){
 vec3 origin=room(p),camera=room(eye),ray=normalize(origin-camera);
 vec3 inv=1./mix(ray,vec3(.000001),lessThan(abs(ray),vec3(.000001)));
 // The final exposures are registered in metres. At the other opening
 // leave the fragment transparent so the street is visible through glass.
 float dist=1000.;vec3 rgb=vec3(0.);bool openRay=true;
 if(ray.z<0.){
   dist=(-2.8-origin.z)*inv.z;
   vec2 uv=(origin+ray*dist).xy/vec2(8.,4.)+vec2(.5,0.);
   uv.y=1.-(1.-uv.y)*floorLine;
   rgb=encode(textureLod(photo,crop.xy+clamp(uv,.002,.998)*crop.zw,0.).rgb);
   if(fxAlpha>0.){vec4 fx=textureLod(effectMap,uv,0.);rgb=mix(rgb,encode(fx.rgb),fx.a*fxAlpha);}
   openRay=false;
 }
 float dx=(-4.-origin.x)*inv.x;
 if(ray.x<0.&&dx<dist){
   dist=dx;
   vec3 q=origin+ray*dist;
   vec2 uv=vec2(.5-q.z/5.6,q.y*.25);
   rgb=.91*encode(textureLod(returnPhoto,sideCrop.xy+clamp(uv,.002,.998)*sideCrop.zw,0.).rgb);
   openRay=false;
 }
 float dy=((ray.y>0.?4.:0.)-origin.y)*inv.y;
 bool floorHit=false;
 if(dy>0.&&dy<dist){
   dist=dy;openRay=false;
   vec3 q=origin+ray*dist;
   floorHit=ray.y<0.;
   rgb=encode(textureLod(wood,q.xz*.28,clamp(log2(dist*.34),0.,5.)).rgb);
   rgb*=floorHit?vec3(.89,.76,.66):vec3(.41,.34,.30);
   if(floorHit){
     for(int i=0;i<4;i++){
       vec2 d=(q.xz-feet[i].xy)/feet[i].z;
       rgb*=1.-.65*exp(-dot(d,d)*2.);
     }
     rgb*=1.-.48*exp(-dot(q.xz-actor.xy,q.xz-actor.xy)*6.)*actorAlpha;
   }
 }
 if(ray.x>0.&&(4.-origin.x)*inv.x<dist){dist=(4.-origin.x)*inv.x;openRay=true;}
 if(ray.z>0.&&(2.8-origin.z)*inv.z<dist){dist=(2.8-origin.z)*inv.z;openRay=true;}
 // A rigged actor rendered once from the actual eye, shared across panes.
 if(actorAlpha>0.){
   vec3 centre=vec3(actor.x,1.1,actor.y),forward=normalize(centre-camera);
   vec3 right=normalize(cross(forward,vec3(0.,1.,0.))),up=cross(right,forward);
   float t=dot(centre-origin,forward)/dot(ray,forward);
   vec3 q=origin+t*ray-centre;
   vec2 uv=vec2(dot(q,right),dot(q,up))/2.55+.5;
   if(t>0.&&t<dist&&all(lessThan(abs(uv-.5),vec2(.5)))){
     vec4 a=textureLod(actorMap,uv,0.);
     if(a.a>.25){rgb=encode(a.rgb)*actorAlpha;dist=t;openRay=false;}
   }
 }
 // March the camera ray through the real occupancy masks. Skip whole
 // transparent blocks. DDA advances to the next slice with no fixed-step gaps.
 if(loaded>.5){
   vec3 start=(origin+vec3(4.,0.,2.8))*64.;
   float t=.001;
   for(int i=0;i<230;i++){
     if(t>=dist*64.)break;
     vec3 q=start+ray*t;
     ivec3 cell=ivec3(floor(q));
     if(any(lessThan(cell,ivec3(0)))||any(greaterThanEqual(cell,ivec3(512,256,360))))break;
     int block=word(texelFetch(directory,cell/8,0).rg);
     float stride=8.;
     if(block!=0){
       ivec3 v=cell&7;
       int idx=block*512+v.x+8*v.y+64*v.z;
       int value=word(texelFetch(slices,ivec2(idx&1023,idx>>10),0).rg);
       if(value!=0){rgb=unpack565(value);openRay=false;break;}
       stride=1.;
     }
     vec3 jump=((floor(q/stride)+step(vec3(0.),ray))*stride-q)*inv;
     t+=max(0.,min(jump.x,min(jump.y,jump.z)))+.001;
   }
 }
 if(openRay)discard;
 float glare=pow(1.-abs(normalize(p-eye).z),3.);
 rgb=mix(rgb*lum,vec3(.26,.32,.4),.038+.26*glare);
 gl_FragColor=vec4(mix(rgb,vec3(.395,.39,.5),1.-exp(-.00003*vz*vz)),1.);
}`;
async function stack(id){
 const res=await fetch('city/stacks/'+id+'.bin');
 if(!res.ok)throw Error('Missing stack '+id);
 const bytes=new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 const offset=64*32*45*2;
 const directory=new T.Data3DTexture(bytes.subarray(0,offset),64,32,45);
 const pool=new Uint8Array(Math.ceil((bytes.length-offset)/2048)*2048);
 pool.set(bytes.subarray(offset));
 const slices=new T.DataTexture(pool,1024,pool.length/2048);
 for(const tex of [directory,slices]){tex.format=T.RGFormat;tex.needsUpdate=true}
 return {directory,slices}
}
function stream(p,want){
 if(want&&!p.stack){
   const slot=p.stack={};
   slot.ready=stack(p.id).then(data=>{
    if(p.stack===slot){Object.assign(slot,data);redraw()}
    else for(const tex of Object.values(data))tex.dispose()
   }).catch(e=>console.warn(e))
 }else if(!want&&p.stack){
   p.stack.directory?.dispose();p.stack.slices?.dispose();p.stack=null;
   for(const pane of p.panes)if(pane.windowMat){
    const u=pane.windowMat.uniforms;u.directory.value=u.slices.value=u.actorMap.value=null
   }
 }
}
function windowPane(pane,room,photo,detailed){
 if(!pane.capture)pane.capture=pane.material;
 const side=pane.capture.uniforms.kind.value===1;
 if(!pane.windowMat){
   const v=value=>({value});
   const feet=room.items.filter(o=>o.y===0).slice(0,4).map(o=>new V(o.x,o.z,Math.max(.48,Math.sqrt(o.w*o.d)*.79)));
   const uniforms={span:v(pane.capture.uniforms.span.value),side:v(+side),feet:v(feet),
    wood:v(picture(room.id%3===1?'city/slate_floor_02.jpg':'city/wood.jpg')),floorLine:v(room.s.floor),
    slices:v(null),directory:v(null),loaded:v(0),photo:v(null),returnPhoto:v(null),
    crop:v(new T.Vector4()),sideCrop:v(new T.Vector4()),actor:v(new T.Vector4()),
    actorMap:v(null),effectMap:v(null),actorAlpha:v(0),fxAlpha:v(0),lum:v(1)};
   pane.windowMat=new T.ShaderMaterial({defines:{WINDOW_QUAD:1},vertexShader,fragmentShader:photoShader,uniforms})
 }
 pane.material=pane.windowMat;
 const u=pane.material.uniforms;
 u.photo.value=detailed?room.wallPair.maps[0]:photo;
 u.returnPhoto.value=detailed?room.wallPair.maps[1]:photo;
 u.lum.value=settings.lights?1:.27;
 for(const [i,c] of [u.crop,u.sideCrop].entries()){
   const k=room.id+i*50;
   if(detailed)c.value.set(.002,.002,.996,.996);
   else c.value.set((k%10+4/232)/10,(9-Math.floor(k/10)+4/168)/10,224/2320,160/1680)
 }
 u.slices.value=room.stack?.slices||null;u.directory.value=room.stack?.directory||null;
 u.loaded.value=+!!u.slices.value;
 u.actorMap.value=room.actorTarget?.texture||null;
 u.actorAlpha.value=room.actorVisible?1:0;
 u.actor.value.set(room.fig?.n.position.x||0,0,0,0);
 u.effectMap.value=room.fx?.tex||null;u.fxAlpha.value=room.fx?.n.visible?1:0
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
 for(let [id,a] of cache)if(a.tex&&a.touch+16<tick){
   a.tex.dispose();a.tex.image.close();cache.delete(id)
 }
}
return {make,set,fetchField,trim,windowPane,stream,stack}
})();
