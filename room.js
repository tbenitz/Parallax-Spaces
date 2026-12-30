'use strict';
/* Both panes, the furniture and the character share a single world coordinate system.
   The fixed rear detail is the same one used in the flat window gallery. */
(function(R,T){
const get=k=>document.getElementById(k),world=get('world'),host=get('place'),notice=get('notice'),choose=get('choose');
const failed=reason=>{
  console.error(reason);notice.textContent='';
  get('fail').innerHTML='The 3D room needs WebGL and the local models.<br><a href="index.html">Open the layered gallery</a>';
};
if(!T)return failed('Three.js not loaded');
let renderer;
try{renderer=new T.WebGLRenderer({canvas:world,antialias:true,alpha:false,powerPreference:'high-performance'})}
catch(e){return failed(e)}
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio,1.45));
let pick=clamp((Number(new URLSearchParams(location.search).get('scene'))|0)-1,0,49);
let generation=0,occupants=true,lights=true,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
let t=0,last=0,plateTime=-1,active=null,dirty=true,activity='walk';
const invalidate=()=>{dirty=true};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.055,85);
scene.background=new T.Color(0x343c52);
scene.fog=new T.FogExp2(0x303246,.014);
const v=(x,y,z)=>new T.Vector3(x,y,z);
const geoBox=new T.BoxGeometry(),plane=new T.PlaneGeometry();
const models=new Map(),callbacks={};
const loader=new T.GLTFLoader();
R.decode=async(name,base64)=>{
  try{
    const data=Uint8Array.from(atob(base64),s=>s.charCodeAt(0));
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    const gltf=await loader.parseAsync(await new Response(stream).arrayBuffer(),'');
    gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;if(o.material.metalness>.7)o.material.metalness=.35}});
    callbacks[name].resolve(gltf)
  }catch(err){callbacks[name].reject(err)}
};
function model(name){
  if(!models.has(name)){
    models.set(name,new Promise((resolve,reject)=>{
      callbacks[name]={resolve,reject};
      const script=document.createElement('script');script.src='room/'+name+'.js';script.onload=()=>script.remove();
      script.onerror=()=>reject(Error('Missing '+name));document.head.append(script)
    }))
  }
  return models.get(name)
}
function bs(parent,mat,x,y,z,w,h,d,shadow=false){
  let obj=new T.Mesh(geoBox,mat);obj.position.set(x,y,z);obj.scale.set(w,h,d);
  obj.castShadow=shadow;obj.receiveShadow=true;parent.add(obj);return obj
}
function flat(parent,mat,x,y,z,w,h,yaw=0){
  const obj=new T.Mesh(plane,mat);obj.position.set(x,y,z);obj.scale.set(w,h,1);obj.rotation.y=yaw;parent.add(obj);return obj
}
function imageMap(data,a,b){
  const tex=new T.TextureLoader().load(data,invalidate);tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(a,b);tex.anisotropy=4;return tex
}
function surface(color,map=null,metalness=0,roughness=.68){
  return new T.MeshStandardMaterial({color,map,metalness,roughness})
}
const unlit=c=>new T.MeshBasicMaterial({color:c});
const iron=surface(0x252422,null,.43,.33),brass=surface(0xcc944d,null,.52,.37),ebony=surface(0x413531),ivory=surface(0xf2debb);
const plaster=surface(0xb8a489,imageMap(R.concrete_pavement_02,1.2,1.1));
const oak=surface(0xc39369,imageMap(R.wood,3,3));
const slate=surface(0x9d9587,imageMap(R.slate_floor_02,3,2));
const concrete=surface(0xb1b4b9,imageMap(R.concrete_pavement_02,9,9));
const brick=surface(0x906961,imageMap(R.brick_pavement,3,1));
const warm=unlit(0xffd69a),cool=unlit(0x91aac7);
const plate=document.createElement('canvas');plate.width=720;plate.height=370;
const plateCtx=plate.getContext('2d'),wallMap=new T.CanvasTexture(plate);wallMap.colorSpace=T.SRGBColorSpace;
wallMap.anisotropy=4;wallMap.generateMipmaps=false;wallMap.minFilter=T.LinearFilter;
const rear=new T.MeshBasicMaterial({map:wallMap});
const detail=document.createElement('canvas');detail.width=620;detail.height=409;
const dark=surface(0x212020),trim=surface(0x715034);
let lastPlateID=-1;
function refreshDetail(){
  const s=active?.space;if(!s||!active.image.naturalWidth)return;
  if(plateTime>=0&&lastPlateID===s.id&&(!active.animatedWall||!lights||t-plateTime<.083))return;
  plateTime=t;lastPlateID=s.id;
  const beforeCtx=ctx,old=assets.bg;
  ctx=detail.getContext('2d');ctx.setTransform(detail.width/1000,0,0,detail.height/660,0,0);
  ctx.drawImage(active.image,0,0,1000,660);
  assets.bg=active.image;
  try{if(lights)for(const key of s.effects)if(key!=='fan'&&key!=='dust')indoors(key,t+s.id*3,s.id)}
  finally{ctx=beforeCtx;assets.bg=old}
  plateCtx.drawImage(detail,0,0,620,409*s.floor,0,0,720,370);wallMap.needsUpdate=true
}
function shadowMap(){
  let c=document.createElement('canvas');c.width=128;c.height=128;
  let g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(18,9,2,.79)');r.addColorStop(.63,'rgba(16,8,4,.42)');r.addColorStop(1,'rgba(15,7,2,0)');
  g.fillStyle=r;g.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
const contact=new T.MeshBasicMaterial({map:shadowMap(),transparent:true,opacity:.79,depthWrite:false});
function foot(parent,x,z,w,d){
  const g=flat(parent,contact,x,.009,z,w,d);g.rotation.x=-Math.PI/2;g.renderOrder=1;return g
}
// The same streetscape is visible around the building and reflected in the glass.
const district=imageMap(R.outside[59],1,1);
district.wrapS=T.MirroredRepeatWrapping;district.wrapT=T.ClampToEdgeWrapping;
const skyline=new T.MeshBasicMaterial({map:district,color:0xa8adc8});
for(let i=0;i<4;i++){
  const edge=new T.Group();edge.rotation.y=i*Math.PI/2;
  flat(edge,skyline,0,8.19,-21,42.06,26);
  scene.add(edge)
}
const glass=new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,depthWrite:false,
  uniforms:{night:{value:0},street:{value:district}},
  vertexShader:`varying vec3 loc; varying vec3 n;
  void main(){vec4 wp=modelMatrix*vec4(position,1.);loc=wp.xyz;
  n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader:`varying vec3 loc; varying vec3 n;uniform float night;uniform sampler2D street;
    void main(){
      vec3 dir=normalize(loc-cameraPosition),r=reflect(dir,n);
      float facing=abs(dot(dir,n));
      float f=.068+.31*pow(1.-facing,3.);
      vec2 uv=vec2(atan(r.x,r.z)*.63662+.5,.31+r.y*.95);
      vec3 city=texture2D(street,uv).rgb;
      vec3 col=.09+sqrt(city)*.98;
      float glow=smoothstep(.48,1.,city.g);
      gl_FragColor=vec4(col,f+.063*glow+night*.11);
    }`
});
const roof=new T.Group(),front=new T.Group(),side=new T.Group(),building=new T.Group();
scene.add(building,front,side,roof);
const standardFloor=bs(building,oak,0,-.073,0,8.2,.144,5.52);
bs(building,concrete,0,-.29,0,49,.22,45);
bs(building,iron,0,-.1,0,8.45,.18,5.7);
bs(building,brick,0,2.1,-2.84,8.4,4.4,.26);
bs(building,plaster,-4.13,2,0,.28,4,5.6);
// Framed prints give the return wall relief and a sense of scale from the side.
const prints=[54,67,69].map(id=>new T.MeshBasicMaterial({map:imageMap(R.outside[id],1,1)}));
for(let i=0;i<3;i++){
  const z=(i-1)*1.63;
  bs(building,iron,-3.948,2.09,z,.082,1.035,1.37);
  bs(building,ivory,-3.90,2.09,z,.025,.976,1.308);
  flat(building,prints[i],-3.884,2.09,z,1.144,.757,Math.PI/2);
  bs(building,brass,-3.88,2.74,z,.17,.05,.61);
  bs(building,warm,-3.842,2.709,z,.07,.018,.54)
}
flat(building,rear,0,1.89,-2.697,8.0,3.78);
for(let i=0;i<13;i++){
  bs(building,trim,-3.955,.53,-2.55+i*.425,.04,1.05,.031)
}
bs(building,ebony,-3.978,.515,0,.042,1.03,5.47);
for(let y of [.06,1.04,3.6])bs(building,brass,-3.938,y,0,.078,.047,5.44);
for(let y of [.05,3.69])bs(building,ebony,0,y,-2.64,8,.1,.095);
for(let x of [-3.98,3.98])bs(building,iron,x,1.93,-2.64,.148,3.95,.16);
bs(roof,ebony,0,3.92,0,8.6,.27,5.96);
bs(roof,brick,0,4.53,0,8.38,1.11,5.66);
bs(roof,iron,0,5.1,0,8.62,.14,5.9);
bs(roof,brass,0,3.8,0,8.56,.026,5.94);
for(let z of [-2.37,-1.3,0,1.3,2.37])bs(roof,trim,0,3.735,z,8.12,.11,.125);
for(let x of [-3.29,-1.1,1.1,3.29])for(let z of [-1.46,1.48]){
  bs(roof,iron,x,3.72,z,.31,.12,.21);bs(roof,warm,x,3.652,z,.265,.018,.168);
}
function facade(group,width){
  for(let y of [.086,.26,3.38,3.68]){
    bs(group,iron,0,y,0,width,.095,.135);bs(group,brass,0,y+.03,.075,width,.012,.014)
  }
  bs(group,trim,0,.116,.01,width,.228,.218);
  bs(group,iron,0,3.55,0,width,.31,.132);
  bs(group,warm,0,3.36,-.076,width,.021,.027);
  for(let j of [-1,1]){
    bs(group,iron,width*.5*j,1.9,0,.165,3.86,.16);
    bs(group,brass,width*.5*j,1.93,.088,.028,3.62,.018);
    bs(group,iron,width*.243*j,1.82,0,.046,3.2,.072);
    bs(group,brass,width*.243*j-.014,1.82,.039,.009,3.2,.013)
  }
  const g=flat(group,glass,0,1.837,0,width,3.27);g.renderOrder=4;
}
facade(front,8.16);front.position.z=2.71;
facade(side,5.47);side.position.x=4.08;side.rotation.y=Math.PI/2;
const overhang=bs(roof,trim,0,3.68,2.94,8.62,.12,.42);
bs(roof,brass,0,3.68,3.155,8.62,.035,.02);
const tag=document.createElement('canvas');tag.width=1536;tag.height=128;
const tagTex=new T.CanvasTexture(tag);tagTex.colorSpace=T.SRGBColorSpace;tagTex.anisotropy=4;
const sign=new T.MeshBasicMaterial({map:tagTex,transparent:true,depthWrite:false});
flat(front,sign,0,3.545,.081,4.07,.30);
flat(side,sign,0,3.545,.081,3.9,.30);
function label(s){
  let g=tag.getContext('2d');g.clearRect(0,0,1536,128);g.font='600 79px Georgia';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f2d69a';
  g.fillText(s.name.toUpperCase().split('').join(' '),768,68,1500);tagTex.needsUpdate=true
}
const sky=new T.HemisphereLight(0xffebcc,0x88796d,1.87);scene.add(sky);
const sun=new T.DirectionalLight(0xffe4b6,2);sun.position.set(2.8,7,4);scene.add(sun);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{near:.5,far:21,left:-5,right:5,top:4,bottom:-4});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00024;sun.shadow.normalBias=.016;sun.shadow.radius=3;
let spots=[];
for(let x of [-2.45,2.45]){
  const p=new T.PointLight(0xffb26b,8.5,5,1.8);p.position.set(x,2.91,1.04);scene.add(p);spots.push(p)
}
function power(){
  sky.intensity=lights?1.62:.31;sun.intensity=lights?1.73:.25;
  sky.color.set(lights?0xffebcf:0x8ba5e3);warm.color.set(lights?0xffdca4:0x363334);
  rear.color.set(lights?0xffffff:0x354061);
  for(const p of prints)p.color.set(lights?0xe1d3bd:0x353d57);
  sign.color.set(lights?0xffffff:0x9a9fc7);
  for(const l of spots)l.intensity=lights?10.3:0;
  glass.uniforms.night.value=+!lights;plateTime=-1;invalidate()
}
// The tables and seats occupy two furnishing strips. No obstacle can overlap
// the 1.36 m central aisle even when a mesh has an unusual local origin.
const size={bar:2.33,cafe:.99,chair:1,desk:1.22,shelf:2.35,seat:1.09,sofa:.88,
 coat:1.86,bench:.58,fold:.78,table:.78,counter:1.02,low:.46,plant:1.18,lamp:.92};
const layouts=[
'cafe plant table fold','table cafe plant coat','counter coat shelf plant','cafe counter shelf coat',
'fold table bar plant','plant bench shelf plant','seat low shelf shelf','bench plant shelf coat',
'seat bench plant coat','low seat shelf shelf','plant coat shelf coat','desk plant shelf seat',
'low seat sofa coat','table chair shelf plant','seat low plant coat','seat low sofa fold',
'table plant shelf fold','bench plant shelf table','desk chair shelf plant','desk seat plant coat',
'bench seat plant coat','desk desk shelf plant','seat low desk plant','bench fold plant fold',
'table fold plant bar','fold table bar shelf','cafe plant bar fold','shelf bench shelf shelf',
'cafe table plant coat','table fold bar fold','table bench shelf shelf','bench plant shelf shelf',
'coat bench coat shelf','counter plant shelf shelf','bench fold shelf table','low bench shelf shelf',
'plant bench plant coat','bench plant plant bench','seat low plant coat','bench plant plant bench',
'bench fold plant bench','plant bench plant coat','seat low sofa coat','low seat sofa plant',
'cafe table fold plant','bench plant plant plant','seat low shelf plant','table fold shelf bench',
'plant bench seat coat','shelf plant shelf counter'];
function put(group,asset,name,x,z,yaw,idx){
  const g=new T.Group(),mesh=asset.scene.clone();g.add(mesh);mesh.rotation.y+=yaw;
  let box=new T.Box3().setFromObject(mesh),c=box.getCenter(v()),dim=box.getSize(v());
  mesh.position.sub(v(c.x,box.min.y,c.z));
  const scale=Math.min(size[name]/dim.y,2.51/dim.x,1.57/dim.z);
  g.scale.setScalar(scale);g.position.set(x,0,z);group.add(g);
  const w=dim.x*scale,d=dim.z*scale;
  if(Math.abs(z)-d*.5<.68||Math.abs(x)+w*.5>3.99)throw Error('Aisle boundary '+name);
  foot(group,x,z,w*1.35+.18,d*1.32+.18);
  return {name,x,z,w,d,height:dim.y*scale}
}
function addLamp(group,asset,x,z){
  let lamp=asset.scene.clone();
  const b=new T.Box3().setFromObject(lamp),c=b.getCenter(v()),k=.9/(b.max.y-b.min.y);
  lamp.scale.multiplyScalar(k);lamp.position.add(v(x-c.x*k,3.74-b.max.y*k,z-c.z*k));group.add(lamp);
  lamp.traverse(m=>{if(m.isMesh){m.castShadow=false}})
}
const fan=new T.Group();fan.position.set(0,3.19,0);building.add(fan);
for(let i=0;i<4;i++){
  const g=new T.Group();fan.add(g);g.rotation.y=i*Math.PI/2;
  bs(g,trim,.46,0,0,.78,.035,.137)
}
bs(fan,iron,0,.26,0,.064,.58,.064);
const hub=new T.Mesh(new T.CylinderGeometry(.18,.13,.16,24),brass);fan.add(hub);
const paper=surface(0xd9985b),ink=surface(0x63311f);
function shopperBag(parent){
  const bag=new T.Group();parent.add(bag);
  bs(bag,paper,-.022,-.30,0,.15,.307,.306,true);
  bs(bag,ink,-.022,-.44,0,.153,.022,.308);
  for(const side of [-1,1]){
    bs(bag,ink,-.022+side*.076,-.31,0,.003,.064,.064).rotation.x=.7854;
    for(const end of [-1,1]){
      const cord=bs(bag,ink,-.012+side*.028,-.107,end*.044,.009,.135,.009);
      cord.rotation.z=side*.36;cord.rotation.x=-end*.51
    }
  }
  bs(bag,ink,0,-.052,0,.028,.014,.034);
  return bag
}
function inhabit(gltf,parent){
  const actor=gltf.scene;
  const mixer=new T.AnimationMixer(actor);
  const action=n=>mixer.clipAction(gltf.animations.find(c=>c.name===n)).play();
  const walk=action('andar'),idle=action('parado');
  const gestures={wave:action('acenar'),point:action('apontar'),cheer:action('comemorar')};
  for(const pose of Object.values(gestures))pose.setEffectiveWeight(0);
  walk.setEffectiveWeight(0);
  mixer.update(0);actor.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(actor,true),k=1.75/(bounds.max.y-bounds.min.y);
  const people=new T.Group();people.add(actor);people.scale.setScalar(k);parent.add(people);
  people.position.y=-bounds.min.y*k;
  const ground=foot(parent,0,0,1.18,.56);
  return {people,mixer,walk,idle,gestures,ground,hand:actor.getObjectByName('Mao_D'),
    bag:shopperBag(parent),contactBox:new T.Box3()}
}
function walkBy(a,time,act=activity){
  const half=7.45,u=time%(2*half),sign=u<half?1:-1,m=u%half;
  const offset=clamp((m-5.75)/(half-5.75));
  const v0=.38,settle=x=>x<=0?0:x<v0?x*x/(2*v0):x-v0/2;
  const dst=settle(m)-settle(m-5.37);
  let x=sign*(-2.65+5.3*dst/5.37),walking=clamp(m/v0)*clamp((5.75-m)/v0);
  let yaw=sign*(Math.PI*.5+Math.PI*smooth(offset));
  const gesture=a.gestures[act];
  if(act==='browse'){
    // Cross, slow to a stop, turn to inspect the rear display, then return.
    const step=Math.min(1,m/4.15);
    x=sign*1.76*(2*(settle(step*4.15)-settle(step*4.15-3.77))/3.77-1);
    walking=clamp(m/v0)*clamp((4.15-m)/v0);
    yaw=sign*(Math.PI*.5+Math.PI*.5*(smooth((m-4)/.74)+smooth((m-6.74)/.71)))
  }else if(gesture||act==='wait'){
    x=.15;walking=0;yaw=act==='point'?1.1:act==='wait'?.68:.19
  }
  let intensity=0;
  for(const pose of Object.values(a.gestures)){
    const duration=pose.getClip().duration,local=time%(duration+3.7);
    pose.time=Math.min(local,duration);
    if(pose===gesture)intensity=smooth(local/.25)*smooth((duration-local)/.25);
    pose.setEffectiveWeight(pose===gesture?intensity:0)
  }
  a.people.visible=occupants;a.ground.visible=occupants;a.bag.visible=occupants&&act==='shop';
  a.people.position.x=x;a.people.rotation.y=yaw;
  a.ground.position.x=x;
  a.walk.time=frac(time*.94);a.idle.time=time%3.2;
  a.walk.setEffectiveWeight(walking);a.idle.setEffectiveWeight(1-walking-intensity);a.mixer.update(0);a.people.updateMatrixWorld(true);
  const feet=a.contactBox.setFromObject(a.people,true).min.y;
  a.people.position.y+=.004-feet;a.people.updateMatrixWorld(true);
  if(a.bag.visible){
    a.hand.getWorldPosition(a.bag.position);
    a.bag.rotation.set(.093*walking*sin(time*.94*TAU),yaw,0,'YXZ')
  }
}

function backgroundImage(id){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(Error('Room artwork failed'));
    if(location.protocol==='file:'){
      let k=Math.floor(id/10);
      if(R['local'+k])image.src=R['local'+k][id%10];
      else{
        let tag=document.createElement('script');
        tag.src='room/local'+k+'.js';tag.onload=()=>{image.src=R['local'+k][id%10]};tag.onerror=reject;document.head.append(tag)
      }
    }else image.src='art/'+id+'.webp'
  })
}
function build(s,materials,image){
  const group=new T.Group(),list=layouts[s.id].split(' '),boxes=[];
  list.forEach((k,i)=>{
    const left=i%2===0,x=(left?-1:1)*(i<2?2.02:2.37),z=i<2?1.64:-1.68;
    const yaw=k==="low"?1.57:["cafe","table"].includes(k)?0:k==='shelf'||k==='bar'||k==='counter'?0:(left?1:-1)*(i<2?.42:.14);
    boxes.push(put(group,materials[k],k,x,z,yaw,i))
  });
  // Smaller tabletop objects sit on the top surface rather than in the aisle.
  for(const b of boxes){
    if(b.name==='table'||b.name==='low'){
      const p=materials.plant.scene.clone(),bounds=new T.Box3().setFromObject(p),c=bounds.getCenter(v());
      const k=.245/(bounds.max.y-bounds.min.y);
      p.scale.multiplyScalar(k);p.position.add(v(b.x-c.x*k,b.height-bounds.min.y*k-.006,b.z-c.z*k));
      group.add(p)
    }
    if(b.name==='shelf'){
      const h=b.height/7;
      for(let i=1;i<=6;i++)for(let j=0;j<5;j++){
        const mat=[brass,ivory,trim,slate,iron][(i*3+j+s.id)%5];
        bs(group,mat,b.x+(j-2)*b.w*.153,h*(i-.09),b.z+b.d*.19,b.w*.124,h*(.41+.39*rand(i*11+j)),b.d*.47)
      }
    }
  }
  for(let x of [-2.08,2.08])addLamp(group,materials.lamp,x,1.5);
  let person=inhabit(materials[s.id%2?'gray':'lilac'],group);
  return {space:s,group,image,person,boxes,animatedWall:s.effects.some(e=>e!=='fan'&&e!=='dust')}
}
let timer;
function tip(str,period=3000){
  clearTimeout(timer);notice.textContent=str;
  if(period)timer=setTimeout(()=>notice.textContent='',period)
}
async function change(id){
  const key=++generation;pick=id;choose.value=id;
  const s=SPACES[id];tip('Loading '+s.name+'…',0);
  document.title=s.name+' · 3D rooms';
  get('exit').href='index.html?scene='+(id+1);
  if(location.protocol!=='file:')history.replaceState(null,'','?scene='+(id+1));
  try{
    const names=[...new Set([...layouts[id].split(' '),'lamp','plant',id%2?'gray':'lilac'])];
    const [image,...pairs]=await Promise.all([backgroundImage(id),...names.map(async name=>[name,await model(name)])]);
    if(key!==generation)return;
    if(active){scene.remove(active.group);active.person.mixer.stopAllAction();active.person.mixer.uncacheRoot(active.person.mixer.getRoot())}
    active=build(s,Object.fromEntries(pairs),image);
    scene.add(active.group);fan.visible=s.effects.includes('fan');standardFloor.material=[1,2,4,7].includes(id%8)?slate:oak;
    label(s);plateTime=-1;power();get('fail').textContent='';
    if(key===1)tip('Drag to look around the corner · Scroll to zoom',3600);else tip('',0)
  }catch(e){if(key===generation)failed(e)}
}
for(let s of SPACES.slice(0,50))choose.append(new Option(String(s.id+1).padStart(2,'0')+'   '+s.name,s.id));
choose.onchange=()=>change(+choose.value);
get('newer').onclick=()=>change((pick+1)%50);
get('older').onclick=()=>change((pick+49)%50);
const toggle=(k,v)=>get(k).setAttribute('aria-pressed',v);
get('occupant').onclick=()=>{occupants=!occupants;toggle('occupant',occupants);invalidate()};
get('action3d').onchange=e=>{
  activity=e.target.value;occupants=true;toggle('occupant',true);invalidate()
};
get('power').onclick=()=>{lights=!lights;toggle('power',lights);power()};
function pause(){get('freeze').textContent=paused?'Play':'Pause'}pause();
get('freeze').onclick=()=>{paused=!paused;pause();resize()};
get('expand').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await host.requestFullscreen()}
 catch{tip('Fullscreen is unavailable in this browser')}
};
let mode=paused?'corner':'orbit',angle=.67,target=.67,height=1.83,targetHeight=1.83,zoom=1,targetZoom=1,drag=null,inside=0,phase=0;
let renderScale=1,slowCount=0,fastCount=0,rendered=false;
const controls=[...get('cameras').children];
function presetMode(name){
  mode=name;
  controls.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));
  if(name==='drag')return;
  if(name==='orbit'){phase=Math.asin(clamp((angle-.77)/.762,-1,1))}
  else target=({front:0,corner:.72,side:Math.PI/2,inside:0})[name];
  targetHeight=name==='inside'?1.56:1.83;
  targetZoom=1;
  // Paused comparisons should land on the same pose in one frame.
  if(paused||renderScale<.72){
    height=targetHeight;zoom=targetZoom;angle=target;inside=+(name==='inside')
  }
  invalidate()
}
controls.forEach(b=>b.onclick=()=>presetMode(b.dataset.view));
presetMode(mode);
world.onpointerdown=e=>{
  world.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,angle,height];presetMode('drag')
};
world.onpointermove=e=>{
  if(!drag)return;
  target=clamp(drag[2]+(drag[0]-e.clientX)*2.4/world.clientWidth,-.18,1.74);
  targetHeight=clamp(drag[3]+(e.clientY-drag[1])*5/world.clientHeight,.45,4.02)
};
world.onlostpointercapture=()=>{drag=null};
world.addEventListener('wheel',e=>{
  e.preventDefault();targetZoom=clamp(targetZoom*Math.exp(.0011*e.deltaY),.62,1.34)
},{passive:false});
document.addEventListener('keydown',e=>{
  if(e.target===choose||e.target===get('action3d')||e.ctrlKey||e.altKey||e.metaKey)return;
  let btn={ArrowLeft:'older',ArrowRight:'newer',' ':'freeze',p:'occupant',l:'power',f:'expand'}[e.key];
  if(btn){e.preventDefault();get(btn).click()}
});
function resize(){
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
  renderer.setPixelRatio((paused?1:renderScale)*Math.min(devicePixelRatio,1.35,1600/w,1100/h));
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();invalidate()
}
new ResizeObserver(resize).observe(host);resize();
function adapt(elapsed){
  slowCount=elapsed>52?slowCount+1:0;
  fastCount=elapsed<25?fastCount+1:0;
  if(slowCount>=6&&renderScale>.55||slowCount>=2&&elapsed>240&&renderScale>.55){
    renderScale=elapsed>120?.55:Math.max(.55,renderScale-.15)
  }else if(fastCount>=160&&renderScale<1)renderScale=Math.min(1,renderScale+.15);
  else return;
  fastCount=slowCount=0;resize()
}
renderer.shadowMap.autoUpdate=false;
document.addEventListener('visibilitychange',()=>{last=0;rendered=false;invalidate()});
function update(now){
  requestAnimationFrame(update);
  if(document.hidden||now-last<16)return;
  const elapsed=last?now-last:16.67,dt=Math.min(.14,elapsed*.001);last=now;
  if(!active)return;
  if(!paused)t+=dt;
  if(mode==='orbit'&&!paused){phase+=dt*.245;target=.77+.762*sin(phase)}
  const moving=Math.abs(angle-target)+Math.abs(height-targetHeight)+Math.abs(zoom-targetZoom)+Math.abs(inside-(mode==='inside'?1:0))>.0002;
  const animated=!paused&&(occupants||mode==='orbit'||lights&&(active.animatedWall||fan.visible));
  if(!moving&&!dirty&&!animated){rendered=false;return}
  if(rendered&&animated&&!paused)adapt(elapsed);
  const u=elapsed>220?1:1-Math.exp(-elapsed*.001*(drag?24:10));
  angle=mix(angle,target,u);height=mix(height,targetHeight,u);zoom=mix(zoom,targetZoom,u);
  inside=mix(inside,mode==='inside'?1:0,u);
  let distance=(9.7+.6*sin(2*angle)-1.24*sin(angle)**4)*Math.max(1,1.23/camera.aspect);
  distance=mix(distance*zoom,2.37,inside);
  camera.position.set(distance*sin(angle),height,distance*cos(angle));
  camera.lookAt(0,1.55,-1.05*inside);
  camera.fov=mix(38,68,inside);camera.updateProjectionMatrix();
  front.visible=inside<.18;roof.visible=height<3.96;side.visible=inside<.65||angle<.1;
  refreshDetail();
  if(dirty||occupants&&!paused)walkBy(active.person,t+1.45+active.space.id*.82);
  if(lights&&!paused)fan.rotation.y+=dt*3.3;
  renderer.shadowMap.needsUpdate=dirty||occupants&&!paused;
  renderer.render(scene,camera);dirty=false;rendered=true
}
change(pick);requestAnimationFrame(update)
})(window.ParallaxRoom,window.THREE);
