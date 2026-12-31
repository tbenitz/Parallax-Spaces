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
#ifdef WINDOW_QUAD
uniform sampler2D backMap,sideMap,groundMap,actorMap,effectMap,reflectionMap;
uniform vec4 actor; // x, z, cosine and sine of local yaw
uniform vec2 activeLayers;
uniform float roomIndex,wallHeight,hasField;
uniform vec3 faceNormal;
vec3 displayRGB(vec3 c){
 return max(1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,vec3(0.));
}
vec4 overlay(sampler2D tex,vec2 uv){
 if(any(greaterThan(abs(uv-.5),vec2(.5))))return vec4(0.);
 vec4 a=textureLod(tex,uv,0.);
 return vec4(displayRGB(a.rgb),a.a);
}
vec3 wall(bool side,vec2 uv){
 vec2 b=uv;
 if(wallHeight>0.)b.y=1.-wallHeight*(1.-uv.y);
 vec2 s=uv;
 if(wallHeight==0.){
   vec2 cell=vec2(mod(roomIndex,10.),9.-floor(roomIndex/10.));
   b=(cell+(vec2(4.)+uv*vec2(224.,160.))/vec2(232.,168.))*.1;
   s=b-vec2(0.,.5);
 }
 // Surface selection diverges at box edges. Use explicit mip levels so
 // adjacent pixels on different planes cannot affect the footprint.
 float level=clamp(log2(max(1.,-vz*(wallHeight>0.?.12:.046))),0.,wallHeight>0.?5.:2.);
 vec3 c=side?textureLod(sideMap,s,level).rgb:textureLod(backMap,b,level).rgb;
 float seam=side?1.-uv.x:uv.x;
 float ao=(1.-.35*exp(-23.*seam))*(1.-.26*exp(-18.*uv.y))*(1.-.19*exp(-14.*(1.-uv.y)));
 return displayRGB(c*ao)*(side?vec3(.93,.9,.85):vec3(1.,.97,.94));
}
void main(){
 // Use one shared room space. Ray t=0 is the window and t=-1 the eye.
 bool side=kind>.5;
 vec3 rd=p-eye;
 vec3 ro=side?vec3(4.,p.y+2.,-p.x):vec3(p.x,p.y+2.,2.8);
 if(side)rd=vec3(rd.z,rd.y,-rd.x);
 vec3 edge=mix(vec3(-4.,0.,-2.8),vec3(4.,4.,2.8),step(vec3(0.),rd));
 vec3 t=(edge-ro)/mix(vec3(1.),rd,step(vec3(.00001),abs(rd)));
 // Boolean selection avoids rounding short hit distances against a large sentinel.
 t=mix(t,vec3(1.e6),lessThan(abs(rd),vec3(.00001)));
 float limit=min(t.x,min(t.y,t.z));
 vec3 hit=ro+rd*limit;
 bool exitGlass=(limit==t.x&&rd.x>0.)||(limit==t.z&&rd.z>0.);
 vec3 c=vec3(.12,.14,.17);
 if(!exitGlass){
  if(limit==t.y){
   vec2 uv=hit.xz/vec2(8.,5.6)+.5;
   float ao=smoothstep(0.,.13,min(uv.x,uv.y));
   if(rd.y<0.){
    c=displayRGB(textureLod(groundMap,uv,1.5).rgb)*vec3(.64,.49,.44)*(.61+.39*ao);
    c*=1.-.25*exp(-2.2*pow(abs(abs(hit.x)-2.17),2.)-3.*pow(abs(abs(hit.z)-1.69),2.));
   }else{
    float beam=abs(fract(hit.z/1.2+.5)-.5);
    c=mix(vec3(.20,.15,.15),vec3(.36,.23,.18),1.-smoothstep(.035,.055,beam));
    if(beam<.047&&abs(abs(hit.x)-2.8)<.145)c=vec3(1.,.87,.68);
   }
  }else{
   bool end=limit==t.x;
   vec2 uv=vec2(end?.5-hit.z/5.6:.5+hit.x/8.,hit.y*.25);
   c=wall(end,clamp(uv,0.,1.));
   if(activeLayers.y>.5&&!end){
    vec4 fx=overlay(effectMap,uv);
    c=mix(c,fx.rgb,fx.a);
   }
  }
 }
 if(hasField>.5){
  tile=primary;
  vec4 item=resolveView(alignCapture);
  if(item.w==0.&&eye.z<40.){tile=secondary;item=resolveView(alternate);}
  float at=item.w/max(.001,-vz)-1.;
  if(item.w>0.&&at>=0.&&at<limit){
   limit=at;c=item.rgb;exitGlass=false;
  }
 }
 if(activeLayers.x>.5){
  vec2 n=actor.wz;
  float den=dot(rd.xz,n);
  if(abs(den)>.00001){
   float at=dot(actor.xy-ro.xz,n)/den;
   if(at>=0.&&at<limit){
    vec3 q=ro+rd*at;
    vec2 uv=vec2(dot(q.xz-actor.xy,vec2(actor.z,-actor.w))*.25+.5,(q.y-1.238)/2.5+.5);
    vec4 person=overlay(actorMap,uv);
    c=mix(c,person.rgb,person.a);
    if(person.a>.42)exitGlass=false;
   }
  }
 }
 if(exitGlass)discard;
 vec3 ray=normalize(p-eye);
 vec3 right=vec3(faceNormal.z,0.,-faceNormal.x);
 vec3 r=ray.x*right+vec3(0.,ray.y,0.)-ray.z*faceNormal;
 vec3 reflected=textureLod(reflectionMap,vec2(atan(r.x,r.z)*.68,.71-r.y*.88),1.).rgb;
 c=mix(c*lum,reflected*.88+vec3(.075,.103,.14),.075+.29*pow(max(0.,1.-abs(ray.z)),3.));
 gl_FragColor=vec4(mix(c,vec3(.395,.39,.5),1.-exp(-.00003*vz*vz)),1.);
}
#else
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
#endif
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
// Both shaders share capture uniforms. The quad path renders the whole
// interior in the aperture, without allocating any indoor furniture meshes.
function windowPane(pane,room,tex,camera,ground,reflection){
 if(!pane.capture)pane.capture=pane.material;
 if(!pane.windowMat){
   const value=v=>({value:v});
   const u={...pane.capture.uniforms,roomIndex:value(room.id),groundMap:value(ground),
    reflectionMap:value(reflection),faceNormal:value(new V()),hasField:value(0),
    backMap:value(null),sideMap:value(null),actorMap:value(null),effectMap:value(null),
    actor:value(new THREE.Vector4()),activeLayers:value(new THREE.Vector2()),wallHeight:value(0)};
   pane.windowMat=new THREE.ShaderMaterial({defines:{WINDOW_QUAD:1},vertexShader,fragmentShader,uniforms:u});
 }
 pane.material=pane.windowMat;
 const u=pane.material.uniforms;
 set(pane,tex,camera,settings.lights?1:.32,false);
 pane.getWorldDirection(u.faceNormal.value);
 u.hasField.value=+!!tex;
 u.backMap.value=room.rear.material.map;u.sideMap.value=room.side.material.map;
 u.wallHeight.value=room.detailed?room.s.floor:0;
 const f=room.fig,e=room.fx;
 u.actorMap.value=f?.tex||null;u.effectMap.value=e?.tex||null;
 u.activeLayers.value.set(+!!f?.n.visible,+!!e?.n.visible);
 if(f)u.actor.value.set(f.n.position.x,f.n.position.z,Math.cos(f.n.rotation.y),Math.sin(f.n.rotation.y));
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
return {make,set,fetchField,trim,windowPane}
})();
