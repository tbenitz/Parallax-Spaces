'use strict';
// Side-view articulated performers. Coordinates are in cm with the origin at the feet.
// Planted feet move exactly opposite the root. Two-link IK solves knees and elbows.
const TAU=Math.PI*2, {sin,cos,abs,sqrt,atan2}=Math;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mix=(a,b,t)=>a+(b-a)*t;
const frac=x=>x-Math.floor(x);
const rand=i=>frac(sin(32.48*i+2.38)*13758.319);
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
function path(d,color,stroke,w=1){
  const p=new Path2D(d);
  if(color){ctx.fillStyle=color;ctx.fill(p)}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke(p)}
}
function line(x,y,u,v,c,w=1){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke();
}
function oval(x,y,rx,ry,color,r=0){
  ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,r,0,TAU);ctx.fill();
}
function box(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
function grad(x,y,u,v,...colors){
  let g=ctx.createLinearGradient(x,y,u,v);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g
}
function halo(x,y,rx,ry,rgb,a){
  if(a<=0)return;
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  let g=ctx.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'rgba('+rgb+','+clamp(a)+')');g.addColorStop(1,'rgba('+rgb+',0)');
  box(-1,-1,2,2,g);ctx.restore()
}
const heads=[
  // position and crop in the source atlas, jaw and collar height, hair, skin, fabric
  [104,4,230,218,218,'#bb815b','#4a3b34','#1e1a19'],
  [480,0,214,213,587,'#a96d4b','#374459','#121b2c'],
  [834,5,230,228,956,'#743e28','#af6b27','#4c260e'],
  [1225,4,225,203,1326,'#c98763','#555252','#262529'],
  [95,522,222,218,194,'#c88558','#813a37','#35171e'],
  [488,514,201,204,584,'#754330','#8b5635','#38261b'],
  [840,513,216,201,938,'#d19672','#394634','#101e19'],
  [1225,512,218,214,1335,'#b47757','#9a734b','#46311d']
];
function joint(a,b,L1,L2,side){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||.001;
  const u=clamp((L1*L1-L2*L2+len*len)/(2*len),-L1,L1),v=sqrt(Math.max(0,L1*L1-u*u))*side;
  return [a[0]+(dx*u+dy*v)/len,a[1]+(dy*u-dx*v)/len]
}
function cloth(a,b,r,s,hi,lo,shine=true){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
  ctx.save();ctx.translate(...a);ctx.rotate(atan2(-dx,dy));
  const fill=grad(-r,0,r,0,shine?'#a5805c':lo,hi,lo,lo,hi);
  path('M'+(-r)+' 0 Q0 '+(-1.8*r)+' '+r+' 0 Q'+r+' '+l*.59+' '+s+' '+l+
    ' q'+(-s)+' '+s+' '+(-2*s)+' 0 Q'+(-r*1.15)+' '+(.52*l)+' '+(-r)+' 0',fill);
  for(let i=0;i<4;i++){
    let y=l*(.62+.105*i);
    line(-s*.83,y,s*.62,y+(i%2?2:-1.8),'#00000020',1.3);
    line(-s*.64,y-.6,s*.3,y+(i%2?1:-2),'#fae0c310',.65);
  }
  ctx.restore()
}
// Each joint carries an independent, rigidly oriented clothing sprite.
function trouser(a,b,tx,sy,sw,sh,off,span,overhang,shade){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  const scale=assets.stride.width/1254;
  ctx.save();ctx.translate(...a);ctx.rotate(atan2(-dx,dy));
  const region=new Path2D();
  region.roundRect(-off+1,-overhang,span-2,len+overhang+5,6);
  ctx.clip(region);
  ctx.drawImage(assets.stride,tx*scale,sy*scale,sw*scale,sh*scale,-off,-overhang,span,len+overhang+5);
  if(shade)box(-off+1,-overhang,span-2,len+overhang+5,'#100e1255');
  ctx.restore()
}
function leg(p,foot,angle,back,id,uniform){
  let [x,y]=foot,k=joint(p,foot,44.1,43,1);
  if(assets.stride?.naturalWidth){
    const n=uniform?2:[0,1,0,2,2,1,0,3][id],sc=assets.stride.width/1254;
    const ox=[146,462,768,1089][n],mx=[130,435,752,1060][n],bottom=[119,414,733,1045][n];
    trouser(p,k,ox-139,98,268,583,13,25,9,back);
    trouser(k,foot,mx-101,566,190,523,9,18,6,back);
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.drawImage(assets.stride,(bottom-78)*sc,1048*sc,284*sc,149*sc,-6.9,-6.1,25,13.6);
    ctx.restore();return
  }
  const lo=back?'#101015':id%3?'#11171e':'#19181a',hi=back?'#242123':id%3?'#35404b':'#3d3632';
  cloth(p,k,10.9,6.7,hi,lo,!back);
  cloth(k,foot,7,4.9,hi,lo,!back);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  path('M-5 -3 L4 -3 Q7 1 16 2 Q20 3 19 6 L-5 6Q-7 3 -5 -3',grad(0,-4,0,5,hi,'#161517','#282021'));
  path('M-5 5 Q5 6 19 5 L18 7 L-5 7Z',id%2?'#93816b':'#5f5345');
  line(4,-1,9,1,'#bda387',.8);ctx.restore()
}
function gait(q,hip,amount,run){
  let support=run?.36:.54,stride=run?191:125;
  const u=clamp((q-support)/(1-support)),swing=sin(u*Math.PI);
  let x=q<support?stride*(support/2-q):stride*support*(smooth(u)-.5)-swing*(run?16:5);
  return [[mix(hip,x,amount),-7-swing*(run?36:13)*amount],amount*(.7*sin(u*TAU)+swing*.23)]
}
function wheel(x,y,r,t){
  ctx.save();ctx.translate(x,y);ctx.rotate(t);
  for(let i=0;i<8;i++){ctx.rotate(Math.PI/8);line(0,-r,0,r,'#3734359c',.65)}
  ctx.strokeStyle='#161619';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();ctx.restore()
}
function bike(t){
  wheel(-46,-32,31,t);wheel(54,-32,31,t);
  path('M-46 -32L-16 -79L0 -30L-46 -32M-16 -79L38 -80L0 -30 M54 -32 L33 -94L44 -96 M-16 -79L-20 -86','','#191919',4);
  path('M-46 -33 L-16 -80L0 -31 L-46 -33 M-16 -80L38 -81L0 -31','','#b7622a',2);
  line(-28,-86,-12,-86,'#1a1716',5);oval(0,-30,8,8,'#302e2b');
  line(-13*cos(t),-30-13*sin(t),13*cos(t),-30+13*sin(t),'#6d6760',3)
}
// Hand props share one small texture sheet. Coordinates below use the source grid.
function detail(sx,sy,sw,sh,x,y,w,h){
  const f=assets.items.width/1254;
  ctx.drawImage(assets.items,sx*f,sy*f,sw*f,sh*f,x,y,w,h)
}
function retriever(distance,hand){
  const t=distance*.076,x=92,y=-33-1.8*abs(sin(t));
  halo(x,1,45,4,'21,14,8',.5);
  path('M'+hand.join(' ')+' Q75 -32 115 '+(y-14),'','#352516',1.2);
  ctx.save();ctx.translate(x,y);ctx.scale(.23,.23);ctx.translate(-199,-216);
  // Each paw swings about its own hip or shoulder. A mask keeps the legs
  // separate from the coat, with a second mask for the tail pivot.
  for(let back of [true,false])for(let front of [false,true]){
    const phase=t+(back?Math.PI:0)+(front?Math.PI:0),px=front?274:135;
    const foot=[px-57*cos(phase),216-y/.23-40*Math.max(0,sin(phase))];
    const knee=[px-21*cos(phase)+(front?6:-30),289-17*Math.max(0,sin(phase))];
    const dark=back?'#62381c':'#8e5127',light=back?'#9d632e':'#cc9251';
    cloth([px,232],knee,27,14,light,dark,!back);
    cloth(knee,[foot[0],foot[1]-10],12,10,light,dark,!back);
    oval(foot[0]+5,foot[1]-7,17,8,light,.04);
    if(!back)line(foot[0]-7,foot[1]-9,foot[0]+8,foot[1]-12,'#e7b36773',3)
  }
  ctx.save();ctx.translate(114,186);ctx.rotate(.24*sin(t*.74));detail(0,139,118,115,-114,-47,118,115);ctx.restore();
  ctx.save();ctx.clip(new Path2D('M87 164L250 105L290 40H408V280L300 260L272 287L243 279L224 294L175 263L148 289L100 274L72 221Z'));
  detail(0,25,408,274,0,25,408,274);ctx.restore();ctx.restore()
}
function dog(phase,hand){
  const x=93,y=-32-abs(sin(phase))*3;
  path('M'+hand.join(' ')+' Q70 -23 108 '+(y-3),'','#2c211b',1.2);
  ctx.save();ctx.translate(x,y);
  for(let k of [-1,1])for(let f of [-1,1]){
    const a=sin(phase*1.45)*k*f,b=-y-abs(cos(phase*1.45))*6;
    const knee=[f*14+a*6-(f<0?4:0),15];
    line(14*f,1,...knee,'#753e20',6);line(...knee,f*14+10*a,b,'#734321',4);
    oval(f*14+10*a+1,b,4,2,'#51331e')
  }
  path('M-17 -5 Q-31 -6 -35 '+(-19+sin(phase)*7),'','#a2612c',5);
  oval(0,0,23,10,grad(0,-10,0,10,'#bc773f','#653b20'));
  line(13,0,22,-15,'#995924',13);
  line(12,-11,23,-5,'#b7321e',3);
  oval(25,-17,10,9,'#b57542');oval(34,-14,7,4,'#c28b5b');oval(40,-15,2,2,'#181511');
  oval(20,-15,5,9,'#673318',.35*sin(phase));oval(29,-19,1.4,1.3,'#161313');ctx.restore()
}
function guitar(t){
  if(assets.items?.naturalWidth){
    ctx.save();ctx.translate(4,-101+sin(t*3));ctx.rotate(.15+.03*sin(t*3));
    path('M-10 -37L-9 5L33 -16',null,'#271c16',3);
    detail(420,38,443,352,-19,-42,72,57);ctx.restore();return
  }
  ctx.save();ctx.translate(5,-99);ctx.rotate(-.32);
  line(-3,-5,49,-7,'#603517',6);line(47,-7,55,-7,'#261b16',7);
  oval(-3,0,14,17,'#914b22');oval(11,-2,11,13,'#b96928');oval(4,0,6,6,'#181313');
  line(-11,0,54,-6,'#dfc69a',1.4);ctx.restore()
}
function handItem(action,t,y){
  switch(action){
    case 'sip':case 'drink':
      ctx.rotate(-.56*Math.pow(Math.max(0,sin(t*1.56)),4));detail(930,460,235,320,-5,-11,13,18);break;
    case 'market':case 'shop':
      ctx.rotate(.125*sin(5*t));detail(898,13,316,395,-14,-1,30,38);break;
    case 'tray':detail(4,525,410,168,-19,-19,45,18);break;
    case 'read':ctx.rotate(-.32);detail(835,844,410,377,-11,-16,25,23);break;
    case 'carry':detail(432,492,393,258,-8,-21,37,25);break;
    case 'hoop':{
      const by=(-y-15)*(2*frac(t*1.5)-1)**2;
      ctx.translate(3,by+6);ctx.rotate(t*2.9);detail(27,850,364,370,-11,-11,22,22);break
    }
    case 'photo':
      detail(465,861,333,346,-3,-13,17,18);
      if(frac(t/3)<.026)glow(12,-8,35,'235,246,255',.85);break;
    default:return false
  }return true
}
function prop(action,w,t,hip){
  let [x,y]=w;
  ctx.save();ctx.translate(x,y);
  if(assets.items?.naturalWidth&&handItem(action,t,y)){ctx.restore();return}
  if(action==='sip'||action==='drink'){
    ctx.rotate(-.56*Math.pow(Math.max(0,sin(t*1.56)),4));
    path('M-6 -9L6 -9 L4.5 8 L-4.5 8Z',grad(-6,0,6,0,'#a9a28e','#ebe1ce','#8f8069'));box(-5,-4,10,7,grad(-5,0,5,0,'#483326','#986039','#55321d'));box(-7,-11,14,3,'#262323')
  }else if(action==='text'||action==='call'){
    ctx.rotate(action==='call'?.21:.36);box(-3,-10,7,14,'#18161a');box(-2.6,-9,1,11,'#a0c6cf')
  }else if(action==='shop'||action==='market'){
    ctx.rotate(.14*sin(t*5));path('M-6 13Q0 -12 6 13',null,'#6f5033',1.4);
    box(-11,11,24,27,grad(-11,11,12,11,'#8a4e28','#cca065','#d8ad76','#744729'));
    box(-9,11,2,27,'#6c402047');box(-3,20,9,3,'#573924')
  }else if(action==='carry'){
    box(-9,-23,31,29,grad(-9,0,19,0,'#875932','#c59054','#ab7848'));
    box(5,-23,4,29,'#d7af73');box(11,-19,9,5,'#e2ceae')
  }else if(action==='read'){
    ctx.rotate(-.5);path('M-11 -12 L1 -7 L12 -12 L11 6 L0 10 L-11 6Z','#6c2d21','#e4cba5',1.1);
    line(0,-7,0,10,'#381913',1)
  }else if(action==='tray'){
    box(-17,-3,38,2.8,'#b6aa94');oval(2,-5,16,2,'#f4e2c2');
    box(-11,-15,10,10,'#d9d1c1');oval(7,-9,7,4,'#bd712c')
  }else if(action==='sweep'){
    let dx=9+19*sin(t*3.1);
    line(-.27*dx,y*.27,dx,-y-9,'#89552b',3);
    path('M'+dx+' '+(-y-12)+' l12 12h-24Z','#af874e')
  }else if(action==='hoop'){
    let p=frac(t*1.5),by=(-y-12)*(2*p-1)**2;
    oval(3,by,12,12,grad(-8,by-12,4,by+10,'#d7742b','#812908'));
    line(-8,by,14,by,'#321d18',1.1);line(3,by-11,3,by+11,'#321d18',1.1)
  }else if(action==='photo'){
    if(frac(t/3)<.026)glow(12,-8,35,'235,246,255',.85);
    box(-5,-10,16,12,'#131415');box(9,-8,9,8,'#292929');box(17,-9,2,10,'#131415')
  }
  ctx.restore()
}
function fabric(id,a,b,upper){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
  const f=assets.cast.width/1536;
  const u=[141,506,899,1255,127,504,886,1230][id],v=id>=4?512:0;
  ctx.save();ctx.translate(...a);ctx.rotate(atan2(-dx,dy));
  const shape=new Path2D(upper?'M-8 0Q-7 -10 3 -7Q8 -5 8 3L6 '+l+'q-6 9-12 0Q-10 12-8 0':'M-6 0Q0 -10 6 0L4.8 '+l+'q-5 2-9.8 0Z');
  ctx.clip(shape);
  ctx.drawImage(assets.cast,u*f,(v+(upper?288:343))*f,84*f,(upper?214:155)*f,-10,-9,19,l+15);
  box(-10,-9,19,l+15,grad(-9,0,9,0,'#ffce8566','#e6d9b208','#130f1233','#04030355'));
  for(let i=0;i<3;i++)line(-6,l-7+i*2,4,l-4+i*1.3,'#0002',1);
  ctx.restore()
}
function hand(w,skin,angle){
  ctx.save();ctx.translate(...w);ctx.rotate(angle);
  path('M-3 -3L2 -3 Q5 0 4 5L2 8L-2 8L-3 3Z',grad(-3,0,4,0,'#e5ae80',skin,'#663d27'));
  for(let i=0;i<3;i++)line(-2+i*1.4,4,-1.5+i*1.4,7,'#2b191232',.45);
  oval(3,1,1.4,3.5,skin,-.54);ctx.restore()
}
function performer(action,t,x,y,h,id,direction,distance,amount){
  const head=heads[id],skin=head[5],hi=head[6],lo=head[7];
  const run=action==='run',cycle=action==='cycle',skate=action==='skate',posing=action==='sweep'||action==='guitar'||action==='hoop';
  if(posing)amount=0;
  const q=frac(distance/(run?191:125)),phase=q*TAU,sway=cos(phase-.18)*amount;
  const crank=t*6.6,sk=skate?-9:0;
  const hip=cycle?-91:sk-93.5+amount*((run?4:3.2)+(run?6:3)*cos(phase*2))+.34*sin(t*2)+(posing?1+.78*sin(3*t):0);
  const bend=cycle?32:run?12:action==='sweep'?11:action==='browse'?3+6*(1-amount):skate?8:1.4;
  const root=[cycle?-17:0,hip],s=[root[0]+bend,hip-55+(cycle?11:0)];
  ctx.save();ctx.translate(x,y);ctx.scale(h*direction/180,h/180);
  halo(0,0,cycle?96:54,6,'15,10,6',.65);
  halo(16,3,cycle?115:67,8,'20,12,7',.32);
  if(skate){line(-34,-9,36,-9,'#332d26',4);for(let a of [-26,26])oval(a,-4,4,4,'#161618')}
  if(cycle)bike(crank);
  function foot(k){
    if(cycle)return [[-4+13*cos(crank)*k,-37+13*sin(crank)*k],.15];
    if(skate)return [[k*22,-18],0];
    return gait(frac(q+(k>0?0:.5)),k*(posing?15:10),amount,run)
  }
  const drink=Math.pow(Math.max(0,sin(t*1.56)),4);
  function wrist(k){
    let w=[s[0]+8-22*sway*k,hip-2-8*sway*sway];
    if(run)w=[s[0]+18-sway*k*26,hip-21+sway*k*17];
    if(cycle)w=[43,-95];
    if(action==='hike')w=[20-18*sway*k+4*sin(t*2.1)*k,hip-21+10*sway*k];
    if(action==='guitar')w=k>0?[10,hip-10+6*sin(t*13)]:[39,hip-30+3*sin(t*2)];
    if(action==='sweep')w=k>0?[24,hip-18]:[21,hip-35];
    if(action==='carry')w=[24,hip-9];
    if(action==='read')w=[25,hip-30+sin(t*1.9)];
    if(action==='photo')w=[s[0]+22-4*(1-amount),hip-65+31*amount+2*sin(t*2)];
    if(k<0)return w;
    switch(action){
      case 'sip':case 'drink':w=[s[0]+mix(27,21,drink),hip-31-31*drink];break;
      case 'text': w=[29,hip-33+1.8*sin(t*3)];break;
      case 'call': w=[3,hip-67];break;
      case 'shop':case 'market':w=[8-14*sway,hip-3];break;
      case 'tray':w=[29,hip-22];break;
      case 'dog':w=[27,hip-17+sin(t*3)];break;
      case 'hoop':w=[34,hip-4+9*cos(TAU*1.5*t)];break;
      case 'browse':w=[mix(31+2*sin(t*3),w[0],amount),mix(hip-32+7*sin(t*2),w[1],amount)];break;
    }return w;
  }
  function arm(k){
    let a=[s[0]+(k<0?4:-3),s[1]+3],w=wrist(k);
    let b=joint(a,w,29,27,-1);
    if(action==='hike')line(...w,w[0]*1.8-31,0,'#4b3b2d',2);
    cloth(a,b,7.9,5.9,k<0?lo:hi,lo,k>0);
    cloth(b,w,6,4.3,k<0?lo:hi,lo,k>0);
    if(k>0&&assets.cast?.naturalWidth){fabric(id,a,b,true);fabric(id,b,w,false)}
    if(k>0)prop(action,w,t,hip);
    hand(w,skin,atan2(b[0]-w[0],w[1]-b[1]))
  }
  if(action==='dog'){if(assets.items?.naturalWidth)retriever(distance,wrist(1));else dog(phase,wrist(1))}
  for(let k of [-1,1]){
    let [ankle,angle]=foot(k);
    if(ankle[1]>-10)halo(ankle[0]+5,0,20,2,'0,0,0',.72);
    leg([root[0]-k*1.4,hip],ankle,angle,k<0,id,action==='tray')
  }
  arm(-1);
  ctx.save();ctx.translate(...root);ctx.rotate(atan2(bend,cycle?44:55));
  const coat=grad(-17,0,18,0,'#987154',hi,lo,lo,hi,lo);
  path('M-16 5L-14 -15Q-18 -39 -12 -55L-6 -64L7 -64L13 -53Q22 -35 15 -24L17 6Q0 9 -16 5Z',coat);
  path('M-14 -16Q0 -9 15 -13 L11 -10Q-5 -10 -14 -16M-12 -8L3 -3L-14 -5Z','#100e112e');
  line(13,-47,15,4,'#c7a68955',.85);line(7,-13,12,-20,'#161519aa',2);
  if(assets.cast?.naturalWidth){
    const left=[100,444,846,1180,71,430,837,1174][id],wide=[249,267,232,260,275,298,236,278][id];
    const sy=(id>=4?512:0)+168,f=assets.cast.width/1536;
    ctx.save();ctx.beginPath();ctx.roundRect(-18,-64,36,72,[12,10,4,3]);ctx.clip();
    ctx.drawImage(assets.cast,left*f,sy*f,wide*f,335*f,-18,-64,36,73);
    box(-18,-12,36,21,grad(0,-12,0,9,'#0e090600','#0e090645'));
    ctx.restore()
  }
  if(action==='tray'){
    path('M14 -42L17 -33L18 18Q5 21 -9 17L-8 -8L9 -12Z',grad(-9,0,17,0,'#7d6e5b','#ddd4bb','#ada18b','#ecdfc7'));
    line(-8,-7,15,-10,'#9a8d79',2)
  }
  if(action==='hike') {oval(-19,-31,13,24,'#64341c');box(-31,-32,16,19,'#884424');line(-19,-53,4,-49,'#35241f',4)}
  ctx.restore();
  ctx.save();ctx.translate(s[0]+1,s[1]-7);
  ctx.rotate((action==='read'||action==='text'?.27:action==='browse'?.16:cycle?-.02:0)+.035*sin(t*2.2));
  oval(0,-4,6.6,7.5,skin);
  const [sx,sy,w,hh,cx]=head;
  if(assets.cast?.naturalWidth){
    const scale=28/hh,f=assets.cast.width/1536;
    ctx.drawImage(assets.cast,sx*f,sy*f,w*f,hh*f,(sx-cx)*scale,-28,w*scale,28);
  }else oval(1,-14,11,14,'#342721');
  path('M-9 -3Q-3 -2 8 1L7 7Q0 6 -9 2Z',grad(-10,-1,10,2,hi,lo,hi));ctx.restore();
  if(action==='guitar')guitar(t);
  arm(1);
  ctx.restore()
}
