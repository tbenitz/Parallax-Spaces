// Offline pass only. Sample all the photographs from one furnished set.
// Every orthographic capture measures depth along its own optical axis.
const int N=640,SS=3;
vector<uint8_t> sheet(1280*720*4,255),materials(4*N*N*3);
ifstream matfile(string("tmp/")+argv[1]+".rgb",ios::binary);
matfile.read((char*)materials.data(),materials.size());
if(!matfile)return 2;
float crop=1.f;
auto encode=[](float d){return clamp(int(round(d*254/11)),1,254);};
// Bake soft contact shadows from the actual furniture silhouettes.
const int SW=400,SH=280;
vector<float> shadow(SW*SH),tmp(SW*SH);
for(const Mesh&m:meshes)for(const V&v:m.v){
 if(v.y>2.4f)continue;
 int x=roundf((v.x+4+.08f*v.y)*50),y=roundf((v.z+2.8f-.12f*v.y)*50);
 if(x<0||x>=SW||y<0||y>=SH)continue;
 shadow[y*SW+x]=max(shadow[y*SW+x],1.f/(1.f+v.y*2));
}
for(int axis:{1,SW}){
 for(int y=0;y<SH;y++)for(int x=0;x<SW;x++){
   int index=y*SW+x,pos=axis==1?x:y,size=axis==1?SW:SH;
   float value=0;
   for(int i=max(-9,-pos);i<=min(9,size-1-pos);i++)
     value=max(value,shadow[index+i*axis]*(1-abs(i)*.1f));
   tmp[index]=value;
 }
 shadow.swap(tmp);
}
#pragma omp parallel for schedule(dynamic)
for(int k=0;k<33;k++){
 // Fixed 1280 x 720 sheet. Trade steep-angle resolution for eight
 // unobstructed RGB-D views. Every boundary aligns to the 8:1 district LOD.
 bool clean=k>=25;
 int col=k%5,row=k/5;
 bool steep=row==0||row==4;
 int w=clean?320:steep?128:256,h=clean?120:steep?80:row==2?144:128;
 int left=clean?((k-25)%4)*w:steep?(col+(row==4?5:0))*w:col*w;
 int top=clean?480+(k-25)/4*h:steep?400:row==1?0:row==2?128:272;
 int W=w*SS,H=h*SS;
 float yaw=(clean?45+90*((k-25)%4):col==0?-55:col==4?145:(col-1)*45)*M_PI/180;
 float el=(clean?(k<29?-32:32):row==0?-60:row==4?60:(row-2)*26)*M_PI/180;
 float sn=sin(yaw),cs=cos(yaw),s=sin(el),c=cos(el);
 float width=8*abs(cs)+5.6f*abs(sn);
 float height=4*c+abs(s)*(8*abs(sn)+5.6f*abs(cs));
 vector<uint8_t> pixels(W*H*4,255);vector<float> z(W*H,10000);
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){
   float u=((i+.5f)/W-.5f)*width,v=(.5f-(j+.5f)/H)*height;
   float p[]={cs*u-s*sn*v,c*v,-sn*u-s*cs*v},D[]={sn*c,s,cs*c},r[]={4,2,2.8f};
   float t=1e4;int face=0;
   for(int a=0;a<3;a++)if(abs(D[a])>.0001f){
     float b=(p[a]+copysignf(r[a],D[a]))/D[a];
     if(b<t){t=b;face=a;}
   }
   float X=p[0]-D[0]*t,Y=p[1]-D[1]*t,Z=p[2]-D[2]*t;
   int pos=i+j*W;
   if(abs(X)>4.001||abs(Y)>2.001||abs(Z)>2.801){pixels[pos*4]=42;pixels[pos*4+1]=33;pixels[pos*4+2]=30;continue;}
   float U=X/8+.5f,V=(.5f-Y/4)*crop;
   float light=1.12-.18*powf(abs(Y/2),8);
   int material=0;
   if(face==0){material=1;U=.5f-Z/5.6f;V=.5f-Y/4;light*=.91f;}
   if(face==1){
     material=2;U=X*.28f+2;V=Z*.28f+2;
     light=1.24f-.34f*powf(max(abs(X/4),abs(Z/2.8f)),9);
     if(Y>0){light*=.53f;if(fmodf(12+X,2)<.13f||fmodf(9+Z,1.5f)<.1f)light*=.47f;}
     else {
       float dx=abs(X)-2.2f,dz=abs(Z)-1.69f;
       light*=1-.38f*expf(-dx*dx*1.4f-dz*dz*2.6f);
       light*=1-.64f*shadow[clamp(int(50*(Z+2.8f)),0,SH-1)*SW+clamp(int(50*(X+4)),0,SW-1)];
       light+=.20f*expf(-dx*dx*1.6f-(Z-.4f)*(Z-.4f)*.38f);
     }
   }else if(Y< -1.88f)light*=.44f;
   if(face!=1){
     float lateral=face==0?Z:X;
     light*=1.f-.26f*powf(abs(lateral)/(face==0?2.8f:4.f),14);
     light+=.13f*expf(-1.1f*(Y-1.15f)*(Y-1.15f))*(.6f+.4f*cosf(lateral*2.9f));
   }
   if(face!=1){U*=face==2?2.0f:1.4f;V*=1.013f;}
   else if(Y>0)material=3;
   int a=clamp(int((U-floorf(U))*N),0,N-1),b=clamp(int((V-floorf(V))*N),0,N-1);
   int offset=3*(material*N*N+b*N+a);
   for(int ch=0;ch<3;ch++)pixels[pos*4+ch]=min(255.f,materials[offset+ch]*light);
   // Seen from inside, the other aperture is tinted glass. Keep the
   // outside anonymous so the bake does not freeze a second time of day.
   if(face!=1&&D[face]<0){
     float u=face==0?Z/5.6f:X/8;
     float line=abs(abs(u)-.279f);
     bool frame=line<.008f||abs(u)>.485f||Y< -1.76f||Y>1.87f;
     float reflect=.12f+.08f*abs(Y);
     for(int ch=0;ch<3;ch++){
       float tint=(30+ch*10)*(1+.21f*Y)+9*cosf(13*u-Y);
       pixels[pos*4+ch]=frame?(line<.003f?62:22):tint+reflect*materials[offset+ch];
     }
   }
   z[pos]=5.5f+t;pixels[pos*4+3]=encode(z[pos]);
 }
