// Prove the two LODs contain independent color AND axial depth per view.
const sharp=require('sharp'),assert=require('node:assert/strict');
process.chdir(require('path').join(__dirname,'..'));
async function decode(file,w,h){
 const {data,info}=await sharp('art/fields/'+file+'.webp').raw().toBuffer({resolveWithObject:true});
 assert.deepEqual([info.width,info.height,info.channels],[w,h,4]);
 return data
}
(async()=>{
 const district=await decode('district',1600,450);
 for(let id=0;id<50;id++){
   const close=await decode(id,1280,720);
   const views=new Set();
   for(let row=0;row<5;row++)for(let col=0;col<5;col++){
     const depths=new Set(),colors=[];
     for(let y=0;y<18;y++)for(let x=0;x<32;x++){
       const u=col*32+x,v=row*18+y;
       const hi=((8*v+4)*1280+8*u+4)*4;
       const lo=((Math.floor(id/10)*90+v)*1600+id%10*160+u)*4;
       assert.equal(close[hi+3],district[lo+3],'Depth mismatch at room '+id);
       depths.add(close[hi+3]);colors.push(close[hi])
     }
     assert(depths.size>3,'Missing depth in '+[id,row,col]);
     views.add(colors.join(','))
   }
   assert.equal(views.size,25)
 }
 console.log('1,250 unique room views checked against 720,000 district depth samples')
})().catch(e=>{console.error(e);process.exitCode=1})
