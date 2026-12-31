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
  function pose(name,time,walk=0,distance=0){
    for(const [k,a] of Object.entries(clips)){
      a.setEffectiveWeight((k===name?1-walk:0)+(k==='andar'?walk:0));
      a.time=k==='andar'&&walk>0?(distance/1.38%1)*a.getClip().duration:time%a.getClip().duration
    }
    mixer.update(0);stage.updateMatrixWorld(true);body.skeleton.update()
  }
  pose('parado',0);
  const b=new T.Box3().setFromObject(actor,true),scale=1.76/(b.max.y-b.min.y);
  root.scale.setScalar(scale);root.position.y=-b.min.y*scale;
  return {stage,root,pose,body,source:gltf}
 }
 window.ParallaxRoom={async decode(name,base64){
   const data=Uint8Array.from(atob(base64),s=>s.charCodeAt(0));
   const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
   rigs[name==='gray'?0:1]=build(await new T.GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),''));
   redraw()
 }};
 let requested=false;
 function needActors(){
   if(requested||!document.head)return;
   requested=true;
   for(const k of ['gray','lilac']){
     const script=document.createElement('script');script.src='room/'+k+'.js';
     document.head.append(script)
   }
 }
 const local=new V3(),target=new V3(),clear=new T.Color(),centre=new V3(0,1.25,.8);
 // Towers share 16 azimuths per rig. Bake once with the loaded GLBs so
 // thousands of upper windows need neither skeletons nor per-window buffers.
 let silhouettes;
 function upper(){
   if(silhouettes)return silhouettes.texture;
   if(!rigs[0]||!rigs[1]){needActors();return null}
   const side=128,c=new T.OrthographicCamera(-.95,.95,.95,-.95,.1,10);
   c.position.set(0,.93,4);
   const prior=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
   renderer.getClearColor(clear);
   silhouettes=new T.WebGLRenderTarget(side*8,side*4);
   renderer.setClearColor(0,0);renderer.setRenderTarget(silhouettes);renderer.clear();
   silhouettes.scissorTest=true;
   for(let j=0;j<32;j++){
     const rig=rigs[j>>4],x=(j%8)*side,y=(j>>3)*side;
     silhouettes.viewport.set(x,y,side,side);silhouettes.scissor.copy(silhouettes.viewport);
     renderer.setRenderTarget(silhouettes);
     rig.root.position.x=0;rig.root.rotation.y=-(j%16)*Math.PI/8;
     if(rig.bag)rig.bag.visible=false;
     rig.pose('parado',j<16?.38:1.6);
     renderer.render(rig.stage,c)
   }
   renderer.setRenderTarget(prior);renderer.setClearColor(clear,alpha);
   return silhouettes.texture
 }
 // One color + depth exposure per visible room. All depths are in the
 // room's metre space, shared across the two window orientations.
 let display;
 async function laptop(g,y){
   // The source dimensions describe the closed laptop. Rotate the three
   // lid parts around the rear hinge, keeping the keyboard on the table.
   const parts=await Models.load('laptop'),[w,h,d]=dimensions.laptop;
   const base=group(g,-2.17,y,1.69,.42),lid=group(base,0,.018,-.105);
   base.name='Open laptop';base.scale.setScalar(.36/w);
   lid.rotation.x=-1.88;
   if(!display)display=new T.MeshBasicMaterial({map:drawTexture(320,200,c=>{
     c.fillStyle='#173249';c.fillRect(0,0,320,200);
     c.fillStyle='#3c839b';c.fillRect(0,0,320,25);
     c.fillStyle='#d6e3eb';c.fillRect(18,9,72,6);
     for(let i=0;i<8;i++){
       c.fillStyle=i%2?'#57afa7':'#e8b478';
       const height=[55,67,77,53,64,92,75,108][i];
       c.fillRect(24+i*21,161-height,13,height)
     }
     for(let i=0;i<6;i++){c.fillStyle='#83a5b8';c.fillRect(213,55+i*18,81-i*5,6)}
   })});
   for(const [i,{geo,mat}] of parts.entries()){
     const top=i===5||i===6||i===8;
     if(i===8)continue;
     mesh(top?lid:base,geo,mat,0,top?-.018:0,top?.105:0,w,h,d)
   }
   const screen=panel(lid,display,0,-.0006,.104,.288,.177);
   screen.rotation.x=Math.PI/2
 }
 function furnish(p,style){
   const key=style.laptop;
   if(!p.props)p.props=new Map();
   if(!p.props.has(key)){
     const g=new T.Group();p.props.set(key,g);
     const items=p.items.filter(o=>o.x<0&&o.z>0&&o.y<2.6&&o.k!=='laptop');
     const jobs=[];
     if(key==='none'){
       for(const o of items)jobs.push(Models.add(g,o,p.id))
     }else{
       const desk=key==='desk',height=desk?.78:.72;
       const kind=desk?'desk':'table';
       const [w,h,d]=dimensions[kind];
       const scale=Math.min(height/h,1.93/w,1.3/d);
       jobs.push(Models.place(g,kind,-2.17,0,1.69,scale*h));
       jobs.push(laptop(g,scale*h))
     }
     Promise.all(jobs).then(()=>{g.ready=true;redraw()}).catch(console.warn)
   }
   return p.props.get(key)
 }
 function expose(p,enabled){
   p.actorVisible=p.propsVisible=false;
   if(!enabled){p.actorTarget?.dispose();p.actorTarget=null;return}
   const f=p.fig,rig=rigs[p.id%2],mode=Fields.guests(p),layers=settings.layers??6;
   const moving=mode==='moving',show=(moving||mode==='idle')&&f?.n.visible&&layers>=3;
   const furniture=settings.models!==false&&layers>=4;
   if(!show&&!furniture){p.actorTarget?.dispose();p.actorTarget=null;return}
   if(!rig){needActors();return}
   const props=furniture?furnish(p,Fields.furnishing(p)):null;
   if(!show&&!props?.ready)return;
   const {stage,pose,root}=rig,x=moving?f.n.position.x:.38+(p.id%3)*.51;
   root.visible=!!show;
   root.position.x=x;root.rotation.y=moving?f.yaw:.64;
   if(show)pose(moving&&f.action==='browse'?'apontar':'parado',clock2+p.id*.7,moving?f.stride:0,f.distance);
   if(!rig.bag){
     const bag=rig.bag=group(stage);
     cuboid(bag,0xbc8047,0,-.28,0,.19,.31,.27);
     for(const z of [-.08,.08])cuboid(bag,0x634121,0,-.06,z,.013,.15,.012);
     cuboid(bag,0x634121,0,.01,0,.013,.014,.17);
     rig.hand=root.getObjectByName('Mao_D')
   }
   rig.bag.visible=!!show&&moving&&f.action==='shop';
   if(rig.bag.visible){rig.hand.getWorldPosition(rig.bag.position);rig.bag.rotation.y=root.rotation.y}
   if(props?.ready)stage.add(props);
   p.g.worldToLocal(local.copy(cam.position));
   eyeCam.position.copy(local);eyeCam.lookAt(centre);
   const d=local.distanceTo(centre);
   eyeCam.fov=360/Math.PI*Math.asin(Math.min(.985,3.92/d));
   eyeCam.near=Math.max(.025,d-4.3);eyeCam.far=d+4.3;
   eyeCam.aspect=1;
   if(d<5.7){
     eyeCam.quaternion.copy(p.g.quaternion).invert().multiply(cam.quaternion);
     eyeCam.fov=cam.fov;eyeCam.aspect=cam.aspect;eyeCam.near=.04;eyeCam.far=14
   }
   eyeCam.updateProjectionMatrix();eyeCam.updateMatrixWorld();
   p.captureMatrix??=new T.Matrix4();
   p.captureMatrix.multiplyMatrices(eyeCam.projectionMatrix,eyeCam.matrixWorldInverse);
   p.clipRange??=new T.Vector2();p.clipRange.set(eyeCam.near,eyeCam.far);
   const size=d<14?768:d<27?384:192;
   if(!p.actorTarget){
     p.actorTarget=new T.WebGLRenderTarget(size,size,{minFilter:T.LinearFilter,depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)})
   }else p.actorTarget.setSize(size,size);
   const alpha=renderer.getClearAlpha(),prior=renderer.getRenderTarget();renderer.getClearColor(clear);
   renderer.setRenderTarget(p.actorTarget);renderer.setClearColor(0,0);renderer.render(stage,eyeCam);
   renderer.setRenderTarget(prior);renderer.setClearColor(clear,alpha);
   if(props?.ready)stage.remove(props);
   root.visible=true;p.propsVisible=!!props?.ready;p.actorVisible=!!show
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
   if(p.sliced)p.sliced.root.visible=false;
   if(p.crowd)p.crowd.root.visible=false;
   if(show&&settings.crowdMode==='slices'){Crowd.show(p,t,settings.guests??400);return}
   if(!show)return;
   if(!rigs[0]||!rigs[1]){needActors();return}
   if(!p.crowd){
     const root=group(p.g),batches=[];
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
         Crowd.place(n,j,shadows,j*20+i)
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
   if(t-c.last<.032&&t>=c.last)return;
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
 function bicycle(body){
   const frame=group(body,0,-.42,0),wheels=[],pedals=[];
   function tube(a,b,width=.035,color=0x9c4226){
     const d=b.clone().sub(a),n=mesh(frame,disc,color,...a.clone().lerp(b,.5).toArray(),width,d.length(),width);
     n.quaternion.setFromUnitVectors(new V3(0,1,0),d.normalize())
   }
   const rear=new V3(0,.33,-.34),front=new V3(0,.33,.73),seat=new V3(0,.85,0),head=new V3(0,.87,.59),hub=new V3(0,.32,.16);
   for(const centre of [rear,front]){
     const wheel=group(frame,...centre.toArray());wheels.push(wheel);
     mesh(wheel,new T.TorusGeometry(.307,.023,7,32),0x171513,0,0,0,1,1,1,Math.PI/2);
     const v=[];
     for(let i=0;i<18;i++)v.push(0,0,0,0,.303*Math.sin(i*Math.PI/9),.303*Math.cos(i*Math.PI/9));
     const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
     wheel.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:0x77747a})))
   }
   for(const [a,b] of [[rear,seat],[rear,hub],[seat,hub],[seat,head],[hub,head],[head,front]])tube(a,b);
   tube(head,new V3(0,1.14,.37),.029,0x25252a);
   tube(new V3(-.29,1.14,.37),new V3(.29,1.14,.37),.03,0x231d18);
   cuboid(frame,0x241c1a,0,.85,0,.16,.05,.25);
   for(let i=0;i<2;i++)pedals.push(cuboid(frame,0x282523,0,0,0,.105,.034,.098));
   return {frame,wheels,pedals}
 }
 function pedal(lead,t){
   const {model,bike,body}=lead;
   // Two-link leg solve in the bicycle's sagittal plane.
   for(const wheel of bike.wheels)wheel.rotation.x=t*10.4;
   for(const [i,s] of ['D','E'].entries()){
     const point=k=>body.worldToLocal(model.getObjectByName(k+'_'+s).getWorldPosition(new V3()));
     const hip=point('Coxa'),knee=point('Canela'),ankle=point('Pe'),sign=i?1:-1;
     const z=.16+sign*.135*Math.sin(t*6.1),y=.32+sign*.135*Math.cos(t*6.1);
     bike.pedals[i].position.set(sign*.11,y,z);
     const foot=new V3(hip.x,y-.42+.1,z-.058),d=foot.clone().sub(hip);
     const a=hip.distanceTo(knee),b=knee.distanceTo(ankle),l=Math.min(a+b-.001,d.length());
     const along=(a*a+l*l-b*b)/(2*l);
     const mid=hip.clone().addScaledVector(d.normalize(),along).addScaledVector(new V3(0,d.z,-d.y),Math.sqrt(Math.max(0,a*a-along*along)));
     function aim(name,child,target){
       const bone=model.getObjectByName(name+'_'+s),base=point(name);
       const q=new T.Quaternion().setFromUnitVectors(point(child).sub(base).normalize(),target.clone().sub(base).normalize());
       const parent=body.getWorldQuaternion(new T.Quaternion()).invert().multiply(bone.parent.getWorldQuaternion(new T.Quaternion()));
       bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent))
     }
     aim('Coxa','Canela',mid);aim('Canela','Pe',foot)
   }
 }
 // Nearby outdoor leads have independent skeletons. Geometry, albedo and
 // clips are shared. Bind bones by identity so one pose never affects another.
 function outdoor(p,f,t){
   if(p.lead)p.lead.root.visible=false;
   if(!f?.n.visible||['cab','drive','crowd'].includes(f.action))return;
   const rig=rigs[p.id%2];
   if(!rig){needActors();f.n.visible=false;return}
   if(!p.lead){
     const {scene,animations}=rig.source,model=scene.clone(),map=new Map();
     function pair(a,b){map.set(a,b);a.children.forEach((c,i)=>pair(c,b.children[i]))}
     pair(scene,model);
     for(const [src,dst] of map)if(src.isSkinnedMesh){
       const skel=src.skeleton.clone();skel.bones=src.skeleton.bones.map(b=>map.get(b));
       dst.bind(skel,src.bindMatrix);dst.frustumCulled=false;
       dst.material=src.material.clone();dst.material.transparent=true;
       dst.material.color.setHSL(rand(p.id+92),.27,.83)
     }
     const root=group(p.g),body=group(root),mix=new T.AnimationMixer(model);
     model.scale.multiplyScalar(rig.root.scale.x);model.position.y+=rig.root.position.y;body.add(model);
     shadow(root,0,0,1.03,.7,.022);
     const bag=group(body),phone=group(body),cup=group(body),board=group(body),ball=group(body),guitar=group(body);
     cuboid(bag,0xb27b49,0,-.24,0,.25,.32,.17);
     for(const x of [-.08,.08])cuboid(bag,0x81532a,x,-.05,0,.014,.14,.012);
     cuboid(phone,0x161c23,0,.047,0,.084,.155,.023);
     mesh(cup,disc,0xecdcc9,0,.026,0,.084,.138,.084);
     mesh(cup,disc,0x332421,0,.099,0,.092,.013,.092);
     cuboid(board,0x9c5b38,0,-.026,0,.23,.046,.79);
     for(const x of [-.09,.09])for(const z of [-.28,.28]){
       const wheel=mesh(board,disc,0x443d31,x,-.074,z,.081,.051,.081);wheel.rotation.z=1.57
     }
     const sphere=new T.SphereGeometry(1,16,10);
     mesh(ball,sphere,0xcc5925,0,0,0,.12,.12,.12);
     guitar.position.set(0,.93,.26);guitar.rotation.z=.36;
     mesh(guitar,sphere,0xb95d21,-.15,0,0,.218,.208,.081);
     mesh(guitar,sphere,0x984215,.046,0,0,.155,.149,.077);
     cuboid(guitar,0x432618,.42,0,0,.77,.066,.069);
     mesh(guitar,sphere,0x321d19,-.065,0,.074,.062,.062,.012);
     p.lead={root,body,mix,model,bag,phone,cup,ball,board,guitar,hand:model.getObjectByName('Mao_D'),
       actions:Object.fromEntries(animations.map(clip=>[clip.name,mix.clipAction(clip)]))}
   }
   const {root,body,model,mix,actions,hand,bag,phone,cup,ball,board,guitar}=p.lead;
   const a=f.action,skate=a==='skate',cycle=a==='cycle',stage=a==='guitar',shoot=a==='hoop';
   root.visible=true;f.n.visible=false;
   root.position.set(f.n.position.x,stage?.52:0,f.n.position.z);
   body.position.y=cycle?.42:skate?.115:0;
   body.rotation.y=stage?0:shoot?Math.PI:f.yaw-(skate?1.23:0);
   const idle=actions[cycle?'sentar':shoot?'pular':a==='photo'?'apontar':'parado'];
   const move=actions[a==='run'?'correr':'andar'],weight=cycle||stage||shoot||skate?0:f.stride;
   for(const clip of Object.values(actions)){
     const w=clip===idle?1-weight:clip===move?weight:0;
     if(w&&!clip.isRunning())clip.play();
     clip.setEffectiveWeight(w);
     clip.time=clip===move?(f.distance/(a==='run'?2.35:1.38)%1)*clip.getClip().duration:t%clip.getClip().duration
   }
   mix.update(0);
   if(cycle){p.lead.bike??=bicycle(body);pedal(p.lead,f.distance/3.38)}
   if(p.lead.bike)p.lead.bike.frame.visible=cycle;
   model.traverse(n=>{if(n.isSkinnedMesh)n.material.opacity=f.n.material.opacity});
   for(const [item,type] of [[bag,'market'],[phone,'photo'],[cup,'drink']]){
     item.visible=a===type;
     if(item.visible)body.worldToLocal(hand.getWorldPosition(item.position))
   }
   board.visible=skate;board.rotation.y=1.23;
   guitar.visible=stage;ball.visible=shoot;
   if(shoot)ball.position.set(.39,.14+.91*Math.abs(Math.sin(t*4)),.27)
 }
 return {audience,expose,rigs,outdoor,upper}
})();
