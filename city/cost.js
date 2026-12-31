function cost(root){
 const maps=new Set(),buffers=new Set();let images=0,meshBytes=0,tri=0;
 root.traverse(n=>{
  if(!n.isMesh)return;
  const g=n.geometry;
  for(const a of [...Object.values(g.attributes),g.index,n.instanceMatrix,n.instanceColor])if(a)buffers.add(a.array);
  tri+=(g.index?.count||g.attributes.position.count)*(n.count||1)/3;
  if(n.material.map)maps.add(n.material.map);
  for(const u of Object.values(n.material.uniforms||{}))if(u.value?.isTexture)maps.add(u.value)
 });
 for(const a of buffers)meshBytes+=a.byteLength;
 for(const m of maps){
  let {width:w,height:h}=m.image;
  if(m.image.data){images+=m.image.data.byteLength;continue}
  while(true){
   images+=w*h*4;
   if(!m.generateMipmaps||w===1&&h===1)break;
   w=Math.max(1,w>>1);h=Math.max(1,h>>1)
  }
 }
 return {images,meshBytes,tri,total:images+meshBytes}
}
const fmt=n=>(n/1048576).toFixed(2)+' MiB';
