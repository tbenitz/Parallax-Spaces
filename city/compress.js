'use strict';
// Encode the photograph in sRGB byte space. Depth is data, never opacity.
// The source bitmap is already in bottom-up GPU texture order.
function compress(rgba,width,height){
 if(width<=0||height<=0||width%4||height%4||rgba.length!==width*height*4)
   throw Error('Expected RGBA8 with dimensions divisible by 4');
 const depth=new Uint8Array(width*height),blocks=new Uint8Array(depth.length/2);
 const bytes=new DataView(blocks.buffer);
 const r=new Int32Array(16),g=new Int32Array(16),b=new Int32Array(16);
 const c5=x=>Math.min(31,Math.max(0,Math.round(x*31/255)));
 const c6=x=>Math.min(63,Math.max(0,Math.round(x*63/255)));
 const pack=(x,y,z)=>c5(x)<<11|c6(y)<<5|c5(z);
 const expand5=x=>x<<3|x>>2,expand6=x=>x<<2|x>>4;
 let offset=0;
 for(let y=0;y<height;y+=4)for(let x=0;x<width;x+=4){
   let R=0,G=0,B=0,rr=0,gg=0,bb=0,rg=0,rb=0,gb=0;
   for(let j=0;j<4;j++){
     const row=(y+j)*width+x;
     for(let i=0;i<4;i++){
       const k=j*4+i,p=(row+i)*4;
       const u=r[k]=rgba[p],v=g[k]=rgba[p+1],w=b[k]=rgba[p+2];
       depth[row+i]=rgba[p+3];
       R+=u;G+=v;B+=w;
       rr+=u*u;gg+=v*v;bb+=w*w;rg+=u*v;rb+=u*w;gb+=v*w
     }
   }
   // Estimate the principal color axis, starting from the most
   // variable channel. A brightness-only axis loses saturated edges.
   rr-=R*R/16;gg-=G*G/16;bb-=B*B/16;
   rg-=R*G/16;rb-=R*B/16;gb-=G*B/16;
   let a=rr,d=rg,e=rb;
   if(gg>rr&&gg>=bb){a=rg;d=gg;e=gb}
   if(bb>rr&&bb>gg){a=rb;d=gb;e=bb}
   let first,last;
   if(rr+gg+bb<48){
     // Sub-quantization variation. Approximate the mean with a 2:1
     // interpolation of two neighboring RGB565 colors.
     first=pack(R/16,G/16,B/16);
     last=pack(3*R/16-2*expand5(first>>11),3*G/16-2*expand6(first>>5&63),
               3*B/16-2*expand5(first&31))
   }else{
     const ax=rr*a+rg*d+rb*e,ay=rg*a+gg*d+gb*e,az=rb*a+gb*d+bb*e;
     let lo=Infinity,hi=-Infinity;
     for(let i=0;i<16;i++){
       const t=ax*r[i]+ay*g[i]+az*b[i];
       if(t<lo)lo=t;if(t>hi)hi=t
     }
     // Assign one of the four levels, then solve the two-endpoint
     // least squares system for each channel with those weights.
     const scale=3/(hi-lo);
     let s=0,q=0,ur=0,ug=0,ub=0;
     for(let i=0;i<16;i++){
       const z=((ax*r[i]+ay*g[i]+az*b[i]-lo)*scale+.5)|0;
       s+=z;q+=z*z;ur+=z*r[i];ug+=z*g[i];ub+=z*b[i]
     }
     const inv=1/(16*q-s*s),m=q*inv,n=-s*inv,o=(q-3*s)*inv,p=(48-s)*inv;
     first=pack(m*R+n*ur,m*G+n*ug,m*B+n*ub);
     last=pack(o*R+p*ur,o*G+p*ug,o*B+p*ub)
   }
   if(first<last){const t=first;first=last;last=t}
   // Refit selectors to the quantized line. Equal endpoints always
   // select color zero, keeping the three-color case fully opaque.
   let bits=0;
   if(first!==last){
     const u=expand5(first>>11),v=expand6(first>>5&63),w=expand5(first&31);
     const dr=expand5(last>>11)-u,dg=expand6(last>>5&63)-v,db=expand5(last&31)-w;
     const len=dr*dr+dg*dg+db*db;
     for(let i=0;i<16;i++){
       const proj=6*((r[i]-u)*dr+(g[i]-v)*dg+(b[i]-w)*db);
       const code=proj<3*len?(proj<len?0:2):(proj<5*len?3:1);
       bits|=code<<(i*2)
     }
   }
   bytes.setUint16(offset,first,true);bytes.setUint16(offset+2,last,true);
   bytes.setUint32(offset+4,bits,true);offset+=8
 }
 return {blocks,depth}
}

let gl,texture,framebuffer;
function readBitmap(image){
 if(!gl||gl.isContextLost()){
   gl=new OffscreenCanvas(1,1).getContext('webgl2',{antialias:false,depth:false,premultipliedAlpha:false});
   if(!gl)throw Error('WebGL2 unavailable in worker');
   texture=gl.createTexture();framebuffer=gl.createFramebuffer();
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
 }
 const {width,height}=image;
 gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
   throw Error('Could not read room pixels');
 const rgba=new Uint8Array(width*height*4);
 gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
 // Avoid retaining a full RGBA copy between jobs.
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Photo readback failed');
 return rgba
}
if(typeof self!=='undefined')self.onmessage=({data:{image}})=>{
 try{
   const {width,height}=image;
   const rgba=readBitmap(image);
   const {blocks,depth}=compress(rgba,width,height);
   self.postMessage({blocks,depth},[blocks.buffer,depth.buffer])
 }catch(e){self.postMessage({error:e.message})}
 finally{image.close()}
};
