const fs=require('fs'),vm=require('vm'),{createCanvas,Image,Path2D,loadImage}=require('@napi-rs/canvas');
// Optional developer test. The headless rendering stub exercises the actual skeletons and geometry.
process.chdir(require('node:path').resolve(__dirname,'..'));
global.THREE=require('../vendor/three.min.js');
global.window=global;global.self=global;global.Image=Image;global.Path2D=Path2D;
global.ParallaxRoom={};global.createImageBitmap=async blob=>loadImage(Buffer.from(await blob.arrayBuffer()));
global.THREE.WebGLRenderer=class{constructor(){this.shadowMap={}}setSize(){}setPixelRatio(){}render(){}};
global.Option=class{};global.devicePixelRatio=1;global.location={search:'',protocol:'file:'};global.matchMedia=()=>({matches:false});global.ResizeObserver=class{observe(){}};global.requestAnimationFrame=()=>{};
const node=()=>({style:{},clientWidth:1333,clientHeight:733,append(){},children:[],setAttribute(){},addEventListener(){},remove(){}});
global.document={head:{append(e){vm.runInThisContext(fs.readFileSync(e.src,'utf8'));if(e.onload)e.onload()}},querySelector:()=>null,createElementNS:(s,n)=>new Image(),createElement:k=>k==='canvas'?createCanvas(100,100):node(),addEventListener(){},getElementById:node};
THREE.TextureLoader.prototype.load=function(){return new THREE.Texture()};
for(let k of ['vendor/GLTFLoader.js','catalog.js','cast.js','scene.js','room.js']){
 let src=fs.readFileSync(k,'utf8');
 if(k==='room.js')src=src.replace("console.error(reason);","throw reason;").replace("change(pick);requestAnimationFrame(update)","globalThis.check={change,view:()=>active,walkBy,update,scene,camera}");
 vm.runInThisContext(src,{filename:k})
}
;(async()=>{
let count=0;
for(let n=0;n<50;n++){
 await check.change(n);
 const a=check.view();
 if(!a||a.space.id!==n)throw Error('bad '+n);
 for(let f=0;f<100;f++){
   check.walkBy(a.person,f*.15);
   const bb=new THREE.Box3().setFromObject(a.person.people,true);
   if(bb.min.x < -3.8 ||bb.max.x>3.8||bb.min.z<-.68||bb.max.z>.68||Math.abs(bb.min.y-.004)>.002)throw Error("Outside "+n+" frame "+f)
   if(!Number.isFinite(bb.min.x+bb.min.y+bb.min.z+bb.max.z))throw Error('invalid character');
   for(const b of a.boxes){
    if(bb.min.x < b.x+b.w/2&&bb.max.x>b.x-b.w/2&&bb.min.z<b.z+b.d/2&&bb.max.z>b.z-b.d/2)throw Error('overlap '+n+' '+b.name+' at '+f)
    count++
   }
 }
 check.update(100*n+50);
}
console.log('Passed '+count+' rigged character checks in 50 rooms');
})();
