// Run from project root. Reuse the exact mesh layout used by Compare.
process.env.FIELD='1';
const {scene}=require('./bake.cjs'),sharp=require('sharp'),fs=require('fs'),vm=require('vm'),cp=require('child_process');
const catalog=vm.runInNewContext(fs.readFileSync('catalog.js','utf8')+';SPACES');
const folder='art/fields/';
async function build(id){
 if(process.argv[2]==='--atlas')return thumbnail(id);
 const source='art/room-stacks/sources/'+id+'.webp';
 const files=[fs.existsSync(source)?source:'art/'+id+'.webp','art/side/'+id+'.webp',id%3===1?'city/slate_floor_02.jpg':'city/wood.jpg'];
 const images=await Promise.all(files.map(path=>sharp(path).resize(640,640,{fit:'fill'}).removeAlpha().raw().toBuffer()));
 await scene(id);
 const path='tmp/'+id;
 fs.writeFileSync(path+'.rgb',Buffer.concat(images));
 cp.execFileSync('tmp/field',[String(id),String(catalog[id].floor)]);
 const data=fs.readFileSync(path+'.rgba');
 const image=sharp(data,{raw:{width:1280,height:720,channels:4}});
 await image.clone().webp({quality:88,alphaQuality:100}).toFile(folder+id+'.webp');
 for(const ext of ['', '.rgb','.rgba'])fs.unlinkSync(path+ext);
 return thumbnail(id)
}
async function thumbnail(id){
 const data=await sharp(folder+id+'.webp').raw().toBuffer();
 // Filter color within each 8x8 footprint, but keep a measured depth.
 const small=Buffer.alloc(160*90*4);
 for(let y=0;y<90;y++)for(let x=0;x<160;x++){
   const p=(y*160+x)*4,base=(y*8*1280+x*8)*4;
   const a=data[base+4*(4*1280+4)+3];small[p+3]=a;
   let r=0,g=0,b=0,n=0;
   for(let j=0;j<8;j++)for(let i=0;i<8;i++){
     const s=base+4*(j*1280+i);
     if(Math.abs(data[s+3]-a)>16)continue;
     r+=data[s];g+=data[s+1];b+=data[s+2];n++
   }
   small[p]=r/n;small[p+1]=g/n;small[p+2]=b/n
 }
 return {left:id%10*160,top:Math.floor(id/10)*90,input:await sharp(small,{raw:{width:160,height:90,channels:4}}).png().toBuffer()}
}
(async()=>{
 fs.mkdirSync(folder,{recursive:true});
 const tiles=[];
 for(let id=0;id<(Number(process.argv[2])||50);id++){tiles.push(await build(id));console.log(id)}
 if(tiles.length===50)await sharp({create:{width:1600,height:450,channels:4,background:'#00000000'}}).composite(tiles).webp({quality:88,alphaQuality:100}).toFile(folder+'district.webp')
})()
