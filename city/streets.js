'use strict';
// Static architecture is consolidated by material to avoid thousands of submissions.
const staticGroup=group(world);
function consolidate(root){
 const batches=new Map();root.updateWorldMatrix(true,true);
 root.traverse(o=>{
   if(!o.isMesh||o.material.isShaderMaterial)return;
   const key=o.geometry.uuid+o.material.uuid;
   if(!batches.has(key))batches.set(key,[]);
   batches.get(key).push(o)
 });
 const inv=new T.Matrix4().copy(root.matrixWorld).invert();
 for(const objects of batches.values()){
  if(objects.length<2)continue;
  let n=new T.InstancedMesh(objects[0].geometry,objects[0].material,objects.length);
  n.renderOrder=objects[0].renderOrder;
  objects.forEach((o,i)=>{n.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));o.removeFromParent()});
  n.computeBoundingSphere();root.add(n)
 }
}
const architecture=(()=>{
 const surface=(f,c,u,v)=>{
   const m=picture('city/'+f+'.jpg');m.repeat.set(u,v);
   return new T.MeshLambertMaterial({map:m,color:c})
 };
 const brick=surface('brick_pavement',0x916856,3,2),plaza=surface('concrete_pavement_02',0xbeb8b6,13,13),pavers=surface('slate_floor_02',0xcbb299,9,8),grass=surface('grass',0x868977,7,7);
 const pavement=picture('city/road.jpg',false);
 const road=new T.ShaderMaterial({
 uniforms:{asphalt:{value:pavement}},
 vertexShader:`varying vec3 loc;void main(){vec4 wp=modelMatrix*vec4(position,1.);loc=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`,
 fragmentShader:`varying vec3 loc;uniform sampler2D asphalt;
 void main(){
 vec2 p=mod(loc.xz,40.)-20.;
 bool side=abs(p.x)<abs(p.y);
 vec2 uv=side?p.xy:p.yx;vec3 tex=texture2D(asphalt,loc.xz/6.).rgb;
 vec3 c=vec3(.105,.11,.148)+tex*.31;
 vec3 rd=normalize(cameraPosition-loc);
 float sheen=pow(1.-abs(rd.y),5.);
 c+=vec3(.16,.19,.31)*sheen*tex*1.8;
 float l=abs(uv.y),w=abs(uv.x);
 if(l>7.&&abs(w-.12)<.045)c=mix(c,vec3(.83,.53,.21),.66);
 if(l>7.&&abs(w-3.94)<.07)c+=.29;
 if(l>5.&&l<6.9&&fract(uv.x*.97)>.53)c+=.42;
 vec2 lamps=abs(mod(uv+vec2(10.,-7.),vec2(20.,13.))-vec2(10.,6.5));
 c+=vec3(.52,.32,.14)*exp(-.13*pow(w-5.,2.)-.047*pow(l-10.,2.));
 c+=vec3(.45,.19,.09)*pow(sheen,.4)*pow(tex.r*1.36,2.)*exp(-.34*pow(w-4.,2.)-.012*pow(l-10.,2.));
 gl_FragColor=vec4(mix(c,vec3(.395,.39,.5),1.-exp(-.00004*dot(cameraPosition-loc,cameraPosition-loc))),1.);}`.replaceAll('pow(w-5.,2.)','(w-5.)*(w-5.)').replaceAll('pow(w-4.,2.)','(w-4.)*(w-4.)').replaceAll('pow(l-10.,2.)','(l-10.)*(l-10.)')
 });
 const street=panel(world,road,0,-.011,0,740,740);street.rotation.x=-Math.PI/2;street.renderOrder=7;
 const facades=[],trim=0x29232c,light=0xffce85;
 const glassTower=new T.ShaderMaterial({
  uniforms:{cards:{value:Fields.slices},tiles:{value:picture('art/interiors.webp')},masonry:{value:picture('city/brick_pavement.jpg',false)},cityTime:{value:0}},
  vertexShader:`attribute vec3 grid;varying vec2 local;varying vec3 params,ray,wp;
   void main(){
   mat4 mat=modelMatrix*instanceMatrix;
   vec4 world=mat*vec4(position,1.);
   local=uv*grid.xy;params=grid;wp=world.xyz;vec3 d=world.xyz-cameraPosition;
   ray=vec3(dot(d,normalize(mat[0].xyz)),d.y,-dot(d,normalize(mat[2].xyz)));
   gl_Position=projectionMatrix*viewMatrix*world;}`,
  fragmentShader:`uniform highp sampler2DArray cards;uniform sampler2D tiles,masonry;uniform float cityTime;varying vec2 local;varying vec3 params,ray,wp;
  float hash(vec2 a){return fract(sin(dot(a,vec2(37.589,83.13)))*9173.14);}
  void main(){
   vec2 cell=floor(local);vec2 f=fract(local)-.5;float seed=floor(params.z*100.+.5)*.01;
   float v=hash(cell+seed);float style=fract(seed*.631);float h=fract(seed*.35);
   vec2 size=vec2(.33+.115*style,.347+.08*style);
   vec2 q=f/size;float dist=length(ray);
   vec3 tex=texture2D(masonry,local*vec2(1.35,1.02)).rgb;
   vec3 c=mix(vec3(.14,.159,.21),vec3(.48,.30,.235),h)*(.49+tex.r);
   if(style>.71)c=mix(vec3(.14,.185,.236),vec3(.37,.37,.39),tex.r*.6);
   c*=.69+.44*smoothstep(.0,1.,fract(local.y));
   if(abs(f.y)>.466)c*=f.y>0.?.56:1.38;
   if(abs(f.x)>.464)c*=.72;
   float edge=max(abs(q.x),abs(q.y));
   if(edge<1.115)c*=1.44;
   if(edge<1.058)c*=.29;
   if(edge<1.){
    vec2 u=q*.5+.5;
    vec2 slope=ray.xy/max(ray.z,.001);
    float k=floor(50.*hash(cell+seed*3.76));
    // Favor homes, studios and offices above the shopping district.
    float k=floor(50.*hash(cell+seed*3.76));
    if(cell.y>0.&&v<.89){
      float pick=hash(cell+seed*5.3);
      k=pick<.76?12.+floor(pick*14.):(pick<.86?46.:(pick<.94?43.:41.));
    }
    // Distant apertures use a reduced photo stack on the facade.
    // Sample an alpha cutout first, then the opaque exposure behind it.
    vec2 bg=1.-abs(mod(.5+(u-.5+.15*slope)*.76,2.)-1.);
    vec2 uv=(vec2(mod(k,10.),9.-floor(k/10.))+(vec2(4.)+vec2(224.,160.)*bg)/vec2(232.,168.))*.1;
    vec3 room=pow(max(textureLod(tiles,uv,clamp(log2(dist*.021),0.,2.8)).rgb,vec3(0.)),vec3(.4545));
    if(dist<105.&&v>.403){
      vec2 at=(u+.035*slope-vec2(.24+.52*fract(k*.391),.22))/.48+.5;
      if(all(lessThan(abs(at-.5),vec2(.5)))){
       vec4 card=textureLod(cards,vec3(at.x,1.-at.y,mod(k,3.)<1.?16.:mod(k,3.)<2.?6.:12.),clamp(log2(dist*.2),0.,6.));
       if(card.a>.2)room=card.rgb*.87;
      }
    }
    room*=.73+.27*smoothstep(0.,.15,min(min(u.x,1.-u.x),u.y));
    if(v<.27&&v>.12&&q.y>1.-4.*v)room=vec3(.59,.49,.4)*(.82+.12*sin(f.y*138.));
    float bright=step(.403,v);
    if(v>.955)room+=vec3(.06,.12,.16)*(.67+.33*sin(cityTime*3.+seed));
    vec3 refl=mix(vec3(.085,.103,.165),vec3(.49,.41,.49),smoothstep(-.2,.7,ray.y/dist));
    c=mix(refl*.69,room*vec3(1.32,1.18,1.02),bright*.88+.06);
    c+=.28*refl*(1.-ray.z/dist);
    if(abs(f.x)<.009||abs(f.y-.17)<.007||abs(abs(q.x)-.73)<.012&&style>.4)c*=.24;
   }
   c*=.81+.19*min(1.,wp.y*.07);
   gl_FragColor=vec4(mix(c,vec3(.395,.39,.5),1.-exp(-.000033*dist*dist)),1.);
  }`
 });
 function tower(x,z,w,d,base,floors,id){
   let h=3.5*floors;
   for(let i=0;i<4;i++){
    let a=i*Math.PI/2,s=i%2?d:w,l=i%2?w:d;
    const pos=new V3(x+Math.sin(a)*l*.5,base+h*.5,z+Math.cos(a)*l*.5);
    facades.push([new T.Matrix4().compose(pos,new T.Quaternion().setFromAxisAngle(new V3(0,1,0),a),new V3(s,h,1)),Math.max(2,Math.round(s/(3.2+rand(id+2)*2))),floors,id*2.27+i*.03])
   }
   cuboid(staticGroup,trim,x,base+h+.11,z,w+.27,.23,d+.27);
   cuboid(staticGroup,0x433e48,x-1,base+h+.88,z,w*.38,1.65,d*.38);
   if(rand(id)>.55){cuboid(staticGroup,trim,x,base+h+3,z,.105,5.8,.105);cuboid(staticGroup,0xff5237,x,base+h+5.91,z,.15,.21,.15)}
 }
 const door=drawTexture(384,384,(c,w,h)=>{
  c.fillStyle='#211f29';c.fillRect(0,0,w,h);
  const g=c.createLinearGradient(0,0,80,380);g.addColorStop(0,'#edbb7d');g.addColorStop(.38,'#473d41');g.addColorStop(1,'#1e2231');
  for(let i=0;i<2;i++){
   c.fillStyle=g;c.fillRect(13+i*187,17,172,342);c.fillStyle='#151320';
   c.fillRect(i*187,71,193,10);c.fillStyle='#be9360';c.fillRect(154+i*72,173,7,84)
  }
  c.fillStyle='#ffe5ae';c.textAlign='center';c.font='bold 24px sans-serif';c.fillText('L O B B Y',192,57)
 });
 const entrance=new T.MeshBasicMaterial({map:door});
 for(let b of cityBlocks){
  const {x,z,h}=b;
  cuboid(staticGroup,plaza,x,.05,z,29.5,.18,29.5);
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2,g=group(staticGroup,x,.14,z,a);
    cuboid(g,0x97929a,0,-.063,14.8,29.7,.15,.2);
    if(!b.built)continue;
    const sparse=district.indexOf(b)>=10;
    let l=sparse&&j%2===1?10:2,r=sparse&&j%2===0?-10:-4.4;
    const mid=(r+l)/2;
    cuboid(g,brick,mid,2,9.8,l-r,.01+4,.39);
    panel(g,entrance,mid,1.77,10.007,Math.min(3.68,l-r-.47),3.5);
    cuboid(g,trim,mid,3.61,10.49,4.13,.23,1.16);
    cuboid(g,light,mid,3.51,10.99,3.96,.053,.08);
    cuboid(g,trim,0,4.73,10.16,20.49,.15,.49);
    for(let s of [-1,1])cuboid(g,0x514245,mid+s*2.17,1.98,10.02,.27,3.96,.33);
    shadow(g,0,10.15,43,4)
  }
  if(b.built){
   cuboid(staticGroup,brick,x,2,z,8.8,4,8.8);
   cuboid(staticGroup,trim,x,4.48,z,20.32,.77,20.32);
   const floors=3+Math.floor(rand(h*17+3)*10);
   walls.find(a=>a[0]===x&&a[1]===z).push(4.85+3.5*(floors+(h%3===0?5:0))+2);
   tower(x,z,20.14,20.14,4.85,floors,h+3);
   if(h%3===0)tower(x,z,15,15,4.85+floors*3.5,5,h+.2);
  }else{
   let key=places.find(p=>p.out&&p.x===x&&p.z===z).id;
   let pad=panel(staticGroup,[50,55,62,64,67,69].includes(key)?grass:pavers,x,.147,z,20,17);pad.rotation.x=-Math.PI/2;
   if(key===58){
    cuboid(staticGroup,0x40656a,x,.15,z,14,.025,9.8);
    for(const dir of [-1,1])cuboid(staticGroup,0xf2dbcc,x+dir*5.8,.166,z,3.43,.01,2.58)
   }
  }
 }
 for(let i=-7;i<=7;i++)for(let j=-6;j<=6;j++){
   if(Math.abs(i)<=3&&Math.abs(j)<=2)continue;
   let key=i*17+j*33,xx=i*40,zz=j*40,w=22+7*rand(key),d=21+6*rand(key+4);
   cuboid(staticGroup,plaza,xx,.05,zz,29.5,.18,29.5);
   tower(xx,zz,w,d,0,4+Math.floor(rand(key+32)*19),129+key)
 }
 const shape=sheet.clone(),all=new T.InstancedMesh(shape,glassTower,facades.length),data=[];
 facades.forEach(([m,x,y,z],i)=>{all.setMatrixAt(i,m);data.push(x,y,z)});
 shape.setAttribute('grid',new T.InstancedBufferAttribute(new Float32Array(data),3));world.add(all);all.renderOrder=4;
 return {glassTower,brick,trim,plaza}
})();
