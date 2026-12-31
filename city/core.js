'use strict';
const T=THREE,V3=T.Vector3,elem=id=>document.getElementById(id);
const world=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.075,510),view=elem('city');
const renderer=new T.WebGLRenderer({canvas:view,alpha:false,antialias:true,powerPreference:'high-performance'});
renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0x34304a);
world.fog=new T.FogExp2(0x656480,.0056);
const loader2=new T.TextureLoader(),textures=new Map();
function picture(url,srgb=true){
 let key=url+' '+srgb;if(textures.has(key))return textures.get(key);
 let t=loader2.load(url,redraw);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;textures.set(key,t);return t
}
function drawTexture(w,h,fn){
 let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const cube=new T.BoxGeometry(),disc=new T.CylinderGeometry(.5,.5,1,28),sheet=new T.PlaneGeometry(),mats=new Map();
function basic(key){
 if(typeof key==='object')return key;
 if(!mats.has(key))mats.set(key,new T.MeshBasicMaterial({color:key}));
 return mats.get(key)
}
function mesh(g,geo,mat,x,y,z,w,h,d,a=0){
 let n=new T.Mesh(geo,basic(mat));n.position.set(x,y,z);n.scale.set(w,h,d);n.rotation.y=a;g.add(n);return n
}
const cuboid=(g,mat,...args)=>mesh(g,cube,mat,...args);
const panel=(g,mat,x,y,z,w,h,a=0)=>mesh(g,sheet,mat,x,y,z,w,h,1,a);
function group(g,x=0,y=0,z=0,a=0){
 let n=new T.Group();n.position.set(x,y,z);n.rotation.y=a;g.add(n);return n
}
const soft=drawTexture(96,96,g=>{
 let c=g.createRadialGradient(48,48,0,48,48,48);c.addColorStop(0,'#fff');c.addColorStop(.32,'#ffffffa8');c.addColorStop(1,'#ffffff00');g.fillStyle=c;g.fillRect(0,0,96,96)
});
const shade=new T.MeshBasicMaterial({map:soft,transparent:true,opacity:.91,color:0x080511,depthWrite:false});
function shadow(g,x,z,w,d,y=.012){
 let s=panel(g,shade,x,y,z,w,d);s.rotation.x=-Math.PI/2;s.renderOrder=1;return s
}
function sprite(g,x,y,z,w,h,color,strength){
 let n=new T.Sprite(new T.SpriteMaterial({map:soft,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:strength}));
 n.position.set(x,y,z);n.scale.set(w,h,1);g.add(n);return n
}
// The models and baked sprites are authored in a common color space.
const Models=(()=>{
const files=new Map(),used=new Map();
async function read(k){
 const r=await fetch('city/models/'+k+'.bin');if(!r.ok)throw Error(k);
 const data=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 let at=data.indexOf(10);const spec=JSON.parse(new TextDecoder().decode(data.subarray(0,at++))),buf=new DataView(data.buffer);
 const parts=[];
 for(let {nv,ni,nt,rgb} of spec.parts){
  const geo=new T.BufferGeometry(),v=new Float32Array(nv*3),n=new Float32Array(nv*3),u=new Float32Array(nv*2);
  for(let i=0;i<nv;i++,at+=16){
   for(let j=0;j<3;j++){v[i*3+j]=buf.getInt16(at+2*j,true)/32000;n[i*3+j]=buf.getInt8(at+6+j)*spec.size[j]/127}
   for(let j=0;j<2;j++)u[i*2+j]=buf.getInt16(at+10+j*2,true)/2048
  }
  for(let [name,arr,dim] of [['position',v,3],['normal',n,3],['uv',u,2]])geo.setAttribute(name,new T.BufferAttribute(arr,dim));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(data.slice(at,at+=2*ni).buffer),1));
  let tex=null;
  if(nt){
   const img=await createImageBitmap(new Blob([data.subarray(at,at+=nt)],{type:'image/webp'}),{premultiplyAlpha:'none'});
   tex=new T.Texture(img);tex.flipY=false;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true
  }
  const mat=new T.MeshLambertMaterial({color:new T.Color().setRGB(...rgb.map(n=>n/255),T.SRGBColorSpace),map:tex,alphaTest:.42,side:T.DoubleSide});
  parts.push({geo,mat})
 }
 redraw();return parts
}
function load(k){
 if(!files.has(k))files.set(k,read(k));return files.get(k)
}
async function add(g,o,id){
 const {x,y,z,w,h,d,k,c,a}=o;
 if(['round','box','print'].includes(k)){
   const key=k==='print'?k+id:c;
   if(!used.has(key))used.set(key,k==='print'?new T.MeshBasicMaterial({map:picture('art/'+id+'.webp')}):new T.MeshLambertMaterial({color:c}));
   mesh(g,k==='round'?disc:cube,used.get(key),x,y+h/2,z,w,h,d,a);return
 }
 for(const {geo,mat} of await load(k)){
   let m=mat;
   if(c!==0xffffff){
    const key=mat.id+' '+c;if(!used.has(key)){let a=mat.clone();a.color.multiply(new T.Color(c));used.set(key,a)}
    m=used.get(key)
   }
   mesh(g,geo,m,x,y,z,w,h,d,a)
 }
}
function place(g,k,x,y,z,h,a=0){
 const [w,b,d]=dimensions[k];return add(g,{x,y,z,k,w:w*h/b,h,d:d*h/b,a,c:0xffffff})
}
return {load,add,place}
})();
world.add(new T.HemisphereLight(0xffe9cf,0x99859f,1.69));
const sun2=new T.DirectionalLight(0xffca91,1.61);sun2.position.set(4,9,4);world.add(sun2);
const skyDome=new T.Mesh(new T.SphereGeometry(410,32,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{sky:{value:picture('city/dusk.jpg',false)}},
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D sky;varying vec3 dir;void main(){
 vec3 d=normalize(dir);vec2 uv=vec2(.5+atan(d.z,d.x)/6.283,.5+asin(d.y)/3.14159);
 vec3 c=texture2D(sky,uv).rgb;
 float t=smoothstep(.0,.38,abs(d.y));
 c=mix(vec3(1.,.58,.36),vec3(.05,.115,.32),sqrt(t))*.58+c*vec3(.73,.67,.84);
 gl_FragColor=vec4(c,1.);}`}));
skyDome.renderOrder=12;world.add(skyDome);
const places=[],cityBlocks=[],walls=[],settings={people:true,lights:true,playing:true,detail:'auto',parallax:1,act:'mix',speed:1};
let focusId=0,clock2=0,tick=0,dirty=true;
function redraw(){dirty=true}
const transformPoint=(o,x,y,z)=>new V3(o.x+Math.cos(o.a)*x+Math.sin(o.a)*z,y,o.z-Math.sin(o.a)*x+Math.cos(o.a)*z);
function addPlace(id,x,z,a){
 const g=group(world,x,.14,z,a);
 places[id]={id,x,z,a,s:SPACES[id],g,out:id>49,items:id>49?layout(id):null,distance:Infinity}
}
// Stable catalog IDs distributed by subject and color similarity.
const storefrontOrder=[0,2,10,12,39,29,7,21,44,48,3,9,19,23,34,1,32,22,37,20,36,18,49,43,40,14,31,45,6,13,41,26,33,42,47,28,27,46,38,17,16,30,5,15,11,25,24,8,4,35];
let shopIndex=0,parkIndex=50;
for(let j=-2;j<=2;j++)for(let i=-3;i<=3;i++){
 const x=i*40,z=j*40,h=(i+3)+7*(j+2);
 cityBlocks.push({x,z,h})
}
// Guarantee 15 shop blocks, with room 1 at the centre.
cityBlocks.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
const district=cityBlocks.filter(b=>b.h%2===1).slice(0,15);
for(let b of cityBlocks){
 const n=district.indexOf(b);b.built=n>=0;
 if(!b.built){addPlace(parkIndex++,b.x,b.z,0);continue}
 walls.push([b.x,b.z,10.29,10.29]);
 for(let j=0;j<4;j++){
   if(n>=10&&j%2)continue;
   const a=j*Math.PI/2,u=transformPoint({x:b.x,z:b.z,a},6,0,7.2);
   addPlace(storefrontOrder[shopIndex++],u.x,u.z,a)
 }
}

