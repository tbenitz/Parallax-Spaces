'use strict';
// Each return wall meets the left edge of the back wall at the far corner.
// Vertex shading darkens that seam and the floor line without painting shadows
// into the sources. The same geometry is used for the city and the single room.
const RoomPanels=(()=>{
  const cache=new Map();
  function surface(side=false,floor=1,index=-1){
    const key=[side,floor,index].join('/');
    if(cache.has(key))return cache.get(key);
    const g=new THREE.PlaneGeometry(1,1,22,14),uv=g.attributes.uv;
    const light=new Float32Array(uv.count*3);
    for(let i=0;i<uv.count;i++){
      let u=uv.getX(i),v=uv.getY(i);
      const r=side?1-u:u;
      const level=(1-.36*Math.exp(-r*23))*(1-.24*Math.exp(-v*18))*(1-.12*Math.exp((v-1)*14));
      light.fill(level,3*i,3*i+3);
      if(index<0)uv.setXY(i,u,1-floor*(1-v));
      else{
        // The atlas has a four-pixel extrusion around every tile.
        const k=index+(side?50:0);
        uv.setXY(i,(k%10+(4+224*u)/232)/10,(9-Math.floor(k/10)+(4+160*v)/168)/10)
      }
    }
    g.setAttribute('color',new THREE.BufferAttribute(light,3));
    cache.set(key,g);return g
  }
  return {surface}
})();
