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
for(const k of ['catalog','city/sizes','city/core','city/cost','city/interiors','city/displays','city/rgbd'])run(k);
(async()=>{
 const room=places[6],pair=[Fields.make(0),Fields.make(1)];
 const visitAngle=async a=>{
   tick++;
   for(const p of pair)await Fields.windowPane(p,room,true);
   await Fields.highView(6,a,0,pair);
   Fields.highView(6,a,0,pair);
   Fields.trim(tick);
   const u=pair.map(p=>p.material.uniforms);
   assert(u[0].hero.value&&u[0].hero.value===u[1].hero.value);
   assert.equal(Fields.stats().hdBytes,9437184);
   assert.equal(Fields.stats().bytes,13123584);
   return u[0].activeView.value.x
 };
 assert.equal(await visitAngle(0),0);
 assert.equal(await visitAngle(15),45);
 assert.equal(await visitAngle(90),90);
 Fields.trim(++tick);assert.equal(Fields.stats().bytes,0);
 assert.equal(pair[0].material.uniforms.hero.value,null);
 console.log("2K fallback and cleanup passed");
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
