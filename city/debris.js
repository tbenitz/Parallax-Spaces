'use strict';
// Dimensions are in metres. All the little marks share geometry across
// blocks, and their positions are independent of the camera and clock.
(()=>{
 let seed=0x396be;
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function pick(items){return items[Math.floor(rnd()*items.length)]}
 const batches=[];
 function batch(geo,mat){
   const a={geo,mat,items:[]};batches.push(a);return a
 }
 const both={side:T.DoubleSide};
 const contact=batch(new T.PlaneGeometry().rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({map:soft,transparent:true,opacity:.63,depthWrite:false,color:0x110c08}));
 const lambert=()=>new T.MeshLambertMaterial({...both,vertexColors:true});
 // Small turned objects lie lengthwise along X. Each ring may deform
 // independently to give the can a crumpled waist and the ash a ragged edge.
 function turned(profile,N){
   const p=[],c=[],uv=[],tint=new T.Color();
   for(let i=1;i<profile.length;i++){
     const [,,colour]=profile[i];
     tint.setHex(colour);
     for(let j=0;j<N;j++){
       for(const [r,k] of [[i-1,j],[i-1,j+1],[i,j],[i,j],[i-1,j+1],[i,j+1]]){
         const [x,radius,,,warp]=profile[r],a=TAU*k/N;
         const size=radius*(1+(warp||0)*cos(3*a+r));
         p.push(x,size*cos(a),size*sin(a));
         c.push(tint.r,tint.g,tint.b);uv.push(k/N,profile[r][3])
       }
     }
   }
   const geo=new T.BufferGeometry();
   for(const [name,v,n] of [['position',p,3],['color',c,3],['uv',uv,2]])
     geo.setAttribute(name,new T.Float32BufferAttribute(v,n));
   geo.computeVertexNormals();geo.computeBoundingBox();
   return geo.translate(0,-geo.boundingBox.min.y,0)
 }
 const butt=batch(turned([
   [-.018,0,0,0],[-.018,.004,0xa87b52,0],[-.001,.0041,0xc18443,0],
   [.0005,.0041,0xe3c894,0],[.011,.004,0xeae0ce,0],[.014,.004,0x91623d,0],
   [.017,.0034,0x312a25,0,.16],[.018,0,0x6f665e,0]],7),lambert());
 const label=drawTexture(192,128,g=>{
   g.fillStyle='#fff';g.fillRect(0,0,192,128);
   g.fillStyle='#d0d0ce';g.fillRect(0,10,192,108);
   g.fillStyle='#f7f4e2';g.fillRect(0,15,192,3);g.fillRect(0,108,192,2);
   for(let x=0;x<192;x+=96){
     g.fillStyle='#fff';g.font='italic bold 25px serif';g.fillText('POPPY',x+4,62,86);
     g.fillStyle='#211f1d';g.font='bold 9px sans-serif';g.fillText('S P A R K L I N G',x+8,76);
     for(let j=0;j<14;j++)g.fillRect(x+26+j*3,89,1+rnd(),13)
   }
 });
 const can=batch(turned([
   [-.046,0,0,0],[-.047,.025,0x959395,0],[-.043,.029,0xd9d8d4,.04],
   [-.037,.031,0xa9aaa9,.08],[-.023,.032,0xb12617,.23,.04],
   [-.009,.019,0xb93126,.46,.34],[.003,.021,0x961c17,.59,.32],
   [.019,.029,0xd63321,.76,.10],[.037,.031,0xb42f18,.92],
   [.042,.026,0xd7d6cc,.95],[.044,.027,0x94938b,.97],
   [.045,.024,0xe8e6db,.98],[.043,.021,0x615f61,1],[.043,0,0x98938b,1]],12),
   new T.MeshPhongMaterial({...both,vertexColors:true,map:label,specular:0xb2a999,shininess:23}));
 function paper(ad){
   const map=drawTexture(128,192,g=>{
     g.fillStyle=ad?'#bf9763':'#d6cfbb';g.fillRect(0,0,128,192);
     g.fillStyle=ad?'#195959':'#423f3c';g.fillRect(7,8,114,ad?74:22);
     g.fillStyle='#fbf4db';g.font=ad?'bold 34px serif':'bold 12px monospace';
     g.fillText(ad?'25%':'NIGHT OWL',14,ad?44:24);
     if(ad){g.font='bold 18px sans-serif';g.fillText('WEEKEND',14,69)}
     g.fillStyle='#514c40';
     for(let y=ad?96:41;y<150;y+=8){g.fillRect(9,y,24+rnd()*50,2);g.fillRect(94,y,21,2)}
     for(let i=0;i<26;i++)g.fillRect(12+i*4,162,1+rnd()*2,16);
     for(let i=0;i<850;i++){
       g.fillStyle='rgba(69,40,20,.14)';g.fillRect(128*rnd(),192*rnd(),1+rnd()*4,1+rnd()*3)
     }
   });
   const geo=new T.PlaneGeometry(1,1,4,6).rotateX(-Math.PI/2),v=geo.attributes.position;
   for(let i=0;i<v.count;i++){
     const x=v.getX(i),z=v.getZ(i);
     const fold=Math.max(0,x+z-.66);
     v.setXYZ(i,x-.45*fold,.005+.43*fold+.063*Math.abs(sin(z*7+x*3))+.015*rnd(),z-.45*fold)
   }
   geo.computeBoundingBox();geo.translate(0,-geo.boundingBox.min.y,0);geo.computeVertexNormals();
   return batch(geo,new T.MeshLambertMaterial({...both,map,flatShading:true}))
 }
 const receipt=paper(false),flier=paper(true);
 const gum=[0,1].map(()=>{
   const geo=new T.CircleGeometry(.5,11).rotateX(-Math.PI/2),v=geo.attributes.position;
   for(let i=1;i<v.count-1;i++){
     const r=.76+.45*rnd();v.setXYZ(i,v.getX(i)*r,0,v.getZ(i)*r)
   }
   v.setXYZ(v.count-1,v.getX(1),0,v.getZ(1));
   return batch(geo,new T.MeshLambertMaterial({polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
 });
 const pose=new T.Object3D();
 function place(b,a,x,z,type,w,h,d,tint=0xffffff){
   const loc=transformPoint({...b,a},x,.1405,z);
   pose.position.copy(loc);pose.rotation.y=TAU*rnd();pose.scale.set(w,h,d);pose.updateMatrix();
   type.items.push([pose.matrix.clone(),tint]);
   if(type===butt||type===can||type===receipt||type===flier){
     const l=type===butt?.036:type===can?.10:1;
     const span=type===butt?.011:type===can?.06:1;
     pose.position.y=.1403;pose.scale.set(2.16*w*l,1,2.26*d*span);pose.updateMatrix();
     contact.items.push([pose.matrix.clone(),0xffffff])
   }
 }
 for(const b of cityBlocks)for(let side=0;side<4;side++){
   const a=side*Math.PI/2;
   // Keep the tree beds, streetlamp footings, and raised curb clear.
   const pole=b.built?-3.49:(side%2?1:-1)*10;
   const door=b.built&&b.base<1?(b.sparse?(side%2?2.8:-4):-1.2):0;
   for(let j=0,n=4+Math.floor(7*rnd());j<n;j++){
     const x=j<3?door+4*rnd()-2:22*rnd()-11;
     const z=j%3===0?14.12+.4*rnd():10.47+.89*rnd();
     const size=.022+.046*rnd();
     place(b,a,x,z,pick(gum),size,1,size*(.5+.58*rnd()),pick([0x504a43,0x413f39,0x59554f,0x998775,0x70605a,0xa07970]))
   }
   if(rnd()<.84){
     const curb=rnd()<.66;
     const x=curb?pole+(rnd()<.5?-1:1)*(.44+rnd()*.5):door+2.05;
     for(let j=0,n=1+Math.floor(4*rnd());j<n;j++)
       place(b,a,x+.50*rnd()-.25,curb?14.07+.44*rnd():10.51+.32*rnd(),butt,.71+rnd()*.6,1,1)
   }
   if(rnd()<.45){
     const x=21*rnd()-10.5;
     if(rnd()<.34)place(b,a,x,14.36,can,.83+rnd()*.19,1,1,pick([0xffffff,0xbbccff,0xe2e2c3]));
     else if(rnd()<.6)place(b,a,x,rnd()<.6?14.25:10.57,receipt,.081,.075,.154);
     else place(b,a,x,14.31,flier,.148,.164,.204)
   }
 }
 for(const {geo,mat,items} of batches){
   if(!items.length)continue;
   const mesh=new T.InstancedMesh(geo,mat,items.length);
   items.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(tint))});
   mesh.computeBoundingSphere();mesh.name='Pavement detail';world.add(mesh)
 }
})();
