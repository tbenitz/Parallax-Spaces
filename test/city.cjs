const fs=require('fs'),vm=require('vm'),{createCanvas,Image,loadImage,Path2D}=require('@napi-rs/canvas');
Image.prototype.close=()=>{};
global.window=global;global.self=global;global.Image=Image;global.Path2D=Path2D;
global.THREE=require('../vendor/three.min.js');process.chdir(require('path').join(__dirname,'..'));
global.createImageBitmap=async blob=>loadImage(Buffer.from(await blob.arrayBuffer()));

global.fetch=async url=>{
 if(/^city\/views\/\d+\./.test(url)&&parseInt(url.split('/').pop())<50)throw Error('Unexpected depth atlas');
 return new Response(fs.readFileSync(url.split('?')[0]))
};
let cb,g;
global.THREE.WebGLRenderer=class{constructor(){this.debug={};this.info={render:{}}}getRenderTarget(){return null}getClearAlpha(){return 1}getClearColor(){}setRenderTarget(){}clear(){}setSize(){}setPixelRatio(){}setClearColor(){}render(w,c){w.updateMatrixWorld();g=w}};
global.Option=class{};global.devicePixelRatio=1;global.innerWidth=1300;global.innerHeight=800;global.location={search:'?quality=mesh',href:'https://test.test/city.html?quality=mesh'};global.history={replaceState(){}};global.matchMedia=()=>({matches:false});global.requestAnimationFrame=f=>cb=f;
const node=()=>({style:{},dataset:{},clientWidth:1333,clientHeight:733,append(){},children:[],setAttribute(){},addEventListener(){},remove(){},replaceChildren(){},classList:{toggle(){}},value:'0',hidden:true});let els={mini:createCanvas(360,252),bigMap:createCanvas(980,700)};global.addEventListener=()=>{};
global.document={querySelector:()=>null,querySelectorAll:()=>[],createElementNS:(s,n)=>new Image(),createElement:k=>k==='canvas'?createCanvas(100,100):node(),addEventListener(){},getElementById:k=>els[k]??=node()};
THREE.TextureLoader.prototype.load=function(x,done){let t=new THREE.Texture();let a=new Image();a.src=fs.readFileSync(x.split('?')[0]);t.image=a;t.name=x;queueMicrotask(()=>done?.(t));return t};
for(let k of ['catalog','cast','scene','city/sizes','city/sets','city/core','city/cost','city/displays','city/rgbd','city/streets','city/crowd','city/performers','city/life','city/motion','city/tours','city/explore']){
 let src=fs.readFileSync(k+'.js','utf8').replace('resize();\ngo(clamp','globalThis.runTest={places,go,settings,cam,blocked,selectMode,updateCamera};resize();\ngo(clamp');
 vm.runInThisContext(src,{filename:k})
}
const {places,go,settings,cam,blocked,selectMode,updateCamera}=runTest;
(async()=>{
for(const action of ['browse','cycle','run','photo','market','walk']){
 let prev;
 for(let i=0;i<6000;i++){
   const q=Life.route(i*.01,10.5,action,false,['cycle','run'].includes(action),false);
   if(prev&&(Math.hypot(q.x-prev.x,q.z-prev.z)>.04||Math.cos(q.yaw-prev.yaw)<.997||q.distance<prev.distance-.00001))throw Error('Jump '+action+' '+i);
   prev=q
 }
}
console.log('36000 continuous route samples');
if(settings.crowdMode!=='full'||settings.lite)throw Error('Concert should default to full detail');
for(const [name,path] of Object.entries(Tours.paths)){
 selectMode(name,false);
 let prev,slow=0;
 for(let i=0;i<path.length*12;i++){
   const q=Tours.shot(name,i/12),{x,y,z}=q.pos;
   if(blocked(x,z,y)||!Number.isFinite(q.yaw+q.tilt+q.roll))throw Error('Invalid camera '+name+' '+i);
   if(prev&&(prev.pos.distanceTo(q.pos)>.15||Math.cos(prev.yaw-q.yaw)<.99))throw Error('Camera jump '+name);
   prev=q;if(q.ease>.99)slow++
 }
 if(name==='swing'&&(slow<130||path.stops.some(m=>path.sample(m.at).distanceTo(m.target)>7)))throw Error('Window misses');
 console.log(name,Math.round(path.length),'metres, clear')
}
console.log('places' ,places.length,places.filter(Boolean).length);
let count=0;let time=0;let faults=[];
// Even old mesh links and the outdoor detail selector must leave the
// storefronts on their quads, with no indoor layout or model requests.
if(settings.detail!=='mesh')throw Error('Legacy link did not select outdoor meshes');
let windows=0;
for(const p of places.filter(p=>!p.out)){
 go(p.id);cb(time+=90);
 for(let i=0;i<200&&Fields.stats().pending;i++)await new Promise(resolve=>setTimeout(resolve,5));
 cb(time+=90);
 const stats=Fields.stats();
 if(stats.ready>3||stats.bytes!==stats.ready*1280*720*4||stats.shared!==2400*300*4)throw Error('Window budget '+JSON.stringify(stats));
 const draws=[];
 p.g.traverseVisible(n=>{if(n.isMesh)draws.push(n)});
 if(draws.length!==2||draws.some(n=>n.geometry.index.count!==6||!n.material.defines.WINDOW_QUAD))throw Error('Extra window geometry '+p.id);
 if(p.rear||p.side||p.shadows||p.fig||p.fx||p.actorTarget||p.props||p.live||p.items||p.layers||p.loading)throw Error('Indoor overlay '+p.id);
 const [a,b]=draws.map(n=>n.material.uniforms);
 if(a.side.value!==0||b.side.value!==1||a.stack.value!==b.stack.value||a.stack.value.name.split('?')[0]!=='art/fields/'+p.id+'.webp')throw Error('Missing shared stack '+p.id);
 if(/resolveView|actorMap|farPhoto|sideCrop|groundMap|backMap|sideMap|cards/.test(draws[0].material.fragmentShader))throw Error('Non-stack shader');
 windows+=draws.length
}
if(places.some(p=>!p.out&&p.loading))throw Error('Indoor geometry requested');
if(new Set(storefrontOrder).size!==50)throw Error('Duplicate rooms');
console.log(windows,'windows, 2 triangles each. No indoor meshes or actors.');
go(12);cb(time+=90);
for(const [power,type] of [["on",1],["off",0],["on",1]]){
 els.devicePower.onchange({target:{value:power}});cb(time+=90);
 if(places[12].panes.some(p=>p.material.uniforms.deviceInfo.value.z!==type))throw Error("TV switch");
}
go(12);els.statepower.onchange({target:{value:'off'}});go(3);go(12);cb(time+=90);
if(places[12].panes.some(p=>p.material.uniforms.lum.value>.3))throw Error('Room power');
for(const quality of ['field','depth','auto','mesh']){
 els.quality.onchange({target:{value:quality}});
 for(const p of places.filter(p=>!p.out)){
   go(p.id);cb(time+=90);
   if(!els.outdoorQuality.hidden||els.roomState.hidden||els.activityLine.style.display!=='none')throw Error('Indoor controls');
   if(!p.g.visible||p.g.children.length!==2||p.loading||p.live||p.items||
      p.panes.some(n=>!n.visible||!n.material.defines.WINDOW_QUAD||!n.material.uniforms.stack.value))
     throw Error('Indoor renderer changed at '+p.id+' with '+quality);
 }
}
console.log('50 storefronts x 4 outdoor settings passed');
for(let p of places){
 go(p.id);
 cb(time+=90);await Promise.resolve();for(let i=1;i<10;i++)cb(time+=90);
 if(p.out){
   if(els.outdoorQuality.hidden||!els.roomState.hidden)throw Error('Outdoor controls');
   for(let act of [...p.s.effects,...p.s.actions]){settings.act=act;cb(time+=100);count++}
 }
 for(let i=0;i<80;i++){
  updateCamera(.65);let {x,y,z}=cam.position;
  if(blocked(x,z,y))faults.push([p.id,x,y,z])
 }
 await new Promise(r=>setTimeout(r,60));
}
await Promise.all(places.map(p=>p.loading));
if(!count||places.length!==70||!places.every(p=>p.out?p.ready:!p.live&&!p.loading&&!p.ready)||faults.length)throw Error(JSON.stringify(faults.slice(0,3)));
console.log('Outdoor actions',count,'live outdoor groups',places.filter(p=>p.ready).length,'orbit collisions',faults.length, faults.slice(0,4));go(0);cb(time+200);
let calls=0,tri=0,fr=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
g.traverseVisible(o=>{if(o.isMesh&&fr.intersectsObject(o)){calls++;tri+=o.geometry.index.count*(o.count||1)/3}});
console.log({calls,tri});
})();
