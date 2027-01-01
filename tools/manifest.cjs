// Measure local packed assets without loading any of the source meshes
// in Explorer. Account for buffers as expanded by the Three model reader.
const fs=require('fs'),vm=require('vm'),sharp=require('sharp'),z=require('zlib');
const T=require('../vendor/three.min.js');
const {interiors}=require('./bake.cjs');
const {textureBytes}=vm.runInNewContext(fs.readFileSync('city/cost.js','utf8')+'\n;({textureBytes})');
const size=p=>fs.statSync(p).size;
async function mips(data){
 const {width,height}=await sharp(data).metadata();
 return textureBytes({image:{width,height},generateMipmaps:true})
}
async function reference(id){
 const {items,wallMap,floorMap,finishes}=interiors.build(id);
 let files=0,images=0,buffers=0,tri=0;
 const maps=new Set([wallMap,floorMap]),counts=new Map(),generated=new Map();
 for(const o of items){
   counts.set(o.k,(counts.get(o.k)||0)+1);
   if(o.finish==='stone')maps.add(3);
   if(o.finish==='oak')maps.add(0);
   if(o.text)images+=textureBytes({image:{width:640,height:128},generateMipmaps:true});
   // The source viewer instanced the custom parts (matrix and colour).
   if(!generated.has(o.k))generated.set(o.k,interiors.shape(T,o.k));
   if(!o.text&&o.finish!=='screen'&&generated.get(o.k))buffers+=76
 }
 for(const n of maps){
   const file='city/'+finishes[n]+'.jpg';
   files+=size(file);images+=await mips(file)
 }
 function geometry(g,count){
   for(const a of [...Object.values(g.attributes),g.index])if(a)buffers+=a.array.byteLength;
   tri+=g.index.count*count/3
 }
 geometry(new T.PlaneGeometry(),4);
 for(const [k,count] of counts){
   const shape=generated.get(k);
   if(shape){geometry(shape,count);continue}
   const path='city/models/'+k+'.bin';
   files+=size(path);
   const data=z.gunzipSync(fs.readFileSync(path));
   let i=data.indexOf(10);
   const {parts}=JSON.parse(data.subarray(0,i++));
   for(const {nv,ni,nt} of parts){
     buffers+=nv*32+ni*2;tri+=ni/3*count;
     i+=16*nv+2*ni;
     if(nt)images+=await mips(data.subarray(i,i+nt));
     i+=nt
   }
 }
 return {files,images,buffers,tri}
}
async function run(){
 const files=[];
 for(let id=0;id<50;id++){
   const prefix='art/fields/'+id;
   const rows=[];
   for(let i=0;i<5;i++){
     const data=fs.readFileSync(prefix+'-'+i+'.pack');
     const lengths=[];
     for(let p=0;p<data.length;){
       const n=data.readUInt32LE(p+4)+8;
       const meta=await sharp(data.subarray(p,p+n)).metadata();
       if(meta.width!==2048||meta.height!==1152||!meta.hasAlpha||p+n>data.length)throw Error(prefix+' invalid 2K capture');
       lengths.push(n);p+=n
     }
     if(lengths.length!==5)throw Error('Expected 5 cameras');
     rows.push(lengths)
   }
   files.push({rows,sheet:size(prefix+'.webp'),model:await reference(id)})
 }
 fs.writeFileSync('city/files.js','const cameraFiles='+JSON.stringify(files)+';\n');
 console.log('Verified 1,250 2K cameras. Library',files[6])
}
module.exports={reference};
if(require.main===module)run();
