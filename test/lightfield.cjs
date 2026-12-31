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
   // Sheet rows in district pixels. No two cameras may share a texel.
   const rows=[[5,32,16],[5,32,18],[5,32,16],[10,16,10],[4,40,15],[4,40,15]];
   let top=0;
   for(const [count,width,height] of rows){
    for(let col=0;col<count;col++){
     const depths=new Set(),colors=[];
     for(let y=0;y<height;y++)for(let x=0;x<width;x++){
       const u=col*width+x,v=top+y;
       const hi=((8*v+4)*1280+8*u+4)*4;
       const lo=((Math.floor(id/10)*90+v)*1600+id%10*160+u)*4;
       assert.equal(close[hi+3],district[lo+3],'Depth mismatch at room '+id);
       depths.add(close[hi+3]);colors.push(close[hi])
     }
     assert(depths.size>3,'Missing depth in '+[id,top,col]);
     views.add(colors.join(','))
    }
    top+=height
   }
   assert.equal(top,90);
   assert.equal(views.size,33)
 }
 console.log('1,250 furnished and 400 background views checked against 720,000 district depth samples')
})().catch(e=>{console.error(e);process.exitCode=1})
