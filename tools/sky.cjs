const b=require('fs').readFileSync(process.argv[2]),sharp=require('sharp');
let i=b.indexOf('1024\n')+5,buf=Buffer.alloc(1024*512*3);
for(let y=0;y<512;y++){
 i+=4;let row=new Uint8Array(4096);
 for(let j=0;j<4096;){
 let r=b[i++];if(r>128){row.fill(b[i++],j,j+r-128);j+=r-128}
 else{row.set(b.subarray(i,i+r),j);i+=r;j+=r}}
 for(let x=0;x<1024;x++)for(let c=0;c<3;c++){
 let f=row[x+c*1024]*2**(row[3072+x]-136)*.22;
 buf[3*(x+1024*y)+c]=255*Math.pow(f/(1+f),.55)
 }}
 sharp(buf,{raw:{width:1024,height:512,channels:3}}).jpeg({quality:95}).toFile('city/dusk.jpg')
