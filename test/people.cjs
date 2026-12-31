const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
process.chdir(require('path').join(__dirname,'..'));
global.window=global.self=global;
global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');
global.createImageBitmap=async()=>({width:1,height:1});
THREE.ImageBitmapLoader.prototype.load=function(url,ready){ready({width:1,height:1})};
const header='const settings={},T=THREE,V3=T.Vector3,sheet=new T.PlaneGeometry(),shade=new T.MeshBasicMaterial();function group(p){const g=new T.Group();p.add(g);return g}function redraw(){}';
const run=f=>vm.runInThisContext(fs.readFileSync(f,'utf8'));
vm.runInThisContext(header);run('cast.js');run('city/crowd.js');run('city/performers.js');
(async()=>{
 await Promise.all(['gray','lilac'].map(k=>run('room/'+k+'.js')));
 const p={g:new THREE.Group()};
 global.fetch=async path=>new Response(fs.readFileSync(path));
 await Crowd.build(p);
 settings.crowdMode='slices';Performers.audience(p,1,true);
 assert(!p.crowd&&p.sliced.root.visible);
 assert.equal(p.sliced.bodies.geometry.index.count,6);
 assert.equal(p.sliced.bodies.count,400);
 const tex=p.sliced.bodies.material.uniforms.pool.value.image.data;
 const dir=tex.subarray(1024,231424);
 for(let i=0;i<120;i++)assert(dir.subarray(i*1920,(i+1)*1920).some(Boolean));
 for(const [j,b] of dir.entries())if(b)assert(231424+64*(new DataView(tex.buffer).getUint16(2*Math.floor(j/1920),true)+b+1)<=tex.length);
 for(const [i,a] of Crowd.spots.entries())for(const b of Crowd.spots.slice(i+1))assert(Math.hypot(a.x-b.x,a.z-b.z)>=.4749);
 settings.crowdMode='mesh';
 Performers.audience(p,1,true);
 const c=p.crowd;
 assert.equal(c.batches.reduce((n,b)=>n+b.n.count,0),400);
 const positions=new Set(),m=new THREE.Matrix4();
 for(const {n} of c.batches){
   for(let i=0;i<n.count;i++){
    n.getMatrixAt(i,m);positions.add(m.elements.slice(12,15).join('/'))
   }
   n.geometry.computeBoundingBox();
   const b=n.geometry.boundingBox;
   assert(b.max.y>1.3&&b.max.y<3&&b.min.y>-.25&&b.min.y<.8,JSON.stringify(b))
 }
 assert.equal(positions.size,400);
 assert(!p.sliced.root.visible);
 for(let i=0;i<400;i++){p.sliced.bodies.getMatrixAt(i,m);assert(positions.has(m.elements.slice(12,15).join('/')))}
 console.log('120 slice frames, matched 400 transforms, clearance and body quad passed');
 const a=c.batches[1].n.geometry.attributes.position.array,copy=a.slice();
 Performers.audience(p,1.3,true);assert.notDeepEqual(a,copy);
 const tris=()=>c.batches.reduce((sum,b)=>sum+b.n.count*b.n.geometry.index.count/3,0);
 const low=tris();settings.lite=false;Performers.audience(p,1.4,true);assert(tris()>low);console.log(low,tris());
 settings.guests=100;Performers.audience(p,1.5,true);assert.equal(c.batches.reduce((sum,b)=>sum+b.n.count,0),100);
 Performers.audience(p,1.6,false);assert(!c.root.visible);
 console.log('400 distinct positions, animated full bodies and audience toggle passed')
})()
