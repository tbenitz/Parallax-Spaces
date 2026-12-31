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
// IDs are zero based. Only homes and private rooms can have drapes.
const privateIds=new Set([12,13,14,15,17,42,43,46]);
function furnishing(room){
 if(room.decor)return room.decor;
 const i=room.id,home=privateIds.has(i),dark=[7,11,14,19,31,33,41,47].includes(i);
 return room.decor={
   home,power:dark?'off':'on',
   fan:[0,18,25,29,43].includes(i)?'on':[12,21,27,40,47].includes(i)?'off':'none',
   tv:[12,15,46].includes(i)?'on':[19,20,43].includes(i)?'off':'none',
   laptop:[0,6,13,28,43].includes(i)?'table':[14,17,18,19,21,38,46].includes(i)?'desk':'none',
   guests:dark&&i!==14?'empty':i%4===0&&i!==12?'moving':i%5===2&&i!==12?'empty':'idle',
   curtains:home?(i===14?'closed':i===13?'open':'partial'):'none'
 }
}
function guests(room){
 const act=room.id===focusId?settings.act:room.activity||'mix';
 if(!settings.people||act==='still')return 'empty';
 return room.s.actions.includes(act)?'moving':furnishing(room).guests
}
function composition(id){
 const cat=[0,6,12,14,42,46].includes(id);
 // image number, centre x/z, bottom, width, height, yaw
 return [
  [id, .85+(id%3-1)*.35,-2.15,0,3.35,[8,11,28,32,36,39,40].includes(id)?2.05:2.67,.23],
  [companions[id],-3.12,-.48,0,2.55,2.24,1.18],
  [[52,59,53,52,59][id%5],-1.86,-1.93,0,1.7,1.87,.73],
  [cat?61:[60,54,63,51,61,62][id%6],-1.34,1.5,0,1.42,1.15,.51],
  [id%3?57:56,1.07+(id%4)*.26,1.08,2.78,1.04,1.24,.69],
  [cat?58:id%3===0?52:59,2.81,2.04,.015,cat?.99:1.25,cat?.96:1.59,.62]
 ]
}
const photoShader=`
uniform mat4 captureMatrix;
uniform vec2 clipRange;
uniform float hasProps;
uniform sampler2D actorDepth,farPhoto,wood,actorMap,effectMap;
varying float vz;
uniform sampler2D lifeMap;
uniform float person,fanMode,tvSlot,curtain,velvet,now;
float glow=0.;
vec4 tileAt(float id,vec2 uv){
 vec2 cell=vec2(mod(id,4.),3.-floor(id/4.));
 return textureLod(lifeMap,(cell+clamp(uv,.016,.984))*.25,clamp(log2(max(.1,-vz*.15)),0.,3.));
}
uniform sampler2D hero,second,plant,seat,lightPhoto,nearPhoto;
uniform vec4 cards[6];
uniform vec2 sizes[6];
uniform vec4 actor;
uniform float side,lum,fxAlpha,actorAlpha,reveal,shift;
varying vec3 p,eye;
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
 dist=t;openRay=false;glow=0.;
 float shade=.80+.20*smoothstep(0.,.21,uv.y);
 rgb=encode(sampleRGBA.rgb)*shade*vec3(1.,.946,.88);
 if(float(i)==tvSlot){
   vec2 pos=uv;
   vec2 st=(pos-vec2(.17,.58))/vec2(.66,.36);
   if(all(lessThan(abs(st-.5),vec2(.5)))){
     float wave=.5+.5*sin(st.x*7.+now*2.+sin(st.y*8.-now));
     rgb=mix(vec3(.06,.19,.4),vec3(.29,.84,1.),wave*st.y+.22);
     if(st.y<.22+.14*sin(7.*st.x+now*.43))rgb*=.29;
     if(abs(st.y-.105)<.036)rgb=mix(vec3(.91,.19,.07),vec3(.81,.92,1.),step(.26,st.x));
     glow=.88;
   }
 }
}
void personLayer(){
 if(person<0.||reveal<3.)return;
 vec2 normal=vec2(.65,.76);
 float den=dot(ray.xz,normal);
 if(abs(den)<.00001)return;
 float t=dot(actor.xy-origin.xz,normal)/den;
 if(t<=0.||t>=dist)return;
 vec3 q=origin+t*ray;
 vec2 uv=vec2(dot(q.xz-actor.xy,vec2(normal.y,-normal.x)),q.y)/1.83+vec2(.5,0.);
 if(any(greaterThan(abs(uv-.5),vec2(.5))))return;
 vec4 s=tileAt(person,uv);
 if(s.a<.45)return;
 rgb=encode(s.rgb)*vec3(.96,.89,.79);dist=t;openRay=false;glow=0.;
}
void rotor(){
 if(fanMode<0.||reveal<5.||abs(ray.y)<.0001)return;
 float t=(3.38-origin.y)/ray.y;
 if(t<=0.||t>=dist)return;
 vec2 q=origin.xz+t*ray.xz-vec2(-.69,.32);
 float r=length(q);
 if(r>1.02)return;
 float a=atan(q.y,q.x)+fanMode;
 float edge=abs(fract(a*.795775+.5)-.5)*1.25664*r;
 if(r>.158&&edge>.067+.039*r)return;
 rgb=r<.158?vec3(.76,.60,.38):vec3(.32,.18,.09)*(.79+.21*cos(r*38.));
 dist=t;openRay=false;glow=0.;
}
void drapes(){
 if(curtain<=0.||reveal<6.)return;
 for(int i=0;i<2;i++){
   float dir=i==0?ray.z:ray.x;
   if(abs(dir)<.00001)continue;
   float t=(i==0?2.72-origin.z:3.92-origin.x)/dir;
   if(t<0.||t>dist)continue;
   vec3 q=origin+t*ray;
   float gap=(i==0?4.-abs(q.x):2.8-abs(q.z));
   if(gap<0.||gap>curtain||q.y<.06||q.y>3.94)continue;
   vec2 uv=vec2(.27+.46*fract(gap/1.96),.055+.89*(q.y-.06)/3.88);
   vec4 s=tileAt(12.+velvet,uv);
   rgb=encode(s.rgb)*(.54+.19*q.y/4.);dist=t;openRay=false;glow=0.;
 }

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
       rgb*=1.-.55*exp(-dot(q-actor.xy,q-actor.xy)*6.)*max(actorAlpha,step(0.,person)*step(3.,reveal));
     }
   }
 }
 // Only the two real exterior apertures can reveal the street beyond.
 if(ray.x>.00001&&(4.-origin.x)/ray.x<dist){dist=(4.-origin.x)/ray.x;openRay=true;}
 if(ray.z>.00001&&(2.8-origin.z)/ray.z<dist){dist=(2.8-origin.z)/ray.z;openRay=true;}
 expose(hero,0);expose(second,1);expose(plant,2);
 // Reproject the real mesh hit, not the centre of a billboard.
 if(actorAlpha>0.||hasProps>0.){
   vec4 clip=captureMatrix*vec4(origin,1.);
   vec2 st=clip.xy/clip.w*.5+.5;
   if(clip.w>0.&&all(lessThan(abs(st-.5),vec2(.5)))){
     float depth=textureLod(actorDepth,st,0.).r;
     float z=clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,depth);
     float t=(z/clip.w-1.)*length(origin-camera);
     if(depth<1.&&t>0.&&t<dist){
       vec4 a=textureLod(actorMap,st,0.);
       rgb=encode(a.rgb/max(.3,a.a));glow=0.;dist=t;openRay=false;
     }
   }
 }
 if(hasProps==0.)expose(seat,3);
 expose(lightPhoto,4);expose(nearPhoto,5);
 personLayer();rotor();drapes();
 if(openRay)discard;
 float glare=pow(1.-abs(normalize(p-eye).z),3.);
 rgb=mix(rgb*max(glow,lum),vec3(.26,.32,.4),.038+.26*glare);
 gl_FragColor=vec4(mix(rgb,vec3(.395,.39,.5),1.-exp(-.00003*vz*vz)),1.);
}`;
function windowPane(pane,room){
 if(!pane.capture)pane.capture=pane.material;
 const side=pane.capture.uniforms.kind.value===1;
 if(!pane.windowMat){
   const v=value=>({value}),rows=composition(room.id);
   const uniforms={lifeMap:v(picture('art/world-building/life.webp')),now:v(0),person:v(-1),curtain:v(0),velvet:v(room.id%2),fanMode:v(-1),tvSlot:v(-1),span:v(pane.capture.uniforms.span.value),side:v(+side),
    wood:v(picture(room.id%3===1?'city/slate_floor_02.jpg':'city/wood.jpg')),
    farPhoto:v(picture('art/world-building/far'+themes[room.id]+'.webp')),
    shift:v(((room.id*7)%9-4)*.018),reveal:v(6),
    cards:v(rows.map(([k,x,z,y,w,h,a])=>new T.Vector4(x,z,y,a))),
    sizes:v(rows.map(r=>new T.Vector2(r[4],r[5]))),actor:v(new T.Vector4()),
    actorDepth:v(null),captureMatrix:v(new T.Matrix4()),clipRange:v(new T.Vector2()),hasProps:v(0),actorMap:v(null),effectMap:v(null),actorAlpha:v(0),fxAlpha:v(0),lum:v(1)};
   ['hero','second','plant','seat','lightPhoto','nearPhoto'].forEach((key,i)=>{
     const tex=picture('art/world-building/'+rows[i][0]+'.webp');
     tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;uniforms[key]=v(tex)
   });
   pane.baseLayers=[uniforms.hero.value,uniforms.second.value,uniforms.seat.value];
   pane.windowMat=new T.ShaderMaterial({defines:{WINDOW_QUAD:1},vertexShader,fragmentShader:photoShader,uniforms})
 }
 pane.material=pane.windowMat;
 const u=pane.material.uniforms;
 const d=furnishing(room),id=room.id,act=focusId===id?settings.act:room.activity||'mix',mode=guests(room);
 const tv=act==='tv'?'on':d.tv,fan=act==='fan'?'on':d.fan;
 const image=name=>picture('art/world-building/'+name+'.webp');
 u.lum.value=settings.lights&&d.power==='on'?1:.19;
 u.now.value=clock2+id*3.13;
 u.fanMode.value=fan==='none'?-1:fan==='on'&&act!=='still'?(clock2*(3.1+id%4*.54)+id)%6.283:.38;
 const mainTV=id===12||id===19;
 u.tvSlot.value=tv==='on'&&act!=='still'?(mainTV?0:1):-1;
 u.sizes.value[0].set(id===12||id===19?2.65:3.35,u.sizes.value[0].y);
 u.hero.value=mainTV?(tv==='none'?image(46):image(19)):pane.baseLayers[0];
 u.second.value=!mainTV&&tv!=='none'?image(19):id===19||id===15?image(62):pane.baseLayers[1];
 u.seat.value=d.laptop==='none'?pane.baseLayers[2]:image(d.laptop);
 u.sizes.value[3].set(d.laptop==='none'?1.42:1.52,d.laptop==='none'?1.15:1.52);
 u.curtain.value=d.home?({open:.42,partial:1.37,closed:4.01}[d.curtains]||0):0;
 u.reveal.value=settings.layers??6;
 u.person.value=mode==='photo'?([1,4,24].includes(id)?6:id===6?4:id===29?3:[0,1,2,5,7,4][id%6]):-1;
 u.hasProps.value=room.propsVisible&&u.reveal.value>=4?1:0;
 if(u.hasProps.value){
   u.cards.value[3].set(-2.17,1.69,0,0);
 }else u.cards.value[3].set(-1.34,1.5,0,.51);
 u.actorDepth.value=room.actorTarget?.depthTexture||null;
 if(room.captureMatrix){u.captureMatrix.value=room.captureMatrix;u.clipRange.value=room.clipRange}
 u.actorMap.value=room.actorTarget?.texture||null;
 u.actorAlpha.value=room.actorVisible&&u.reveal.value>=3?1:0;
 u.actor.value.set(mode==='photo'||mode==='idle'?.38+(id%3)*.51:room.fig?.n.position.x||0,0,0,0);
 u.effectMap.value=room.fx?.tex||null;u.fxAlpha.value=room.fx?.n.visible&&d.power==='on'?1:0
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
return {make,set,fetchField,trim,windowPane,composition,furnishing,guests}
})();
