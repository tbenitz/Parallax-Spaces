'use strict';
// Run from the project root. Add --browser to exercise the worker and
// WebGL readback with an unpremultiplied, flipped browser ImageBitmap.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const sharp=require('sharp');
const source=fs.readFileSync('city/compress.js','utf8');
const encode=vm.runInThisContext(source+'\ncompress');
function verify(input,width,height,{depth,blocks}){
 assert.equal(depth.length,width*height);
 assert.equal(blocks.length,width*height/2);
 const stream=new DataView(blocks.buffer,blocks.byteOffset,blocks.byteLength);
 const unpack=c=>[c>>11,(c>>5)&63,c&31].map((x,i)=>i===1?(x<<2|x>>4):(x<<3|x>>2));
 let sq=0;
 for(let k=0;k<blocks.length;k+=8){
   const p=stream.getUint16(k,true),q=stream.getUint16(k+2,true),bits=stream.getUint32(k+4,true);
   const a=unpack(p),b=unpack(q);
   assert(p>q||(p===q&&bits===0));
   const colors=[a,b,a.map((x,i)=>(2*x+b[i])/3),b.map((x,i)=>(2*x+a[i])/3)];
   const left=k/8%(width/4)*4,top=Math.floor(k/8/(width/4))*4;
   for(let j=0;j<16;j++){
     const n=left+j%4+(top+(j>>2))*width;
     assert.equal(depth[n],input[4*n+3]);
     const rgb=colors[(bits>>>(2*j))&3];
     for(let c=0;c<3;c++)sq+=(input[4*n+c]-rgb[c])**2
   }
 }
 return 10*Math.log10(255**2*3*width*height/sq)
}
async function browser(){
 const {chromium}=require('playwright');
 const web=await chromium.launch({executablePath:process.env.CHROME,
   args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
   const page=await web.newPage();
   const input=Buffer.alloc(16*16*4);
   for(let i=0;i<256;i++)input.set([240-i%32,144+i%16,60+i%8,i],i*4);
   const png=await sharp(input,{raw:{width:16,height:16,channels:4}}).png().toBuffer();
   const {blocks,depth}=await page.evaluate(async({source,bytes})=>{
     const bitmap=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:'image/png'}),
       {premultiplyAlpha:'none',imageOrientation:'flipY',colorSpaceConversion:'none'});
     const worker=new Worker(URL.createObjectURL(new Blob([source],{type:'application/javascript'})));
     return new Promise((resolve,reject)=>{
       worker.onerror=e=>reject(e.message);
       worker.onmessage=({data})=>{
         if(data.error)reject(data.error);
         else resolve({blocks:[...data.blocks],depth:[...data.depth]})
       };
       worker.postMessage({image:bitmap},[bitmap])
     })
   },{source,bytes:[...png]});
   const flipped=await sharp(input,{raw:{width:16,height:16,channels:4}}).flip().raw().toBuffer();
   const ref=encode(flipped,16,16);
   assert.deepEqual(depth,[...ref.depth]);assert.deepEqual(blocks,[...ref.blocks]);
   console.log('Worker preserves byte order, RGB and all 256 depth codes')
 }finally{await web.close()}
}
(async()=>{
 const w=2048,h=1152;
 const row=fs.readFileSync('art/fields/6-2.pack');
 const start=row.readUInt32LE(4)+8;
 const rgba=await sharp(row.subarray(start,start+row.readUInt32LE(start+4)+8)).raw().toBuffer();
 assert.equal(rgba.length,w*h*4);
 assert.throws(()=>encode(rgba,15,h));
 const timings=[];
 let output;
 for(let i=0;i<5;i++){
   const start=performance.now();
   output=encode(rgba,w,h);timings.push(Math.round(performance.now()-start))
 }
 const snr=verify(rgba,w,h,output);
 assert(snr>33,'BC1 reference PSNR fell below 33 dB');
 console.log('2K BC1 test, library front view',snr.toFixed(1),'dB. Timings (ms)',timings);
 if(process.argv.includes('--browser'))await browser()
})().catch(e=>{console.error(e);process.exitCode=1})
