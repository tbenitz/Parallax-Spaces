'use strict';
const canvas=document.querySelector('#scene');
let ctx=canvas?.getContext('2d',{alpha:false});
const assets={}, W=1000,H=660;
const gallery={id:0,people:true,lights:true,auto:true,playing:true,mode:'mix',time:0,pan:0,tilt:0,target:0,vertical:0,dirty:true};
const state=gallery;
function loadArt(key,src){
  let im=new Image();assets[key]=im;
  im.onload=()=>{state.dirty=true};im.src='art/'+src+'.webp';return im
}
loadArt('props','props');loadArt('cast','cast');loadArt('stride','stride');loadArt('items','items');
function background(space){
  const im=loadArt('bg',space.id);
  if([59,62,63,68].includes(space.id)&&!assets.cars)loadArt('cars','cars');
  const status=document.querySelector('#status');status.textContent='Loading space…';
  im.onerror=()=>{if(assets.bg===im)status.textContent='Cannot load this space. Check the art folder or reload.'};
  im.onload=()=>{if(assets.bg===im){status.textContent='';state.dirty=true}};
}
function glow(x,y,r,c,a){
  ctx.save();ctx.globalCompositeOperation='screen';halo(x,y,r,r,c,a);ctx.restore()
}
const warm='255,164,73',cool='125,199,255';
function motes(t,n,type){
  for(let i=0;i<n;i++){
    let z=rand(i*41+8),x=rand(21*i+4),y=rand(32*i+3),a=t*(.6+z*.75)+i;
    if(type==='dust'){
      oval(frac(x+.006*a)*1000,frac(y-.015*a)*660,1.2*z+.3,1.2*z+.3,'rgba(255,228,178,'+(.11+.17*sin(a)**2)+')')
    }else if(type==='flies'){
      glow(100+800*x+33*sin(a),245+y*310+25*cos(a*1.35),7,'248,255,105',.8*sin(a)**6)
    }else if(type==='rain'){
      let px=frac(x-.106*a)*1040,py=frac(y+1.38*a)*690;
      line(px,py,px-3,py+22+z*15,'#afdcff40',.55+z*.8);
      if(i%4===0)oval(px,550+102*y,frac(a*3)*7,frac(a*3)*1.6,'#ddedf629')
    }else if(type==='snow'){
      oval(1030*x+22*sin(a),frac(y+.14*a)*660,z*2.4+.6,z*2.4+.6,'#ffffffda')
    }else{
      let petal=type==='petals',k=petal?1:1.6;
      oval(1030*frac(x+.041*a)+28*sin(a),frac(y+.095*a)*660,(2+z*4)*k,(.35+abs(sin(2*a))*2)*k,petal?'#ffd7e3dc':['#c9771c','#df9831','#91451d'][i%3],a)
    }
  }
}
function plume(x,y,t,s,flame){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.globalCompositeOperation='screen';
  if(flame)halo(0,-29,95,108,warm,.44+.12*sin(t*8)+.1*sin(t*17));
  for(let j=0;j<22;j++){
    let u=frac(rand(j)+t*(.3+.36*rand(j+13))*(flame?2.5:1));
    let px=sin(u*5+rand(j)*7+t*1.5)*(7+u*18)+24*(rand(j+4)-.5);
    let r=flame?15-6*u:12+23*u;
    halo(px,-(flame?78:135)*u,r,r*1.8,flame?'255,115,22':'255,245,225',(flame?.7:.118)*(1-u))
  }ctx.restore()
}
function ceilingFan(t,id){
  let x=({18:500,21:470,25:460,27:503,29:585,40:500,43:520,47:520})[id]||500;
  ctx.save();ctx.translate(x,145);
  line(0,-150,0,-5,'#2d2520',6);line(-2,-150,-2,-5,'#ab8662',1.5);
  oval(0,-7,24,15,grad(-24,0,24,0,'#1e1713','#a77b4e','#2b231e','#100e0d'));
  ctx.save();ctx.scale(1,.23);ctx.rotate(t*3.5+id);
  for(let i=0;i<5;i++){
    ctx.rotate(TAU/5);path('M10 -6L112 -22Q136 -13 123 14L10 6Z',grad(0,-18,0,18,'#987052','#382318','#140f0d'),'#211611',2)
  }ctx.restore();oval(0,1,22,7,'#302016');oval(0,5,14,6,'#deb779');glow(0,7,44,warm,.34);ctx.restore()
}
function television(t,id){
  const [x,y,w,h]=({12:[637,187,219,121],15:[409,132,286,158],46:[355,102,304,166]})[id];
  ctx.save();ctx.translate(x,y);ctx.scale(w/220,h/124);
  ctx.beginPath();ctx.rect(0,0,220,124);ctx.clip();
  let n=Math.floor(t/5)%3,src=[63,57,67][n];
  if(!assets[src])loadArt(src,src);
  box(0,0,220,124,'#305672');
  if(assets[src].naturalWidth)ctx.drawImage(assets[src],-30*frac(t/5),-16,258,170);
  box(0,0,220,124,'#69bcff39');box(10,89,121,18,'#17364ae6');box(10,80,30,10,'#bd412e');
  ctx.font='bold 7px Arial';ctx.fillStyle='#fff';ctx.fillText('LIVE',16,87);ctx.font='bold 10px Arial';ctx.fillText(['THE SOUTHWEST','HARBOR REPORT','ALPINE TRAILS'][n],16,102);
  for(let i=0;i<124;i+=3)box(0,i,220,1,'#12283933');
  ctx.restore();glow(x+w/2,y+h/2,w*1.07,n===0?warm:cool,.29+.06*sin(6*t)+.03*sin(17*t));
  halo(x+w/2,524,w*.93,62,cool,.17+.06*sin(t*7))
}
function indoors(effect,t,id){
  if(effect==='dust')return motes(t,62,'dust');
  if(effect==='fan')return ceilingFan(t,id);
  if(effect==='tv')return television(t,id);
  if(effect==='steam'){
    const [x,y]=({0:[376,338],4:[397,289],13:[548,307]})[id];plume(x,y,t,.88,false)
  }
  if(effect==='fire'){
    if(id===1)plume(504,307,t,.55,true);else plume(551,423,t,1.47,true)
  }
  if(effect==='neon'){
    const [x,y,c]=({0:[826,187,'255,60,23'],7:[561,103,'255,55,122'],9:[506,147,'242,32,255'],15:[177,148,warm],28:[503,108,'255,25,73']})[id];
    const p=frac(t/6),d=(p>.87&&p<.892||p>.91&&p<.93)?.08:.8+.14*sin(t*2.4);
    glow(x,y,175,c,d*.61);halo(x,516,145,35,c,d*.15);
    if(d===.08)halo(x,y,176,105,'5,7,10',.78)
  }
  if(effect==='spin')for(let j of [1,3,4]){
    const x=[239,363,488,613,738][j],y=357;
    ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.arc(0,0,39,0,TAU);ctx.clip();ctx.rotate(t*(2.35+j*.39)*Math.sign(sin(j*2)));
    ctx.drawImage(assets.bg,(x-41)*.619,(y-41)*.621,51,51,-41,-41,82,82);
    ctx.restore();halo(x-12,y-16,32,18,'225,245,255',.15)
  }
  if(effect==='stripe'){
    ctx.save();ctx.translate(524,171);ctx.beginPath();ctx.rect(-15,-53,30,107);ctx.clip();box(-16,-53,32,108,'#f2e9df');
    for(let j=-4;j<5;j++){
      let y=j*30+60*frac(t*.42);line(-25,y+20,25,y-19,j%2?'#c11e1a':'#164caa',10)
    }
    box(-16,-53,32,110,grad(-16,0,16,0,'#130e0b99','#ffffff73','#ffffff08','#0009'));ctx.restore()
  }
  if(effect==='fish'){
    ctx.save();ctx.beginPath();ctx.rect(164,117,695,263);ctx.clip();
    for(let j=0;j<22;j++){
      const d=j%2?1:-1;
      ctx.save();ctx.translate(115+790*frac(rand(j)+d*t*(.034+.038*rand(3*j))),159+165*rand(j+8)+16*sin(t+j));
      ctx.scale(d*(.45+rand(j+4)),.55+rand(j+4));
      path('M-6 0L-16 -5L-16 5Z','#6fb0ba');oval(0,0,10,4+sin(j+t*8),j%3?'#68bad8':'#edb346');oval(6,0,1,1,'#111');ctx.restore()
    }ctx.restore()
  }
  if(effect==='bulbs'){
    for(let j=0;j<16;j++){
      let x=id===36?361+j*18.5:130+j*49,y=id===36?170+.32*(j-7.5)**2:id===23?246:48;
      if(id===44){if(j%4)continue;x=238+(j/4)*172}
      const c=id===36?warm:j%2?cool:'246,85,222';
      glow(x,y,id===36?19:80,c,.25+.23*cos(j*1.2-6*t));
      if(id===36)oval(x,y,2.8,2.8,'#ffe4ab')
    }
  }
}
function outdoors(effect,t,id){
  if(['snow','rain','leaves','petals','flies'].includes(effect))
    return motes(t,({rain:280,snow:180,leaves:39,petals:68,flies:42})[effect],effect);
  if(effect==='smoke')plume(404,337,t,1.15,false);
  if(effect==='water'){
    const [x,y,w,h]=({50:[460,401,400,35],54:[730,377,270,31],55:[433,408,335,88],57:[493,411,482,24],66:[37,345,912,63]})[id];
    for(let i=0;i<95;i++){
      let u=x+rand(i+6)*w,v=y+h*rand(i+8),f=sin(t*(2+rand(i+3)*2.3)+i);
      line(u,v,u+6+9*f,v,'rgba(255,236,196,'+(.38*f*f)+')',1.8)
    }
  }
  if(effect==='birds')for(let i=0;i<8;i++){
    let x=1310*frac(t*.045)-180+30*i,y=101+30*sin(.68*t+i*.5)+34*rand(i),d=7*sin(t*4+i);
    path('M'+(x-13)+' '+(y-d)+' q8 -3 13 '+d+' q6 '+(-d-4)+' 13 '+(-d),null,'#1d252be6',2)
  }
  if(effect==='kite'){
    const x=750+74*sin(.56*t),y=170+35*sin(.72*t);
    ctx.save();ctx.translate(x,y);ctx.rotate(.23+.23*sin(t*.5));
    path('M0 0Q50 200 500 650',null,'#5a504582',1);
    path('M0 -38L30 -6L0 45L-30 -6Z','#ba351c');path('M0 -38L30 -6L0 45Z','#f1b128');
    for(let i=0;i<6;i++)oval(10*sin(3*t-i),46+9*i,4,2,'#ce5419');ctx.restore()
  }
  if(effect==='plane'){
    ctx.save();ctx.translate(1280*frac(t/24)-95,180-90*frac(t/24));
    line(-7,0,-326,27,'#fffcf355',2);
    path('M-13 -4L-10 -4L-6 0L-2 0L-9 -10L-5 -10L4 -1Q17 0 15 3L6 3L-4 11L-7 11L-3 3L-11 3Z','#474347');ctx.restore()
  }
  if(effect==='beams'){
    for(let j=0;j<5;j++){
      let x=[250,346,535,627,752][j],y=270,u=x+146*sin(t*1.32+j*3);
      ctx.save();ctx.globalCompositeOperation='screen';
      let c=j%2?'246,75,224':'58,148,255';
      const light=grad(x,y,u,524,'rgba('+c+',.12)','rgba('+c+',0)');
      for(let radius=37;radius<152;radius+=16){
        path('M'+x+' '+y+' L'+(u+radius)+' 524 L'+(u-radius)+' 524Z',light)
      }
      glow(x,y,66,c,.54);halo(u,502,82,19,c,.63);ctx.restore()
    }
  }
  if(effect==='sparks'){
    plume(528,553,t,.79,true);
    for(let i=0;i<22;i++){let p=frac(rand(i)*5+t*(.25+.3*rand(i)));glow(525+35*sin(4*p+i)*p,541-p*169,4,warm,1-p)}
  }
  if(effect==='beacon'){
    let u=cos(t*1.12)*700;
    ctx.save();ctx.globalCompositeOperation='screen';
    path('M500 99 L'+(500+u)+' 5 L'+(500+u)+' 232Z',grad(500,100,501+u,101,'#ffda9577','#ffeecc00'));
    glow(500,100,96,warm,.5+.47*sin(t*1.12));ctx.restore()
  }
  if(effect==='fountain'){
    for(let i=0;i<176;i++){
      let p=frac(t*(1.25+rand(i))+.22*i),r=i%2?-1:1;
      const x=555+r*(73*rand(i)+57*p),y=298+164*p*p+4*sin(i);
      line(x,y,x+2*r,y+8,'#fffdf9a3',1.6)
    }
    halo(555,461,180,17,'255,255,255',.25+.07*sin(t*7))
  }
  if(effect==='festoon'){
    let y0=id===51?64:96;
    path('M-30 '+y0+'Q515 '+(y0+201)+' 1030 '+y0,null,'#261913',2.3);
    for(let j=0;j<19;j++){
      let q=(j+1)/20,x=1060*q-30,y=y0+402*q*(1-q);
      line(x,y,x,y+9,'#25170d',3);oval(x,y+12,4,6,'#fff2c8');
      glow(x,y+13,32,warm,.52+.23*sin(3*t+j))
    }
  }
  if(effect==='tumble'){
    let x=-70+1150*frac(t/6);ctx.save();ctx.translate(x,544-18*abs(sin(t*6)));ctx.rotate(t*6.8);
    for(let i=0;i<32;i++){ctx.rotate(i);path('M-24 0Q-4 '+54*rand(i)+' 27 -6Q30 6 21 12',null,i%2?'#705032':'#a27d46',1)}
    ctx.restore()
  }
}

// Foreground occluders always live *in front* of the traffic plane.
function propSprite(i,x,y,w,flip=false,rotation=0){
  if(!assets.props.naturalWidth)return;
  ctx.save();ctx.translate(x,y);ctx.rotate(rotation);if(flip)ctx.scale(-1,1);
  ctx.drawImage(assets.props,(i%3)*310+3,Math.floor(i/3)*310+3,304,304,-w/2,0,w,w);
  ctx.restore()
}
function foreground(s,t,p){
  const n=s.front;
  if(s.outside){
    if(n===6)propSprite(6,75+28*p,70,643);
    if(n===7||n===8){
      propSprite(7,938+31*p,485,341);
      if(n===8)propSprite(8,985+24*p,-120,425,false,.024*sin(t*.7));
      if(n===7)propSprite(7,18+20*p,542,265,true)
    }
    return
  }
  if(n===3||n===0)propSprite(3,77+30*p,-73,303,false,.016*sin(t*.71));
  if(n===1||n===4||n===5){
    propSprite(n===4?4:5,123+25*p,-74,260);
    glow(123+25*p,110,97,warm,.37);
  }
  if(n===2||n===5)propSprite(2,915+31*p,99,597);
  else propSprite(n===1?1:0,941+23*p,n===1?433:315,n===1?235:404,true);
  if(n===1||n===3||n===5)propSprite(0,4+38*p,446,255);
}
function glass(px,py,t){
  ctx.save();ctx.globalCompositeOperation='screen';
  const u=px*107;
  for(const i of [-1,0,1]){
    ctx.save();ctx.transform(1,0,-.36,1,85+u+i*689,0);
    box(-30,0,134,740,grad(0,0,0,600,'#a6d8ff15','#f7faff08','#efffff00'));
    box(116,0,36,720,grad(0,0,0,620,'#ffffff15','#a6d8ff00'));
    ctx.restore()
  }
  for(let i=0;i<9;i++){
    const x=frac(t/24+rand(i+3))*1300-150+u,y=440+rand(i)*44;
    halo(x,y,i%2?16:23,12,i%3?warm:cool,.1);halo(x,y+55,8,45,warm,.045)
  }
  ctx.restore()
}
function frame(width,height){
  // Screen-space frame, independent of camera. No movement can escape its mask.
  const edge=Math.min(110,width*.1);
  for(let i of [0,1]){
    ctx.save();if(i){ctx.translate(width,0);ctx.scale(-1,1)}
    box(0,0,edge,height,grad(0,0,edge,0,'#100b09a8','#0d090500'));
    box(0,0,13,height,grad(0,0,13,0,'#160e09','#2a2119','#211c15','#574332','#0a0907'));
    if(width>760){
      const x=.108*width;
      box(x-5,0,23,height,grad(x-5,0,x+18,0,'#110e0900','#110e093d','#110e0900'));
      box(x,0,10,height,grad(x,0,x+10,0,'#463729','#100e0c','#211b16','#0a0806','#6d5137'));
    }
    ctx.restore()
  }
  box(0,0,width,12,grad(0,0,0,12,'#19110e','#211b16','#4a3524','#15100b'));
  box(0,height-19,width,19,grad(0,height-19,0,height,'#705a44','#473324','#19130e','#100d0b'))
}
function car(t,model,x,y,speed){
  if(!assets.cars?.naturalWidth)return;
  const [top,bottom,l,r,cy,radius]=[[0,416,334,992,329,76],[424,849,325,980,753,88],[835,1254,310,1019,1157,91]][model];
  const f=assets.cars.width/1254,scale=.54;
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.translate(-627,-bottom);
  halo(630,bottom-6,631,38,'0,0,0',.9);
  // Separate wheel hubs from the stationary chassis and rotate by ground speed.
  ctx.save();ctx.beginPath();ctx.rect(0,top,1254,bottom-top);
  if(model===1)ctx.rect(588,835,196,14);
  if(model===2){ctx.rect(180,835,245,14);ctx.rect(849,835,230,14)}
  ctx.clip('evenodd');ctx.drawImage(assets.cars,0,0,1254,1254);ctx.restore();
  for(let a of [l,r]){
    ctx.save();ctx.translate(a,cy);ctx.rotate(t*speed/(radius*scale));
    ctx.beginPath();ctx.arc(0,0,radius-3,0,TAU);ctx.clip();
    ctx.drawImage(assets.cars,-a,-cy,1254,1254);ctx.restore()
  }
  glow(1142,cy-89,91,warm,.54);glow(105,cy-125,72,'255,36,12',.68);ctx.restore()
}
function fans(t){
  for(let i=0;i<30;i++){
    const x=i*36+sin(i*t*.23)*5,y=575+rand(i)*86+sin(t*4+i)*9;
    let color=i%3?'#17121c':'#221824';
    oval(x,y,15,18,color);oval(x,y+60,28,45,color);
    for(let d of [-1,1])if(rand(i*d)>.5){
      line(x+d*11,y+31,x+d*24,y-6,color,10);
      line(x+d*24,y-6,x+sin(t*3+i)*17+d*25,y-44,color,8);
      oval(x+sin(t*3+i)*17+d*25,y-48,5,8,color)
    }
  }
}
// On a crossing the stride clock runs only when the actor moves. A hold is
// inserted in the middle of a route, with 0.5 seconds to decelerate each way.
function placement(s,action,elapsed,seed){
  const fixed=['hoop','guitar','sweep','crowd'].includes(action)||[64,67].includes(s.id);
  const motor=action==='cab'||action==='drive',bike=action==='cycle';
  let h=s.outside?254:342;
  if([52,57,59,62,63,67,68].includes(s.id))h=225;
  if([15,23,37,39,41].includes(s.id))h=313;
  h*=.97+.06*rand(seed+7);
  const speed=({run:419,cycle:520,skate:358,cab:636,drive:604,hike:133})[action]||h*(.58+.15*rand(seed+55));
  const margin=motor?400:action==='dog'?242:bike?176:150;
  const span=1000+2*margin,dir=motor?1:seed%2?-1:1;
  const pause=({read:4,photo:5,browse:4.5,sip:3.8,drink:3.8,text:3,call:2})[action]||0;
  const stop=span/2+dir*(rand(seed+4)-.5)*250;
  const duration=span/speed+pause+.24;
  const u=elapsed-stop/speed;
  const ease=v=>v<=-.25?0:v>=.25?v:(v+.25)**2;
  const d=elapsed*speed-(pause?speed*(ease(u)-ease(u-pause)):0);
  const amount=pause?1-clamp(2*u+.5)+clamp(2*(u-pause)+.5):1;
  let x=fixed?({64:767,67:563,52:368,58:457})[s.id]||512:500+(d-span*.5)*dir;
  let y=Math.max(.85,s.floor+.049)*H;
  if(s.id===52&&action==='guitar'){y=496;h=178}
  if(s.id===67&&action==='hike'){
    // Short visible stretch of the diagonal trail, between the stone borders.
    const u=clamp(elapsed/4.8);
    return {x:504+148*u,y:555+70*u,h:142+99*u,direction:1,distance:183*u,amount:1,
      duration:4.8,offset:1.9,speed,action,motor}
  }
  
  return {x,y,h,direction:fixed&&s.id===64?-1:dir,distance:d*180/h,amount:fixed?0:amount,
    duration:fixed?7:duration,offset:fixed?0:stop/speed-(pause?.34:span/speed*.13),speed,action,motor}
}
function performSequence(s,t,selected,people,px,py){
  let seq=selected?[selected]:s.actions.filter(a=>!['walk','stroll','sweep'].includes(a));
  // A complete off-screen exit separates actors. No two performers share the aisle.
  const seed=s.id*17;
  if(!people)seq=seq.filter(a=>['cab','drive'].includes(a));
  if(!seq.length)return;
  let order=0,elapsed=t+placement(s,seq[0],0,seed).offset;
  let cycle=0;
  for(let k=0;k<seq.length*8;k++)cycle+=placement(s,seq[k%seq.length],0,seed+k).duration;
  elapsed%=cycle;
  let pose;
  do{
    pose=placement(s,seq[order%seq.length],elapsed,seed+order);
    if(elapsed<pose.duration)break;
    elapsed-=pose.duration;order++
  }while(order<8*seq.length);
  const {x,y,h,direction,distance,amount,action,motor,speed}=pose;
  const anchored=['guitar','sweep','hoop','crowd'].includes(action)||[64,67].includes(s.id);
  const actor=(seed+(anchored&&selected?0:order*3))%8;
  ctx.save();
  if(anchored)
    ctx.globalAlpha=selected&&action!=='hike'?1:Math.min(smooth(elapsed/.5),smooth((pose.duration-elapsed)/.5));
  if(motor)car(t,action==='cab'?0:[63,68].includes(s.id)?2:1,x,y,speed);
  else if(action==='crowd')fans(t);
  else {
    ctx.save();
    if(action==='guitar'||s.id===67)ctx.translate(-32*px,-12*py);
    performer(action,t+rand(seed+(anchored&&selected?0:order))*6,x,y,h,actor,direction,distance,amount);
    ctx.restore();
    if(s.id===52&&action==='guitar'&&!selected)fans(t);
  }
  ctx.restore()
}
function paint(target=canvas,state=gallery){
  if(!assets.bg?.naturalWidth)return;
  const s=SPACES[state.id],t=state.time,px=state.pan,py=state.tilt;
  ctx=target.getContext('2d',{alpha:false});
  const ratio=target.width/target.height;
  const width=Math.min(910,589*ratio),height=Math.max(506,width/ratio);
  ctx.setTransform(target.width/width,0,0,target.height/height,0,0);
  ctx.save();ctx.translate(width/2,height/2);
  const cy=clamp(Math.max(s.id===67?640-height/2:342, Math.max(.85,s.floor+.049)*H+32-height/2), height/2+19,H-height/2-20);
  ctx.translate(-500,-cy);
  // Independent depth planes. The image overhang is wider than the camera range.
  let ambient=t+s.id*7.761;
  let active=s.effects.includes(state.mode)?[state.mode]:s.effects;
  if(!state.lights)active=active.filter(k=>!['bulbs','neon','stripe','beams','festoon','beacon','spin','fan'].includes(k));
  if(state.mode==='still')active=[];
  ctx.save();ctx.translate(-px*40,-py*18);
  ctx.drawImage(assets.bg,0,0,W,H);
  const near=['snow','rain','leaves','petals','flies'];
  for(let key of active)if(!near.includes(key))(s.outside?outdoors:indoors)(key,ambient,s.id);
  ctx.restore();
  ctx.save();ctx.translate(-px*8,-py*6);
  if(state.mode!=='still')performSequence(s,t,s.actions.includes(state.mode)?state.mode:null,state.people,px,py);
  for(let key of active)if(near.includes(key))outdoors(key,ambient,s.id);
  ctx.restore();
  ctx.save();ctx.translate(px*24,py*14);foreground(s,state.mode==='still'?0:t,px);ctx.restore();
  if(!state.lights){
    box(-80,-80,1160,820,s.outside?'#06112aad':'#050b18d9');
    if(!s.outside)halo(230,302,420,480,'98,121,150',.14)
  }
  if(!s.outside)glass(px,py,state.mode==='still'?0:ambient);
  ctx.restore();
  if(!s.outside)frame(width,height);
  const edge=ctx.createRadialGradient(width/2,height/2,height*.22,width/2,height/2,Math.hypot(width,height)/2);
  edge.addColorStop(0,'#0d0b0800');edge.addColorStop(1,'#0d0b0844');
  box(0,0,width,height,edge)
}

// Shared renderer for a block of windows. It accepts an external clock so the
// host can skip distant/offscreen windows or use its own simulation timeline.
const ParallaxSpaces={
  list:SPACES.map(s=>({scene:s.id+1,name:s.name,outdoor:s.outside,activities:s.actions.concat(s.effects)})),
  create(target,number,{people=true,lights=true,activity='mix',seed=0}={}){
    const s=SPACES[number-1];
    if(!s||!target?.getContext)throw new TypeError('Expected a canvas and a scene number from 1 to 70');
    const art=new Image();art.src='art/'+s.id+'.webp';
    if([59,62,63,68].includes(s.id)&&!assets.cars)loadArt('cars','cars');
    const view={...gallery,id:s.id,people,lights,mode:activity,time:seed};
    let lastKey;
    return {draw(seconds,{x=0,y=0,distant=false,visible=true,people=view.people,lights=view.lights}={}){
      if(!visible||!art.naturalWidth)return false;
      const old=assets.bg,previous=ctx;
      const config={...view,pan:clamp(x,-1,1),tilt:clamp(y,-1,1),people,lights,time:seed+seconds*(.93+.14*rand(seed+2))};
      if(distant){config.time=seed;config.pan=0;config.tilt=0}
      let key=[config.time,config.pan,config.tilt,people,lights,target.width,target.height,Object.values(assets).filter(im=>im?.naturalWidth).length].join(',');
      if(key===lastKey)return true;
      try{assets.bg=art;paint(target,config);lastKey=key}
      finally{ctx=previous;assets.bg=old}
      return true
    }}
  }
};
if(typeof window!=='undefined')window.ParallaxSpaces=ParallaxSpaces;

