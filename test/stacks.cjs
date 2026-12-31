const sharp=require('sharp'),assert=require('node:assert/strict');
process.chdir(require('path').join(__dirname,'..'));
async function check(){
 const {data:atlas,info}=await sharp('art/room-stacks/district.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.equal(info.width,3600);assert.equal(info.height,800);
 for(let i=0;i<50;i++){
  const {data,info}=await sharp('art/room-stacks/'+i+'.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,1800);assert.equal(info.height,792);
  for(let k=0;k<6;k++){
   let count=0;
   for(let y=0;y<396;y++)for(let x=0;x<600;x++){
     const idx=4*((Math.floor(k/3)*396+y)*1800+k%3*600+x);
     if(data[idx+3]===255)count++
   }
   if(k===0)assert.equal(count,600*396,'back layer '+i);
   else assert(count>0&&count<600*396,'mask '+i+'/'+k);
  }
  for(let y=2;y<78;y++)for(let x=2;x<118;x++){
    const idx=4*((Math.floor(i/10)*160+y)*3600+i%10*360+x);
    assert(atlas[idx+3]>240,'district tile '+i)
  }
 }
 console.log('300 slices, 50 opaque back layers, 250 transparent masks and 50 district tiles passed')
}
check().catch(e=>{console.error(e);process.exitCode=1})
