// Build RGB565 animation stacks offline. No rig or mesh loader in the slice pass.
const fs=require('fs'),vm=require('vm'),sharp=require('sharp'),z=require('zlib');
global.window=global.self=global;global.THREE=require('../vendor/three.min.js');
require('../vendor/GLTFLoader.js');
global.createImageBitmap=async()=>{};
THREE.ImageBitmapLoader.prototype.load=async function(url,ready){
 const {data,info}=await sharp(Buffer.from(await (await fetch(url)).arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 ready({...info,data})
};
vm.runInThisContext('const T=THREE,V3=T.Vector3; function group(o){const g=new T.Group();o.add(g);return g}function redraw(){}');
const run=f=>vm.runInThisContext(fs.readFileSync(f,'utf8'));
run('city/performers.js');
const clips=['torcer','acenar','comemorar','parado','pular'],frames=12;
const dir=new Uint16Array(12*20*8*frames*10),pool=new Uint16Array(65536*64);
let blocks=0;
function bake(rig,frame){
 const {body}=rig,g=body.geometry,ind=g.index.array,uv=g.attributes.uv,tex=body.material.map.image;
 const pts=Array.from({length:uv.count},(_,i)=>body.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(body.matrixWorld).multiplyScalar(30).add(new THREE.Vector3(24,1,16)));
 for(let j=0;j<ind.length;j+=3){
   const [a,b,c]=ind.subarray(j,j+3),A=pts[a],B=pts[b],C=pts[c];
   const N=Math.ceil(2*Math.max(A.distanceTo(B),A.distanceTo(C),B.distanceTo(C)))||1;
   const normal=B.clone().sub(A).cross(C.clone().sub(A)).normalize();
   const light=.91+normal.y*.22+normal.x*.13+normal.z*.11;
   for(let i=0;i<=N;i++)for(let k=0;k<=N-i;k++){
    const u=i/N,v=k/N,w=1-u-v;
    const x=Math.floor(A.x*u+B.x*v+C.x*w),y=Math.floor(A.y*u+B.y*v+C.y*w),d=Math.floor(A.z*u+B.z*v+C.z*w);
    if(x<0||x>=48||y<0||y>=80||d<0||d>=32)continue;
    const pos=(x>>2)+12*((y>>2)+20*((d>>2)+8*frame));
    if(!dir[pos]){if(++blocks>=65536)throw Error('overflow');dir[pos]=blocks}
    const tx=Math.min(tex.width-1,Math.floor((uv.getX(a)*u+uv.getX(b)*v+uv.getX(c)*w)*tex.width));
    const ty=Math.min(tex.height-1,Math.floor((uv.getY(a)*u+uv.getY(b)*v+uv.getY(c)*w)*tex.height));
    const q=(tx+ty*tex.width)*4;
    const chan=i=>Math.min(255,tex.data[q+i]*light);
    pool[dir[pos]*64+(x&3)+4*(y&3)+16*(d&3)]=Math.max(1,(chan(0)>>3)<<11|(chan(1)>>2)<<5|(chan(2)>>3))
   }
 }
}
(async()=>{
 await Promise.all(['gray','lilac'].map(k=>run('room/'+k+'.js')));
 for(let h=0;h<2;h++){
  const rig=Performers.rigs[h];
  for(let i=0;i<5;i++)for(let f=0;f<frames;f++){
   rig.pose(clips[i],f/frames*[1.2,1.6,.8,3.2,1.2][i]);
   bake(rig,(h*5+i)*frames+f)
  }
 }
 // Per-frame block numbers fit in one byte. Use a global palette, keeping
 // the most common colors exact and mapping rare shades to their nearest.
 const header=Buffer.alloc(1024),lookup=Buffer.alloc(dir.length);
 for(let f=0;f<120;f++){
   const part=dir.subarray(f*1920,(f+1)*1920),base=Math.min(...part.filter(Boolean))-1;
   header.writeUInt16LE(base,f*2);
   for(let j=0;j<part.length;j++)if(part[j]){
     if(part[j]-base>255)throw Error('Too many local blocks');
     lookup[f*1920+j]=part[j]-base
   }
 }
 const values=pool.subarray(0,(blocks+1)*64),freq=new Map();
 for(const v of values)freq.set(v,(freq.get(v)||0)+1);
 const palette=[0,...[...freq.keys()].filter(Boolean).sort((a,b)=>freq.get(b)-freq.get(a)).slice(0,255)];
 palette.forEach((v,i)=>header.writeUInt16LE(v,256+i*2));
 const map=new Uint8Array(65536);
 for(const v of freq.keys()){
   let error=Infinity;
   if(v)for(let i=1;i<palette.length;i++){
     const p=palette[i],e=4*((v>>11)-(p>>11))**2+(((v>>5)&63)-((p>>5)&63))**2+4*((v&31)-(p&31))**2;
     if(e<error){error=e;map[v]=i}
   }
 }
 const a=Buffer.concat([header,lookup,Buffer.from(Uint8Array.from(values,v=>map[v]))]);
 const file=z.gzipSync(a,{level:9});fs.writeFileSync('city/spectators.bin',file);
 console.log(blocks,a.length,file.length)
})()
