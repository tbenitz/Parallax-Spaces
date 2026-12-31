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
global.THREE.WebGLRenderer=class{constructor(){this.debug={};this.info={render:{}}}getRenderTarget(){return null}getClearAlpha(){return 1}getClearColor(){}setRenderTarget(){}clear(){}setSize(){}setPixelRatio(){}setClearColor(){}render(w,c){w.updateMatrixWorld();g=w}};
global.Option=class{};global.devicePixelRatio=1;global.innerWidth=1300;global.innerHeight=800;global.location={search:'',href:'https://test.test/city.html'};global.history={replaceState(){}};global.matchMedia=()=>({matches:false});global.requestAnimationFrame=f=>cb=f;
const node=()=>({style:{},dataset:{},clientWidth:1333,clientHeight:733,append(){},children:[],setAttribute(){},addEventListener(){},remove(){},replaceChildren(){},classList:{toggle(){}},value:'0',hidden:true});let els={mini:createCanvas(360,252),bigMap:createCanvas(980,700)};global.addEventListener=()=>{};
global.document={querySelector:()=>null,querySelectorAll:()=>[],createElementNS:(s,n)=>new Image(),createElement:k=>k==='canvas'?createCanvas(100,100):node(),addEventListener(){},getElementById:k=>els[k]??=node()};
THREE.TextureLoader.prototype.load=function(x,done){let t=new THREE.Texture();let a=new Image();a.src=fs.readFileSync(x.split('?')[0]);t.image=a;t.name=x;queueMicrotask(()=>done?.(t));return t};
const assert=require('node:assert/strict');
const run=k=>vm.runInThisContext(fs.readFileSync(k+'.js','utf8'),{filename:k});
for(const k of ['catalog','cast','panels','city/sizes','city/sets','city/core','city/cost','city/interiors','city/displays','city/rgbd'])run(k);
const el=document.createElement;
document.createElement=k=>k==='canvas'?el(k):({...el(k),add(){},querySelector:node});
document.getElementById('rooms').add=document.getElementById('pieces').add=()=>{};
document.getElementById('layers').value='3';
(async()=>{
 let min=Infinity,max=0,cheaper=0;
 for(let id=0;id<50;id++){
   location.search='?scene='+(id+1);
   const cards=[];
   document.getElementById('grid').append=c=>{
     const els={};c.querySelector=k=>els[k]??=node();cards.push(c)
   };
   await run('city/compare');
   assert.equal(Fields.stats().shared,0);
   assert.equal(Fields.stats().ready,1);
   const [photo,mesh,panels]=cards.map(c=>parseFloat(c.querySelector('output').textContent));
   assert.equal(photo,3.52);
   assert(Number.isFinite(mesh)&&mesh>0&&photo<panels);
   if(photo<mesh)cheaper++;else console.log("Smaller mesh",id,mesh);
   if(!id)console.log('Cafe MiB',{photo,mesh,panels});
   min=Math.min(mesh,min);max=Math.max(mesh,max);
   Fields.trim(++tick)
 }
 assert.equal(cheaper,50);
 console.log(cheaper,"rooms save memory");
 console.log('50 compare rooms passed. 3D MiB',min,max);
 const panes=places.map(()=>Fields.make(0));
 const visit=(id,distance)=>Fields.windowPane(panes[id],{id,distance});
 let closed=0,disposed=0;
 const decodes=[];
 global.createImageBitmap=()=>new Promise(resolve=>decodes.push(()=>resolve({width:1280,height:720,close(){closed++}})));
 const stale=visit(0,10);
 while(!decodes.length)await new Promise(r=>setTimeout(r,1));
 Fields.trim(++tick);
 decodes.shift()();await stale;assert.equal(closed,1);
 for(let i=1;i<=5;i++)visit(i,10);
 assert.equal(Fields.stats().pending,3);
 while(decodes.length<3)await new Promise(r=>setTimeout(r,1));
 decodes.splice(0).forEach(done=>done());
 await Promise.all([1,2,3].map(i=>visit(i,10)));
 for(let i=1;i<=5;i++){
   visit(i,10);
   const tex=panes[i].material.uniforms.stack.value;
   if(i<4)tex.addEventListener('dispose',()=>disposed++);
   else assert.equal(tex,Fields.atlas())
 }
 assert.equal(Fields.stats().bytes,11059200);
 settings.playing=false;
 ++tick;visit(1,38);visit(2,40);Fields.trim(tick);
 const fade=panes[1].material.uniforms;
 assert.equal(fade.distant.value,Fields.atlas());
 assert(Math.abs(fade.coarseMix.value-20/27)<.0001);
 assert.equal(panes[2].material.uniforms.stack.value,Fields.atlas());
 visit(1,10);
 assert.equal(fade.coarseMix.value,0);
 assert.equal(fade.distant.value,null);
 assert.equal(Fields.stats().ready,1);
 Fields.trim(++tick);
 assert.equal(disposed,3);assert.equal(closed,4);
 assert.equal(Fields.stats().bytes,0);
 console.log('Delayed decode, overflow, hysteresis and disposal passed')
})().catch(err=>{console.error(err);process.exitCode=1})
