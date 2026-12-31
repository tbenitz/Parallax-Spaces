'use strict';
// Authoring module. Only the offline baker and the separate reference
// viewer import it. All positions are in metres from floor centre.
const Interiors=(()=>{
const finishes=['wood','brick_pavement','concrete_pavement_02','slate_floor_02'];
// wall, oak, fabric, highlight
const palettes=[
 [0x36514b,0x864529,0x98502d,0xffce83],[0x995738,0x633523,0x94312a,0xffce7f],
 [0xc2d2c8,0x416867,0x428e91,0xffdc97],[0xc79678,0x794339,0xa85866,0xffdeb1],
 [0x393441,0x9c5127,0xbb3021,0xff9038],[0x2c4c39,0x955e39,0x427d64,0xf0c676],
 [0x4b2721,0x71361c,0x7d2820,0xffcb71],[0x314861,0x9d6044,0x2d5b75,0xf6d0a6],
 [0x474242,0x603b30,0xa6542f,0xe2b271],[0x20243a,0x513953,0x934775,0xff7896]
];
const scheme=[0,1,2,3,4,5,6,2,8,9,3,6,0,7,1,9,1,2,8,7,2,8,4,9,4,8,3,5,1,5,8,2,6,8,4,7,6,7,0,2,8,3,6,7,4,5,0,1,6,4];
const brass=0xcb9050,ink=0x201d1c,cream=0xf7e0ae,steel=0x98999a;
const goods=[0x7e3026,0xd8ac69,0x355457,0x41546c,0x854621,0x94483b,0xd1c6a4,0x40432e,0x582930,0xb7693c,0x24252e];
const forms={
 bottle:[[0,0],[.45,0],[.5,.05],[.5,.62],[.46,.71],[.21,.8],[.19,.95],[.23,.95],[.23,1],[0,1]],
 vase:[[0,0],[.29,0],[.49,.29],[.5,.48],[.42,.65],[.25,.8],[.26,.98],[.32,1],[.21,1],[.2,.74]],
 bowl:[[0,0],[.22,0],[.28,.1],[.43,.52],[.5,.96],[.47,1],[.38,.55],[.23,.2],[0,.15]],
 shade:[[0,.99],[.17,1],[.18,.85],[.39,.62],[.5,.14],[.5,.02],[.46,0],[.38,.43],[0,.75]],
 cup:[[0,0],[.34,0],[.48,.93],[.5,1],[.44,1],[.41,.85],[0,.85]],
 pot:[[0,0],[.37,0],[.47,.85],[.5,.85],[.5,1],[0,1]]
};
function shape(T,k){
 let g;
 if(forms[k])g=new T.LatheGeometry(forms[k].map(p=>new T.Vector2(...p)),14);
 else if(k==='oval')g=new T.SphereGeometry(.5,12,8).translate(0,.5,0);
 else if(k==='rim')g=new T.TorusGeometry(.457,.043,6,28).translate(0,.5,0);
 else if(k==='dial')g=new T.CylinderGeometry(.5,.5,1,26).rotateX(Math.PI/2).translate(0,.5,0);
 else if(k==='round')g=new T.CylinderGeometry(.5,.5,1,16).translate(0,.5,0);
 else if(k==='box'||k==='sign')g=new T.BoxGeometry().translate(0,.5,0);
 return g
}
function lettering(ctx,text){
 ctx.fillStyle='#142223';ctx.fillRect(0,0,640,128);
 ctx.strokeStyle='#d6a86c';ctx.lineWidth=4;ctx.strokeRect(7,7,626,114);
 ctx.fillStyle='#ffe6ad';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='bold 74px Georgia,serif';ctx.fillText(text,320,68,580)
}
function build(id){
 const [wall,wood,cloth,gold]=palettes[scheme[id]],items=[];
 const stone=[2,7,8,13,16,20,26,27,28,34,37,39,40,45].includes(id);
 const wallMap=[1,4,17,25,30,34,40,44,47].includes(id)?1:[6,11,14,29,42,46,48].includes(id)?0:2;
 const floorMap=stone?3:0;
 let seed=123+id*237;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pick=a=>a[Math.floor(rand()*a.length)];
 let origin=[0,0,0];
 function local(x,z,a,fn){
   const old=origin,[u,v,r]=old;
   origin=[u+Math.cos(r)*x+Math.sin(r)*z,v-Math.sin(r)*x+Math.cos(r)*z,r+a];
   fn();origin=old
 }
 function put(k,x,y,z,w,h,d,c=0xffffff,a=0,finish=''){
   const [u,v,r]=origin;
   const o={k,x:u+Math.cos(r)*x+Math.sin(r)*z,y,z:v-Math.sin(r)*x+Math.cos(r)*z,w,h,d,c,a:r+a,finish};
   items.push(o);return o
 }
 const box=(x,y,z,w,h,d,c,a=0,f='')=>put('box',x,y,z,w,h,d,c,a,f);
 const board=(x,y,z,w,h,d,c=wood)=>box(x,y,z,w,h,d,c,0,'oak');
 const lamp=(x,y,z,w,h,d,c=gold)=>box(x,y,z,w,h,d,c,0,'lit');
 const cyl=(x,y,z,w,h,c)=>put('round',x,y,z,w,h,w,c);
 const turn=(k,x,y,z,w,h,c)=>put(k,x,y,z,w,h,w,c);
 function model(k,x,z,h,a=0,y=0,mw=4,md=3){
   const [w,b,d]=dimensions[k],s=Math.min(h/b,mw/w,md/d);
   return put(k,x,y,z,w*s,b*s,d*s,0xffffff,a)
 }
 function plaque(text,x,y,z,w){
   board(x,y-.045,z-.05,w+.11,w*.2+.09,.09,ink);
   put('sign',x,y,z,w,w*.2,.018,0xffffff).text=text
 }
 function base(x,z,w,d,h){
   board(x,.06,z,w-.10,h-.13,d-.08);
   board(x,0,z,w-.16,.12,d-.13,0x352119);
   const n=Math.ceil(w/.76),step=(w-.1)/n;
   for(let j=0;j<n;j++){
     const u=x+(j-(n-1)/2)*step;
     board(u,.13,z+d/2-.02,step-.028,h-.26,.05);
     box(u,.19,z+d/2+.01,step-.127,h-.39,.016,0x43271d);
     board(u,.205,z+d/2+.023,step-.164,h-.42,.02);
     box(u,h-.24,z+d/2+.056,.12,.027,.035,brass)
   }
   board(x,h-.09,z,w,.09,d+.05);box(x,h-.103,z+d/2+.01,w,.018,.036,brass)
 }
 function stock(type,x,y,z,w,h){
   if(type==='books'||type==='records'){
     let u=-w/2;
     while(u<w/2-.09){
       const b=.048+rand()*.069,t=h*(.62+.33*rand()),c=pick(goods);
       if(u+b>w/2)break;
       const depth=.17+rand()*.087;
       box(x+u+b/2,y,z,b-.005,t,depth,c);
       if(rand()<.71)box(x+u+b/2,y+t*.72,z+depth/2,b*.86,.018,.012,brass);
       if(type==='records'&&rand()<.3)box(x+u+b/2,y+.025,z+.144,.26,.27,.026,pick(goods));
       u+=b
     }
     return
   }
   const n=Math.max(1,Math.floor(w/(type==='wine'?.155:type==='shoe'?.54:.32)));
   for(let j=0;j<n;j++){
     const u=x+((j+.5)/n-.5)*w,t=h*(.64+.27*rand()),c=pick(goods);
     switch(type){
     case 'wine':{
       const b=pick([0x344327,0x622318,0x394d3a,0x8f4518,0x173333]);
       turn('bottle',u,y,z,.105,t,b);cyl(u,y+t*.23,z,.109,t*.29,pick([cream,0xb79b71,0x401e14]));cyl(u,y+t*.9,z,.052,t*.1,c);break
     }
     case 'pottery':turn(pick(['vase','bowl','pot']),u,y,z,.227,t,pick([0xd7c6ac,0x8c5c49,0x456569,0xf1e3c8]));break;
     case 'loaves':put('oval',u,y,z,.28,.14,.22,0xd78636);for(let i=-1;i<=1;i++)box(u+i*.053,y+.124,z,.015,.012,.09,cream,.3);break;
     case 'food':for(let a=-1;a<=1;a++)turn('oval',u+.08*a,y+(a===0?.065:0),z,.134,.125,pick([0x932d14,0xf8a434,0x91a02e]));break;
     case 'camera':box(u,y,z,.24,.156,.12,ink);box(u,y+.112,z,.25,.043,.127,steel);put('dial',u,y+.008,z+.095,.138,.138,.10,ink);put('rim',u,y+.008,z+.152,.135,.135,.24,steel);break;
     case 'hat':cyl(u,y,z,.29,.038,c);cyl(u,y+.03,z,.195,.124,c);cyl(u,y+.056,z,.201,.04,ink);break;
     case 'shoe':put('oval',u,y,z,.395,.064,.16,cream);put('oval',u,y+.036,z,.384,.128,.153,c);box(u-.096,y+.08,z,.135,.11,.14,c);break;
     case 'toy':turn('oval',u,y,z,.216,.21,c);turn('oval',u,y+.154,z,.175,.17,c);for(let q of [-1,1])turn('oval',u+q*.073,y+.27,z,.07,.074,c);break;
     default:box(u,y,z,w/n*.81,t,.215,c);box(u,y+t*.54,z+.109,w/n*.59,.053,.012,cream)
     }
   }
 }
 function cabinet(x,z,w,kind,h=3.28,tiers=5){
   const gap=(h-.81)/tiers;
   base(x,z,w,.49,.72);
   board(x,.72,z-.20,w-.08,h-.75,.056,0x301d17);
   for(const q of [-1,1]){
     board(x+q*(w/2-.04),.71,z,.078,h-.71,.45);
     board(x+q*(w/2-.04),.71,z+.235,.087,h-.71,.047);
     box(x+q*(w/2-.04),.76,z+.262,.012,h-.9,.014,brass)
   }
   for(let j=0;j<tiers;j++){
     const y=.74+j*gap;
     board(x,y,z,w-.11,.048,.428);
     stock(kind,x,y+.048,z+.032,w-.19,gap-.068);
     if(j%2===0)lamp(x,y+gap-.022,z+.165,w-.18,.016,.032)
   }
   board(x,h-.097,z,w+.04,.11,.55);
   board(x,h+.014,z,w+.08,.048,.59)
 }
 function back(kind,n=5,h=3.28,tiers=5){
   const width=7.1/n;
   for(let j=0;j<n;j++)cabinet((j-(n-1)*.5)*width,-2.46,width-.075,kind,h,tiers)
 }
 function side(kind,n=3){
   local(-3.65,.18,Math.PI/2,()=>{for(let j=0;j<n;j++)cabinet((j-(n-1)/2)*1.40,0,1.33,kind,3.12,5)})
 }
 function bar(x,z,w,style='wood'){
   base(x,z,w,.81,1.04);
   box(x,1.04,z,w+.09,.073,.92,style==='wood'?0x41271a:0xddd2b8,0,style==='wood'?'oak':'stone');
   lamp(x,.973,z+.448,w-.1,.024,.027);
   for(let u=x-w/2+.16;u<x+w/2-.12;u+=.105)box(u,.13,z+.446,.038,.76,.028,wood);
 }
 function stool(x,z){
   cyl(x,0,z,.41,.047,ink);cyl(x,.04,z,.083,.64,brass);cyl(x,.65,z,.414,.065,wood);
   turn('oval',x,.687,z,.404,.11,cloth);
   cyl(x,.214,z,.303,.025,brass)
 }
 function stools(n,z,step=1.05,x=0){for(let j=0;j<n;j++)stool(x+(j-(n-1)/2)*step,z)}
 function plant(x,z,h=1.38,y=0){model('plant',x,z,h,rand()*3,y)}
 function pendant(x,z,h=1.03){
   cyl(x,4-h+.18,z,.028,h-.18,ink);
   turn('shade',x,4-h,z,.54,.3,brass);
   put('oval',x,3.87-h,z,.225,.236,.225,0xffdd99,0,'lit')
 }
 function desk(x,z,w=2,d=.88){
   for(const q of [-1,1])for(const s of [-1,1])board(x+q*(w*.5-.108),0,z+s*(d*.5-.088),.107,.77,.107);
   board(x,.63,z,w-.14,.118,d-.12);board(x,.755,z,w,.095,d)
 }
 function coffee(x,z){
   model('cafe',x,z,.86,0,0,2.36,1.56)
 }
 function drink(x,z,y=1.113){turn('cup',x,y,z,.124,.142,cream);cyl(x,y+.132,z,.091,.006,0x412617)}
 function rug(x,z,w,d){
   box(x,.006,z,w,.016,d,cloth);
   for(let q of [-1,1])for(let r of [.10,.17]){
     box(x,.022,z+q*(d/2-r),w-.18,.005,.028,gold);
     box(x+q*(w/2-r),.022,z,.028,.005,d-.2,gold)
   }
 }
 function lounge(x=0){
   rug(x,.62,4.1,2.58);model('sofa',x,-.57,1.04,0,.025,3.22,1.22);
   model('low',x,1.05,.46,Math.PI/2,.024);plant(x-.47,1.05,.29,.484)
 }
 function frame(x,y,z,w,h,c){
   board(x,y,z,w,h,.09);box(x,y+.047,z+.055,w-.093,h-.094,.035,c);
   box(x,y+.074,z+.079,w-.147,h-.147,.018,brass);
   box(x,y+.09,z+.096,w-.18,h-.18,.019,c)
 }
 function hearth(){
   board(0,0,-2.35,2.26,1.62,.66);
   box(0,.095,-1.99,1.51,1.24,.13,ink);
   for(let j=-5;j<=5;j++)put('oval',j*.106,.17,-1.90,.14,.16+.47*rand(),.098,j%2?0xff5d0f:0xffbb37,0,'lit');
   board(0,1.62,-2.34,2.58,.151,.88);
   put('dial',0,2.06,-2.61,1.03,1.03,.08,cream);put('rim',0,2.04,-2.54,1.07,1.07,.35,brass);
   box(0,2.58,-2.525,.042,.327,.05,ink);box(.106,2.575,-2.52,.246,.032,.05,ink)
 }
 function rack(x,z,w){
   for(let q of [-1,1])cyl(x+q*w/2,0,z,.044,2.32,brass);
   box(x,2.24,z,w,.054,.052,brass);
   for(let u=x-w/2+.145;u<x+w/2-.1;u+=.19){
     const c=pick(goods);cyl(u,2.07,z,.022,.2,brass);
     put('oval',u,1.82,z,.164,.34,.54,c);box(u,.48+rand()*.23,z,.167,1.29,.487,c)
   }
 }
 function shelvingPair(kind){for(const q of [-1,1])cabinet(q*2.6,-2.43,1.75,kind)}
 function machine(x,z,y){
   box(x,y,z,.79,.62,.46,0x9b9d98);box(x,y+.12,z+.19,.7,.34,.105,ink);
   for(const q of [-1,1])cyl(x+q*.18,y+.31,z+.27,.078,.106,steel);
   for(let j=0;j<3;j++)turn('cup',x+(j-1)*.213,y+.62,z,.145,.15,cream)
 }
 function displayCase(x,z,w,kind){
   bar(x,z,w,'stone');
   for(let q of [-1,1])for(let r of [-1,1])cyl(x+q*(w/2-.09),1.11,z+r*.335,.034,.86,brass);
   for(let j=0;j<2;j++){
     board(x,1.115+j*.425,z,w-.09,.04,.725);
     stock(kind,x,1.16+j*.425,z+.105,w-.23,.34)
   }
   board(x,1.965,z,w,.055,.75);lamp(x,1.92,z+.32,w-.18,.03,.028)
 }
 function petals(x,z,h){
   turn('pot',x,0,z,.48,.48,wood);
   for(let n=0;n<11;n++){
     const u=x+rand()*.55-.275,v=z+rand()*.51-.255,t=h*(.63+.37*rand());
     cyl(u,.425,v,.027,t-.36,0x50722d);
     turn('oval',u,t,v,.19,.19,pick([0xf7e7c7,0xbf2738,0xf29642,0xf8ab98]))
   }
 }
 // Structural millwork, fixtures and site-specific room plans follow.
 for(const [x,z,a,w] of [[0,-2.747,0,7.94],[-3.94,0,Math.PI/2,5.46]]){
   local(x,z,a,()=>{
     board(0,0,0,w,.19,.085);
     board(0,3.69,.04,w,.18,.16);board(0,3.855,.10,w,.112,.28);
     if([0,1,6,11,12,14,19,25,29,38,42,46,48].includes(id)){
       board(0,.18,0,w,.85,.056);
       for(let i=-w/2+.08;i<w/2;i+=.58)board(i,.18,.05,.064,.86,.065);
       board(0,1.01,.04,w,.057,.14)
     }
   })
 }
 if(![2,7,8,18,20,21,23,31,37,39,40,41].includes(id))
   for(const x of [-3,-1,1,3])board(x,3.73,0,.153,.25,5.55);
 if([7,18,20,21,31,37,39,40,41].includes(id)){
   for(const z of [-1.25,1.2])for(const x of [-1.9,1.9])lamp(x,3.913,z,2.39,.058,.156,0xe1f7ff)
 }else if([6,12,14,19,38,42,43,46,48].includes(id)){
   cyl(0,3.23,.12,.043,.77,brass);
   for(let i=0;i<8;i++)local(0,.12,i*Math.PI/4,()=>{
     box(.354,3.226,0,.72,.048,.054,brass);
     turn('cup',.68,3.216,0,.163,.195,brass);
     put('oval',.68,3.36,0,.118,.204,.118,0xffdda8,0,'lit')
   })
 }else for(const x of [-2.29,0,2.29])pendant(x,id%2?-.53:.13,id%3===1?.82:1.06)
 switch(id){
 case 0:
   shelvingPair('wine');plaque('NIGHT OWL',0,2.15,-2.61,3.05);
   base(0,-2.36,2.98,.63,.94);machine(-.45,-2.35,.94);
   bar(-.65,-.5,4.48);stools(3,.41,1.03,-.86);drink(.08,-.49);drink(-1.9,-.45);
   coffee(2.31,1.08);plant(-3.16,1.71);side('pottery',2);break;
 case 1:
   hearth();shelvingPair('wine');side('wine',2);
   for(const x of [-1.57,1.63]){
     desk(x,.42,1.57,1.02);
     for(let q of [-1,1]){model('chair',x,.42+q*.92,1.006,q>0?Math.PI:0);turn('bowl',x,.85,.42+q*.31,.32,.085,cream)}
     turn('bottle',x+.45,.85,.41,.119,.38,0x3b5122)
   }break;
 case 2:
   rack(-1.45,-2.09,3.81);rack(-2.78,.19,1.68);
   for(let x of [1.42,2.47])for(let y of [0,1.32])model('washer',x,-2.03,1.32,0,y);
   model('counter',.59,.58,1.08);plaque('FRESH PRESS',-1.34,2.72,-2.56,3.44);break;
 case 3:
   back('loaves',4,2.69,4);displayCase(-.62,-.25,4.66,'loaves');plaque('BOULANGERIE',0,2.99,-2.59,3.46);
   coffee(2.26,1.32);plant(-3.21,1.41);break;
 case 4:
   shelvingPair('pottery');model('kitchen',0,-2.003,2.18,0,0,3.06,1.32);
   bar(0,-.29,6.22);stools(6,.53,1);
   for(let j=-2;j<=2;j++)turn('bowl',j,1.113,-.26,.33,.16,cream);
   for(let j=-3;j<=3;j++)box(j*.494,2.46,-1.16,.473,.98,.04,j%2?0x1d2938:0x7e2423);
   plaque('RAMEN',0,2.78,-1.10,2.13);break;
 case 5:
   for(let j=0;j<9;j++)petals(-3.19+j*.785,-1.51,1.24+rand());
   for(const x of [-3.18,2.94])for(const z of [-.32,.63,1.68])plant(x,z,1.19+rand());
   desk(-.32,.49,2.36);for(let j=-1;j<=1;j++)turn('vase',-.32+j*.52,.85,.5,.33,.61,cream);
   plaque('FLEUR',0,2.67,-2.59,2.61);break;
 case 6:case 46:
   if(id===6)back('books',5,3.52,6);else {hearth();shelvingPair('books')}
   side('books');rug(.35,.54,4.54,2.84);
   model('seat',-1.83,.32,1.14,.65,.024);
   if(id===6){
     model('sofa',1.11,-.73,1.03,-.13,.025);model('low',.64,.79,.48,1.57,.024);
     for(let j=0;j<4;j++)box(.61,.504+j*.065,.77,.46,.065,.31,goods[j],j*.11);
     for(let q of [-1,1])board(2.63+q*.29,0,-1.76,.06,3.08,.07);
     for(let j=0;j<9;j++)board(2.63,.21+j*.332,-1.76,.554,.05,.123)
   }else{desk(1.42,1.23,2.07);model('office',1.52,.29,1.16,0,.024)}
   plant(3.34,1.7);break;
 case 7:
   for(let j=0;j<6;j++)for(let y of [0,1.37])model('washer',-2.95+j*1.18,-2.04,1.37,0,y);
   plaque('SPIN CITY',0,3,-2.64,3.05);desk(.4,.68,3.6,1.12);model('bench',-3.29,.77,.98,1.57);break;
 case 8:
   for(const x of [-2.38,0,2.38]){
     frame(x,.96,-2.65,1.79,2.27,0x8499a0);base(x,-2.29,1.89,.57,.94);
     for(let j=-2;j<=2;j++)turn('bottle',x+.245*j,.94,-2.22,.114,.27,pick(goods));
     for(let q of [-1,1])lamp(x+q*.9,1.16,-2.44,.043,1.87,.042);
     model('seat',x,-.23,1.11);cyl(x,0,.52,.66,.047,steel)
   }model('bench',-3.32,1.71,.82,1.57);break;
 case 9:
   back('records',5,2.51,4);side('records');
   plaque('VINYL',0,2.84,-2.57,2.51);displayCase(-.84,.36,3.57,'records');
   for(let j=0;j<4;j++)put('dial',2.32,1.12+j*.35,.28,.76,.76,.071,ink);
   base(2.32,.22,1.06,.4,1.23);board(2.32,1.08,.15,1.06,1.91,.14);break;
 case 10:
   rack(.47,-2.14,5.38);local(-3.29,.28,Math.PI/2,()=>rack(0,0,3.47));
   frame(-3.21,.2,-2.6,1.18,2.84,0x979f9d);model('bench',-.45,.76,.89);model('counter',2.59,.31,.91);break;
 case 11:
   cabinet(-2.7,-2.42,1.46,'goods');side('goods',2);
   for(let j=0;j<5;j++){
     const x=-1.21+j*1.01,y=1.71+(j%2)*.74;
     put('dial',x,y,-2.63,.85,.85,.13,cream);put('rim',x,y,-2.53,.87,.87,.52,brass);
     box(x,y+.42,-2.49,.027,.29,.036,ink);box(x+.082,y+.40,-2.48,.21,.036,.036,ink)
   }desk(1.68,.75,2.77);model('chair',1.89,-.13,1.02);displayCase(-1.52,.37,2.49,'pottery');break;
 case 12:case 43:
   shelvingPair(id===12?'books':'pottery');base(0,-2.34,3.13,.61,.68);
   lounge(.32);model('seat',-2.39,.93,1.15,1);plant(3.06,-.54,1.75);
   if(id===43)for(let j=-2;j<=2;j++)local(-3.68,j*.79,Math.PI/2,()=>board(0,.24,0,.63,3.31,.052,0xded0b4));
   break;
 case 13:
   for(let j=-1;j<=1;j++)model('kitchen',j*2.13,-1.98,2.34,0,0,1.97,1.42);
   model('fridge',-3.42,-1.91,2.06);bar(0,.39,3.45,'stone');stools(3,1.2);
   turn('bowl',.63,1.113,.29,.42,.19,cream);plant(-.98,.34,.39,1.113);break;
 case 14:
   rug(.14,.23,3.76,4.18);model('bed',0,-.78,1.29,0,.024,2.74,3.64);
   for(let q of [-1,1]){base(q*1.84,-1.89,.78,.71,.74);turn('vase',q*1.84,.74,-1.92,.3,.51,cream);turn('shade',q*1.84,1.21,-1.92,.48,.34,gold)}
   model('bench',0,1.53,.82);plant(3.21,.27);break;
 case 15:
   base(0,-2.37,3.64,.58,.71);shelvingPair('records');model('sofa',-2.81,.27,1.04,1.57);
   desk(.79,.79,3,1.62);box(.79,.85,.79,2.84,.052,1.47,0x215043);
   for(let j=0;j<11;j++)turn('oval',.82+rand(),.902,.43+.69*rand(),.112,.112,goods[j]);break;
 case 16:
   back('pottery',4,3.18,4);side('pottery',2);desk(.34,.28,3.33,1.27);
   stock('pottery',.36,.85,.22,2.64,.73);stools(2,1.43,1.45);break;
 case 17:case 39:{
   for(const x of [-2.45,0,2.45]){
     frame(x,.92,-2.63,1.98,2.33,cream);
     for(let j=0;j<9;j++)box(x+rand()*1.1-.55,1.17+rand()*.7,-2.501+j*.005,.18+rand()*.55,.33+rand()*.99,.013,pick(goods))
   }
   if(id===17){desk(-1.37,.24,2.24);stock('pottery',-1.41,.85,.25,1.31,.5);stool(-1.4,1.18);model('tool',2.43,-.96,1.12)}
   else{model('bench',-.65,1.21,.79);box(2.22,0,.19,1.05,.86,.86,cream);model('statue',2.22,.2,1.45,0,.86,.93,.83)}
   break}
 case 18:case 21:{
   back('books',5,2.31,3);const x=id===18?.1:1.62,z=id===18?.61:1.23;
   desk(x,z,2.42,1.12);model('office',x,z-1,1.16);
   if(id===21)model('desk',-1.89,-.1,1.62,.23,0,2.71,2.34);
   else {model('tool',-2.73,.17,1.11);for(let j=0;j<6;j++)cyl(-2.72+.14*j,0,1.24,.13,1.22+.11*rand(),cream)}
   plant(3.23,-.67);break}
 case 19:
   desk(0,.18,4.23,1.49);for(const q of [-1,1])for(const x of [-1.48,0,1.48])model('office',x,.18+q*1.21,1.16,q>0?Math.PI:0);
   for(const x of [-3,3])plant(x,-1.61,1.81);break;
 case 20:
   plaque('CLINIC',0,2.27,-2.65,2.77);model('counter',.4,-1.23,1.13);
   for(let i=0;i<4;i++)model('seat',-2.33+i*1.27,1.27,.96,Math.PI);plant(3.28,-1.4);break;
 case 22:
   for(let j=-7;j<=7;j++)box(j*.44,.29,-2.53,.32,3.18,.18+rand()*.25,0x272331);
   for(let q of [-1,1]){box(q*2.21,0,-1.59,.86,2.28,.57,ink);
     for(const y of [.21,1.18])put('dial',q*2.21,y,-1.27,.58,.58,.127,steel)}
   desk(0,-.31,3.21,1.04);model('office',0,1.15,1.22,Math.PI);
   for(let j=0;j<21;j++)lamp((j-10)*.119,.852,-.046,.061,.035,.06,pick(goods));break;
 case 23:
   for(let j=0;j<6;j++){
     const x=(j-2.5)*1.14,c=pick([0xde3441,0x3386ce,0x9857d2,0xe9903b]);
     box(x,0,-1.9,1.02,2.47,.95,ink);box(x,.96,-1.33,1.02,.18,.43,c);lamp(x,2.07,-1.406,.94,.29,.07,c);lamp(x,1.21,-1.41,.78,.68,.04,0x28649b);
     for(let k=-2;k<=2;k++)cyl(x+k*.12,1.14,-1.22,.072,.046,brass)
   }stools(3,.17,2.27);model('bench',-3.44,1.36,.89,Math.PI/2);break;
 case 24:case 25:case 29:
   if(id===25){
     for(let i=-2;i<=2;i++){cyl(i*1.36,0,-1.86,1.09,2.4,0xb56b38);turn('oval',i*1.36,2.11,-1.86,1.089,.69,0xcf8143);
       for(const y of [.21,1.98])cyl(i*1.36,y,-1.86,1.12,.071,brass)}
   }else if(id===24)back('pottery',4,2.83,4);
   else {shelvingPair('wine');base(0,-2.39,3.27,.56,.88)}
   bar(0,-.24,5.62);stools(5,.61);
   for(let i=-2;i<=2;i++)if(id===24)turn('bowl',i,1.113,-.24,.32,.14,cream);else drink(i,-.24);
   if(id===29){model('cafe',-2.04,1.97,.70,0,0,2.16,1.38);plant(3.13,1.64,1.3)}
   else plaque(id===24?'SUSHI':'COPPER',0,3.04,-2.56,2.69);
   break;
 case 26:
   back('pottery',4,2.44,3);displayCase(-.6,-.32,4.94,'food');coffee(2.47,1.41);plaque('GELATO',0,2.77,-2.62,3.03);break;
 case 27:
   back('goods');side('wine');displayCase(.17,.27,3.02,'food');plant(3.1,-.48);break;
 case 28:
   bar(0,-1.37,5.28,'stone');stools(5,-.49);
   coffee(-1.85,1.58);coffee(1.85,1.58);plaque('ROUTE 66',0,2.12,-2.58,3.8);
   for(let j=-3;j<=3;j++)lamp(j*.99,1.69,-2.57,.8,.052,.047,0xff4732);break;
 case 30:case 31:case 32:case 33:case 35:case 49:{
   const kind=({30:'goods',31:'shoe',32:'hat',33:'camera',35:'toy',49:'records'})[id];
   back(kind,id===31?4:5,3.21,id===31?4:5);side(kind,2);
   if(id===30){model('tool',-1.86,.25,1.26);desk(.93,.24,2.93);stock('goods',.93,.85,.21,2.43,.44)}
   else if(id===35){model('parcel',2.67,.34,.57);model('parcel',2.74,1.07,.37,.2);for(let j=-1;j<=1;j++){base(j*1.36,.3,1.11,.93,.88);turn('oval',j*1.36,.88,.32,.62,.64,goods[4+j])}}
   else {displayCase(.27,.31,3.43,kind);plant(3.17,1.29)}
   break}
 case 34:
   side('goods');desk(0,-1.73,3.49);model('tool',2.49,-1.82,1.27);
   for(const x of [-1.16,1.16]){put('rim',x,1.42,-2.53,1.39,1.39,.41,ink);put('dial',x,2.061,-2.51,.139,.139,.17,steel)}
   box(0,2.07,-2.47,2.32,.078,.084,cloth);model('bench',.22,1.12,.79);break;
 case 36:
   for(let j=-8;j<=8;j++)cyl(j*.424,0,-2.42,.451,3.72,0x6e1824);
   plaque('CINEMA',0,2.59,-1.99,3.56);
   for(let j=-3;j<=3;j++)model('seat',j*.95,.46,1.03);
   break;
 case 37:
   box(0,.43,-2.41,6.93,2.94,.47,0x184961);base(0,-1.99,7,.67,.7);
   for(let j=0;j<35;j++)put('oval',rand()*5.8-2.9,.93+rand()*2,-1.98+rand()*.4,.33,.138,.12,pick(goods));
   for(let j=-4;j<=4;j++)model('shrub',j*.726,-1.76,.69,.05,.7,.61,.48);
   model('bench',.03,1.12,.83);break;
 case 38:case 48:
   shelvingPair(id===38?'pottery':'books');desk(.03,-.36,4.69,.97);
   plaque(id===38?'GRAND HOTEL':'CITY BANK',0,2.23,-2.56,2.96);
   if(id===48)model('seat',-2.91,1.47,1.03,.54);
   if(id===38)model('seat',-2.36,1.49,1.05,.5);else for(const x of [-1.52,0,1.52]){cyl(x,0,1.46,.29,.056,ink);cyl(x,.05,1.46,.058,.96,brass)}
   plant(3.18,1.46);break;
 case 40:
   for(const x of [-2.49,.02,2.49]){cyl(x,.55,-.92,.62,1.68,0x82272a);cyl(x,2.23,-.92,.027,1.77,steel);cyl(x,1.89,-.92,.633,.14,ink)}
   rug(0,.17,6.61,3.57);model('bench',-1.3,1.98,.73);break;
 case 41:
   for(let j=-2;j<=2;j++)frame(j*1.41,.32,-2.62,1.39,2.96,0x8b9da2);
   board(0,1.18,-2.18,7.15,.063,.076);
   for(const x of [-3,0,3])cyl(x,0,-2.18,.046,1.19,brass);
   model('bench',-3.31,.62,.8,Math.PI/2);break;
 case 42:hearth();shelvingPair('books');side('books',2);lounge(.57);plant(3.26,1.63);break;
 case 44:
   for(let j=-10;j<=10;j++)cyl(j*.347,0,-2.45,.382,3.72,0x701223);
   model('seat',-1.95,-1,1.04);desk(-2,-1.46,2.31,.66);
   for(let j=-1;j<=1;j++){cyl(1.36+j*.68,0,-1.22,.62,.64,cloth);cyl(1.36+j*.68,.607,-1.22,.63,.071,cream)}
   for(const x of [-1.58,1.63]){cyl(x,0,1.29,.12,.78,brass);cyl(x,.78,1.29,.99,.10,wood);stool(x-.93,1.24)}
   break;
 case 45:
   for(let j=-4;j<=4;j++){const x=j*.787;model('shrub',x,-1.88,1.42+rand(),j,0,.77,1.21)}
   desk(.06,.13,3.43,.97);
   for(let j=-2;j<=2;j++)plant(j*.65,.14,.57,.85);
   for(const x of [-2.82,2.82])for(let j=0;j<3;j++)plant(x,j*1.12-.47,1+rand()*.53);
   break;
 case 47:
   back('goods',4,2.53,4);model('tool',-2.74,.14,1.08);desk(.42,.45,3.41);
   for(let j=0;j<7;j++)board(.37,.85+.057*j,.46,2.6-j*.16,.057,.32);
   for(let j=0;j<4;j++)board(3.14+j*.128,0,-.59,.09,2.12+.2*j,.43);break;
 default:throw Error('Unknown room '+id)
 }
 if(displays[id]){
   const [type,x,y,z,w,a]=displays[id],h=w*9/16;
   local(x,z,a,()=>{
     box(0,y-h/2-.029,-.047,w+.065,h+.058,.08,ink);
     box(0,y-h/2,-.004,w,h,.008,0x132131,0,'screen');
     if(type===2){
       box(0,.85,.169,w+.066,.027,.379,steel);
       box(0,.878,.135,w-.016,.005,.175,ink);
       box(0,.878,.274,w*.37,.005,.07,0x63646a)
     }else box(0,y-.107,-.129,w*.37,.214,.129,ink)
   })
 }
 return {items,wall,wood,cloth,wallMap,floorMap,finishes}
}
return {build,shape,lettering}
})();
