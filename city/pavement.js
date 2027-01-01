'use strict';
// One material for all roads and one for the instanced sidewalk slabs.
// Wet reflections use the street grid and the actual building footprints.
// No secondary render of the city or the window shaders.
function groundSurfaces(skyDay,clock){
 const wet={value:.78};
 const data=new Uint8Array(7*5*4);
 for(const b of cityBlocks){
   const floors=b.built?3+Math.floor(rand(b.h*17+3)*10):3+Math.floor(7*rand(31+b.h));
   data.set([b.built?10:7,Math.round(floors*3.5+(b.built?b.base+4.71:.14)),b.h+3,255],b.h*4)
 }
 const blocks=new T.DataTexture(data,7,5);blocks.needsUpdate=true;
 // Tileable value noise at four scales in a single small texture.
 let seed=7961;
 const noise=new Uint8Array(256*256*4);
 for(let i=0;i<noise.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   noise[i]=seed>>>24
 }
 const grain=new T.DataTexture(noise,256,256);
 grain.wrapS=grain.wrapT=T.RepeatWrapping;
 grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.needsUpdate=true;
 const uniforms={skyDay,clock,wet,blocks:{value:blocks},grain:{value:grain},asphalt:{value:picture('city/road.jpg',false)},stone:{value:picture('city/concrete_pavement_02.jpg',false)}};
 const vertexShader=`varying vec3 loc;
 void main(){
   vec4 p=vec4(position,1.);
   #ifdef USE_INSTANCING
     p=instanceMatrix*p;
   #endif
   vec4 wp=modelMatrix*p;loc=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;
 }`;
 const common=`varying vec3 loc;
 uniform sampler2D asphalt,stone,grain,blocks;
 uniform float wet,skyDay,clock;
 float hash(vec2 p){
   vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 float sq(float x){return x*x;}
 float noise(vec2 p){return texture2D(grain,p/256.).x;}
 float stains(vec2 p){
   return noise(p*.91)*.47+noise(2.43*p)*.29+noise(7.6*p)*.16+noise(26.*p)*.08;
 }
 float edge(float d,float w){return 1.-smoothstep(-w,w,d);}
 vec3 info(vec2 block){
   if(any(greaterThan(abs(block),vec2(3.,2.))))return vec3(12.,28.,12.);
   return floor(texelFetch(blocks,ivec2(block)+ivec2(3,2),0).xyz*255.+.5);
 }
 // Reflect an analytic skyline with lit and dark windows. Trace only
 // the first few street blocks. Small surface perturbations break up
 // the reflected window edges and the warm lamp streaks.
 vec3 mirror(vec2 x,vec3 ray,float grit){
   vec2 r=ray.xz;
   vec2 cell=floor(x/40.+.5);
   vec2 inv=1./(r+vec2(.00001));
   vec3 result=mix(vec3(.23,.24,.36),vec3(.74,.84,.96),skyDay);
   for(int j=0;j<4;j++){
     vec3 b=info(cell);
     vec2 mid=cell*40.-x;
     vec2 v=mid*inv,halfSize=abs(inv)*b.x;
     vec2 nearSide=v-halfSize,farSide=v+halfSize;
     float t=max(nearSide.x,nearSide.y);
     if(t>=0.&&t<min(farSide.x,farSide.y)){
       float y=t*ray.y;
       if(y<b.y){
         vec2 p=t*r-mid;
         float u=(nearSide.x>nearSide.y?p.y:p.x)/3.93;
         vec2 grid=vec2(u,y/3.5);
         vec2 f=abs(fract(grid)-.5);
         float bit=hash(floor(grid)+cell*21.);
         float glass=(1.-smoothstep(.26,.44,f.x))*(1.-smoothstep(.28,.48,f.y));
         float shop=y<4.5&&b.x==10.?1.:0.;
         float lit=step(.56-.37*shop,bit);
         vec3 tint=mix(vec3(.39,.53,.72),vec3(1.,.61,.28),step(.27,hash(floor(grid)+11.)));
         result=mix(vec3(.095,.107,.15)+glass*tint*lit*(.56+.57*shop),vec3(.27,.30,.33)+glass*.23,skyDay);
         result=mix(result,vec3(.28,.31,.4)+skyDay*.44,smoothstep(35.,140.,t));
       }
       break;
     }
     vec2 exitAt=v+abs(inv)*20.;
     if(exitAt.x<exitAt.y)cell.x+=sign(r.x);else cell.y+=sign(r.y);
   }
   return result*(1.-.16*grit);
 }
 vec3 finishGround(vec3 c,vec2 world,float water,float film,float grainy,float oil,float rim,float shadow){
   vec3 v=normalize(cameraPosition-loc);
   vec3 ray=vec3(-v.x,v.y,-v.z);
   float fres=pow(clamp(1.-abs(v.y),0.,1.),3.);
   float dist=distance(loc,cameraPosition);
   float dark=wet*(.08+.26*film)+.19*water;
   c*=1.-dark;
   c*=1.-.21*rim;
   if(water>.01&&dist<67.){
     vec2 n=texture2D(grain,world*.078).yz-.5;
     n+=.23*(texture2D(grain,world*.021).zy-.5);
     ray.xz+=n*(.018+.09*(1.-water));
     ray.y+=.014*n.x;
     vec3 spec=mirror(world,ray,grainy);
     c=mix(c,spec,water*(.32+.58*fres)*(1.-smoothstep(39.,66.,dist)));
   }
   // Local street lights. Positions match motion.js in each orientation.
   vec2 block=floor(world/40.+.5),rel=world-40.*block;
   bool east=abs(rel.x)>abs(rel.y);
   float side=sign(east?rel.x:rel.y);
   float pole=info(block).x==10.?-3.49:east?10.:-10.;
   vec2 offset=(east?vec2(15.32,-pole):vec2(pole,15.32))*side-rel;
   vec3 toLight=vec3(offset.x,5.,offset.y);
   float glint=max(0.,dot(normalize(toLight),ray));
   float brightness=1./(1.+.08*dot(offset,offset));
   float gleam=pow(glint,48.+water*160.)*(.04+film*.16+water*.73);
   vec3 orange=vec3(1.,.613,.30)*(1.-skyDay);
   c+=orange*(brightness*.19+gleam*(.26+brightness*1.6));
   if(oil>.01){
     float phase=oil*14.+v.y*19.+grainy*2.;
     vec3 iridescence=.5+.5*cos(phase+vec3(0.,2.3,4.4));
     c=mix(c,c*.57+iridescence*(.07+.11*fres+.04*wet),oil);
   }
   c*=shadow;
   return mix(c,mix(vec3(.395,.39,.5),vec3(.78,.85,.91),skyDay),1.-exp(-.00004*dist*dist));
 }`;
 const road=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:common+`
 void main(){
   vec2 world=loc.xz;
   vec2 p=mod(world,40.)-20.;
   bool vert=abs(p.x)<abs(p.y);
   vec2 uv=vert?p:p.yx;
   vec2 along=vert?world:world.yx;
   float w=abs(uv.x),l=abs(uv.y);
   float fw=clamp(length(fwidth(world))*.55,.003,.16);
   float dirt=stains(world);
   vec3 a=texture2D(asphalt,world*.45).rgb;
   vec3 b=texture2D(asphalt,world.yx*.092+.17).rgb;
   float grit=clamp(.5+4.*(a.r-.35)+1.5*(b.g-.32),0.,1.);
   float grit2=texture2D(grain,world*.36).g;
   float gutter=smoothstep(4.04,5.05,w);
   float lane=abs(w-2.2);
   float rut=exp(-sq((lane-.77)/.22));
   float wear=smoothstep(5.2,8.3,l)*rut;
   vec3 c=vec3(.136,.145,.169)*(.68+grit*.77+.42*grit2)+vec3(.068,.08,.085)*(dirt-.5);
   c*=1.+skyDay*.93;
   c*=1.-.24*wear;
   // Breaks in weathered bitumen, rough repair seams and road paint.
   float fissure=abs(noise(world*1.9)+noise(world*7.9)*.24+.051*grit2-.59);
   c*=1.-.48*edge(fissure-.016,.012+fw*.49)*smoothstep(.56,.71,dirt)*(1.-smoothstep(.018,.08,fw));
   float repair=max(abs(fract(along.x*.28)-.44)-.172,abs(fract(along.y*.104)-.6)-.19);
   repair+=(dirt-.5)*.058;
   if(hash(floor(along*vec2(.28,.104)))<.19)c*=1.-.18*edge(repair,.008)-.17*edge(abs(repair)-.005,.006);
   float fleck=smoothstep(.14,.42,.28*grit2+.27*grit+.53*dirt);
   float stripe=edge(abs(w-.13)-.053,fw)*smoothstep(6.98,7.06,l);
   float white=edge(abs(w-3.94)-.066,fw)*smoothstep(7.,7.15,l);
   float crosswalk=edge(abs(l-6.03)-.85,fw)*edge(abs(fract(uv.x*1.04)-.5)-.228,fw)*edge(w-4.48,fw);
   float stopLine=edge(abs(l-7.19)-.123,fw)*edge(abs(w-2.07)-1.88,fw)*step(0.,(vert?-1.:1.)*uv.x*uv.y);
   float paint=clamp(stripe+white+crosswalk+stopLine,0.,1.)*(.48+.33*grit)*fleck*(1.-.47*wear);
   c=mix(c,mix(vec3(.69,.69,.65),vec3(.94,.63,.18),stripe)*(.72+.52*skyDay),paint);
   // Crumbled gutter, silt, and cast iron storm drains.
   c=mix(c,vec3(.25,.184,.132)*(.55+grit+.92*skyDay),gutter*(.23+.7*dirt));
   float drain=max(abs(w-4.8)-.21,abs(l-9.42)-.33);
   float iron=edge(drain,fw);
   float bars=smoothstep(.34,.53,fract(along.y*12.));
   c=mix(c,mix(vec3(.043),vec3(.24,.215,.20),max(bars,smoothstep(-.036,-.025,drain))),iron);
   float cover=length(uv-vec2(-1.65,13.));
   if(cover<.43){
     float tread=step(.54,fract((uv.x+uv.y)*18.))*step(.34,fract((uv.x-uv.y)*19.));
     vec3 metal=vec3(.17,.16,.16)*(.73+.51*grit+.4*tread)*(1.+skyDay);
     c=mix(c,metal*(1.-.64*edge(abs(cover-.34)-.019,fw)),edge(cover-.395,fw));
   }
   float basin=dirt+.19*gutter+.085*wear+.047*grit2-.06*paint;
   float shore=basin-(.94-wet*.32);
   float film=smoothstep(-.22,.01,shore)*wet;
   float water=smoothstep(-.017,.028,shore)*(1.-iron)*smoothstep(.04,.39,wet);
   // Small rainbow oil patches favour stopping lanes, never every puddle.
   float oil=stains(along*vec2(2.6,1.7)+17.)-.755+.07*(1.-smoothstep(.24,.76,lane))+.08*exp(-sq((l-8.4)*.52));
   float slick=smoothstep(-.025,.114,oil)*smoothstep(5.,8.,l)*(1.-gutter);
   gl_FragColor=vec4(finishGround(c,world,water,film,grit,slick,.8*exp(-sq(shore/.019)),1.-.41*smoothstep(4.88,5.15,w)),1.);
 }`});
 const plaza=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:common+`
 void main(){
   vec2 world=loc.xz,local=mod(world+20.,40.)-20.;
   float w=max(abs(local.x),abs(local.y));
   vec2 slab=world/1.49;
   vec2 u=abs(fract(slab)-.5);
   vec3 tex=texture2D(stone,world/7.45).rgb;
   float dirt=stains(world+.32);
   float grit=texture2D(grain,world*.54).x;
   // The raised lip wraps the slab. Carry the same aggregate and joints
   // down its vertical face, with a muddy band at the gutter.
   float band=abs(w-14.5);
   if(w>14.698&&w<14.91){
     float u=abs(local.x)>abs(local.y)?local.y:local.x;
     float gap=abs(fract(u*.805+.21)-.5);
     float fw=clamp(fwidth(u)*.44,.001,.083);
     float course=hash(floor(vec2(u*.805+.21,w*.42)));
     float shade=.57+.36*smoothstep(.024,.155,loc.y);
     float top=smoothstep(.148,.152,loc.y);
     vec3 edgeColor=(.22+.11*course+.21*grit+.55*(tex-.42))*vec3(.93,.905,.861);
     edgeColor*=shade*(.64+.59*skyDay);
     edgeColor*=1.-.51*edge(gap-.005,fw);
     edgeColor*=1.-.19*smoothstep(.51,.67,dirt);
     edgeColor+=vec3(.098)*edge(abs(w-14.89)-.009,fw)*top;
     edgeColor*=1.-.51*(1.-smoothstep(.01,.12,loc.y));
     gl_FragColor=vec4(finishGround(edgeColor,world,0.,.51,grit,0.,0.,.92),1.);
     return;
   }
   float joint=.5-max(u.x,u.y);
   float fw=clamp(fwidth(joint),.001,.15);
   vec3 c=(vec3(.212,.219,.251)+.85*(tex-.42)+.063*grit)*(.86+.2*hash(floor(slab)));
   c*=1.+skyDay*1.12;
   c*=1.-.43*edge(joint-.006,fw);
   c+=.041*edge(abs(joint-.011)-.004,fw);
   float soil=smoothstep(.44,.75,dirt)*(.46+.54*grit);
   c=mix(c,vec3(.148,.114,.087)*(1.+skyDay),soil*(.31+.45*exp(-band*3.)));
   float puddle=dirt+.09*exp(-band*2.5)-.98+.25*wet;
   float water=smoothstep(-.015,.04,puddle)*smoothstep(.1,.5,wet);
   float shade=1.-.45*exp(-max(0.,w-info(floor(world/40.+.5)).x)*1.9);
   gl_FragColor=vec4(finishGround(max(c,.04),world,water,wet*soil,grit,0.,exp(-sq(puddle/.018)),shade),1.);
 }`});
 return {road,plaza,wet}
}
