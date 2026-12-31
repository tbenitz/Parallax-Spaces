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
for(let k of ['catalog','cast','scene','panels','city/sizes','city/sets','city/core','city/displays','city/rgbd','city/streets','city/crowd','city/performers','city/life','city/motion','city/tours','city/explore']){
 let src=fs.readFileSync(k+'.js','utf8').replace('resize();\ngo(clamp','globalThis.runTest={places,go,settings,cam,blocked,selectMode,updateCamera};resize();\ngo(clamp');
 vm.runInThisContext(src,{filename:k})
}
const {places,go,settings,cam,blocked,selectMode,updateCamera}=runTest;
for(const [name,path] of Object.entries(Tours.paths)){
 let fail=[],max=0,prev;
 for(let i=0;i<=Math.ceil(path.length*12);i++){
  const q=Tours.shot(name,i/12),{x,y,z}=q.pos;
  if(blocked(x,z,y))fail.push([x,y,z].map(x=>+x.toFixed(1)));
  if(prev){const diff=Math.acos(Math.min(1,Math.cos(q.yaw-prev.yaw)));if(diff>max){max=diff;if(diff>.08)console.log(i/12,x,z,q.tilt)}}
  prev=q
 }
 console.log(name,path.length.toFixed(),fail.length,fail[0],fail.at(-1),'angle',max.toFixed(3),path.stops.map(m=>[m.id,path.sample(m.at).distanceTo(m.target).toFixed(1)]))
}
