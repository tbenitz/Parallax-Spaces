// Run from repository root with Node and sharp. Every slice is a masked
// region of the SAME photograph, in exactly the same pixel coordinates.
const sharp=require('sharp'),fs=require('fs');
const folder='art/room-stacks/';
const floor=[83,77,82,80,79,79,76,80,81,80,78,78,77,80,82,79,74,77,78,82,79,80,76,80,79,79,78,79,80,80,77,79,77,78,80,79,80,75,80,79,75,76,80,77,78,77,79,79,80,77];
// Left, top, right, bottom as percentages. These masks isolate prominent
// depth breaks already in the shot. Never composite standalone props.
const bands=[
 [0,55,100,82],[2,58,96,78],[9,52,91,82],[4,46,96,80],[0,48,100,79],
 [0,42,31,79],[1,57,32,77],[15,40,85,79],[32,45,66,80],[0,49,100,77],
 [4,31,32,78],[29,45,71,78],[16,48,84,77],[4,53,96,79],[24,47,76,82],
 [1,56,27,80],[32,53,68,78],[30,21,66,77],[21,43,79,77],[12,49,88,82],
 [6,53,65,79],[1,51,99,80],[18,48,81,76],[7,24,93,80],[0,51,100,79],
 [3,49,96,79],[20,42,80,77],[21,46,79,82],[0,57,29,81],[2,50,98,80],
 [8,50,85,77],[0,65,100,78],[0,54,100,77],[0,47,100,78],[22,25,77,60],
 [27,43,70,80],[27,43,75,81],[22,61,77,75],[7,52,94,80],[0,40,23,79],
 [0,44,26,74],[1,48,99,55],[5,52,34,80],[15,47,84,79],[10,44,78,78],
 [0,28,30,85],[0,50,34,79],[11,51,86,80],[15,51,85,80],[2,52,98,77]
];
// Near silhouettes in 170 x 112 reference coordinates. Semicolon separates
// disconnected objects. Everything is cut from the room's own photograph.
const near=[
 '0,11 24,6 31,13 27,26 19,30 16,49 11,55 15,64 11,78 13,82 11,93 3,93 0,87',
 '9,64 32,63 32,84 8,84;125,62 164,62 164,85 125,85',
 '7,73 30,73 28,94 9,94','0,37 15,38 18,68 15,96 0,96',
 [22,44,66,87,108,131,155].map(a=>[
   [a-6.6,63.3,a+6.6,63.3,a+6.4,66.4,a-6.4,66.4],
   ...[-1,1].flatMap(dir=>[[a+dir*4,65,a+dir*5.6,65,a+dir*7.4,85,a+dir*5.6,85],
     [a+dir*2.1,66,a+dir*3.2,66,a+dir*4.1,83,a+dir*2.7,83]]),
   [a-6,76,a+6,76,a+6,78,a-6,78]
 ].map(points=>points.join(' ')).join(';')).join(';'),
 '0,27 24,28 32,53 24,64 20,84 0,84;145,36 170,31 170,91 150,89',
 '124,61 146,61 151,70 149,89 123,89',
 '0,61 22,61 29,79 24,90 0,93',
 '45,58 50,50 65,50 70,58 68,82 63,89 48,89 43,77;111,56 116,50 131,50 135,60 136,79 131,89 115,89 110,79',
 '62,58 101,58 101,87 62,87',
 '0,28 56,27 56,81 0,82;120,28 170,28 170,82 120,82',
 '75,60 91,60 90,64 88,64 90,84 88,84 86,70 80,70 78,84 76,84',
 '59,78 94,78 90,69 106,69 103,78 129,78 126,98 62,98',
 '0,65 34,59 34,94 14,112 0,112;132,59 170,64 170,112 151,112 132,94',
 '60,81 109,81 109,96 60,96',
 '0,46 27,47 38,64 39,84 0,99',
 '0,52 35,58 52,59 46,101 0,112',
 '40,69 69,69 69,93 40,93',
 '86,60 110,60 112,85 106,94 87,94 81,87',
 '37,60 130,60 123,72 99,74 99,94 71,94 71,74 43,72',
 '132,50 170,49 170,86 132,76',
 '40,54 62,54 61,76 40,76;94,54 115,54 115,76 94,76',
 '25,49 37,49 40,79 25,79;137,54 160,54 160,79 137,79',
 '61,26 87,26 87,80 61,80;112,26 137,26 137,80 112,80',
 ...[8,19,28].map((x,j)=>Array.from({length:6},(_,i)=>{const a=x+i*(j===2?22:24),y=[70,62,53][j];return [a,y,a+13,y,a+12,y+5,a+10,y+5,a+12,78,a+10,78,a+8,y+9,a+4,y+9,a+2,78,a,78,a+2,y+5,a,y+5].join(' ')}).join(';')),
 '42,72 67,72 67,84 42,84',
 '0,41 27,41 27,68 23,72 0,72;140,41 170,41 170,72 147,72 140,68',
 Array.from({length:6},(_,i)=>{let a=20+i*22;return [a,53,a+13,53,a+12,58,a+10,58,a+12,78,a+10,78,a+8,62,a+4,62,a+2,78,a,78,a+2,58,a,58].join(' ')}).join(';'),
 '58,53 124,53 124,85 58,85','129,40 157,38 155,57 148,64 148,83 132,83',
 '58,49 89,48 89,85 58,85','0,30 14,23 18,68 14,88 0,88',
 '139,60 151,60 151,85 139,85','115,53 142,54 147,72 136,79 112,77',
 '56,58 112,58 112,85 56,85','0,31 22,28 22,68 0,72;149,29 170,29 170,72 149,68',
 '16,55 153,55 153,89 16,89','0,76 170,76 170,112 0,112',
 '55,62 122,62 122,85 55,85','0,50 31,50 31,73 0,73',
 '65,70 112,70 112,90 65,90','60,72 115,72 115,96 60,96',
 '81,50 104,50 104,72 81,72','0,42 32,43 36,91 0,112;137,53 170,44 170,112 134,90',
 '0,42 38,48 44,76 0,82;130,45 170,42 170,82 124,76',
 '44,56 113,56 113,83 44,83','0,45 19,45 22,86 0,87;150,43 170,43 170,87 150,86',
 '127,33 154,33 154,87 127,87'
];
async function partition(id,w,h){
 const paths=near[id].split(';').map(points=>'<polygon fill="white" points="'+points+'"/>').join('');
 const alpha=await sharp(Buffer.from('<svg width="'+w+'" height="'+h+'" viewBox="0 0 170 112" preserveAspectRatio="none">'+paths+'</svg>')).extractChannel(3).raw().toBuffer();
 const data=new Uint8Array(w*h),[l,t,r,b]=bands[id];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=100*i/w,y=100*j/h,n=j*w+i;
   // Keep the display case, cups, grinders and machine on the counter.
   const counter=id===0&&y>=(
     x>=61&&x<75?40:x>=60&&x<=79?46:
     x>=29&&x<=52?39:x>=53&&x<=59||x>=79&&x<=85?49:
     x>=91&&x<=97?43:x>=8&&x<=22?49:56);
   data[n]=alpha[n]>127?2:(counter||y>=floor[id]||y>=t&&y<=b&&x>=l&&x<=r)?1:0
 }
 return data
}
async function bake(id){
 const src=fs.existsSync(folder+'sources/'+id+'.webp')?folder+'sources/'+id+'.webp':'art/'+id+'.webp';
 const w=600,h=396,N=w*h,W=w*3;
 const rgb=await sharp(src).resize(w,h).removeAlpha().raw().toBuffer();
 const blurred=await sharp(rgb,{raw:{width:w,height:h,channels:3}}).blur(11).raw().toBuffer();
 const mask=await partition(id,w,h),sheet=Buffer.alloc(3*N*4);
 const queue=new Int32Array(N),dist=new Uint16Array(N),from=new Int32Array(N);
 for(let k=0;k<3;k++){
   let head=0,tail=0;
   // Extend occluded material behind the next slice to cover disocclusions.
   // Never expand a foreground silhouette toward the viewer.
   dist.fill(65535);
   for(let j=0;j<N;j++)if(mask[j]===k){dist[j]=0;from[j]=j;queue[tail++]=j}
   while(head<tail){
     const j=queue[head++],x=j%w,y=Math.floor(j/w),o=4*(y*W+k*w+x);
     // Continue nearby texture under a cut, reflecting into valid material
     // on the same scanline. Avoid stretching the last column or copying
     // the removed silhouette into its own disocclusion.
     let source=from[j];
     if(dist[j]&&dist[j]<=66){
       for(const dir of [1,-1]){
         let d=1;
         while(d<=66&&x+dir*d>=0&&x+dir*d<w&&mask[j+dir*d]>k)d++;
         if(d>66||x+dir*d<0||x+dir*d>=w||mask[j+dir*d]!==k)continue;
         let reach=d;
         while(reach<2*d&&x+dir*(reach+1)>=0&&x+dir*(reach+1)<w&&mask[j+dir*(reach+1)]===k)reach++;
         if(reach>d+2){source=j+dir*reach;break}
       }
     }
     // Sample clear gaps between stool legs, and continue the shelving
     // directly behind the cafe plant, where reflection would duplicate it.
     if(id===4&&k===1&&y>=223&&y<302&&x>=47&&x<=574)
       source=y*w+[115,193,270,346,422,504][Math.min(5,Math.floor((x-47)/88))]+x%9-4;
     if(id===0&&k<2&&mask[j]===2&&x<108)
       source=y*w+(y<179?104+x%44:y<222?83+x%40:65+x%64);
     const p=source*3;
     sheet[o]=rgb[p];sheet[o+1]=rgb[p+1];sheet[o+2]=rgb[p+2];sheet[o+3]=255;
     if(k<2&&dist[j]>2&&source===from[j]){
       const t=Math.min(1,(dist[j]-2)/9);
       for(let c=0;c<3;c++)sheet[o+c]=sheet[o+c]*(1-t)+blurred[p+c]*t
     }
     if(k===2||k===1&&dist[j]>=45)continue;
     for(const a of [j-w,j+w,x?j-1:-1,x<w-1?j+1:-1]){
       if(a<0||a>=N||dist[a]!==65535||mask[a]<k)continue;
       dist[a]=dist[j]+1;from[a]=from[j];queue[tail++]=a
     }
   }
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(sheet[4*(y*W+x)+3]!==255)throw Error("Incomplete background "+id);
 const image=sharp(sheet,{raw:{width:3*w,height:h,channels:4}});
 await image.clone().webp({quality:89,alphaQuality:100}).toFile(folder+id+'.webp');
 return {input:await image.resize(240,53,{fit:'fill'}).png().toBuffer(),left:id%10*240,top:Math.floor(id/10)*53}
}
(async()=>{
 const tiles=[];
 for(let i=0;i<50;i+=2)tiles.push(...await Promise.all([bake(i),bake(i+1)]));
 await sharp({create:{width:2400,height:265,channels:4,background:'#00000000'}}).composite(tiles).webp({quality:91}).toFile(folder+'district.webp')
})()
