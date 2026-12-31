'use strict';
// Arc-length camera rails. Metre-based stop markers keep the speed ramp
// and the point of interest independent of frame rate and spline spacing.
const Tours=(()=>{
 const walk=[
  [-5,11.68],[5,11.68],[10,11.68],[11.7,11.7],[11.68,9],[11.68,3],[11.68,-6],[11.68,-11],
  [13,-13],[27,-27],[28.32,-29],[28.32,-34],[28.32,-45],[28.32,-50],[28.32,-51.68],[30,-51.68],
  [36,-51.68],[45,-51.68],[50,-51.68],[51.68,-51.68],[51.68,-49],[51.68,-41],[51.68,-32],[51.68,-28.32],
  [49,-28.32],[43,-28.32],[35,-28.32],[29,-28.32],[27,-27],[13,-13],[11,-11.68],[6,-11.68],
  [-6,-11.68],[-10,-11.68],[-11.68,-11.68],[-11.68,-9],[-11.68,-4],[-11.68,5],[-11.68,10],[-11.68,11.68],[-10,11.68]
 ].map(([x,z])=>[x,1.78,z]);
 const drone=[
  [-20,14,23],[-18,9,2],[-21,15,-20],[-20,26,-52],[-6,32,-60],[21,19,-58],
  [51,9,-60],[61,12,-49],[59,23,-22],[60,35,3],[62,25,34],[57,15,57],
  [36,11,60],[15,7,58],[-7,17,60],[-45,26,61],[-61,19,53],[-59,10,17],
  [-60,12,-15],[-60,27,-50],[-51,32,-60],[-24,22,-61],[-18,10,-36],[-22,7,-9],
  [-33,15,17],[-29,16,26]
 ];
 const swing=[
  [-12,11,18],[-3,5,15],[3,2.6,14],[6,2.1,14],[10,2.6,14.6],[16,6,13],
  [19,22,-6],[20,26,-26],[23,8,-29],[26,2.7,-31],[26,2.2,-34],[25,3,-38],
  [19,15,-58],[1,26,-59],[-19,13,-60],[-41,4,-55],[-46,2.15,-54],[-50,2.7,-54],
  [-53,9,-55],[-60,25,-36],[-60,15,-3],[-59,24,24],[-51,8,25],[-46,2.2,26],[-42,2.5,26],
  [-28,12,23]
 ];
 const paths={};
 function build(name,points,ids){
   const curve=new T.CatmullRomCurve3(points.map(v=>new V3(...v)),true,'centripetal');
   curve.arcLengthDivisions=2500;
   const length=curve.getLength(),sample=s=>curve.getPointAt(frac(s/length));
   const stops=ids.map(slot=>{
     const id=storefrontOrder[slot];
     const p=places[id],target=new V3(p.x,1.86,p.z);
     let best=Infinity,at=0;
     for(let s=0;s<length;s+=.2){
       const d=sample(s).distanceTo(target);
       if(d<best){best=d;at=s}
     }
     return {id,target,at}
   });
   paths[name]={length,sample,stops}
 }
 build('roam',walk,[0,1,2,3,8,9,10,11]);
 build('drone',drone,[]);
 build('swing',swing,[0,11,6,14]);
 function shot(name,s){
   const {length,sample,stops}=paths[name],foot=name==='roam',slow=name==='swing';
   const pos=sample(s),ahead=sample(s+(foot?3.2:slow?6:14)),behind=sample(s-(foot?1:5));
   let near=Infinity,stop;
   for(const mark of stops){
     const d=Math.abs(frac((s-mark.at)/length+.5)-.5)*length;
     if(d<near){near=d;stop=mark}
   }
   const ease=slow?1-smooth((near-1.55)/10):0;
   const speed=foot?1.54:slow?15.7-15.04*ease:9.4;
   const gaze=ahead.clone().sub(pos).normalize();
   if(foot){
     pos.y+=.022*sin(s*TAU/ .83);
     gaze.y=-.035;
   }else if(!slow)gaze.y-=.26;
   if(stop){
     const towards=stop.target.clone().sub(pos).normalize();
     gaze.lerp(towards,foot?.55*(1-smooth(near/6)):ease).normalize()
   }
   const incoming=pos.clone().sub(behind).normalize();
   const bend=incoming.x*gaze.z-incoming.z*gaze.x;
   return {pos,yaw:Math.atan2(-gaze.x,-gaze.z),tilt:Math.atan2(gaze.y,Math.hypot(gaze.x,gaze.z)),
     roll:foot?0:clamp(bend*(slow?.34:.21),-.23,.23)*(1-ease),speed,ease,stop:stop?.id}
 }
 return {paths,shot}
})();
