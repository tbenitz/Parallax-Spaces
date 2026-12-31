'use strict';
// Two shared skeletal rigs. Pose them serially for small camera-aligned
// exposures indoors and for instanced, fully three-dimensional crowd batches.
const Performers=(()=>{
 const rigs=[],eyeCam=new T.PerspectiveCamera(45,1,.03,100);
 function build(gltf){
  const stage=new T.Scene(),actor=gltf.scene,mixer=new T.AnimationMixer(actor);
  const clips=Object.fromEntries(gltf.animations.map(c=>[c.name,mixer.clipAction(c).play().setEffectiveWeight(0)]));
  const root=group(stage);root.add(actor);
  stage.add(new T.HemisphereLight(0xffebdd,0xedcbb4,1.84));
  const lamp=new T.DirectionalLight(0xffebd4,1.83);lamp.position.set(4,6,2);stage.add(lamp);
  let body;actor.traverse(n=>{if(n.isSkinnedMesh){body=n;n.frustumCulled=false}});
  function pose(name,time){
    for(const [k,a] of Object.entries(clips)){
      a.setEffectiveWeight(+(k===name));a.time=time%a.getClip().duration
    }
    mixer.update(0);stage.updateMatrixWorld(true);body.skeleton.update()
  }
  pose('parado',0);
  const b=new T.Box3().setFromObject(actor,true),scale=1.76/(b.max.y-b.min.y);
  root.scale.setScalar(scale);root.position.y=-b.min.y*scale;
  return {stage,root,pose,body}
 }
 window.ParallaxRoom={async decode(name,base64){
   const data=Uint8Array.from(atob(base64),s=>s.charCodeAt(0));
   const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
   rigs[name==='gray'?0:1]=build(await new T.GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),''));
   redraw()
 }};
 const local=new V3(),target=new V3(),clear=new T.Color();
 function expose(p,enabled){
   p.actorVisible=false;
   if(!enabled){p.actorTarget?.dispose();p.actorTarget=null;return}
   const f=p.fig,rig=rigs[p.id%2];
   if(!rig||!f?.n.visible)return;
   const {stage,pose,root}=rig,x=f.n.position.x;
   root.position.x=x;root.rotation.y=f.dir*Math.PI*.5;
   if(f.stride<.2)root.rotation.y+=f.dir*(f.action==='browse'?1.48:-.84);
   pose(f.stride>.2?'andar':f.action==='browse'?'apontar':'parado',clock2*(.62+.1*(p.id%3))+p.id*.7);
   if(!rig.bag){
     const bag=rig.bag=group(stage);
     cuboid(bag,0xbc8047,0,-.28,0,.19,.31,.27);
     for(const z of [-.08,.08])cuboid(bag,0x634121,0,-.06,z,.013,.15,.012);
     cuboid(bag,0x634121,0,.01,0,.013,.014,.17);
     rig.hand=root.getObjectByName('Mao_D')
   }
   rig.bag.visible=f.action==='shop';
   if(rig.bag.visible){rig.hand.getWorldPosition(rig.bag.position);rig.bag.rotation.y=root.rotation.y}
   p.g.worldToLocal(local.copy(cam.position));target.set(x,1.1,0);
   eyeCam.position.copy(local);eyeCam.lookAt(target);
   eyeCam.fov=360/Math.PI*Math.atan(1.275/local.distanceTo(target));eyeCam.updateProjectionMatrix();
   if(!p.actorTarget)p.actorTarget=new T.WebGLRenderTarget(256,256,{minFilter:T.LinearFilter});
   const alpha=renderer.getClearAlpha(),prior=renderer.getRenderTarget();renderer.getClearColor(clear);
   renderer.setRenderTarget(p.actorTarget);renderer.setClearColor(0,0);renderer.render(stage,eyeCam);
   renderer.setRenderTarget(prior);renderer.setClearColor(clear,alpha);p.actorVisible=true
 }
 // Collapse nearby bind-pose vertices while retaining UV seams. Each
 // surviving vertex follows its original skeleton through the whole clip.
 function reduced(src){
   const ids=new Map(),leaders=[],a=src.attributes.position,idx=src.index.array,out=[];
   for(let i=0;i<a.count;i++){
     const key=[a.getX(i),a.getY(i),a.getZ(i)].map(v=>Math.round(v*13)).join('/');
     if(!ids.has(key))ids.set(key,i);
     leaders.push(ids.get(key))
   }
   for(let i=0;i<idx.length;i+=3){
     const a=idx[i],b=idx[i+1],c=idx[i+2];
     if(leaders[a]!==leaders[b]&&leaders[a]!==leaders[c]&&leaders[b]!==leaders[c])out.push(a,b,c)
   }
   return {leaders,index:new T.BufferAttribute(new Uint16Array(out),1)}
 }
 // Pose groups share vertex buffers across 400 independent ground transforms.
 function audience(p,t,show){
   if(!show||!rigs[0]||!rigs[1]){if(p.crowd)p.crowd.root.visible=false;return}
   if(!p.crowd){
     const root=group(p.g),batches=[],dummy=new T.Object3D(),tint=new T.Color();
     const shadows=new T.InstancedMesh(sheet,shade,400);root.add(shadows);
     for(let i=0;i<20;i++){
       const rig=rigs[i%2],src=rig.body.geometry;
       const geo=new T.BufferGeometry();geo.setIndex(src.index);geo.setAttribute('uv',src.attributes.uv);
       geo.setAttribute('position',new T.BufferAttribute(new Float32Array(src.attributes.position.count*3),3).setUsage(T.DynamicDrawUsage));
       const n=new T.InstancedMesh(geo,new T.MeshLambertMaterial({map:rig.body.material.map,side:T.DoubleSide}),20);
       n.frustumCulled=false;root.add(n);
       rig.reduced??=reduced(src);
       batches.push({n,rig,clip:['torcer','acenar','comemorar','parado','pular','torcer','parado'][i%7]});
       for(let j=0;j<20;j++){
         const k=(j*20+i)*137%400,col=k%25,row=Math.floor(k/25);
         let x=(col-12)*.73+(rand(k+25)-.5)*.115,z=1.19+row*.585+(rand(k+11)-.5)*.1;
         if(row>=11&&Math.abs(x)>6.05)x+=Math.sign(x)*2.71;
         dummy.position.set(x,0,z);dummy.rotation.set(0,Math.PI+Math.atan2(x*.77,z+4)+.4*(rand(k+9)-.5),0);
         dummy.scale.set(.85+rand(k+6)*.21,.86+rand(k+3)*.24,.94);dummy.updateMatrix();
         n.setMatrixAt(j,dummy.matrix);n.setColorAt(j,tint.setHSL(rand(k+8),.38,.43+rand(k+52)*.43));
         dummy.position.y=.027;dummy.rotation.set(-Math.PI*.5,0,0);dummy.scale.set(.9,.63,1);dummy.updateMatrix();shadows.setMatrixAt(j*20+i,dummy.matrix)
       }
     }
     p.crowd={root,batches,shadows,last:-1}
   }
   const c=p.crowd;c.root.visible=true;
   const count=settings.guests??400,lite=settings.lite??true;
   if(c.count!==count||c.lite!==lite){
     c.last=-1;c.count=c.shadows.count=count;c.lite=lite;
     for(const {n,rig} of c.batches){
       n.count=count/20;
       n.geometry.setIndex(lite?rig.reduced.index:rig.body.geometry.index)
     }
   }
   if(t-c.last<.055&&t>=c.last)return;
   c.last=t;
   for(const [i,{n,rig,clip}] of c.batches.entries()){
     rig.root.position.x=0;rig.root.rotation.y=0;rig.pose(clip,t*(.68+rand(i+53)*.47)+i*.938);
     const pos=n.geometry.attributes.position;
     for(let j=0;j<pos.count;j++){
       rig.body.getVertexPosition(lite?rig.reduced.leaders[j]:j,local).applyMatrix4(rig.body.matrixWorld);
       pos.setXYZ(j,local.x,local.y,local.z)
     }
     pos.needsUpdate=true;n.geometry.computeVertexNormals()
   }
 }
 return {audience,expose,rigs}
})();
