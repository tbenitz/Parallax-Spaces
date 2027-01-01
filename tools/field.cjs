// Run from project root. Reuse the exact mesh layout used by Compare.
const {scene,interiors}=require('./bake.cjs'),sharp=require('sharp'),fs=require('fs'),cp=require('child_process');
const folder='art/fields/';
// A row holds five independent RIFF/WebP frames. Only the selected
// frame is decoded. Offsets are recovered from the standard RIFF lengths.
async function pack(id){
 for(let row=0;row<5;row++){
   const images=await Promise.all(Array.from({length:5},async(_,col)=>{
     const path='tmp/'+id+'-'+(row*5+col)+'.raw';
     const data=await sharp(fs.readFileSync(path),{raw:{width:2048,height:1152,channels:4}})
       .webp({quality:id===6?89:82,alphaQuality:100,effort:2}).toBuffer();
     fs.unlinkSync(path);return data
   }));
   fs.writeFileSync(folder+id+'-'+row+'.pack',Buffer.concat(images))
 }
}
async function build(id){
 if(process.argv[2]==='--atlas')return thumbnail(id);
 const {items,finishes,wall,wood,wallMap,floorMap}=interiors.build(id);
 const images=await Promise.all([wallMap,wallMap,floorMap,0].map(async (kind,i)=>{
   const map=await sharp('city/'+finishes[kind]+'.jpg').resize(640,640).greyscale().raw().toBuffer();
   const avg=map.reduce((a,b)=>a+b)/map.length,buf=Buffer.alloc(map.length*3);
   const tint=i<2?wall:i===3?0x919191:floorMap===3?0x97918a:0x97684a;
   for(let j=0;j<map.length;j++)for(let k=0;k<3;k++)
     buf[j*3+k]=Math.min(255,((tint>>(16-k*8))&255)*Math.pow(map[j]/avg,i===3?1.32:1.04));
   return buf
 }));
 await scene(id,items);
 const path='tmp/'+id;
 fs.writeFileSync(path+'.rgb',Buffer.concat(images));
 cp.execFileSync('tmp/field',[String(id),String(wallMap)]);
 await pack(id);
 const data=fs.readFileSync(path+'.rgba');
 const image=sharp(data,{raw:{width:1280,height:720,channels:4}});
 await image.clone().webp({quality:93,alphaQuality:100}).toFile(folder+id+'.webp');
 for(const ext of ['', '.rgb','.rgba'])fs.unlinkSync(path+ext);
 return thumbnail(id)
}
async function thumbnail(id){
 const data=await sharp(folder+id+'.webp').raw().toBuffer();
 // 14,400 pixels per room at both revisions. Allocate more of them
 // to street-level cameras and keep the depth of an actual surface.
 const small=Buffer.alloc(240*60*4);
 const rows=[[5,256,144,128,48,24,0],[5,256,128,0,24,12,24],
   [5,256,128,272,24,12,24],[10,128,80,400,24,10,36],[8,320,120,480,30,14,46]];
 for(const [n,w,h,y0,W,H,Y] of rows)for(let view=0;view<n;view++){
   const x0=view*w%1280,sy=y0+Math.floor(view*w/1280)*h,X=view*W+(y0===272?120:0);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
     const p=((Y+y)*240+X+x)*4;
     const cx=(x+.5)*w/W,cy=(y+.5)*h/H;
     const a=data[((sy+Math.floor(cy))*1280+x0+Math.floor(cx))*4+3];small[p+3]=a;
     let r=0,g=0,b=0,total=0;
     for(let j=Math.floor(y*h/H);j<(y+1)*h/H;j++)for(let i=Math.floor(x*w/W);i<(x+1)*w/W;i++){
       const s=((sy+j)*1280+x0+i)*4;
       if(Math.abs(data[s+3]-a)>8)continue;
       const weight=1/(1+(i+.5-cx)**2+(j+.5-cy)**2);
       r+=data[s]*weight;g+=data[s+1]*weight;b+=data[s+2]*weight;total+=weight
     }
     small[p]=r/total;small[p+1]=g/total;small[p+2]=b/total
   }
 }
 return {left:id%10*240,top:Math.floor(id/10)*60,input:await sharp(small,{raw:{width:240,height:60,channels:4}}).png().toBuffer()}
}
(async()=>{
 fs.mkdirSync("tmp",{recursive:true});
 fs.mkdirSync(folder,{recursive:true});
 const tiles=[];
 for(let id=+(process.argv[3]||0);id<(Number(process.argv[2])||50);id++){tiles.push(await build(id));console.log(id)}
 if(tiles.length===50)await sharp({create:{width:2400,height:300,channels:4,background:'#00000000'}}).composite(tiles).webp({quality:94,alphaQuality:100}).toFile(folder+'district.webp')
})()
