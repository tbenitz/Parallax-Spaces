// node tools/pack.cjs sourceDir, with @napi-rs/canvas and sharp available.
// GLB inputs are static public-domain meshes. Collapse transforms, keep only
// diffuse maps, quantize positions/normals, then gzip each independently.
const fs=require('fs'),z=require('zlib'),vm=require('vm'),sharp=require('sharp'),{loadImage}=require('@napi-rs/canvas');
global.Image=require("@napi-rs/canvas").Image;global.THREE=require('../vendor/three.min.js');global.self=global;global.window=global;
global.createImageBitmap=async b=>loadImage(Buffer.from(await b.arrayBuffer()));
vm.runInThisContext(fs.readFileSync(__dirname+'/../vendor/GLTFLoader.js','utf8'));
const loader=new THREE.GLTFLoader(),T=THREE,dir=process.argv[2]||'sources';
const models={};
async function pack(file){
 const name=file.slice(0,-4);
 const bytes=fs.readFileSync(dir+'/'+file),g=await loader.parseAsync(Uint8Array.from(bytes).buffer,'');
 const b=new T.Box3().setFromObject(g.scene,true),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 center.y=b.min.y;
 let meshes=[],meta={size:size.toArray(),parts:[]},blocks=[];
 g.scene.traverse(o=>{if(o.isMesh)meshes.push(o)});
 for(const o of meshes){
  let a=o.geometry.attributes,m=o.material;
  const p=a.position,n=a.normal,uv=a.uv,t=m.map?.image;
  if(p.count>=65535)throw Error(file+' split mesh');
  let indices=Uint16Array.from(o.geometry.index?.array||Array.from({length:p.count},(_,i)=>i)),data=Buffer.alloc(16*p.count);
  let N=new T.Matrix3().getNormalMatrix(o.matrixWorld);
  for(let i=0;i<p.count;i++){
   const q=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).sub(center).divide(size);
   const v=new T.Vector3().fromBufferAttribute(n,i).applyMatrix3(N).normalize();
   let j=i*16;
   for(let k=0;k<3;k++){
    data.writeInt16LE(Math.round(q.getComponent(k)*32000),j+2*k);
    data.writeInt8(Math.round(v.getComponent(k)*127),j+6+k)
   }
   if(uv){let st=new T.Vector2().fromBufferAttribute(uv,i);if(m.map){m.map.updateMatrix();st.applyMatrix3(m.map.matrix)}
    data.writeInt16LE(Math.round(Math.min(15.99,Math.max(-15.99,st.x))*2048),j+10);
    data.writeInt16LE(Math.round(Math.min(15.99,Math.max(-15.99,st.y))*2048),j+12)}
  }
  let texture=Buffer.alloc(0);
  if(t)texture=await sharp(t.src).resize({width:512,height:512,fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer();
  const color=m.color.clone().convertLinearToSRGB().toArray().map(v=>Math.round(v*255));
  meta.parts.push({nv:p.count,ni:indices.length,rgb:color,nt:texture.length});
  blocks.push(data,Buffer.from(indices.buffer),texture)
 }
 const header=Buffer.from(JSON.stringify(meta)+'\n');
 const out=z.gzipSync(Buffer.concat([header,...blocks]),{level:6});
 fs.writeFileSync('city/models/'+name+'.bin',out);
 console.log(name,Math.round(out.length/1024),size.toArray().map(v=>v.toFixed(2)).join(' '));
 models[name]=meta.size
}
(async()=>{for(let f of fs.readdirSync(dir).filter(n=>n.endsWith('.glb')))await pack(f);
 fs.writeFileSync('city/sizes.js','const dimensions='+JSON.stringify(models)+';\n')})()
