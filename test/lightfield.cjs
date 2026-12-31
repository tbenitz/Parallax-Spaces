// Prove the two LODs contain independent color AND axial depth per view.
const sharp=require('sharp'),assert=require('node:assert/strict');
process.chdir(require('path').join(__dirname,'..'));
async function decode(file,w,h){
 const {data,info}=await sharp('art/fields/'+file+'.webp').raw().toBuffer({resolveWithObject:true});
 assert.deepEqual([info.width,info.height,info.channels],[w,h,4]);
 return data
}
(async()=>{
 const district=await decode('district',2400,300);
 for(let id=0;id<50;id++){
   const close=await decode(id,1280,720);
   const views=new Set();
   // Sheet rows in district pixels. No two cameras may share a texel.
   const rows=[[5,256,144,128,48,24,0],[5,256,128,0,24,12,24],
     [5,256,128,272,24,12,24],[10,128,80,400,24,10,36],[8,320,120,480,30,14,46]];
   const covered=new Set();
   for(const [count,w,h,top,width,height,Y] of rows){
    for(let col=0;col<count;col++){
     const depths=new Set(),colors=[];
     for(let y=0;y<height;y++)for(let x=0;x<width;x++){
       const u=col*width+x+(top===272?120:0),v=Y+y;
       covered.add(v*240+u);
       const a=col*w%1280+Math.floor((x+.5)*w/width);
       const b=top+Math.floor(col*w/1280)*h+Math.floor((y+.5)*h/height);
       const hi=(b*1280+a)*4;
       const lo=((Math.floor(id/10)*60+v)*2400+id%10*240+u)*4;
       assert.equal(close[hi+3],district[lo+3],'Depth mismatch at room '+id);
       depths.add(close[hi+3]);colors.push(close[hi])
     }
     assert(depths.size>3,'Missing depth in '+[id,top,col]);
     views.add(colors.join(','))
    }

   }
   assert.equal(covered.size,14400);
   assert.equal(views.size,33)
 }
 console.log('1,250 furnished and 400 background views checked against 720,000 district depth samples')
})().catch(e=>{console.error(e);process.exitCode=1})
