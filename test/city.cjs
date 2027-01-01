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
for(let k of ['catalog','city/sizes','city/core','city/cost','city/displays','city/rgbd','city/pavement','city/streets','city/life','city/motion','city/grass','city/debris','city/tours','city/explore']){
 let src=fs.readFileSync(k+'.js','utf8').replace('resize();\ngo(clamp','globalThis.runTest={places,go,settings,cam,blocked,selectMode,updateCamera};resize();\ngo(clamp');
 vm.runInThisContext(src,{filename:k})
}
const {places,go,settings,cam,blocked,selectMode,updateCamera}=runTest;
(async()=>{
if(focusId!==6||places.length!==50)throw Error('City must start at the library with 50 interiors');
if(places.some(p=>p.s.group==='Home'&&p.y<1))throw Error('Ground-floor residence');
if(places.filter(p=>p.y>1).length!==12)throw Error('Lost upper floors');
const pavement=architecture.plaza.uniforms;
world.traverse(node=>{
 if(node.isInstancedMesh&&node.material.isMeshLambertMaterial&&!node.geometry.attributes.normal)throw Error("Unlit instance without normals");
});
if(!pavement.grain.value?.isDataTexture||!pavement.blocks.value?.isDataTexture)throw Error('Missing surface texture binding');
for(const wet of [0,1,.78]){
 els.wet.oninput({target:{value:wet*100}});
 if(pavement.wet.value!==wet)throw Error('Street wetness mismatch');
}
for(const day of [0,.5,1,0]){
 els.day.oninput({target:{value:day*100}});
 if(settings.day!==day||skyDome.material.uniforms.skyDay.value!==day||architecture.skyDay.value!==day)throw Error('Daylight mismatch');
}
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
let time=0;const faults=[];
let windows=0;
for(const p of places){
 go(p.id);cb(time+=90);
 for(let i=0;i<200&&Fields.stats().pending;i++)await new Promise(resolve=>setTimeout(resolve,5));
 cb(time+=90);
 const stats=Fields.stats();
 if(stats.ready>3||stats.bytes!==(stats.hdBytes||0)+stats.ready*1280*720*4||stats.shared!==2400*300*4)throw Error('Window budget '+JSON.stringify(stats));
 const draws=[];
 p.g.traverseVisible(n=>{if(n.isMesh)draws.push(n)});
 if(draws.length!==2||draws.some(n=>n.geometry.index.count!==6||!n.material.defines.WINDOW_QUAD))throw Error('Extra window geometry '+p.id);
 if(p.rear||p.side||p.shadows||p.fig||p.fx||p.actorTarget||p.props||p.live||p.items||p.layers||p.loading)throw Error('Indoor overlay '+p.id);
 const [a,b]=draws.map(n=>n.material.uniforms);
 if(a.side.value!==0||b.side.value!==1||a.stack.value!==b.stack.value||a.stack.value.name.split('?')[0]!=='art/fields/'+p.id+'.webp')throw Error('Missing shared stack '+p.id);
 if(/resolveView|actorMap|farPhoto|sideCrop|groundMap|backMap|sideMap|cards/.test(draws[0].material.fragmentShader))throw Error('Non-stack shader');
 windows+=draws.length
}
if(places.some(p=>p.loading))throw Error('Indoor geometry requested');
if(new Set(storefrontOrder).size!==50)throw Error('Duplicate rooms');
console.log(windows,'windows, 2 triangles each. No indoor meshes or actors.');
go(12);cb(time+=90);
for(const [power,type] of [["on",1],["off",0],["on",1]]){
 els.devicePower.onchange({target:{value:power}});cb(time+=90);
 if(places[12].panes.some(p=>p.material.uniforms.deviceInfo.value.z!==type))throw Error("TV switch");
}
go(12);els.statepower.onchange({target:{value:'off'}});go(3);go(12);cb(time+=90);
if(places[12].panes.some(p=>p.material.uniforms.lum.value>.3))throw Error('Room power');
for(const p of places){
 go(p.id);
 for(let i=0;i<80;i++){
  updateCamera(.65);let {x,y,z}=cam.position;
  if(blocked(x,z,y))faults.push([p.id,x,y,z])
 }
}
if(faults.length)throw Error('Camera collisions '+JSON.stringify(faults.slice(0,3)));
console.log('Street and upper floors, device controls and daylight passed, orbit clear')
})();
