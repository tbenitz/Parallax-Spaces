const fs=require('fs'),vm=require('vm'),{createCanvas,Image,loadImage,Path2D}=require('@napi-rs/canvas');
Image.prototype.close=()=>{};
global.window=global;global.self=global;global.Image=Image;global.Path2D=Path2D;
global.THREE=require('../vendor/three.min.js');process.chdir(require('path').join(__dirname,'..'));
global.createImageBitmap=async blob=>loadImage(Buffer.from(await blob.arrayBuffer()));
let checkedStack=true;
global.fetch=async url=>{
 if(checkedStack&&/^city\/views\/\d+\./.test(url)&&parseInt(url.split('/').pop())<50)throw Error('Unexpected depth atlas');
 return new Response(fs.readFileSync(url.split('?')[0]))
};
let cb,g;
global.THREE.WebGLRenderer=class{constructor(){this.debug={};this.info={render:{}}}setSize(){}setPixelRatio(){}setClearColor(){}render(w,c){w.updateMatrixWorld();g=w}};
global.Option=class{};global.devicePixelRatio=1;global.innerWidth=1300;global.innerHeight=800;global.location={search:'',href:'https://test.test/city.html'};global.history={replaceState(){}};global.matchMedia=()=>({matches:false});global.requestAnimationFrame=f=>cb=f;
const node=()=>({style:{},dataset:{},clientWidth:1333,clientHeight:733,append(){},children:[],setAttribute(){},addEventListener(){},remove(){},replaceChildren(){},classList:{toggle(){}},value:'0',hidden:true});let els={mini:createCanvas(360,252),bigMap:createCanvas(980,700)};global.addEventListener=()=>{};
global.document={querySelector:()=>null,querySelectorAll:()=>[],createElementNS:(s,n)=>new Image(),createElement:k=>k==='canvas'?createCanvas(100,100):node(),addEventListener(){},getElementById:k=>els[k]??=node()};
THREE.TextureLoader.prototype.load=function(x,done){let t=new THREE.Texture();let a=new Image();a.src=fs.readFileSync(x.split('?')[0]);t.image=a;t.name=x;queueMicrotask(()=>done?.(t));return t};
for(let k of ['catalog','cast','scene','panels','city/sizes','city/sets','city/core','city/rgbd','city/streets','city/crowd','city/performers','city/life','city/motion','city/explore']){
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
console.log('places' ,places.length,places.filter(Boolean).length);
let count=0;let time=0;let faults=[];
// Visit every storefront before allowing any indoor mesh requests.
settings.detail='quad';
let windows=0;
for(const p of places.filter(p=>!p.out)){
 go(p.id);cb(time+=90);await Promise.resolve();cb(time+=90);
 const draws=[];
 p.g.traverseVisible(n=>{if(n.isMesh)draws.push(n)});
 if(draws.length!==2||draws.some(n=>n.geometry.index.count!==6||!n.material.defines.WINDOW_QUAD))throw Error('Extra window geometry '+p.id);
 cb(time+=90);if(!draws.every(n=>n.material.uniforms.effectMap.value===p.fx.tex))throw Error('Unshared layers');
 if(p.rear||p.side||p.shadows||p.fig.n.isMesh||p.fx.n.isMesh)throw Error('Room fixtures in stack');
 for(const [i,n] of draws.entries()){
   const m=n.material,u=m.uniforms;
   if(u.cards.value.length!==6||u.hero.value.name!=='art/world-building/'+(p.id===12?19:p.id)+'.webp'||u.farPhoto.value!==draws[0].material.uniforms.farPhoto.value||u.hero.value!==draws[0].material.uniforms.hero.value)throw Error('Missing stack layer '+p.id);
   if(/resolveView|returnPhoto|sideCrop|groundMap|backMap|sideMap|edge-ro/.test(m.fragmentShader))throw Error('Box or capture code in stack');
 }
 const [a,b]=draws.map(n=>n.material.uniforms);
 for(const k of ['lum','fanMode','tvSlot','person','curtain','lifeMap','seat'])if(a[k].value!==b[k].value)throw Error('Mismatched '+k);
 if(![12,13,14,15,17,42,43,46].includes(p.id)&&a.curtain.value)throw Error('Business curtain');
 windows+=draws.length
}
if(places.some(p=>!p.out&&p.loading))throw Error('Indoor geometry requested');
console.log(windows,'windows, 2 triangles each. No indoor furniture requested.');
go(12);els.activity.onchange({target:{value:'read'}});go(3);go(12);
if(settings.act!=='read')throw Error('Activity changed');
els.statecurtains.onchange({target:{value:'closed'}});els.statetv.onchange({target:{value:'on'}});
els.statepower.onchange({target:{value:'off'}});cb(time+=100);
for(const pane of places[12].panes){
 const u=pane.material.uniforms;
 if(u.curtain.value<4||u.tvSlot.value!==0||u.lum.value>.3)throw Error('Independent settings')
}
checkedStack=false;settings.detail='auto';
cb(time+=90);
for(let p of places){
 go(p.id);
 if(!p.out&&(!p.side||!p.rear||Math.abs(p.side.rotation.y-Math.PI/2)>.001))throw Error('wall pair '+p.id);
 cb(time+=90);await Promise.resolve();for(let i=1;i<10;i++)cb(time+=90);
 if(!p.out){
   if(p.side.material.map.name!=='art/side/'+p.id+'.webp'||p.rear.material.map.name!=='art/'+p.id+'.webp')throw Error('Detail pair '+p.id);
   if(p.side.geometry===p.rear.geometry)throw Error('UV collision '+p.id)
 }
 for(let act of [...p.s.effects,...p.s.actions]){settings.act=act;cb(time+=100);count++}
 for(let i=0;i<80;i++){
  updateCamera(.65);let {x,y,z}=cam.position;
  if(blocked(x,z,y))faults.push([p.id,x,y,z])
 }
 await new Promise(r=>setTimeout(r,60));
}
await Promise.all(places.map(p=>p.loading));
if(count!==415||places.length!==70||!places.every(p=>p.ready)||faults.length)throw Error(JSON.stringify(faults.slice(0,3)));
console.log('Actions',count,'live groups',places.filter(p=>p.ready).length,'orbit collisions',faults.length, faults.slice(0,4));go(0);cb(time+200);
let calls=0,tri=0,fr=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
g.traverseVisible(o=>{if(o.isMesh&&fr.intersectsObject(o)){calls++;tri+=o.geometry.index.count*(o.count||1)/3}});
console.log({calls,tri});
})();
