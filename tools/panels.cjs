// Rebuild the 10x10 paired atlas and file:// single-room bundles from our
// source artwork. Each tile is extruded by 4px to keep mip levels separate.
const fs=require('node:fs'),sharp=require('sharp'),vm=require('node:vm');
process.chdir(require('node:path').join(__dirname,'..'));
const spaces=vm.runInNewContext(fs.readFileSync('catalog.js','utf8')+'\nSPACES');
(async()=>{
  const tiles=[],local=[];
  for(let i=0;i<100;i++){
    const id=i%50,isSide=i>=50,src='art/'+(isSide?'side/':'')+id+'.webp';
    const {width,height}=await sharp(src).metadata();
    const wallHeight=isSide?height:Math.round(height*spaces[id].floor);
    const tile=await sharp(src).extract({left:0,top:0,width,height:wallHeight})
      .resize(224,160,{fit:'fill'}).extend({top:4,bottom:4,left:4,right:4,extendWith:'copy'}).png().toBuffer();
    tiles.push({left:(i%10)*232,top:Math.floor(i/10)*168,input:tile});
    if(isSide) local.push('data:image/webp;base64,'+await sharp(src).resize(484).webp({quality:84}).toBuffer().then(t=>t.toString('base64')));
  }
  await sharp({create:{width:2320,height:1680,channels:3,background:'black'}})
    .composite(tiles).webp({quality:83}).toFile('art/interiors.webp');
  for(let i=0;i<5;i++) fs.writeFileSync('room/side'+i+'.js','ParallaxRoom.side'+i+'='+JSON.stringify(local.slice(i*10,i*10+10))+';\n')
})();
