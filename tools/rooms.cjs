// Run from repository root with Node and sharp. Every slice is a masked
// region of the SAME photograph, in exactly the same pixel coordinates.
const sharp=require('sharp'),fs=require('fs');
const folder='art/room-stacks/';
const floor=[83,77,82,80,79,79,76,80,81,80,78,78,77,80,82,79,74,77,78,82,79,80,76,80,79,79,78,79,80,80,77,79,77,78,80,79,80,75,80,79,75,76,80,77,78,77,79,79,80,77];
// Left, top, right, bottom as percentages. These masks isolate prominent
// depth breaks already in the shot. Never composite standalone props.
const bands=[
 [13,54,88,83],[2,58,96,78],[9,52,91,82],[4,46,96,80],[0,48,100,79],
 [0,42,31,79],[1,57,32,77],[15,40,85,79],[32,45,66,80],[0,58,100,79],
 [4,31,32,78],[29,45,71,78],[16,48,84,77],[4,53,96,79],[24,47,76,82],
 [1,56,27,80],[32,53,68,78],[30,21,66,77],[21,43,79,77],[12,49,88,82],
 [6,53,65,79],[1,51,99,80],[18,48,81,76],[7,24,93,80],[0,51,100,79],
 [3,49,96,79],[20,42,80,77],[21,46,79,82],[0,57,29,81],[2,50,98,80],
 [8,50,85,77],[0,65,100,78],[0,54,100,77],[0,47,100,78],[22,25,77,60],
 [27,43,70,80],[27,43,75,81],[22,61,77,75],[7,52,94,80],[0,40,23,79],
 [0,44,26,74],[1,48,99,55],[5,52,34,80],[15,47,84,79],[10,44,78,78],
 [0,28,30,85],[0,50,34,79],[11,51,86,80],[15,51,85,80],[2,52,98,77]
];
function partition(id,w,h){
 const data=new Uint8Array(w*h),[l,t,r,b]=bands[id],f=floor[id];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=100*i/w,y=100*j/h,edge=Math.abs(x-50)*.02;
   let k=edge>.85?2:edge>.62?1:0;
   if(y<6)k=Math.max(1,k);
   if(y>f-11)k=2;
   if(y>=t&&y<=b&&x>=l&&x<=r)k=3;
   if(y>=f)k=Math.max(k,Math.min(5,3+Math.floor((y-f)/(100-f)*3)));
   data[j*w+i]=k
 }
 return data
}
async function bake(id){
 const src=fs.existsSync(folder+'sources/'+id+'.webp')?folder+'sources/'+id+'.webp':'art/'+id+'.webp';
 const w=600,h=396,N=w*h,W=w*3;
 const rgb=await sharp(src).resize(w,h).removeAlpha().raw().toBuffer();
 const blurred=await sharp(rgb,{raw:{width:w,height:h,channels:3}}).blur(11).raw().toBuffer();
 const mask=partition(id,w,h),sheet=Buffer.alloc(6*N*4);
 const queue=new Int32Array(N),dist=new Uint16Array(N),from=new Int32Array(N);
 for(let k=0;k<6;k++){
   let head=0,tail=0;
   // Extend occluded material behind the next slice to cover disocclusions.
   // Never expand a foreground silhouette toward the viewer.
   dist.fill(65535);
   for(let j=0;j<N;j++)if(mask[j]===k){dist[j]=0;from[j]=j;queue[tail++]=j}
   while(head<tail){
     const j=queue[head++],x=j%w,y=Math.floor(j/w),o=4*((Math.floor(k/3)*h+y)*W+(k%3)*w+x);
     const p=from[j]*3;
     sheet[o]=rgb[p];sheet[o+1]=rgb[p+1];sheet[o+2]=rgb[p+2];sheet[o+3]=255;
     if(!k&&dist[j]>4){
       const t=Math.min(1,(dist[j]-4)/12);
       for(let c=0;c<3;c++)sheet[o+c]=sheet[o+c]*(1-t)+blurred[j*3+c]*t
     }
     if(k&&dist[j]>=30)continue;
     for(const a of [j-w,j+w,x?j-1:-1,x<w-1?j+1:-1]){
       if(a<0||a>=N||dist[a]!==65535||mask[a]<k)continue;
       dist[a]=dist[j]+1;from[a]=from[j];queue[tail++]=a
     }
   }
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(sheet[4*(y*W+x)+3]!==255)throw Error("Incomplete background "+id);
 const image=sharp(sheet,{raw:{width:3*w,height:2*h,channels:4}});
 await image.clone().webp({quality:89,alphaQuality:100}).toFile(folder+id+'.webp');
 return {input:await image.resize(360,160,{fit:'fill'}).png().toBuffer(),left:id%10*360,top:Math.floor(id/10)*160}
}
(async()=>{
 const tiles=[];
 for(let i=0;i<50;i+=2)tiles.push(...await Promise.all([bake(i),bake(i+1)]));
 await sharp({create:{width:3600,height:800,channels:4,background:'#00000000'}}).composite(tiles).webp({quality:81}).toFile(folder+'district.webp')
})()
