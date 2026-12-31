// Decoded GPU payload for the site's RGBA8 images and R8 crowd volume.
// Include every allocated mip level, rounding odd sides down independently.
function textureBytes(t){
 const img=t?.image;
 if(!img?.width||!img.height)return 0;
 const pixel=ArrayBuffer.isView(img.data)?img.data.byteLength/(img.width*img.height):4;
 if(t.mipmaps?.length)return t.mipmaps.reduce((n,m)=>n+(m.data?.byteLength??m.width*m.height*pixel),0);
 let w=img.width,h=img.height,bytes=0;
 for(;;){
   bytes+=w*h*pixel;
   if(!t.generateMipmaps||w===1&&h===1)return bytes;
   w=Math.max(1,w>>1);h=Math.max(1,h>>1)
 }
}
function cost(root){
 const maps=new Map(),buffers=new Set();let images=0,meshBytes=0,tri=0;
 function add(t){
   if(!t?.isTexture)return;
   // Three shares clones with the same source and upload parameters.
   const key=[t.source.uuid,t.wrapS,t.wrapT,t.wrapR,t.magFilter,t.minFilter,t.anisotropy,t.internalFormat,t.format,t.type,t.generateMipmaps,t.premultiplyAlpha,t.flipY,t.unpackAlignment,t.colorSpace].join('/');
   maps.set(key,t)
 }
 root.traverse(n=>{
   if(!n.isMesh)return;
   const g=n.geometry;
   for(const a of [...Object.values(g.attributes),g.index,n.instanceMatrix,n.instanceColor])if(a)buffers.add(a.isInterleavedBufferAttribute?a.data:a);
   tri+=(g.index?.count??g.attributes.position.count)*(n.count??1)/3;
   for(const m of [].concat(n.material)){
     for(const v of Object.values(m))add(v);
     for(const u of Object.values(m.uniforms||{}))add(u.value)
   }
 });
 for(const a of buffers)meshBytes+=a.array.byteLength;
 for(const m of maps.values())images+=textureBytes(m);
 return {images,meshBytes,tri,total:images+meshBytes}
}
const fmt=n=>(n/1048576).toFixed(2)+' MiB';
