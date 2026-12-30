'use strict';
// Coordinates in metres. Both the offline baker and the close-up renderer use this plan.
// Order of furniture slots is front left, front right, rear left, rear right.
const plans=[
 'cafe plant table fold','table cafe plant coat','counter coat washer parcel','cafe planter shelf coat',
 'fold table bar plant','plant bench planter plant','seat low shelf shelves','bench plant washer washer',
 'seat bench plant coat','low seat shelf shelves','plant coat shelf coat','desk plant shelf seat',
 'low seat sofa coat','table chair kitchen fridge','seat low bed coat','seat low sofa fold',
 'table plant shelf fold','bench plant shelf table','desk chair shelf office','desk seat plant office',
 'bench seat plant coat','desk desk office plant','seat low desk office','bench fold plant fold',
 'table fold bar plant','fold table bar shelf','cafe plant bar fold','shelves bench shelf shelves',
 'cafe table plant coat','table fold bar fold','tool bench shelf shelves','bench plant shelves shelf',
 'coat bench coat shelf','counter plant shelf shelves','bench fold tool table','low bench shelves parcel',
 'plant bench plant coat','bench plant plant bench','seat low plant coat','bench statue plant bench',
 'bench fold plant bench','plant bench plant coat','seat low sofa coat','low seat sofa plant',
 'cafe table fold plant','bench plant plant planter','seat low shelf shelves','table tool shelf bench',
 'plant bench seat coat','shelves plant shelf counter'
];
const heights={bar:2.08,cafe:.96,chair:.95,desk:1.25,shelf:2.28,shelves:2.05,seat:1,sofa:.94,statue:1.64,
 coat:1.91,bench:.93,fold:.78,table:.79,counter:1.08,low:.48,plant:1.19,planter:.82,bed:.99,
 office:1.18,washer:1.03,parcel:.45,fridge:1.96,kitchen:2.22,tool:1.16};
function layout(id){
 const list=[];
 function push(k,x,y,z,w,h,d,a=0,c=0xffffff){
   list.push({k,x,y,z,w,h,d,a,c});return list[list.length-1]
 }
 const solid=(c,x,y,z,w,h,d,a)=>push('box',x,y,z,w,h,d,a,c);
 const column=(c,x,y,z,w,h)=>push('round',x,y,z,w,h,w,0,c);
 function obj(k,x,z,h,a=0,y=0,maxW=25,maxD=25,c=0xffffff){
   const [w,b,d]=dimensions[k],u=Math.abs(Math.cos(a)),v=Math.abs(Math.sin(a));
   let s=Math.min(h/b,maxW/(w*u+d*v),maxD/(w*v+d*u));
   return push(k,x,y,z,w*s,b*s,d*s,a,c)
 }
 if(id<50){
   plans[id].split(' ').forEach((k,j)=>{
     const dir=j%2===0?-1:1,x=dir*(j<2?2.17:2.21),z=j<2?1.69:-1.69;
     const a=k==='low'?1.57:['seat','chair','office','coat','plant'].includes(k)?-dir*.45:0;
     const b=obj(k,x,z,heights[k],a,0,2.8,1.83);
     if(k==='low'||k==='table')obj(id%3?'plant':'laptop',x,z,.26,0,b.h, .48,.43);
     if(k==='parcel')obj(k,x+.08,z,.36,.32,b.h);
     if(k==='planter')obj('shrub',x,z,.72,0,b.h-.25);
     if(k==='washer')obj(k,x,z,b.h,0,b.h);
     if(k==='shelf'){
        for(let r=1;r<7;r++)for(let l=0;l<5;l++)
          solid([0xbd8a56,0x544943,0x956b4b,0xc6ad8b,0x784334,0x304844][(r*11+l+id)%6],
            x+(l-2)*b.w*.159,b.h*(r-.62)/7,z+.05,b.w*.14,b.h*(.049+.03*((r*l)%3)),b.d*.59)
     }
   });
   if(id%4!==1)for(const x of [-2.17,2.17])obj('globe',x,1.62,.84,0,3.14);
   return list
 }
 // Islands keep a clear east-west path at z = 2.5. No backdrop behind an island.
 const pine=(x,z,h=7)=>obj(id===54?'palm':id%3===0?'dense':'pine',x,z,h,id*.87+x,0,4.1,4.5);
 const lamp=(x,z)=>obj('streetlamp',x,z,4.5);
 const bench=(x,z,a=0)=>obj('bench',x,z,1.06,a);
 const counter=(x,z,w=4)=>solid(0x633a24,x,0,z,w,.94,1.2);
 const stone=(x,z,h)=>obj('rock',x,z,h,x*.49);
 const art=(x,y,z,w,h,d=.08,a=0)=>push('print',x,y,z,w,h,d,a);
 function stand(x,z,w,c){
   counter(x,z,w);
   for(let n=0;n<18;n++)solid(n%2?0x663817:0x915838,x+((n+.5)/18-.5)*w,.05,z+.608,w/18-.009,.83,.04);
   solid(0x292629,x,.88,z,w+.14,.105,1.46);
   solid(0xffb463,x,.82,z+.675,w,.025,.024);
   art(x,.08,z+.65,1.31,.70);
   for(const l of [-1,1])for(const t of [-1,1])solid(0x40312a,x+l*(w/2-.13),0,z+t*.49,.09,2.58,.09);
   solid(c,x,2.46,z,w+.4,.28,2.8);
   for(let j=0;j<9;j++)solid(j%2?0xf3d9a9:c,x+(j-4)*w/9,2.27,z+1.38,w/9,.31,.11);
   for(let j=-2;j<=2;j++){
     let l=x+j*w/5.6;
     if(id===53){
      for(let q=-2;q<=2;q++)for(let u=0;u<3;u++)column([0xff9826,0x8cb744,0xff4231,0xf7ca38,0xc64426][j+2],l+q*.119,.98,z+u*.105,.118,.15);
      solid(0x966639,l,.95,z+.11,w/5.75,.12,.47)
     }else {
      column([0xa8341c,0xa87624,0xa98554,0xc2995e,0xaf4233][j+2],l,.99,z,.224,.32);column(0xfdf6bf,l,1.31,z,.232,.032)
     }
     column(0xffd499,l,2.23,z+.77,.12,.21)
   }
   art(x,.94,z-.63,w,1.53)
 }
 function grove(x,z,h,shade=0x779746){
   column(0x503428,x,0,z,.17,h*.7);
   for(let j=0;j<6;j++){
    const a=j*2.4,r=j===0?0:h*.128;
    push('shrub',x+Math.cos(a)*r,h*.42+(j===0?h*.25:0),z+Math.sin(a)*r,h*.39,h*.44,h*.39,a,shade)
   }
 }
 const rail=(x,z,w)=>{
   for(let i=0;i<=8;i++)solid(0x354448,x-w/2+i*w/8,0,z,.08,1.02,.08);
   solid(0x9c7751,x,1,z,w+.15,.08,.12)
 };
 const pool=(x,z,w,d)=>solid(0x427782,x,.01,z,w,.03,d);
 const smallHouse=(x,z)=>obj('house',x,z,5.7,0,0,5.5,5.5);
 function boat(x,z,w){
   solid(0xe7dbc4,x,.1,z,w,.68,1.14);
   solid(0x384354,x,.74,z,w*.62,.48,.83);
   column(0xe2d7bc,x,1,z,.072,5.21)
 }
 switch(id){
  case 50: grove(-5,-2,7,0xffa14c);grove(5.4,-3,6.4,0xf87236);pool(0,-4.3,7,3);bench(0,-.4);lamp(-2,-.4);obj('picnic',4,5,.81);break;
  case 51: stand(0,-.5,4.9,0x921f12);obj("picnic",-3.95,5.1,.76,1.57);obj('truck',-4.8,-3,1.93,1.57);obj('seats',4.6,-.6,1);lamp(5,-4);grove(4.6,-4,6);break;
  case 52:
   solid(0x24232d,0,0,-2,11,.52,5.4);art(0,.51,-4.45,10.8,5.65);
   solid(0x221e30,0,6.1,-2,11.6,.31,5.57);
   for(let x of [-5.26,5.26]){for(let z of [-4.45,.51])column(0x888294,x,.43,z,.18,5.75);
    for(let i=0;i<4;i++)solid(0x141321,x*.89,.56+i*.84,-.14,.91,.8,.94)}
   // A drum riser, hardware, floor monitors and backline. The soloist has
   // the front metre of the deck clear between x = -1.5 and x = 1.5.
   solid(0x18171e,0,.51,-2.72,3.38,.28,2.21);
   solid(0xa24069,0,.76,-1.61,3.38,.035,.025);
   for(let i=-1;i<2;i++){
    let x=.55*i,z=-2.52+.15*i;
    column(0xb9b2a2,x,.79,z,.04,.47);
    column(0xaaa39c,x,1.21,z,.51,.38);
    column(0x752741,x,1.25,z,.522,.29);
    column(0xe1e0c8,x,1.58,z,.484,.023);
   }
   for(let sign of [-1,1]){
    let x=1.04*sign;
    column(0x8d8a94,x,.79,-2.33,.035,1.31);
    column(0xc6994b,x,1.94+sign*.07,-2.33,.61,.027);
    column(0xdab967,x,1.965+sign*.07,-2.33,.168,.049);
    solid(0x10111a,sign*3,.52,-2.89,1.28,1.42,.84);
    solid(0x332735,sign*3,.58,-2.458,1.15,1.18,.035);
    solid(0x877265,sign*3,1.81,-2.458,1.14,.06,.035);
    solid(0x181521,sign*2.6,.52,.2,1.15,.41,.55,-sign*.22);
    for(let i=0;i<4;i++){
     solid(0x262134,sign*4.68,.62+i*.84,.334,.76,.62,.022)
    }
   }
   for(let j=0;j<10;j++){
     column(0x302b3a,j-4.5,5.78,.23,.38,.33);
     column(j%2?0xff82ba:0x52ccff,j-4.5,5.725,.23,.31,.06)
   }
   break;
  case 53: stand(-4.6,-.4,3.68,0xdf8742);stand(0,-2,4.07,0x557455);stand(4.53,-.5,3.9,0xbc6043);grove(6,-5,6);break;
  case 54: pool(0,-4,14,4.5);rail(0,-1.69,14);pine(-5,.05,6);pine(5,-.25,7);bench(-2,0);lamp(2,0);break;
  case 55:pool(0,-2.7,10,4);for(let x of [-5,5])grove(x,-2,6.7,0xffddeb);
   for(let j=-5;j<=5;j++)solid(0xbf472a,j,.22+.81*Math.cos(j*.29),-2.7,1,.23,1.31);bench(3,.37);break;
  case 56:solid(0x744136,0,0,-2.4,9.1,5.8,4.9);art(0,0,.086,9.14,5.87);
   solid(0x204337,0,2.59,.5,9.4,.28,1.4);for(let x of [-5.5,5.5])obj('planter',x,.2,1);lamp(-6,-2);break;
  case 57:pool(0,-3.7,15,5.5);rail(0,-.63,14);boat(-2,-4,4.6);boat(3.65,-3.8,3.6);bench(-3,.6);lamp(4,.2);break;
  case 58:for(const x of [-5.5,5.5]){
    column(0x484549,x,0,-1,.14,3.43);solid(0xdbd4c5,x,3,-1,.1,1.03,1.7);
    column(0xce5b38,x*.945,3.07,-1,.5,.055)}
    rail(0,-5,14);grove(-5,-5,7.6);bench(2,-4);break;
  case 59:obj('cab',-3,-1,1.59,1.57);obj('suv',3.1,-1,1.77,1.57);obj('lamp',0,-3,6);grove(6,-4,6);break;
  case 60:obj('cabin',-3.9,-2.8,5.5);stand(2.2,-.4,4.5,0xc54934);pine(5,-3.2,7.4);lamp(-1,.1);break;
  case 61:column(0x958675,0,0,-1.7,5,.62);column(0x6cacbb,0,.62,-1.7,4.65,.04);column(0xcfbca1,0,.66,-1.7,.62,1.6);
    column(0xcbbb97,0,2.06,-1.7,2.45,.23);for(let x of [-5,5]){grove(x,-3,7);bench(x,0)}break;
  case 62:smallHouse(-3.3,-3.01);smallHouse(3.34,-3.01);grove(0,-1,7.55,0xe6a042);obj('red',3.8,.7,1.35,1.57);break;
  case 63:for(let i=0;i<7;i++)obj('rock',i*2-6,-3.9,1.5+2*Math.abs(Math.sin(i*4)),i,0,3.6,4.1,0xff9a6a);
   obj('truck',-3,.15,1.89,1.4);pine(4,-1,4);break;
  case 64:obj('cabin',-2.7,-2.9,5);pine(5,-4,8);pine(-6,-4,6.36);obj('fire',0,0,.46);obj('picnic',3.9,-.6,.88);break;
  case 65:solid(0x997361,0,0,-3.9,11,5.3,3);art(0,.03,-2.34,11.08,5.32);
    solid(0xa23026,0,3,-1.7,10.6,.27,1.9);for(let x of [-3.7,0,3.7])obj('seats',x,-.28,.96,1.57);lamp(6,0);break;
  case 66:pool(0,-3.33,14,5.6);rail(0,-.33,14);bench(0,.54);for(let x of [-5.3,5.3]){lamp(x,0);column(0x927864,x,-.1,-4,1.25,3.16)}
    solid(0x524641,0,3,-4,15,.42,1.83);break;
  case 67:for(let x of [-5.3,4.8]){pine(x,-3,7.7);stone(x-.5,0,1.31)}rail(0,-2,8);bench(0,-1);break;
  case 68:solid(0xeadfc1,0,3.79,-1,9.6,.33,5);solid(0xb52419,0,3.93,-1,9.65,.12,5.05);
    for(let x of [-3.8,3.8]){column(0xe1d8bf,x,0,-.9,.32,3.8);solid(0xc43721,x,0,-.56,1,1.67,.66);solid(0x252525,x,1,-.21,.67,.41,.04)}
    obj('truck',0,-1.33,1.81);pine(6,-4,3.84);break;
  case 69:pool(0,-3.8,15,5.8);for(let j=-4;j<5;j++)stone(j*1.34,-2,.88+Math.sin(j*4)*.32);
    for(let j=0;j<6;j++)column(j%2?0xf1e5cf:0xbd4133,0,.4+j,-2.4,2.06-.15*j,1);
    column(0x302b2b,0,6.36,-2.4,2.17,.18);column(0xffe19c,0,6.54,-2.4,1.13,1);column(0x302b2b,0,7.54,-2.4,1.66,.33);bench(4,0);break;
 }
 // Reverse sides of the venues have doors, lit transoms and rooftop services.
 if(id===56||id===65||id===52){
   const z=id===65?-5.43:id===52?-4.55:-4.89,top=id===65?5.3:id===52?6.4:5.8;
   if(id===52)solid(0x2f283a,0,0,z,10.95,6.32,.14);
   for(let x of [-3,0,3]){
     let zz=z-.14;
     solid(0x3c3532,x,0,zz,1.79,2.86,.23);
     solid(0x242637,x,.07,zz-.12,1.52,2.55,.04);
     for(let m of [-.36,.36]){
      solid(0xa38362,x+m,1.21,zz-.147,.641,1.18,.025);
      solid(0x292629,x+m,1.78,zz-.166,.641,.04,.025)
     }
     solid(0x3a3232,x,2.91,zz-.31,2,.14,.94);
     solid(0xffbb68,x,2.85,zz-.32,1.33,.08,.08);
     solid(0x726c67,x,top,-3.41,1.52,.61,1.6)
   }
   for(const x of [-1.56,1.56])obj('planter',x,z-.56,.83)
 }
 // Seating and perimeter plantings sit clear of the action lane.
 if([50,51,52,53,55,56,57,58,60,61,64,65,66,67,69].includes(id)){
   for(const side of [-1,1]){
    let x=side*5.91;
    obj('planter',x,4.88,.71);
    for(let j=0;j<6;j++)obj('shrub',x+.26*Math.cos(j),4.88+.22*Math.cos(j+2),.55+.29*Math.abs(Math.cos(j)),j,.57,.66,.66);
    if(![50,51,52,55,58,64].includes(id))bench(x*.48,5.94,Math.PI);
    if([50,55,61,64,67].includes(id))obj('fir',side*7.07,4.69,6.63,side*.52);
   }
 }
 return list
}
