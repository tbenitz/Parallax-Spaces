'use strict';
const StreetLife=(()=>{
 const cars=[],scenery=group(world),lamps=[],trees=[];
 const patch=new T.MeshBasicMaterial({map:soft,color:0xffaf6a,opacity:.34,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 const hints=picture('city/far.webp?v=4');
 for(let p of places)if(p.out){
   let mat=new T.MeshBasicMaterial({map:hints,alphaTest:.39});
   p.far=panel(p.g,mat,0,4,0,22,15.714);
   p.far.geometry=sheet.clone()
 }
 const amber=new T.SpriteMaterial({map:soft,color:0xffab58,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.58});
 const foliage=[];
 for(let b of cityBlocks){
  for(let i of [0,1,2,3]){
   const a=i*Math.PI/2,g=group(staticGroup,b.x,.14,b.z,a);
   const x=(i%2?1:-1)*10;
   cuboid(g,0x22232c,x,2.54,13.81,.108,5.08,.108);
   cuboid(g,0x27252e,x,.31,13.81,.266,.61,.266);
   cuboid(g,0x322e31,x,5.02,14.57,.09,.11,1.7);
   cuboid(g,0xffd59c,x,4.97,15.32,.39,.1,.78);
   const q=transformPoint({...b,a},x,5,15.32);
   let dot=new T.Sprite(amber);dot.position.copy(q);dot.scale.set(2.5,2.3,1);world.add(dot);lamps.push(dot);
   const w=panel(g,patch,x,.018,13.81,5,7);
   w.rotation.x=-Math.PI/2;
   if(i%2===1||!b.built){
    let pos=transformPoint({...b,a},-x*.88,.14,12.56);
    shadow(g,-x*.88,12.56,5,4);
    let tree=group(scenery,pos.x,.14,pos.z);trees.push(tree);foliage.push(Models.place(tree,'fir',0,0,0,4.5+3.4*rand(i+b.h),b.h+i))
   }
  }
 }
 Promise.all(foliage).then(redraw).catch(console.warn);
 consolidate(staticGroup);
 const vehicleTypes=['cab','suv','truck','red'],heights=[1.55,1.81,1.87,1.19];
 for(let i=0;i<34;i++){
  const m=group(world);m.visible=false;
  const k=i%4;
  Models.place(m,vehicleTypes[k],0,0,0,heights[k]).catch(console.warn);
  let d=dimensions[vehicleTypes[k]],z=heights[k]*d[2]/d[1]*.495;
  for(let l of [-.77,.77]){
   sprite(m,l,.58,z,.93,.51,0xffe3a1,.86);
   sprite(m,l,.61,-z,1.06,.42,0xff2206,.9)
  }
  shadow(m,0,0,3.26,6,.008);
  cars.push({m,dir:i%2===1?1:-1,axis:i<18?0:1,line:i<18?-100+40*((i>>1)%6):-140+40*(((i-18)>>1)%8),start:rand(i+105)*480})
 }
 // Signal phases alternate every 9 seconds. Cars wait before the junction.
 function cycle(t,axis){
   const q=t%18;
   return Math.floor(t/18)*2+clamp((q-axis*9)/4.5)+clamp((q-axis*9-4.5)/4.5)
 }
 function update(){
  for(let t of trees){let d=t.position.distanceToSquared(cam.position);t.visible=d<2900&&d>3.6}
  for(let dot of lamps)dot.visible=dot.position.distanceToSquared(cam.position)<4900;
  for(let p of places)if(p.out){
   const f=p.far;f.visible=!(p.live.visible||p.panes[0].visible);
   if(f.visible){
    f.rotation.y=Math.atan2(cam.position.x-p.x,cam.position.z-p.z);
    f.rotation.order='YXZ';f.rotation.x=-.085;
    const a=Math.atan2(cam.position.x-p.x,cam.position.z-p.z),idx=(Math.round(a*4/Math.PI)+8)%8;
    if(idx!==p.col){
     const uv=f.geometry.attributes.uv;
     for(let i=0;i<4;i++)uv.setXY(i,(idx+i%2)/8,1-(p.id-50+(i>>1))/20);
     uv.needsUpdate=true;p.col=idx
    }
   }
  }
  for(let i=0;i<cars.length;i++){
   let {m,axis,dir,line}=cars[i],flow=cycle(clock2+1.8,axis),n=(i<18?(i>>1)%6:((i-18)>>1)%8);
   const offset=(i<18&&i>=12?5:0)+Math.floor(rand(n*12+axis*89+1)*6);
   const v=dir*((flow+offset)%10*40-188);
   m.position.set(axis?line-dir*2.2:v,0,axis?v:line+dir*2.2);
   m.rotation.y=axis?(dir>0?0:Math.PI):dir*Math.PI/2;
   m.visible=m.position.distanceToSquared(cam.position)<2200
  }
 }
 return {update}
})();
