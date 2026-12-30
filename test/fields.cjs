// Run with node test/fields.cjs and sharp. Confirm the images are depth data
// (not flattened thumbnails), including every angular sector of the parks.
const fs=require('fs'),sharp=require('sharp'),vm=require('vm'),assert=require('node:assert/strict');
process.chdir(require('node:path').join(__dirname,'..'));
const env=vm.createContext({});
for(let k of ['sizes','sets'])vm.runInContext(fs.readFileSync('city/'+k+'.js','utf8'),env);
(async()=>{
 let tests=0,nonempty=0,clearance=0;
 for(let id=0;id<70;id++){
  const outside=id>=50,rows=outside?9:5,cols=outside?8:10,h=outside?240:168,w=336;
  const {data,info}=await sharp('city/views/'+id+'.webp').raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,w*cols);assert.equal(info.height,h*rows);assert.equal(info.channels,4);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    let valid=0,hi=0,lo=255;
    for(let y=j*h;y<(j+1)*h;y++)for(let x=i*w;x<(i+1)*w;x++){
     const z=data[4*(y*info.width+x)+3];
     if(z<250){valid++;hi=Math.max(z,hi);lo=Math.min(z,lo)}
    }
    if(outside||j===2&&i%5===2)assert.ok(valid>10&&hi>lo,'sheet '+id+' at '+i+' '+j);
    if(valid)nonempty++;tests++
  }
  for(let o of env.layout(id)){
    if(!['box','round','print'].includes(o.k))assert(fs.existsSync('city/models/'+o.k+'.bin'));
    const rz=(Math.abs(Math.cos(o.a))*o.d+Math.abs(Math.sin(o.a))*o.w)/2;
    if(o.y>2.12||o.y+o.h<.14)continue;
    const gap=Math.abs(o.z-(outside?2.5:0))-rz;
    assert(gap>(outside?.40:.68),'clearance '+id+' '+o.k+' '+gap);clearance++
  }
 }
 console.log({tests,nonempty,clearance});
})()
