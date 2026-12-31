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
// Measured positions, never normalized to a changing camera distance.
// Both apertures use the same arrangement and the same textures.
const themes=[0,2,3,0,0,1,2,3,2,0,1,2,1,3,2,0,3,1,3,1,1,3,2,0,2,0,1,3,0,2,3,1,2,2,3,1,0,2,1,1,0,1,2,1,2,1,2,3,2,3];
const companions=[50,51,10,51,13,45,46,2,53,28,32,33,14,50,63,12,47,16,62,19,53,62,44,28,50,29,51,49,61,44,47,10,10,11,47,49,28,45,54,55,59,53,46,52,29,5,14,30,38,27];
function composition(id){
 const cat=[0,6,12,14,42,46].includes(id);
 // image number, centre x/z, bottom, width, height, yaw
 return [
  [id, .85+(id%3-1)*.35,-2.15,0,3.35,[8,11,28,32,36,39,40].includes(id)?2.05:2.67,.23],
  [companions[id],-3.12,-.48,0,2.55,2.24,1.18],
  [[52,59,53,52,59][id%5],-1.86,-1.93,0,1.7,1.87,.73],
  [cat?61:[60,54,63,51,61,62][id%6],-1.34,1.5,0,1.42,1.15,.51],
  [id%3?57:56,1.07+(id%4)*.26,1.08,2.78,1.04,1.24,.69],
  [cat?58:id%3===0?52:59,2.81,2.04,.015,cat?.81:1.25,cat?.91:1.59,.79]
 ]
}
const photoShader=`
uniform sampler2D farPhoto,wood,actorMap,effectMap;
uniform sampler2D hero,second,plant,seat,lightPhoto,nearPhoto;
uniform vec4 cards[6];
uniform vec2 sizes[6];
uniform vec4 actor;
uniform float side,lum,fxAlpha,actorAlpha,reveal,shift;
varying vec3 p,eye;
varying float vz;
vec3 encode(vec3 c){return max(1.055*pow(c,vec3(1./2.4))-.055,vec3(0.));}
vec3 room(vec3 a){return side>.5?vec3(4.+a.z,a.y+2.,-a.x):a+vec3(0.,2.,2.8);}
vec3 origin=vec3(0.),ray=vec3(0.),rgb;
float dist=0.;
bool openRay;
// Nearest nontransparent texel wins, irrespective of which opening the ray enters.
void expose(sampler2D tex,int i){
 if(float(i)>=reveal)return;
 vec4 c=cards[i];vec2 size=sizes[i];
 vec2 normal=vec2(sin(c.w),cos(c.w));
 float denom=dot(ray.xz,normal);
 if(abs(denom)<.0001)return;
 float t=dot(c.xy-origin.xz,normal)/denom;
 if(t<=0.||t>=dist)return;
 vec3 q=origin+ray*t;
 vec2 uv=vec2(dot(q.xz-c.xy,vec2(normal.y,-normal.x)),q.y-c.z)/size+vec2(.5,0.);
 if(any(greaterThan(abs(uv-.5),vec2(.5))))return;
 vec4 sampleRGBA=textureLod(tex,uv,clamp(log2(max(.01,(-vz+t)*.25/size.x)),0.,4.));
 if(sampleRGBA.a<.38)return;
 dist=t;openRay=false;
 float shade=.80+.20*smoothstep(0.,.21,uv.y);
 rgb=encode(sampleRGBA.rgb)*shade*vec3(1.,.946,.88);
}
void main(){
 origin=room(p);vec3 camera=room(eye);ray=normalize(origin-camera);
 // One continuous, fixed-radius far exposure. No wall pair, view-dependent
 // crop, distance atlas swap or fitted rectangular room.
 float k=dot(origin.xz,ray.xz),r=max(.000001,dot(ray.xz,ray.xz));
 dist=(sqrt(k*k+r*(27.04-dot(origin.xz,origin.xz)))-k)/r;
 vec3 farPoint=origin+ray*dist;
 float u=atan(farPoint.x,-farPoint.z)/3.8+.70+shift;
 float v=farPoint.y/4.;
 vec2 uv=vec2(1.-abs(mod(u,2.)-1.),clamp(v,.004,.996));
 rgb=encode(textureLod(farPhoto,uv,clamp(log2(max(.1,-vz*.10)),0.,4.)).rgb)*.76;
 if(fxAlpha>0.&&reveal>=2.){
   vec4 fx=textureLod(effectMap,uv,0.);rgb=mix(rgb,encode(fx.rgb),fx.a*fxAlpha);
 }
 openRay=false;
 if(abs(ray.y)>.00001){
   float t=((ray.y>0.?4.:0.)-origin.y)/ray.y;
   if(t>0.&&t<dist){
     dist=t;vec2 q=origin.xz+ray.xz*t;
     rgb=encode(textureLod(wood,q*.28,clamp(log2(t*.38),0.,5.)).rgb);
     rgb*=ray.y<0.?vec3(.97,.82,.71):vec3(.37,.32,.28);
     if(ray.y<0.){
       for(int i=0;i<6;i++){
         if(float(i)>=reveal||i==4)continue;
         vec4 c=cards[i];vec2 d=q-c.xy;
         vec2 normal=vec2(sin(c.w),cos(c.w));
         d=vec2(dot(d,vec2(normal.y,-normal.x)),dot(d,normal))/vec2(sizes[i].x*.44,.34);
         rgb*=1.-.8*exp(-dot(d,d));
       }
       rgb*=1.-.55*exp(-dot(q-actor.xy,q-actor.xy)*6.)*actorAlpha;
     }
   }
 }
 // Only the two real exterior apertures can reveal the street beyond.
 if(ray.x>.00001&&(4.-origin.x)/ray.x<dist){dist=(4.-origin.x)/ray.x;openRay=true;}
 if(ray.z>.00001&&(2.8-origin.z)/ray.z<dist){dist=(2.8-origin.z)/ray.z;openRay=true;}
 expose(hero,0);expose(second,1);expose(plant,2);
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
 expose(seat,3);expose(lightPhoto,4);expose(nearPhoto,5);
 if(openRay)discard;
 float glare=pow(1.-abs(normalize(p-eye).z),3.);
 rgb=mix(rgb*lum,vec3(.26,.32,.4),.038+.26*glare);
 gl_FragColor=vec4(mix(rgb,vec3(.395,.39,.5),1.-exp(-.00003*vz*vz)),1.);
}`;
function windowPane(pane,room){
 if(!pane.capture)pane.capture=pane.material;
 const side=pane.capture.uniforms.kind.value===1;
 if(!pane.windowMat){
   const v=value=>({value}),rows=composition(room.id);
   const uniforms={span:v(pane.capture.uniforms.span.value),side:v(+side),
    wood:v(picture(room.id%3===1?'city/slate_floor_02.jpg':'city/wood.jpg')),
    farPhoto:v(picture('art/photos/far'+themes[room.id]+'.webp')),
    shift:v(((room.id*7)%9-4)*.018),reveal:v(6),
    cards:v(rows.map(([k,x,z,y,w,h,a])=>new T.Vector4(x,z,y,a))),
    sizes:v(rows.map(r=>new T.Vector2(r[4],r[5]))),actor:v(new T.Vector4()),
    actorMap:v(null),effectMap:v(null),actorAlpha:v(0),fxAlpha:v(0),lum:v(1)};
   ['hero','second','plant','seat','lightPhoto','nearPhoto'].forEach((key,i)=>{
     const tex=picture('art/photos/'+rows[i][0]+'.webp');
     tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;uniforms[key]=v(tex)
   });
   pane.windowMat=new T.ShaderMaterial({defines:{WINDOW_QUAD:1},vertexShader,fragmentShader:photoShader,uniforms})
 }
 pane.material=pane.windowMat;
 const u=pane.material.uniforms;
 u.lum.value=settings.lights?1:.27;
 u.reveal.value=settings.layers??6;
 u.actorMap.value=room.actorTarget?.texture||null;
 u.actorAlpha.value=room.actorVisible&&u.reveal.value>=3?1:0;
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
return {make,set,fetchField,trim,windowPane,composition}
})();
