// Derive a compact ring of eight views per island for distant city blocks.
const sharp=require('sharp');
(async()=>{
 const buf=Buffer.alloc(8*112*20*80*4);
 for(let i=0;i<20;i++){
 const src=await sharp('city/views/'+(i+50)+'.webp').ensureAlpha().raw().toBuffer();
 for(let j=0;j<8;j++){
  let k=24+j*3;
  for(let y=0;y<80;y++)for(let x=0;x<112;x++){
   const at=4*((80*i+y)*896+j*112+x),offset=((Math.floor(k/8)*160+y*2)*1792+224*(k%8)+x*2)*4;
   let n=0;
   for(let b of [0,4,1792*4,1792*4+4]){
    let loc=offset+b;if(src[loc+3]>249)continue;
    for(let c=0;c<3;c++)buf[at+c]=(buf[at+c]*n+src[loc+c])/(n+1);
    n++
   }
   buf[at+3]=Math.round(255*n/4)
  }
 }
 }
 await sharp(buf,{raw:{width:896,height:1600,channels:4}}).webp({quality:84}).toFile('city/far.webp')
})()
