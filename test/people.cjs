const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
process.chdir(require('path').join(__dirname,'..'));
global.window=global.self=global;
global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');
global.createImageBitmap=async()=>({width:1,height:1});
THREE.ImageBitmapLoader.prototype.load=function(url,ready){ready({width:1,height:1})};
const header='const settings={},T=THREE,V3=T.Vector3,sheet=new T.PlaneGeometry(),shade=new T.MeshBasicMaterial();function group(p){const g=new T.Group();p.add(g);return g}function redraw(){}';
const run=f=>vm.runInThisContext(fs.readFileSync(f,'utf8'));
vm.runInThisContext(header);run('cast.js');run('city/performers.js');
(async()=>{
 await Promise.all(['gray','lilac'].map(k=>run('room/'+k+'.js')));
 const p={g:new THREE.Group()};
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
 const a=c.batches[1].n.geometry.attributes.position.array,copy=a.slice();
 Performers.audience(p,1.3,true);assert.notDeepEqual(a,copy);
 const tris=()=>c.batches.reduce((sum,b)=>sum+b.n.count*b.n.geometry.index.count/3,0);
 const low=tris();settings.lite=false;Performers.audience(p,1.4,true);assert(tris()>low);console.log(low,tris());
 settings.guests=100;Performers.audience(p,1.5,true);assert.equal(c.batches.reduce((sum,b)=>sum+b.n.count,0),100);
 Performers.audience(p,1.6,false);assert(!c.root.visible);
 console.log('400 distinct positions, animated full bodies and audience toggle passed')
})()
