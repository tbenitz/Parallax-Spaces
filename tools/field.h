// Offline pass only. Sample all the photographs from one furnished set.
// Every orthographic capture measures depth along its own optical axis.
const int W=256,H=144,cols=5,rows=5,N=640;
vector<uint8_t> sheet(cols*W*rows*H*4,255),materials(3*N*N*3);
ifstream matfile(string("tmp/")+argv[1]+".rgb",ios::binary);
matfile.read((char*)materials.data(),materials.size());
if(!matfile)return 2;
float crop=atof(argv[2]);
auto encode=[](float d){return clamp(int(round(d*254/11)),1,254);};
#pragma omp parallel for schedule(dynamic)
for(int k=0;k<25;k++){
 int col=k%5,row=k/5;
 float yaw=(col==0?-55:col==4?145:(col-1)*45)*M_PI/180;
 float el=(row==0?-60:row==4?60:(row-2)*26)*M_PI/180;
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
     light=1.18f-.3f*powf(max(abs(X/4),abs(Z/2.8f)),9);
     if(Y>0){light*=.53f;if(fmodf(12+X,2)<.13f||fmodf(9+Z,1.5f)<.1f)light*=.47f;}
     else {
       float dx=abs(X)-2.2f,dz=abs(Z)-1.69f;
       light*=1-.56f*expf(-dx*dx*1.4f-dz*dz*2.6f);
     }
   }else if(Y< -1.88f)light*=.44f;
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
