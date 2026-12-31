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
// Independent photo-stack program. There are no room boundaries or surface
// intersections here. Each alpha image has its own registration and depth.
const photoShader=`
uniform highp sampler2DArray slices;
uniform sampler2D photo,actorMap,effectMap;
uniform vec2 span;
uniform vec4 layers[6]; // center xy, square extent, slice number (-1 = live)
uniform vec4 crop; // offset and scale into far photo
uniform float depthScale,lum,actorAlpha,fxAlpha;
varying vec3 p,eye;
varying float vz;
vec3 encode(vec3 c){return max(1.055*pow(c,vec3(1./2.4))-.055,vec3(0.));}
vec2 projectSlice(vec3 rd,float depth){
 float z=-depth*depthScale;
 float t=(z-eye.z)/rd.z;
 return eye.xy+rd.xy*t;
}
void main(){
 vec3 rd=p-eye;
 if(rd.z>=0.)discard;
 vec3 color=vec3(0.);
 bool found=false;
 float shade=1.;
 for(int i=0;i<6;i++){
   vec4 layer=layers[i];
   if(layer.z<=0.)continue;
   vec2 at=projectSlice(rd,(float(i)+.5)*.245);
   vec2 size=layer.w<0.?vec2(4.,2.5):vec2(layer.z);
   vec2 uv=(at-layer.xy)/size+.5;
   if(any(greaterThan(abs(uv-.5),vec2(.5))))continue;
   vec4 s;
   if(layer.w<0.){
     s=textureLod(actorMap,uv,0.);
     s=vec4(encode(s.rgb),s.a*actorAlpha);
   }else{
     s=textureLod(slices,vec3(uv.x,1.-uv.y,layer.w),clamp(log2(max(1.,-vz*.14/size.x)),0.,4.));
   }
   if(s.a>.2){color=s.rgb;found=true;break;}
   // A soft contact shadow belongs to the photograph, not a floor plane.
   if(layer.y<0.){
     vec2 d=(uv-vec2(.5,.052))*vec2(3.7,23.);
     shade*=1.-.45*exp(-dot(d,d));
   }
 }
 if(!found){
   // The final opaque exposure includes its own floor and ceiling.
   // Compress peripheral pixels at steep angles to avoid mirrored doors.
   vec2 q=projectSlice(rd,1.72)/(span*vec2(1.22,1.21))+.5;
   vec2 delta=q-.5;
   vec2 uv=.5+sign(delta)*(min(abs(delta),vec2(.35))+.149*tanh(max(abs(delta)-.35,vec2(0.))/.149));
   color=encode(textureLod(photo,crop.xy+uv*crop.zw,clamp(log2(max(1.,-vz*.085)),0.,2.)).rgb);
   if(fxAlpha>0.){
     vec4 effect=textureLod(effectMap,uv,0.);
     color=mix(color,encode(effect.rgb),fxAlpha*effect.a);
   }
   color*=mix(1.,.47,smoothstep(.45,.76,max(abs(q.x-.5),abs(q.y-.5))));
 }
 float glance=1.-abs(normalize(rd).z);
 color*=lum*shade;
 color=mix(color,vec3(.27,.31,.4),.04+.44*glance*glance);
 gl_FragColor=vec4(mix(color,vec3(.395,.39,.5),1.-exp(-.00003*vz*vz)),1.);
}`;
// The transport sheet has 5 columns. Unpack once, retaining alpha rather
// than interpreting it as a depth byte like the legacy RGB-D viewer.
const slices=new THREE.DataArrayTexture(new Uint8Array(22*4),1,1,22);
slices.needsUpdate=true;
loader2.load('art/slices.webp',source=>{
 const c=document.createElement('canvas');c.width=c.height=320;
 const g=c.getContext('2d',{willReadFrequently:true}),stride=320*320*4;
 const data=new Uint8Array(stride*22);
 for(let i=0;i<22;i++){
   g.clearRect(0,0,320,320);
   g.drawImage(source.image,(i%5)*320,Math.floor(i/5)*320,320,320,0,0,320,320);
   data.set(g.getImageData(0,0,320,320).data,i*stride)
 }
 slices.dispose();
 slices.image={data,width:320,height:320,depth:22};
 slices.generateMipmaps=true;slices.minFilter=THREE.LinearMipmapLinearFilter;
 slices.magFilter=THREE.LinearFilter;slices.needsUpdate=true;
 source.dispose();redraw()
});
// Indices 0..15 are the new photo cutouts, 16..21 the plants and pendants.
// Every row chooses sill object, overhead, near furnishing, far furnishing,
// background detail. Index 3 of the rendered stack is the live actor.
const arrangements=[
 [0,20,5,4,18], [17,21,4,5,9], [11,-1,10,8,15], [3,20,9,10,17], [16,20,4,5,15],
 [17,19,16,3,18], [2,21,6,7,12], [11,-1,8,11,15], [16,20,6,4,18], [2,20,7,6,16],
 [3,21,8,10,18], [2,20,4,10,12], [0,19,6,14,12], [17,20,4,5,15], [2,21,6,7,16],
 [16,20,14,6,12], [3,19,4,15,18], [2,20,4,7,16], [16,-1,4,7,12], [3,-1,4,4,18],
 [17,-1,14,4,18], [2,-1,4,15,16], [16,20,6,12,7], [-1,-1,4,6,12], [3,21,4,10,18],
 [16,20,5,4,15], [17,21,10,4,3], [16,19,10,15,18], [17,20,5,4,12], [2,21,4,5,6],
 [13,-1,15,13,4], [16,20,10,15,18], [3,21,6,10,8], [2,20,10,15,4], [13,20,4,15,13],
 [2,21,7,10,16], [17,21,10,12,18], [16,-1,4,4,18], [3,21,6,10,18], [16,-1,4,12,18],
 [-1,20,4,15,11], [17,-1,4,4,18], [0,21,6,12,7], [3,19,14,4,18], [17,21,5,6,12],
 [16,19,18,17,3], [0,21,6,7,12], [13,20,4,15,13], [3,21,10,6,18], [2,20,10,7,15]
];
function layoutPhotos(id,side,w){
 const ids=arrangements[id].slice();
 if(side){
   // A second stack for the adjoining opening, with a complementary composition.
   ids[0]=[16,17,2,3,18][id%5];ids[1]=[-1,19,20,21][id%4];
   // Side exposures end at the baseboard. Keep furniture on the sill.
   ids[2]=ids[3];ids[3]=ids[4]=-1;
 }
 const sizes=[.89,.72,.5,.82,1.26,1.21,1.54,1.86,2.18,1.91,1.53,.83,2.31,1.27,2.62,2.15,1.21,.83,1.95,1.41,1.37,1.26];
 const hand=(side?-1:1)*(id%3===1?-1:1);
 function card(k,x,y,scale=1){
   const size=k<0?0:sizes[k]*scale;
   const anchor=k===14?.24:k===7?.09:.037;
   return new THREE.Vector4(x*w*hand,y+size*(.5-anchor),size,k);
 }
 const lamp=card(ids[1],.17,0);lamp.y=2.1-lamp.z*.5;
 return [card(ids[0],-.29,-1.79),lamp,card(ids[2],.27,side?-1.89:-1.57),new THREE.Vector4(0,side?-.53:-.17,4,-1),
   card(ids[3],-.21,-1.44),card(ids[4],.395,-1.34,.88)]
}
function windowPane(pane,room,photo,detailed){
 if(!pane.capture)pane.capture=pane.material;
 const side=pane.capture.uniforms.kind.value===1;
 if(!pane.windowMat){
   const v=value=>({value});
   const uniforms={span:v(pane.capture.uniforms.span.value),slices:v(slices),photo:v(null),
    layers:v(layoutPhotos(room.id,side,pane.scale.x)),crop:v(new THREE.Vector4()),
    actorMap:v(null),effectMap:v(null),actorAlpha:v(0),fxAlpha:v(0),depthScale:v(1),lum:v(1)};
   pane.windowMat=new THREE.ShaderMaterial({defines:{WINDOW_QUAD:1},vertexShader,fragmentShader:photoShader,uniforms})
 }
 pane.material=pane.windowMat;
 const u=pane.material.uniforms;
 u.photo.value=photo;u.depthScale.value=settings.parallax;u.lum.value=settings.lights?1:.27;
 const k=room.id+(side?50:0);
 if(detailed)u.crop.value.set(.002,.002,.996,.996);
 else u.crop.value.set((k%10+4/232)/10,(9-Math.floor(k/10)+4/168)/10,224/2320,160/1680);
 const f=room.fig,e=room.fx;
 u.actorMap.value=f?.tex||null;u.effectMap.value=e?.tex||null;
 u.actorAlpha.value=f?.n.visible?f.n.material.opacity:0;
 u.fxAlpha.value=!side&&e?.n.visible?1:0;
 if(f){
   // One actor travels across the unfolded window strip. Split the photo
   // at the corner instead of spawning a second person on the next pane.
   const x=(f.n.position.x/5.25+.5)*11.6-3;
   u.layers.value[3].x=x-(side?6.8:0);
 }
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
return {make,set,fetchField,trim,windowPane,slices}
})();
