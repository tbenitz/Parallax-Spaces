'use strict';
// Tree wells are aligned with StreetLife's fir trunks. The low ring has
// bevels on both sides and stays visible after the individual blades recede.
const Verges=(()=>{
 const sites=[];
 for(const b of cityBlocks)for(let i=0;i<4;i++){
   if(b.built&&i%2===0)continue;
   const a=i*Math.PI/2,x=b.built?.7:(i%2?-8.8:8.8);
   const p=transformPoint({...b,a},x,.14,12.56),scale=b.built?1:1.46;
   const pose=new T.Object3D();
   pose.position.copy(p);pose.rotation.y=a+(rand(b.h*13+i)>.5?Math.PI:0);
   pose.scale.x=scale;pose.updateMatrix();
   sites.push({p,matrix:pose.matrix,seed:rand(45*b.h+7*i+19)})
 }
 // Compact indexed meshes share one set of metres-based texture coordinates.
 function batch(){
   const vertices=[],colors=[],uv=[],indices=[];
   function put(x,y,z,r,g,b){
     colors.push(r,g,b);uv.push(x*.77,z*.77);vertices.push(x,y,z);
     return vertices.length/3-1
   }
   function build(){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
     g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
     g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
     g.setIndex(indices);return g
   }
   return {put,indices,build}
 }
 const bed=batch(),plants=batch();
 function border(inset,y,light){
   const r=.22-inset;
   for(let corner=0;corner<4;corner++){
     const x=corner===0||corner===3?1:-1,z=corner<2?.56:-.56;
     for(let j=0;j<=6;j++){
       const a=(corner+j/6)*Math.PI/2;
       const value=light*(.84+.16*rand(71*corner+j))*(.89+.11*cos(a-.67));
       bed.put(x+r*cos(a),y,z+r*sin(a),value*1.25,value*1.42,value*1.58)
     }
   }
 }
 // The outer toe sits 2 mm above the slabs. The inner recess is dark.
 const profile=[[0,.002,.21],[.004,.048,.53],[.014,.058,1.24],
                [.078,.058,1.04],[.087,.047,.57],[.089,.014,.27]];
 for(let k=0;k<profile.length;k++){
   border(...profile[k]);
   if(k)for(let j=0;j<28;j++){
     const a=28*k+j,b=28*k+(j+1)%28;
     bed.indices.push(a,b,a-28,b,b-28,a-28)
   }
 }
 // Soil is exposed around the trunk, on the perimeter and between tufts.
 function cover(x,z){
   const edge=Math.min(1.13-Math.abs(x),.69-Math.abs(z));
   const patch=.59+.24*sin(x*12+z*6)+.17*sin(x*29-z*9);
   return smooth(7*edge)*smooth(4.4*(Math.hypot(x,z)-.21))*(patch+.28)
 }
 for(let iz=0;iz<=16;iz++)for(let ix=0;ix<=26;ix++){
   const z=(iz/8-1)*.69;
   const x=(ix/13-1)*(1+Math.sqrt(Math.max(0,.131*.131-Math.max(0,Math.abs(z)-.56)**2)));
   const g=cover(x,z),soil=(.56+.29*rand(ix*73+iz))*(.44+.56*smooth(3*Math.hypot(x,z)));
   const i=bed.put(x,.017,z,soil+.08*g,soil*.64+g*.93,soil*.5+g*.24);
   if(ix&&iz)bed.indices.push(i,i-1,i-28,i,i-28,i-27)
 }
 const ground=new T.MeshLambertMaterial({vertexColors:true,map:picture('city/grass.jpg'),side:T.DoubleSide});
 const bedGeometry=bed.build();
 bedGeometry.computeVertexNormals();
 const wells=new T.InstancedMesh(bedGeometry,ground,sites.length);
 const tint=new T.Color();
 wells.frustumCulled=false;wells.instanceMatrix.setUsage(T.DynamicDrawUsage);
 world.add(wells);
 // Tapered, folded shoots. Each patch uses the same root positions as its
 // colour mask. Occasional dry stems alternate with cool blades in shadow.
 let state=39701;
 const random=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
 for(let n=0;n<540;n++){
   const x=(random()-.5)*2.16,z=(random()-.5)*1.28;
   const green=cover(x,z);
   if(random()>green)continue;
   const h=(.048+.112*random()**2)*(.72+.54*green),sun=.37+.63*random();
   const straw=random()<.083;
   for(let j=0;j<6;j++){
     const a=TAU*(j+random())/6,dx=cos(a),dz=sin(a),w=.003+.005*random();
     const u=x+.032*(random()-.5),v=z+.032*(random()-.5);
     const height=h*(.57+.51*random()),bend=height*(.21+.59*random());
     const value=sun*(.49+.5*random());
     const r=(straw?.59:.24)*value,g=(straw?.38:.43)*value,b=.074*value;
     function blade(t,s,l){
       const shift=bend*t*t;
       return plants.put(u+dx*shift-dz*s*w,.016+height*t,v+dz*shift+dx*s*w,r*l,g*l,b*l)
     }
     const i=blade(0,-1,.14);
     blade(0,1,.14);blade(.57,-.69,.58);blade(.57,.69,.62);blade(1,0,1.08);
     plants.indices.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4)
   }
 }
 const leaves=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 const blades=new T.InstancedMesh(plants.build(),leaves,sites.length);
 blades.frustumCulled=false;blades.instanceMatrix.setUsage(T.DynamicDrawUsage);
 world.add(blades);
 const matrix=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere(new V3(),2.1);
 function update(){
   const day=settings.day;
   leaves.color.setRGB(.22+.58*day,.19+.58*day,.19+.48*day);
   ground.color.setScalar(.42+.47*day);
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   let count=0,visible=0;
   for(const site of sites){
     const d2=cam.position.distanceToSquared(site.p);
     if(d2>=86*86)continue;
     sphere.center.copy(site.p);
     if(!frustum.intersectsSphere(sphere))continue;
     const seed=site.seed;
     wells.setMatrixAt(visible,site.matrix);
     wells.setColorAt(visible++,tint.setRGB(.72+.25*seed,.81+.28*seed,.78+.14*seed));
     if(d2>=22*22)continue;
     matrix.copy(site.matrix);
     const fade=smooth((22-Math.sqrt(d2))/9);
     matrix.elements[5]=fade*(.8+.45*site.seed);
     matrix.elements[13]+=.016*(1-matrix.elements[5]);
     blades.setMatrixAt(count++,matrix)
   }
   wells.count=visible;wells.visible=visible>0;
   if(visible)wells.instanceColor.needsUpdate=wells.instanceMatrix.needsUpdate=true;
   blades.count=count;blades.visible=count>0;
   if(count)blades.instanceMatrix.needsUpdate=true
 }
 update();
 return {update}
})();
