'use strict';
const Crowd=(()=>{
 // Seeded groups biased towards the stage with loose edges and two aisles.
 const spots=[];
 let seed=314159;
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<400;i++){
  for(let trial=0;trial<20000;trial++){
   const friend=spots[Math.floor(random()*i)],pair=friend&&random()<.58&&trial<65;
   const angle=random()*TAU,r=.53+random()*.58;
   const x=pair?friend.x+r*Math.cos(angle):(random()-.5)*20.8;
   const z=pair?friend.z+r*Math.sin(angle):1.18+9.35*Math.pow(random(),1.42);
   if(Math.abs(x)>10.4||z<1.12||z>10.55||Math.abs(x)>7.6+.48*z+random()*1.65)continue;
   if(Math.abs(Math.abs(x)-7.58)<1.69&&Math.abs(z-7.9)<.65)continue;
   if(Math.abs(Math.abs(x)-(4.45+z*.17))<.27&&z>3.1&&trial<130)continue;
   const gap=trial<100?.555:trial<500?.51:.475;
   if(spots.some(p=>(p.x-x)**2+(p.z-z)**2<gap*gap))continue;
   spots.push({x,z,a:Math.PI+Math.atan2(x,z+2.8)+(random()-.5)*(pair?1.25:.54),
    width:.84+random()*.2,height:.88+random()*.22,hue:random(),light:.52+.39*random()});break
  }
  if(spots.length!==i+1)throw Error('Audience placement exhausted')
 }
 const dummy=new T.Object3D(),color=new T.Color();
 function place(n,j,shadows,k){
  const p=spots[k];
  dummy.position.set(p.x,0,p.z);dummy.rotation.set(0,p.a,0);
  dummy.scale.set(p.width,p.height,.94);dummy.updateMatrix();
  n.setMatrixAt(j,dummy.matrix);n.setColorAt(j,color.setHSL(p.hue,.43,p.light));
  dummy.position.y=.027;dummy.rotation.set(-Math.PI*.5,0,0);dummy.scale.set(.9,.63,1);dummy.updateMatrix();
  shadows.setMatrixAt(k,dummy.matrix)
 }
 let pending;
 function load(){
  return pending??=(async()=>{
   const r=await fetch('city/spectators.bin');if(!r.ok)throw Error('Audience data unavailable');
   const bytes=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
   const data=new Uint8Array(Math.ceil(bytes.length/1024)*1024);data.set(bytes);
   const tex=new T.DataTexture(data,1024,data.length/1024,T.RedFormat);
   tex.needsUpdate=true;return tex
  })()
 }
 const vertexShader=`
 varying vec3 eye,plane,tint;
 varying float vz;
 flat out int frame;
 uniform float now,speed[20];
 void main(){
  mat4 m=modelMatrix*instanceMatrix;
  vec3 centre=(m*vec4(0.,1.22,0.,1.)).xyz;
  mat3 axes=mat3(m);
  mat3 inv=transpose(axes);
  vec3 sq=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
  eye=inv*(cameraPosition-m[3].xyz)/sq;
  vec3 front=normalize(cameraPosition-centre);
  vec3 right=normalize(cross(vec3(0.,1.,0.),front)+vec3(.00001,0.,0.));
  vec3 up=cross(front,right);
  float large=1.+min(1.5,.76/max(.4,length(cameraPosition-centre)-.8));
  vec3 pos=centre+(position.x*right*1.65+position.y*up*2.94)*large;
  plane=inv*(pos-m[3].xyz)/sq;
  vec4 mv=viewMatrix*vec4(pos,1.);
  vz=mv.z;gl_Position=projectionMatrix*mv;
  int i=gl_InstanceID%20;
  int clip=int[7](0,1,2,3,4,0,3)[i%7];
  float duration=float[5](1.2,1.6,.8,3.2,1.2)[clip];
  float time=now*speed[i]+float(i)*.938;
  frame=((i%2)*5+clip)*12+int(floor(fract(time/duration)*12.));
  tint=instanceColor;
 }`;
 const fragmentShader=`
 uniform sampler2D pool;
 uniform mat4 projectionMatrix;
 varying vec3 eye,plane,tint;
 varying float vz;
 flat in int frame;
 int codeAt(int i){return int(texelFetch(pool,ivec2(i&1023,i>>10),0).r*255.+.5);}
 int word(int i){return codeAt(i)+256*codeAt(i+1);}
 void main(){
  vec3 start=eye*30.+vec3(24.,1.,16.),d=(plane-eye)*30.;
  vec3 ray=normalize(d);ray=mix(ray,vec3(.000001),lessThan(abs(ray),vec3(.000001)));
  vec3 inv=1./ray,a=-start*inv,b=(vec3(48.,80.,32.)-start)*inv;
  vec3 nearT=min(a,b),farT=max(a,b);
  float t=max(0.,max(nearT.x,max(nearT.y,nearT.z)))+.002;
  float limit=min(farT.x,min(farT.y,farT.z));
  if(t>=limit)discard;
  for(int j=0;j<112;j++){
    if(t>=limit)break;
    vec3 q=start+ray*t;
    ivec3 cell=ivec3(floor(q)),g=cell/4;
    int brick=codeAt(1024+g.x+12*(g.y+20*(g.z+8*frame)));
    float stride=4.;
    if(brick!=0){
      ivec3 v=cell&3;
      int index8=codeAt(231424+(brick+word(frame*2))*64+v.x+4*v.y+16*v.z);
      if(index8!=0){
        int s=word(256+index8*2);
        vec3 rgb=vec3(s>>11,(s>>5)&63,s&31)/vec3(31.,63.,31.);
        float z=vz*t/length(d);
        gl_FragDepth=.5+.5*(projectionMatrix[2][2]*z+projectionMatrix[3][2])/(-z);
        gl_FragColor=vec4(rgb*sqrt(tint)*vec3(1.06,.97,1.11),1.);
        return;
      }
      stride=1.;
    }
    vec3 jump=((floor(q/stride)+step(vec3(0.),ray))*stride-q)*inv;
    t+=max(0.,min(jump.x,min(jump.y,jump.z)))+.002;
  }
  discard;
 }`;
 async function build(p){
  const pool=await load(),root=group(p.g);root.visible=false;
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{pool:{value:pool},speed:{value:Array.from({length:20},(_,i)=>.68+rand(i+53)*.47)},now:{value:0}}});
  const bodies=new T.InstancedMesh(sheet,mat,400),shadows=new T.InstancedMesh(sheet,shade,400);
  bodies.frustumCulled=false;root.add(bodies,shadows);
  for(let i=0;i<400;i++)place(bodies,i,shadows,i);
  p.sliced={root,bodies,shadows};redraw();return p.sliced
 }
 function show(p,t,count){
  if(!p.sliced){p.preparing??=build(p).catch(console.error);return}
  const c=p.sliced;c.root.visible=true;
  c.bodies.count=c.shadows.count=count;c.bodies.material.uniforms.now.value=t
 }
 return {spots,place,load,build,show,vertexShader,fragmentShader}
})();
