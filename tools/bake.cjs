// Run from the project root after compiling bake.cpp. All mesh assets are local.
const vm=require('vm'),fs=require('fs'),sharp=require('sharp'),z=require('zlib'),cp=require('child_process'),T=require('../vendor/three.min.js');
const env=vm.createContext({});
for(let a of ['sizes','sets','displays','interiors'])vm.runInContext(fs.readFileSync('city/'+a+'.js','utf8'),env);
const interiors=vm.runInContext('Interiors',env),cache={};
async function source(k){
 if(cache[k])return cache[k];
 const form=interiors.shape(T,k);
 if(form){
  const v=form.attributes;
  return cache[k]=[{p:v.position.array,n:v.normal.array,uv:v.uv.array,i:form.index.array,rgb:[255,255,255]}]
 }
 if(k==='print'){
  let g=new T.BoxGeometry();g.translate(0,.5,0);
  const v=g.attributes;return cache[k]=[{p:v.position.array,n:v.normal.array,uv:v.uv.array,i:g.index.array,rgb:[255,255,255]}]
 }
 let buf=z.gunzipSync(fs.readFileSync('city/models/'+k+'.bin')),at=buf.indexOf(10),js=JSON.parse(buf.subarray(0,at++)),out=[];
 for(let {nv,ni,nt,rgb} of js.parts){
  let p=new Float32Array(nv*3),n=new Float32Array(nv*3),uv=new Float32Array(nv*2);
  for(let i=0;i<nv;i++,at+=16){
   for(let j=0;j<3;j++){p[i*3+j]=buf.readInt16LE(at+j*2)/32000;n[i*3+j]=buf.readInt8(at+6+j)/127}
   for(let j=0;j<2;j++)uv[2*i+j]=buf.readInt16LE(at+10+j*2)/2048
  }
  const i=new Uint16Array(Uint8Array.from(buf.subarray(at,at+=ni*2)).buffer);
  let tex=nt?await sharp(buf.subarray(at,at+=nt)).ensureAlpha().raw().toBuffer({resolveWithObject:true}):null;
  out.push({p,n,i,uv,rgb,tex})
 }
 return cache[k]=out
}
async function scene(id,sourceItems){
 let blocks=[],objects=sourceItems||env.layout(id);
 for(let {k,x,y,z,w,h,d,a,c,finish,text} of objects){
  for(const g of await source(k)){
   let {p,n,i,uv,rgb,tex}=g;
   if(k==='sign'){
     const canvas=require('@napi-rs/canvas').createCanvas(640,128),ctx=canvas.getContext('2d');
     interiors.lettering(ctx,text);
     tex=await sharp(canvas.toBuffer('image/png')).flip().ensureAlpha().raw().toBuffer({resolveWithObject:true})
   }
   if(k==='print')tex=await sharp('art/'+id+'.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
   const {width,height}=tex?.info||{width:0,height:0};
   const data=new Float32Array(p.length*3),cs=Math.cos(a),sn=Math.sin(a);
   for(let j=0;j<p.length/3;j++){
    let u=j*9,v=j*3;
    data[u]=x+cs*w*p[v]+sn*d*p[v+2];data[u+1]=y+h*p[v+1];data[u+2]=z-sn*w*p[v]+cs*d*p[v+2];
    data[u+3]=uv[j*2];data[u+4]=uv[j*2+1];
    let dot=(.32*cs-.34*sn)*n[v]+.8*n[v+1]+(.34*cs+.32*sn)*n[v+2];
    let light=(process.env.FIELD&&k==='globe'?1.75:k==='print'?1:(.78+.34*dot))*(.73+.27*Math.min(1,data[u+1]*2));
    if(sourceItems){
      const X=data[u],Y=data[u+1],Z=data[u+2];
      const hotspot=Math.exp(-.48*(Z+.24)**2)*(.5+.5*Math.cos(X*2.78));
      light=(.8+.35*dot)*(.90+.26*hotspot+.08*Y);
      if(finish==='lit'||k==='globe'||k==='sign')light=1.34;
      data[u+8]=finish==='oak'?1:finish==='stone'?2:finish==='lit'||k==='globe'||k==='sign'?3:0
    }
    for(let b=0;b<3;b++)data[u+5+b]=rgb[b]/255*(c>>>(16-8*b)&255)*light*[1,.944,.858][b];
   }
   blocks.push(Buffer.from(new Int32Array([p.length/3,i.length,width,height]).buffer),Buffer.from(data.buffer),Buffer.from(i.buffer),tex?.data||Buffer.alloc(0))
  }
 }
 fs.writeFileSync('tmp/'+id,Buffer.concat(blocks))
}
module.exports={scene,interiors,layout:env.layout};
if(require.main===module)(async()=>{fs.mkdirSync('tmp',{recursive:true});
 for(let id=+(process.argv[2]||0);id<+(process.argv[3]||70);id++){
   await scene(id);if(process.env.STACK){cp.execFileSync('tmp/slices',[String(id)]);const f='tmp/'+id+'.stack';const data=z.gzipSync(fs.readFileSync(f),{level:7});fs.writeFileSync('city/stacks/'+id+'.bin',data);console.log(id,fs.statSync(f).size,data.length);fs.unlinkSync(f);fs.unlinkSync('tmp/'+id);continue}cp.execFileSync('tmp/bake',[String(id)]);fs.unlinkSync('tmp/'+id);console.log(id,fs.statSync('city/views/'+id+'.webp').size)
 }
})()
