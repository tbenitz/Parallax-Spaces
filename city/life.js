'use strict';
loadArt('cars','cars');
const Life=(()=>{
let timber,tileMat,glassMaterial;
function loadFixtureMaterials(){
 timber=new T.MeshLambertMaterial({map:picture('city/wood.jpg'),color:0xa76a43});
 tileMat=new T.MeshLambertMaterial({map:picture('city/slate_floor_02.jpg'),color:0x938a83});
 glassMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
 uniforms:{street:{value:picture('art/59.webp',false)}},
 vertexShader:`varying vec3 loc,n;void main(){
   loc=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);
   gl_Position=projectionMatrix*viewMatrix*vec4(loc,1.);}`,
 fragmentShader:`varying vec3 loc,n;uniform sampler2D street;
 void main(){
  vec3 d=normalize(loc-cameraPosition),r=reflect(d,n);
  vec3 c=texture2D(street,vec2(atan(r.x,r.z)*.68,.71-r.y*.88)).rgb;
  float a=.075+.29*pow(1.-abs(dot(d,n)),3.);
  gl_FragColor=vec4(c*.88+vec3(.075,.103,.14),a);
 }`});
}
const hues=[0x123832,0x4d2626,0x213143,0x5b3c2c,0x281c2a,0x393328,0x1a212c];
function title(p){
 const t=drawTexture(1024,100,(g,w,h)=>{
   g.fillStyle='#'+hues[p.id%7].toString(16).padStart(6,'0');g.fillRect(0,0,w,h);
   g.fillStyle='#e3b978';g.fillRect(8,6,1008,2);g.fillRect(8,h-8,1008,2);
   g.textAlign='center';g.textBaseline='middle';g.shadowBlur=9;g.shadowColor='#ffae5199';g.fillStyle='#ffe6b6';
   g.font=(p.id%3===2?'bold 56px sans-serif':'bold 60px Georgia');
   g.fillText(p.s.name.toUpperCase().split('').join(String.fromCharCode(8202)),w/2,h/2+4,931)
 });
 return new T.MeshBasicMaterial({map:t})
}
// Alternate modes use a low-resolution panel pair until both
// close-up textures arrive. Avoid keeping all 100 full-size textures resident.
let interiors;
function updateWalls(p,close){
  if(close&&!p.wallPair){
    const pair=p.wallPair={ready:0,maps:[]};
    for(const folder of ['art/','art/side/']){
      const tex=loader2.load(folder+p.id+'.webp',()=>{
        if(p.wallPair===pair){pair.ready++;redraw()}
      });
      tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;pair.maps.push(tex)
    }
  }
  if(!close&&p.wallPair){
    p.wallPair.maps.forEach(tex=>tex.dispose());p.wallPair=null
  }
  const detailed=p.wallPair?.ready===2;
  if(!p.rear)return;
  if(detailed!==p.detailed){
    p.detailed=detailed;
    p.rear.material.map=detailed?p.wallPair.maps[0]:interiors;
    p.side.material.map=detailed?p.wallPair.maps[1]:interiors;
    p.rear.geometry=RoomPanels.surface(false,detailed?p.s.floor:1,detailed?-1:p.id);
    p.side.geometry=RoomPanels.surface(true,1,detailed?-1:p.id);
  }
  p.rear.material.color.setHex(settings.lights?0xfff7ef:0x465073);
  p.side.material.color.setHex(settings.lights?0xede4d9:0x3e4768)
}
const roomFixtures=group(world);
function shell(p){
 p.layers=group(p.g);
 const exterior=group(staticGroup,p.x,.14,p.z,p.a),b=architecture.trim;
 const sign=title(p);p.sign=sign;
 for(const side of [false,true]){
  let a=side?Math.PI/2:0,w=side?5.6:8;
  const f=group(exterior,side?4:0,0,side?0:2.8,a);
  for(let x of [-w/2,w/2])cuboid(f,b,x,2,.02,.15,4,.18);
  for(let x of [-w*.279,w*.279]){
    cuboid(f,0x251c23,x,2,.03,.049,4,.12);
    cuboid(f,0xb49262,x-.012,2,.093,.012,4,.008)
  }
  cuboid(f,0x201921,0,.12,.03,w,.24,.24);
  cuboid(f,0xb08b62,0,.24,.03,w,.035,.27);
  cuboid(f,b,0,3.91,.03,w,.16,.16);
  panel(f,sign,0,4.32,.187,w*.986,.676);

  cuboid(f,hues[p.id%7],0,3.87,.22,w,.12,.55);
  cuboid(f,0xf6c989,0,3.805,.25,w,.017,.24);
 }
}
function fixtures(p){
 for(const side of [false,true]){
   const gl=panel(p.layers,glassMaterial,side?4.023:0,2,side?0:2.824,side?5.6:8,3.8,side?Math.PI/2:0);
   gl.renderOrder=5
 }
 const g=group(roomFixtures,p.x,.14,p.z,p.a);
 cuboid(g,architecture.brick,-4.051,2,0,.1,4,5.6);
 cuboid(g,architecture.brick,0,2,-2.852,8,4,.1);
 cuboid(g,p.id%3===1?tileMat:timber,0,-.013,0,8,.034,5.6);
 cuboid(g,0x35282b,0,4,0,8,.09,5.6);
 const trim=p.id%3===0?0x372721:p.id%3===1?0x564137:0x2e3032;
 for(const y of [.065,3.84]){
   cuboid(g,trim,-3.966,y,0,.068,.113,5.57);
   cuboid(g,trim,0,y,-2.757,8,.113,.076)
 }
 cuboid(g,trim,-3.971,1.96,-2.766,.068,3.9,.073);
 for(let i of [-2,-1,0,1,2]){
   cuboid(g,0x684432,0,3.887,i*1.2,8,.128,.114);
   for(let x of [-2.8,2.8])cuboid(g,0xffddab,x,3.811,i*1.2,.29,.021,.128)
 }
 const mat=new T.MeshBasicMaterial({map:interiors,vertexColors:true});
 p.rear=panel(p.layers,mat,0,2,-2.785,8,4);
 p.side=panel(p.layers,mat.clone(),-3.985,2,0,5.6,4,Math.PI/2);
 updateWalls(p,false);
}
const posters={};
function parkPoster(id){
 return posters[id]??=new T.MeshBasicMaterial({map:picture('art/'+id+'.webp'),color:0xe8cba6})
}
function park(p){
 const g=group(staticGroup,p.x,.14,p.z),b=architecture.trim;
 p.sign=title(p);
 for(let z of [7.9,-7.9]){
  let f=group(g,z>0?-7.58:7.58,0,z,z>0?0:Math.PI);
  cuboid(f,b,0,1.15,0,2.81,2.28,.14);
  for(let a of [0,Math.PI]){
    const side=a===0?1:-1;
    panel(f,p.sign,0,2.044,.08*side,2.73,.37,a);panel(f,parkPoster(p.id),0,.97,.082*side,2.62,1.68,a);
  }
  shadow(f,0,0,4,1.41)
 }
}
for(const p of places){
 if(p.out)park(p);else shell(p);
 p.panes=(p.out?[2]:[0,1]).map(k=>{const pane=Fields.make(k);pane.visible=false;p.g.add(pane);return pane});
 p.live=group(p.g);p.live.visible=false;
 if(p.out)shadows(p)
}
function shadows(p){
 p.shadows=group(p.out?staticGroup:roomFixtures,p.x,.14,p.z,p.a);
 for(const o of p.items){
  if(o.y>.1||o.h<.07)continue;
  const s=shadow(p.shadows,o.x,o.z,Math.max(.34,o.w*1.53),Math.max(.36,o.d*1.54),.024);
  s.rotation.order='YXZ';s.rotation.y=o.a
 }
}
let built=false;
function requestSet(p){
 if(!p.loading)p.loading=Promise.all(p.items.map(o=>Models.add(p.live,o,p.id))).then(()=>{
   consolidate(p.live);p.ready=true;redraw()
 }).catch(err=>console.warn('Using captured views',err))
}
function layer(p,k,w,h,width,height,y,z){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide,alphaTest:.01});
 const photoOnly=!p.out&&settings.detail==='quad';
 const piece=photoOnly?new T.Object3D():panel(p.layers||p.g,mat,0,y,z,width,height);
 if(photoOnly)piece.material=mat;
 piece.renderOrder=k==='fig'?3:2;
 return {tex,c,n:piece,g:c.getContext('2d')}
}
function freeLayer(l){
 if(!l)return;
 l.tex.dispose();l.n.material.dispose();l.n.removeFromParent()
}
 // A dry shrub rolls around a transverse axis. Secondary forks are fixed
 // to their stems and the entire plant shares a single line buffer.
 function tumble(p,t,active){
   if(p.brush)p.brush.root.visible=active;
   if(!active)return;
   if(!p.brush){
     const root=group(p.g),vertices=[],colors=[];
     let seed=p.id;
     const next=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
     const jitter=()=>new V3(next()-.5,next()-.5,next()-.5);
     function fork(start,dir,len,n){
       const tip=start.clone().addScaledVector(dir,len);
       const c=new T.Color().setHSL(.092+next()*.036,.37,.28+next()*.28);
       vertices.push(...start.toArray(),...tip.toArray());colors.push(...c.toArray(),...c.toArray());
       if(n)for(let j=0;j<2;j++)fork(tip,dir.clone().addScaledVector(jitter(),1.49).normalize(),len*(.53+next()*.32),n-1)
     }
     for(let i=0;i<54;i++)fork(jitter().multiplyScalar(.092),jitter().normalize(),.115+next()*.055,4);
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
     const stems=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true}));root.add(stems);
     const contact=shadow(root,0,0,.95,.6,.019);p.brush={root,stems,contact}
   }
   const {root,stems,contact}=p.brush;
   const q=frac(t/8),travel=16*q-.32*Math.sin(12.566*q),bounce=frac(travel/1.69);
   const h=.49*bounce*(1-bounce)*(.68+.32*Math.sin(4*t));
   root.position.set(travel-8,0,3.45+.17*Math.sin(2.4*t));
   stems.position.y=.378+h;stems.rotation.set(.18*Math.sin(t*3),t*.37,-travel/.38);
   contact.scale.set(.95+h,.61+h,1)
 }
function route(t,length,action,stationary,rapid,vehicle){
  if(stationary)return {x:0,z:0,dir:1,stride:0,progress:.5,yaw:0,distance:0};
  if(vehicle){
    const progress=frac(t/5);
    return {x:length*(progress-.5),z:0,dir:1,stride:1,progress,yaw:Math.PI/2,distance:t*4}
  }
  const cycle=action==='cycle',speed=rapid?3.38:1.23;
  const wait=['photo','drink','read','sip','browse','text','call'].includes(action)?3.4:0;
  const ramp=rapid?.38:.52,turn=cycle?1.42:rapid?.78:1.25;
  const segment=wait?length*.5:length,half=segment/speed+ramp,travel=wait?2*half+wait:half,leg=travel+turn;
  const index=Math.floor(t/leg),u=t-index*leg,dir=index%2?-1:1;
  const second=wait&&u>half+wait,v=second?Math.min(half,u-half-wait):Math.min(half,u);
  // Integrate a trapezoidal speed curve. Feet stop at both ends of each segment.
  const edge=Math.min(v,half-v);
  const d=speed*(edge<ramp?edge*edge/(2*ramp):edge-ramp/2);
  const travelled=(second?length*.5:0)+(v>half*.5?segment-d:d);
  const phase=smooth((u-travel)/turn),angle=Math.PI*phase;
  const stride=clamp(edge/ramp);
  const glance=wait?smooth((u-half+.4)/.9)*smooth((half+wait+.4-u)/.9):0;
  return {x:dir*(travelled-length*.5+(cycle?.57*Math.sin(angle):0)),
    z:cycle?-dir*.57*Math.cos(angle):0,dir,stride,progress:travelled/length,
    yaw:dir*Math.PI*.5-(cycle?angle:dir*angle)+dir*glance*(action==='browse'?1.21:-.69),
    distance:index*length+travelled+(cycle?.57*(index*Math.PI+angle):0)}
}
function animate(p,t,focused){
 const s=p.s,id=p.id,act=focused?settings.act:p.activity||'mix',out=p.out;
 const lights=settings.lights,people=settings.people;
 let lane=out?2.5:0;
 let stamp=t+id*9.76;t+=2.71+frac(id*.37)*3;
 const dt=focused?1/27:1/13;
 let key=act+lights+people;
 const concert=id===52&&(act==='mix'||act==='crowd');
 if(id===52)Performers.audience(p,t,people&&concert);
 if(!dirty&&settings.playing&&p.key===key&&t-p.last<dt)return;
 p.key=key;p.last=t;
 const old=ctx;
 if(!p.fx)p.fx=layer(p,'fx',640,422,out?14:8,out?8:4,out?4:2,out?-.1:-2.76);
 let l=p.fx;ctx=l.g;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,640,422);
 const effects=s.effects.includes(act)?[act]:s.effects;
 l.n.visible=lights&&act!=='still';l.n.material.opacity=1;
 if(out&&s.effects.includes('tumble'))tumble(p,stamp,act!=='still'&&effects.includes('tumble'));
 if(l.n.visible){
  const pic=p.wallPair?.ready===2&&p.wallPair.maps[0].image,was=assets.bg;
  if(pic)assets.bg=pic;
  ctx.setTransform(.64,0,0,422/(660*(out||settings.detail==='quad'?1:s.floor)),0,0);
  for(const e of effects){
    if(e==='tumble'||e==='spin'&&!pic)continue;
    if(!out&&settings.detail==='quad'&&(e==='fan'||e==='tv'))continue;
    ctx.save();
    if(e==='fountain')ctx.translate(-55,142);
    if(e==='smoke')ctx.translate(63,180);
    if(e==='sparks')ctx.translate(-28,61);
    if(e==='water')ctx.translate(0,223);
    if(e==='beacon')ctx.translate(0,-23);
    (out?outdoors:indoors)(e,stamp,id);
    ctx.restore()
  }
  assets.bg=was;l.tex.needsUpdate=true
 }
 if(!p.fig)p.fig=layer(p,'fig',!out&&settings.detail==='quad'?1:512,!out&&settings.detail==='quad'?1:320,4,2.5,1.23,lane);
 const f=p.fig;ctx=f.g;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,512,320);
 // A location keeps its cast and action. Only the route clock repeats.
 const action=concert?'guitar':s.actions.includes(act)?act:s.actions[id%s.actions.length];
 const vehicle=action==='cab'||action==='drive';
 if(p.lead)p.lead.root.visible=false;
 f.n.visible=act!=='still'&&(people||vehicle);
 if(f.n.visible){
  const stationary=['guitar','sweep','hoop','crowd'].includes(action);
  const rapid=['cycle','run','skate','drive','cab'].includes(action);
  const length=out?(vehicle?20:10.5):4.94;
  const path=route(t+id*.71,length,action,stationary,rapid,vehicle);
  const {dir,stride,x,progress}=path;
  f.yaw=path.yaw;f.distance=path.distance;
  if(action==='cycle')lane+=path.z;
  const heading=cam.position.clone().sub(transformPoint(p,x,.14,action==='guitar'?-.45:lane)),yaw=Math.atan2(heading.x,heading.z)-p.a;
  f.dir=dir;f.stride=stationary?0:stride;f.action=action;
  f.n.material.opacity=1;
  f.n.position.set(x,action==='guitar'?1.75:1.238,action==='guitar'?-.45:lane);
  
  // Keep broad props on their reserved path when the camera moves to the side.
  f.n.rotation.y=vehicle||action==='crowd'?0:rapid||action==='dog'?Math.asin(clamp(sin(yaw),-.41,.41))+(cos(yaw)<0?Math.PI:0):yaw;
  f.n.scale.set(4,2.5,1);
  const scale=1.28;
  if(!out&&settings.detail==='quad'){ctx=old;return}
  if(out)Performers.outdoor(p,f,stamp);
  if(!f.n.visible&&action==='dog'){
    f.n.visible=true;
    const direction=dir*(cos(yaw)<0?-1:1);
    ctx.setTransform(1.24*direction,0,0,1.24,256,316);
    if(assets.items?.naturalWidth)retriever(path.distance*100,[12,-86]);else dog(stamp*4,[12,-86]);
    f.tex.needsUpdate=true;ctx=old;return
  }
  if(!f.n.visible){ctx=old;return}
  if(vehicle){
   f.n.scale.set(6.4,2.5,1);ctx.setTransform(.72,0,0,1.13,0,0);
   car(stamp,action==='cab'?0:1,355,274,622)
  }else if(action==='crowd'){
   f.n.scale.x=9;ctx.setTransform(.512,0,0,.55,0,-70);fans(stamp)
  }else{
   ctx.setTransform(scale,0,0,scale,256,316);
   const direction=dir*(cos(yaw)<0?-1:1);
   performer(action,stamp,action==='dog'?-direction*40:0,0,174,concert?4:(id*3)%8,direction,path.distance*100,stationary?0:stride)
  }
  f.tex.needsUpdate=true
 }
 ctx=old
}
function update(){
 const quad=settings.detail==='quad';roomFixtures.visible=!quad;
 if(!quad&&!built){
   loadFixtureMaterials();
   interiors=picture('art/interiors.webp');
   for(const p of places)if(!p.out){fixtures(p);shadows(p)}
   consolidate(roomFixtures);built=true
 }
 const sorted=places.slice();
 const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 for(let p of sorted)p.distance=Math.hypot(cam.position.x-p.x,cam.position.z-p.z,cam.position.y-2);
 sorted.sort((a,b)=>a.distance-b.distance);
 let hi=0,interest=0;
 for(const p of sorted){
   const d=p.distance;
   if(!p.sphere)p.sphere=new T.Sphere(new V3(p.x,p.out?4:2,p.z),p.out?11:5.6);
   p.g.visible=frustum.intersectsSphere(p.sphere);
   if(!p.out&&(!quad||p.wallPair))updateWalls(p,!quad&&(d<21||p.wallPair&&d<29));
   const windowOnly=quad&&!p.out;
   if(p.layers&&p.layers.visible===windowOnly){
      p.layers.visible=!windowOnly;
      freeLayer(p.fig);freeLayer(p.fx);p.fig=p.fx=p.key=null
   }
   if(windowOnly&&p.g.visible){
     const dx=cam.position.x-p.x,dz=cam.position.z-p.z;
     if(dx*cos(p.a)-dz*sin(p.a)<4&&dx*sin(p.a)+dz*cos(p.a)<2.8)p.g.visible=false
   }

   if(!p.g.visible)continue;
   const near=d<(p.out?26:14),want=(settings.detail==='mesh'||(settings.detail==='auto'||quad&&p.out)&&near)&&d<43&&hi++<4;
   const focused=p.id===focusId;
   if(want)requestSet(p);
   const use=want&&p.ready;
   p.live.visible=!!use;
   const tex=!windowOnly&&d<(p.out?70:53)&&!use&&interest++<5?Fields.fetchField(p.id,tick):null;
   p.sign.color.setHex(settings.lights?0xffffff:0x666679);
   if(!windowOnly&&d<52)animate(p,clock2,focused);
   else if(p.fig){if(p.lead)p.lead.root.visible=false;if(p.brush)p.brush.root.visible=false;if(p.crowd)p.crowd.root.visible=false;if(p.sliced)p.sliced.root.visible=false;freeLayer(p.fig);freeLayer(p.fx);p.fig=p.fx=p.key=null}

   for(const [opening,pane] of p.panes.entries()){
    pane.visible=windowOnly||!!tex;
    if(windowOnly){
      Fields.windowPane(pane,p)
    }else{
      if(pane.capture)pane.material=pane.capture;
      if(tex)Fields.set(pane,tex,cam,settings.lights?1:.45,settings.detail==='depth')
    }
   }
   p.display=p.sliced?.root.visible?p.sliced.bodies.count+' sliced spectators':p.crowd?.root.visible?p.crowd.count+' mesh spectators':windowOnly?'Photo stack · '+(p.panes[0].material.uniforms.region.value.z===1?'close':'district')+' · 2 triangles/window':use?'3D':tex?(settings.detail==='depth'?'Depth':'RGB-D'):'…'
 }
 Fields.trim(tick)
}
return {update,route}
})();
