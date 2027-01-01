'use strict';
// RGB encodes the rendered colour, alpha the camera-axis distance.
const Fields=(()=>{
const vertexShader=`
uniform vec2 span;
varying vec3 p,eye;
varying float vz;
void main(){
 vec4 pt=modelViewMatrix*vec4(position,1.);
 vz=pt.z;
 vec3 delta=cameraPosition-modelMatrix[3].xyz;
 eye=vec3(dot(delta,normalize(modelMatrix[0].xyz)),dot(delta,normalize(modelMatrix[1].xyz)),dot(delta,normalize(modelMatrix[2].xyz)));
 p=vec3((uv-.5)*span,0.);
 gl_Position=projectionMatrix*pt;
}`;
const unit=new THREE.PlaneGeometry(1,1);
function make(kind){
 const span={value:new T.Vector2(kind?5.6:8,4)};
 const material=new T.ShaderMaterial({defines:{WINDOW_QUAD:1},vertexShader,fragmentShader:photoShader,uniforms:{
   sheetDepth:{value:null},splitSheet:{value:0},hero:{value:null},depthMap:{value:null},activeView:{value:new T.Vector4()},daylight:{value:0},
   span,stack:{value:null},distant:{value:null},districtCell:{value:new T.Vector4()},
   device:{value:new T.Vector4()},deviceInfo:{value:new T.Vector4()},
   coarseMix:{value:0},region:{value:new T.Vector4()},side:{value:kind},reveal:{value:0},lum:{value:1}
 }});
 const pane=new T.Mesh(unit,material);
 pane.scale.set(span.value.x,4,1);
 pane.position.set(kind===1?4:0,2,kind===0?2.8:0);
 if(kind===1)pane.rotation.y=Math.PI/2;
 return pane
}
// The capture rectangles are in top-left bake coordinates. The WebGL
// texture is flipped once on upload. Both windows project into this field.
const stackGLSL=`
uniform highp sampler2D sheetDepth;
uniform float splitSheet;
float axial(highp sampler2D photos,vec2 q,bool splitZ){
 return splitZ?textureLod(sheetDepth,q,0.).r:textureLod(photos,q,0.).a;
}
struct Line {
 vec2 start,stepUV,low,high;
 float base,rate;
};
Line makeLine(vec3 ro,vec3 rd,vec2 angles,vec4 rect,vec4 region,vec2 res){
 vec2 a=radians(angles);
 float sn=sin(a.x),cs=cos(a.x),s=sin(a.y),c=cos(a.y);
 vec3 axis=vec3(sn*c,s,cs*c);
 vec3 right=vec3(cs,0.,-sn)/(8.*abs(cs)+5.6*abs(sn));
 vec3 up=vec3(-sn*s,c,-cs*s)/(4.*c+abs(s)*(8.*abs(sn)+5.6*abs(cs)));
 vec2 full=region.z<.5?vec2(240.,60.):res;
 vec2 size=region.zw*rect.zw/full;
 vec2 corner=region.xy+region.zw*vec2(rect.x,full.y-rect.y-rect.w)/full;
 return Line(corner+size*(.5+vec2(dot(ro,right),dot(ro,up))),
             size*vec2(dot(rd,right),dot(rd,up)),corner+.5/res,
             corner+size-.5/res,5.5-dot(ro,axis),-dot(rd,axis));
}
vec2 coordAt(Line l,float t){return clamp(l.start+t*l.stepUV,l.low,l.high);}
const float depthScale=11.*255./254.;
vec4 projectPhoto(highp sampler2D photos,vec4 region,vec3 ro,vec3 rd,vec2 tile,bool farView){
 vec2 angles=vec2(tile.x==0.?-55.:tile.x==4.?145.:(tile.x-1.)*45.,
                  tile.y==0.?-60.:tile.y==4.?60.:(tile.y-2.)*26.);
 vec4 rect=vec4(tile.x*256.,tile.y==1.?0.:tile.y==2.?128.:272.,256.,tile.y==2.?144.:128.);
 if(tile.y==0.||tile.y==4.)rect=vec4((tile.x+(tile.y==4.?5.:0.))*128.,400.,128.,80.);
 if(farView){
   if(tile.y==2.)rect=vec4(tile.x*48.,0.,48.,24.);
   else if(tile.y==1.||tile.y==3.)rect=vec4(tile.x*24.+(tile.y==3.?120.:0.),24.,24.,12.);
   else rect=vec4(tile.x*24.+(tile.y==4.?120.:0.),36.,24.,10.);
 }
 vec2 res=vec2(textureSize(photos,0));
 if(!farView)rect*=res.xyxy/vec4(1280.,720.,1280.,720.);
 Line l=makeLine(ro,rd,angles,rect,region,res);
 if(l.rate<.12)return vec4(0.);
 // A ray almost parallel to the capture axis crosses fewer texels.
 float stride=farView?1.30:clamp(3.3/max(1.,length(l.stepUV*res)),.15,.52);
 float t=0.,previous=0.,gap=0.;
 for(int i=0;i<72;i++){
   vec2 q=l.start+t*l.stepUV;
   if(any(lessThan(q,l.low-.5/res))||any(greaterThan(q,l.high+.5/res)))break;
   float depth=axial(photos,clamp(q,l.low,l.high),!farView&&splitSheet>.5)*depthScale;
   float diff=depth-(l.base+t*l.rate);
   if(depth<11.04&&diff<.023&&gap>=-.023){
     float hit=mix(previous,t,clamp(gap/max(.0001,gap-diff),0.,1.));
     vec2 coord=coordAt(l,hit);
     vec4 raw=texelFetch(photos,ivec2(coord*res),0);
     if(!farView&&splitSheet>.5)raw.a=texelFetch(sheetDepth,ivec2(coord*res),0).r;
     float expected=l.base+hit*l.rate;
     if(abs(raw.a*depthScale-expected)<(farView?.72:.13)){
       // Tighten the district reconstruction kernel continuously around
       // texel centres. Keep depth intersections on the original ray.
       vec2 f=fract(coord*res-.5);
       vec2 sampleUV=farView?coord+.57*(f*f*(3.-2.*f)-f)/res:coord;
       vec4 filtered=textureLod(photos,clamp(sampleUV,l.low,l.high),0.);
       if(!farView&&splitSheet>.5)filtered.a=textureLod(sheetDepth,coord,0.).r;
       // Never blend a foreground color with a distant pixel at a silhouette.
       float edge=.78*smoothstep(.08,.34,abs(filtered.a-raw.a)*depthScale);
       return vec4(mix(filtered.rgb,raw.rgb,farView?.42*edge:edge),hit+.001);
     }
   }
   gap=diff;previous=t;t+=stride;
   if(t>10.65)break;
 }
 return vec4(0.);
}
// Each octant has a clean RGB-D capture. Search its continuous depth
// surface only when the furnished views cannot see the requested point.
vec4 uncovered(highp sampler2D photos,vec4 region,vec3 ro,vec3 rd,bool farView){
 float col=rd.x<0.?(rd.z<0.?0.:1.):(rd.z<0.?3.:2.);
 float row=rd.y<0.?1.:0.;
 vec2 res=vec2(textureSize(photos,0));
 Line l=makeLine(ro,rd,vec2(45.+90.*col,mix(-32.,32.,row)),
                 farView?vec4((col+4.*row)*30.,46.,30.,14.):
                 vec4(col*320.,480.+row*120.,320.,120.)*(res.xyxy/vec4(1280.,720.,1280.,720.)),region,res);
 float lo=0.,hi=10.6;
 for(int j=0;j<9;j++){
   float t=(lo+hi)*.5;
   vec2 q=l.start+l.stepUV*t;
   float depth=axial(photos,coordAt(l,t),!farView&&splitSheet>.5)*depthScale;
   if(any(lessThan(q,l.low))||any(greaterThan(q,l.high))||depth>11.025||depth<=l.base+t*l.rate)hi=t;
   else lo=t;
   if(farView&&j==5)break;
 }
 vec2 at=coordAt(l,lo);
 vec4 pixel=textureLod(photos,at,0.);
 if(!farView&&splitSheet>.5)pixel.a=textureLod(sheetDepth,at,0.).r;
 if(pixel.a>.993){
   // The silhouette can be narrower than a district texel.
   at=mix(at,(l.low+l.high)*.5,farView?.15:.025);
   pixel=textureLod(photos,at,0.);
   if(!farView&&splitSheet>.5)pixel.a=textureLod(sheetDepth,at,0.).r;
 }
 return vec4(pixel.rgb,lo+.001);
}
// Procedural video loops, shared with the live 3D reference. No video
// decoder, frame texture or extra draw is needed in the explorer.
vec3 programColor(vec2 uv,float kind,float seconds){
 if(kind<.5)return vec3(.005,.008,.012);
 float x=uv.x,y=uv.y,t=seconds;
 if(kind>1.5){
   // Laptop editor, moving caret and scrolling syntax-highlighted text.
   vec3 c=mix(vec3(.012,.025,.055),vec3(.03,.11,.19),y);
   if(x<.22)c=vec3(.03,.056,.097);
   if(y>.89||y<.056)return vec3(.025,.41,.66);
   float line=floor(y*13.)+floor(t*.76);
   float len=fract(sin(line*54.21)*917.41);
   float u=fract(t*.37);
   if(x>.26&&x<.45+.49*len&&fract(y*13.)<.38)
     c=mix(vec3(.23,.91,.93),vec3(1.,.5,.16),step(.52,len));
   if(x<.17&&x>.044&&fract(y*10.)<.36)c=vec3(.21,.35,.52);
   if(y>.18&&y<.27&&abs(x-.3-u*.5)<.02)c=vec3(1.);
   return c;
 }
 // A sunset cruise. Distant ridges, foreground water and a moving sail.
 float day=.5+.5*sin(t*.29);
 float sun=.5+.22*cos(t*.13);
 vec3 c=mix(vec3(1.,.37,.12),vec3(.04,.31,.69),smoothstep(.24,.99,y));
 c=mix(c,vec3(.89,.31,.56),day*.34);
 float r=length((uv-vec2(sun,.61+.08*day))*vec2(1.78,1.));
 c+=vec3(1.,.71,.32)*(.28*exp(-r*6.)+1.-smoothstep(.09,.102,r));
 float ridge=.43+.09*sin(x*12.+t*.23)+.05*cos(x*24.+t*.46);
 if(y<ridge)c=vec3(.055,.082,.183);
 if(y<.35){
   float ripple=sin(131.*y+4.*sin(12.*x+9.*y+t)+t*2.);
   c=mix(vec3(.01,.07,.19),vec3(.2,.52,.77),y*2.8)+vec3(.86,.34,.07)*exp(-16.*abs(x-sun+.075*ripple));
 }
 vec2 p=uv-vec2(fract(t*.069)*1.35-.18,.2+.014*sin(t*2.));
 if(abs(p.x)<.085&&abs(p.y)<.021)c=vec3(.022);
 if(p.y>.03&&p.y<.26&&abs(p.x)<(.26-p.y)*.31)c=vec3(.99,.96,.81);
 return c;
}
float surfaceDistance;
vec3 traceStack(highp sampler2D photos,vec4 region,vec3 ro,vec3 rd,float mode){
 bool farView=region.z<.5;
 float yaw=degrees(atan(-rd.x,-rd.z));
 float pitch=degrees(asin(clamp(-rd.y,-1.,1.)));
 // Continuous camera coordinates for the non-uniform angular grid.
 vec2 grid=clamp(vec2(yaw<0.?1.+yaw/55.:yaw>90.?3.+(yaw-90.)/55.:1.+yaw/45.,
          2.+sign(pitch)*(abs(pitch)>26.?1.+(abs(pitch)-26.)/34.:abs(pitch)/26.)),0.,4.);
 vec2 tile=floor(grid+.5),d=grid-tile;
 // Cross-fade across a camera boundary on both axes. Only a close ray
 // at the intersection of two transition bands needs all four photos.
 vec2 w=.5*smoothstep(vec2(.24),vec2(.50),abs(d));
 vec2 first=abs(d.x)>=abs(d.y)?vec2(sign(d.x),0.):vec2(0.,sign(d.y));
 vec2 second=sign(d)-first;
 float a=max(w.x,w.y),b=min(w.x,w.y);
 vec4 best=vec4(0.);
 float sum=0.;
 for(int i=0;i<4;i++){
   if(farView&&i>0&&sum>0.)break;
   if(i>0&&sum>0.&&(i==1?a:b)<.001)break;
   if(i>=(farView?2:3)&&b<.001)break;
   vec2 offset=(i==1||i==3?first:vec2(0.))+(i>=2?second:vec2(0.));
   if(i>0&&offset==vec2(0.))continue;
   vec4 hit=projectPhoto(photos,region,ro,rd,tile+offset,farView);
   if(hit.a==0.)continue;
   float weight=(i==1||i==3?a:1.-a)*(i>=2?b:1.-b);
   if(sum==0.&&weight<.001){best=hit;break;}
   // Close surfaces win an occlusion conflict. Matched depths blend
   // smoothly, so neighboring views do not ghost through chair edges.
   weight/=1.+24.*pow(max(0.,hit.a-best.a-.08),2.)*step(.0001,sum);
   sum/=1.+24.*pow(max(0.,best.a-hit.a-.08),2.);
   sum+=weight;
   best=mix(best,hit,weight/sum);
 }
 if(best.a==0.)best=uncovered(photos,region,ro,rd,farView);
 surfaceDistance=best.a;
 if(mode==2.)return vec3(clamp(1.-best.a/10.6,0.,1.));
 if(mode==1.)return vec3((tile+.5)*.2,.5);
 return best.rgb;
}`;
const photoShader=`
uniform sampler2D stack,distant,hero,depthMap;
uniform vec4 activeView;
uniform float daylight;
uniform vec4 districtCell;
uniform vec4 device,deviceInfo;
uniform float coarseMix;
uniform float side,reveal,lum;
uniform vec4 region;
varying vec3 p,eye;
varying float vz;
${stackGLSL}
// Start at the measured crossing from the multi-view pass. Refine on
// the selected 2K camera ray. A depth mismatch means the surface is
// occluded from this camera, so retain the other capture in that case.
float readZ(vec2 q){
 return (activeView.w>.5?textureLod(depthMap,q,0.).r:textureLod(hero,q,0.).a)*depthScale;
}
vec3 refine(vec3 origin,vec3 dir,vec3 base,inout float hit){
 vec2 res=vec2(textureSize(hero,0));
 Line l=makeLine(origin,dir,activeView.xy,vec4(0.,0.,res),vec4(0.,0.,1.,1.),res);
 if(l.rate<.56)return base;
 float t=hit;
 float err=1.;
 vec2 q;
 for(int i=0;i<5;i++){
   q=l.start+t*l.stepUV;
   if(any(lessThan(q,l.low))||any(greaterThan(q,l.high)))return base;
   float delta=readZ(q)-l.base-t*l.rate;
   err=abs(delta);
   if(err<.003||err>.32)break;
   if(i<4)t+=delta*.82/l.rate;
 }
 float weight=activeView.z*smoothstep(.57,.78,l.rate)*(1.-smoothstep(.018,.07,err))
       *(1.-smoothstep(.10,.23,abs(t-hit)));
 if(weight<=.001)return base;
 // Reject depth-filtered values between two unrelated silhouettes.
 vec2 center=(floor(q*res)+.5)/res;
 if(abs(readZ(center)-l.base-t*l.rate)>.080)return base;
 hit=mix(hit,t,weight);
 return mix(base,textureLod(hero,q,0.).rgb,weight);
}
void main(){
 vec3 ray=normalize(p-eye);
 vec3 origin=side>.5?vec3(4.,p.y,-p.x):vec3(p.xy,2.8);
 vec3 dir=side>.5?vec3(ray.z,ray.y,-ray.x):ray;
 vec3 color=traceStack(stack,region,origin,dir,reveal);
 float hit=surfaceDistance;
 if(coarseMix>0.&&reveal==0.){
   vec3 coarse=traceStack(distant,districtCell,origin,dir,0.);
   color=mix(color,coarse,coarseMix);
 }
 if(activeView.z>0.&&reveal==0.)color=refine(origin,dir,color,hit);
 // Window light falls off into the room, independently of circuit power.
 vec3 point=origin+dir*hit;
 float daylightMask=exp(-.29*max(0.,min(4.-point.x,2.8-point.z)));
 vec3 indirect=vec3(.68,.88,1.28)*daylight*(.42+.88*daylightMask);
 if(reveal==0.)color*=vec3(lum*lum)+indirect;
 // Project the embedded screen in room coordinates. Only overwrite
 // samples that agree with its measured depth, including at the corner.
 if(device.w>0.&&reveal==0.){
   vec3 normal=vec3(deviceInfo.x,0.,deviceInfo.y);
   vec3 fromPanel=point-device.xyz;
   if(deviceInfo.z>.5){
     float time=deviceInfo.w;
     vec3 flicker=mix(vec3(.07,.32,.86),vec3(.8,.19,.08),.45+.37*sin(time*.81));
     float pulse=.86+.07*sin(time*4.)+.06*sin(time*9.8)+.08*cos(time*1.9);
     float spill=max(0.,dot(normal,fromPanel))/
          (.42+dot(fromPanel,fromPanel));
     color+=flicker*(spill*pulse*device.w*.13)*(1.-smoothstep(device.w,device.w*2.2,length(fromPanel)));
   }
   float denom=dot(dir,normal);
   if(denom<-.055){
     float t=dot(device.xyz-origin,normal)/denom;
     vec3 v=origin+dir*t-device.xyz;
     vec2 st=vec2(dot(v,vec3(normal.z,0.,-normal.x)),v.y*16./9.)/device.w+.5;
     if(all(greaterThanEqual(st,vec2(0.)))&&all(lessThanEqual(st,vec2(1.)))&&
        t>0.&&abs(hit-t)*abs(denom)<(region.z>.5?.115:.29))
       color=programColor(st,deviceInfo.z,deviceInfo.w);
   }
 }
 color=max(1.055*pow(color,vec3(1./2.4))-.055,vec3(0.));
 float glare=.025+.16*pow(1.-abs(ray.z),3.);
 color=mix(color,vec3(.26,.32,.4)+daylight*.18,glare);
 gl_FragColor=vec4(mix(color,mix(vec3(.395,.39,.5),vec3(.78,.85,.91),daylight),1.-exp(-.00003*vz*vz)),1.);
}`;
const detail=new Map(),retry=new Map(),limit=3;
let district;
function compact(t){
 t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;
 t.minFilter=t.magFilter=T.LinearFilter;
 return t
}
function atlas(){
 if(!district)district=compact(loader2.load('art/fields/district.webp?v=31',redraw));
 return district
}
function release(id,e){
 detail.delete(id);e.controller.abort();
 for(const u of e.bindings)if(u.stack.value===e.t){u.stack.value=null;u.sheetDepth.value=null;u.splitSheet.value=0}
 e.depth?.dispose();
 e.t.dispose();e.t.image?.close?.();e.t.image=null
}
function reserve(id){
 // Life visits visible rooms in priority order. Protect only rooms
 // already selected this frame, including requests still in flight.
 if(detail.size>=limit){
   const victim=[...detail].find(([,a])=>a.tick!==tick);
   if(!victim)return;
   release(...victim)
 }
 const t=compact(new T.Texture()),controller=new AbortController();
 t.name='art/fields/'+id+'.webp?v=31';t.flipY=false;
 const e={t,controller,bindings:new Set(),tick};detail.set(id,e);
 e.ready=fetch(t.name,{signal:controller.signal}).then(r=>{
   if(!r.ok)throw Error('Stack '+id+' HTTP '+r.status);
   return r.blob()
 }).then(async blob=>{
   const result=await decodeField(blob,controller.signal,false);
   if(!result)return;
   if(detail.get(id)!==e){disposeField(result);return}
   e.t=result.color;e.depth=result.depth;e.t.name=t.name;
   for(const u of e.bindings)if(u.stack.value===t)bindSheet(u,e);
   t.dispose();e.loaded=performance.now();redraw();return true
 }).catch(err=>{
   if(detail.get(id)!==e)return;
   retry.set(id,performance.now()+10000);release(id,e);console.warn(err);redraw()
 });
 return e
}
// One 2K camera for the whole renderer. The compact multi-view depth
// sheet stays bound to recover disocclusions and cover camera changes.
let job,current,rowCache,ownerPanes,selectedId,selection=-1,nextTry=0;
const azimuth=[-55,0,45,90,145],elevation=[-60,-26,0,26,60];
const nearest=(a,v)=>a.reduce((i,n,j)=>Math.abs(v-n)<Math.abs(v-a[i])?j:i,0);
function frameFromRow(buffer,col){
 const v=new DataView(buffer);
 for(let i=0,at=0;i<5;i++){
   if(v.getUint32(at)!==0x52494646||v.getUint32(at+8)!==0x57454250)throw Error('Invalid camera file');
   const end=at+8+v.getUint32(at+4,true);
   if(end>buffer.byteLength)throw Error('Incomplete camera');
   if(i===col)return new Blob([new Uint8Array(buffer,at,end-at)],{type:'image/webp'});
   at=end
 }
 throw Error('Unknown camera')
}
function cancelJob(){
 if(job){job.controller.abort();job=null}
}
function dropCamera(){
 if(ownerPanes)for(const p of ownerPanes){
   const u=p.material.uniforms;
   u.activeView.value.z=0;u.hero.value=u.depthMap.value=null
 }
 if(current){
   current.color.dispose();current.color.image?.close?.();
   current.depth?.dispose();current=null
 }
}
function clearHigh(){
 cancelJob();dropCamera();selectedId=ownerPanes=rowCache=null;nextTry=0
}
// Keep just one readback context warm for a street of windows.
// Remove obsolete queued bitmaps immediately. Discard stale results
// from the active worker job at the abort check in decodeField.
const work=[];
let encoder,encoding=false;
function pump(){
 if(encoding||!work.length)return;
 const {image,signal,abort,resolve,reject}=work.shift();
 signal.removeEventListener('abort',abort);
 encoding=true;
 function finish(data){
   if(data.error){encoder?.terminate();encoder=null;reject(Error(data.error))}
   else resolve(data);
   encoding=false;pump()
 }
 try{
   encoder??=new Worker('city/compress.js?v=31');
   encoder.onmessage=e=>finish(e.data);
   encoder.onerror=e=>finish({error:e.message||'Encoder failed'});
   encoder.postMessage({image},[image])
 }catch(e){
   image.close();finish({error:e.message})
 }
}
function transcode(image,signal){
 return new Promise((resolve,reject)=>{
   const item={image,signal,resolve,reject,abort:()=>{
     work.splice(work.indexOf(item),1);
     image.close();reject(Error('Cancelled'))
   }};
   signal.addEventListener('abort',item.abort,{once:true});
   work.push(item);pump()
 })
}
let noCompression=false;
async function loadCamera(task){
 const {id,row,col,controller:{signal}}=task;
 const url='art/fields/'+id+'-'+row+'.pack?v=31';
 let blob;
 if(rowCache?.url===url)blob=frameFromRow(rowCache.data,col);
 else{
   const offsets=typeof cameraFiles!=='undefined'&&cameraFiles[id]?.rows[row];
   const start=offsets?offsets.slice(0,col).reduce((a,b)=>a+b,0):0;
   const headers=offsets?{Range:'bytes='+start+'-'+(start+offsets[col]-1)}:{};
   const r=await fetch(url,{signal,headers});
   if(!r.ok)throw Error('Camera HTTP '+r.status);
   const data=await r.arrayBuffer();
   if(signal.aborted)return;
   if(r.status===206){
     if(data.byteLength!==offsets[col])throw Error('Incomplete camera response');
     blob=frameFromRow(data,0)
   }else{
     rowCache={url,data};blob=frameFromRow(data,col)
   }
 }
 const result=await decodeField(blob,signal,true);
 if(!result)return;
 if(signal.aborted){disposeField(result);return}
 const {color,depth}=result;
 dropCamera();
 current={id,row,col,color,depth,angles:[azimuth[col],elevation[row]],loaded:performance.now()};
 redraw()
}
function bindSheet(u,e){
 u.stack.value=e.t;u.sheetDepth.value=e.depth||null;u.splitSheet.value=+!!e.depth
}
function disposeField({color,depth}){
 color.dispose();color.image?.close?.();depth?.dispose()
}
function compressionAvailable(){
 return !noCompression&&typeof Worker!=='undefined'&&renderer.extensions?.has('WEBGL_compressed_texture_s3tc_srgb')
}
async function decodeField(blob,signal,high){
 const decode=()=>createImageBitmap(blob,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});
 let image=await decode();
 if(signal.aborted){image.close();return}
 const {width,height}=image;
 const valid=high?width===2048&&height===1152:
   (width===1280&&height===720)||(width===2560&&height===1440);
 if(!valid){image.close();throw Error('Invalid depth field dimensions')}
 let color,depth;
 if(compressionAvailable()){
   try{
     const data=await transcode(image,signal);
     if(signal.aborted)return;
     color=compact(new T.CompressedTexture([{data:data.blocks,width,height}],width,height,T.RGB_S3TC_DXT1_Format));
     depth=new T.DataTexture(data.depth,width,height,T.RedFormat);
     depth.minFilter=depth.magFilter=T.LinearFilter;depth.needsUpdate=true
   }catch(e){
     if(signal.aborted)return;
     noCompression=true;console.warn('Using RGBA8 for camera colour and depth',e);
     image=await decode()
   }
 }
 if(!color){
   if(signal.aborted){image.close();return}
   color=compact(new T.Texture(image));color.flipY=false
 }
 color.needsUpdate=true;
 return {color,depth}
}
function highView(id,yaw,pitch,panes,distance=0){
 selection=tick;
 if(selectedId!==id){clearHigh();selectedId=id;ownerPanes=panes}
 // Once the second wall is exposed, prefer the diagonal camera.
 // A straight-on orthographic capture has no samples for that wall.
 const diagonal=(job||current)?.col===2;
 const target=yaw>(diagonal?8:13)&&yaw<(diagonal?82:77)?45:yaw;
 let col=nearest(azimuth,target),row=nearest(elevation,pitch);
 // Hysteresis of two degrees near each capture boundary.
 const old=job||current;
 if(old){
   if(Math.abs(target-azimuth[old.col])<Math.abs(target-azimuth[col])+4)col=old.col;
   if(Math.abs(pitch-elevation[old.row])<Math.abs(pitch-elevation[row])+4)row=old.row
 }
 const matches=o=>o&&o.row===row&&o.col===col;
 if(job&&!matches(job))cancelJob();
 if(!job&&!matches(current)&&performance.now()>=nextTry){
   const task=job={id,row,col,controller:new AbortController()};
   task.ready=loadCamera(task).catch(e=>{
     if(!task.controller.signal.aborted){nextTry=performance.now()+4500;console.warn(e)}
   }).finally(()=>{if(job===task)job=null})
 }
 if(current){
   const blend=settings.playing?Math.min(1,(performance.now()-current.loaded)/170):1;
   const fade=Math.min(1,Math.max(0,(25-distance)/6));
   for(const p of panes){
     const u=p.material.uniforms;
     u.hero.value=current.color;u.depthMap.value=current.depth||null;
     u.activeView.value.set(...current.angles,blend*fade,+!!current.depth)
   }
 }
 return job?.ready
}

function stats(){
 let bytes=0,ready=0;
 for(const {t,depth} of detail.values())if(t.image){bytes+=textureBytes(t)+textureBytes(depth);ready++}
 const hdBytes=textureBytes(current?.color)+textureBytes(current?.depth);
 return {bytes:bytes+hdBytes,compactBytes:bytes,bc1:!!compressionAvailable(),ready,limit,pending:detail.size-ready,shared:textureBytes(district),
   hdBytes,hd:current?1:0,hdId:current?.id,hdAngle:current?.angles,loading:!!job}
}
function windowPane(pane,room,isolated=false){
 const u=pane.material.uniforms,id=room.id;
 let entry=detail.get(id);
 // Prefetch by projected width, with a bounded range and hysteresis.
 const range=room.range??34;
 if(isolated||room.distance<(entry?range+6:range)){
   if(!entry&&!(retry.get(id)>performance.now()))entry=reserve(id);
   if(entry)entry.tick=tick
 }
 u.districtCell.value.set(id%10/10,(4-Math.floor(id/10))/5,.1,.2);
 u.coarseMix.value=0;
 u.distant.value=null;
 if(entry&&entry.tick===tick&&(isolated||entry.t.image)){
   entry.bindings.add(u);bindSheet(u,entry);u.region.value.set(0,0,1,1);
   if(!isolated&&district?.image){
     // Blend only during the handoff. Both samplers reuse resident textures.
     const elapsed=settings.playing?(performance.now()-entry.loaded)/240:1;
     const f=Math.min(1,elapsed,Math.max(0,(range+6-room.distance)/6));
     u.coarseMix.value=1-f*f*(3-2*f);
     if(f<1)u.distant.value=district
   }
 }else{
   u.sheetDepth.value=null;u.splitSheet.value=0;u.stack.value=atlas();u.region.value.copy(u.districtCell.value)
 }
 const panel=displays[id];
 if(panel){
   const [type,x,y,z,width,yaw]=panel;
   u.device.value.set(x,y-2,z,width);
   u.deviceInfo.value.set(Math.sin(yaw),Math.cos(yaw),room.screenOff?0:type,clock2+id*1.76)
 }
 u.daylight.value=settings.day||0;
 
 if(!isolated&&entry?.tick===tick&&room.g&&room.distance<25&&selection!==tick){
   const dx=cam.position.x-room.x,dz=cam.position.z-room.z,c=Math.cos(room.a),s=Math.sin(room.a);
   const yaw=Math.atan2(dx*c-dz*s,dx*s+dz*c)*180/Math.PI;
   const pitch=Math.atan2(cam.position.y-room.y-2,Math.hypot(dx,dz))*180/Math.PI;
   if(yaw>=-82&&yaw<=172)highView(id,yaw,pitch,room.panes,room.distance)
 }
 u.lum.value=settings.lights&&room.power!=='off'?1:.19;
 u.reveal.value=settings.layers??0;
 return entry?.ready
}
function trim(tick){
 for(const [id,e] of detail)if(e.tick!==tick)release(id,e);
 if(selection!==tick)clearHigh()
}
return {make,trim,windowPane,atlas,stackGLSL,stats,highView,frameFromRow}
})();
