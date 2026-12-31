// Off-axis room captures, or three rings of exterior captures. RGB holds
// shaded surface color and A encodes linear axial depth (255 = no surface).
#include <cmath>
#include <vector>
#include <fstream>
#include <algorithm>
#include <cstdint>
using namespace std;
extern "C" size_t WebPEncodeRGBA(const uint8_t*,int,int,int,float,uint8_t**);
struct V{float x,y,z,u,v,r,g,b,pad;};
struct Mesh {vector<V> v;vector<uint16_t> f;int w,h;vector<unsigned char> tex;};
struct P {float x,y,d;};
int main(int argc,char**argv){
 int id=atoi(argv[1]);bool out=id>=50;
 ifstream file(string("tmp/")+argv[1],ios::binary);
 vector<Mesh> meshes;
 int head[4];
 while(file.read((char*)head,16)){
  Mesh m;m.v.resize(head[0]);m.f.resize(head[1]);m.w=head[2];m.h=head[3];m.tex.resize(m.w*m.h*4);
  file.read((char*)m.v.data(),m.v.size()*sizeof(V));file.read((char*)m.f.data(),m.f.size()*2);file.read((char*)m.tex.data(),m.tex.size());
  meshes.push_back(move(m));
 }
 #ifdef FIELD
 #include "field.h"
 #else
 const int W=336,H=out?240:168,cols=out?8:10,rows=out?9:5;
 vector<uint8_t> sheet(cols*W*rows*H*4,255);
 #pragma omp parallel for schedule(dynamic)
 for(int k=0;k<cols*rows;k++){
  int col=k%cols,row=k/cols;
  const bool side=col>=5;
  float ex=(col%5-2)*7.7f, ey=(row==0?-2.f:row==1?-.5f:row==2?1.f:row==3?3.5f:8.f);
  float yaw=(k%24)*M_PI/12,el=.085f+(k/24)*.47f;
  float sn=sin(yaw),cs=cos(yaw),s=sin(el),c=cos(el);
  vector<uint8_t> pixels(W*H*4,255);vector<float> z(W*H,10000);
 #endif
  vector<P> q;
  #ifdef FIELD
  if(!clean)
  #endif
  for(const Mesh&m:meshes){
   q.resize(m.v.size());
   for(int i=0;i<int(m.v.size());i++){
    const V&a=m.v[i];float x,y,d;
    #ifdef FIELD
    float f=sn*a.x+cs*a.z;
    d=5.5f-f*c-(a.y-2)*s;
    x=(cs*a.x-sn*a.z)/width;y=(c*(a.y-2)-s*f)/height;
    #else
    if(!out){
     d=side?4-a.x:2.8f-a.z;
     float u=side?-a.z:a.x;
     x=(11*u+ex*d)/((11+d)*(side?5.6f:8.f));y=(11*(a.y-2)+ey*d)/((11+d)*4.f);
    }else{
     float f=sn*a.x+cs*a.z;
     d=12.f-(f*c+(a.y-4)*s);
     x=(cs*a.x-sn*a.z)*32/((20+d)*22.f);
     y=(c*(a.y-4)-s*f)*32/((20+d)*15.7142857f);
    }
    #endif
    q[i]={(x+.5f)*W-.5f,(.5f-y)*H-.5f,d};
   }
   for(size_t j=0;j<m.f.size();j+=3){
    int ia=m.f[j],ib=m.f[j+1],ic=m.f[j+2];
    P a=q[ia],b=q[ib],e=q[ic];
    int l=max(0,(int)ceilf(min({a.x,b.x,e.x}))),r=min(W-1,(int)floorf(max({a.x,b.x,e.x})));
    if(l>r)continue;
    int t=max(0,(int)ceilf(min({a.y,b.y,e.y}))),bt=min(H-1,(int)floorf(max({a.y,b.y,e.y})));
    if(t>bt)continue;
    float x1=b.x-a.x,x2=e.x-a.x,y1=b.y-a.y,y2=e.y-a.y,det=x1*y2-y1*x2;
    if(fabsf(det)<.000001)continue;
    for(int y=t;y<=bt;y++)for(int x=l;x<=r;x++){
     float v=((x-a.x)*y2-(y-a.y)*x2)/det,w=((y-a.y)*x1-(x-a.x)*y1)/det,u=1-v-w;
     if(min({u,v,w})<-.00001f)continue;
     #ifdef FIELD
     int pos=x+y*W;float d=u*a.d+v*b.d+w*e.d;if(d>z[pos])continue;
     #else
     float near=out?20:11;
     u/=near+a.d;v/=near+b.d;w/=near+e.d;
     float inv=1/(u+v+w);u*=inv;v*=inv;w*=inv;
     int pos=x+y*W;float d=inv-near;if(d>z[pos])continue;
     #endif
     auto A=m.v[ia],B=m.v[ib],C=m.v[ic];
     const uint8_t*texel=nullptr;
     if(m.w){
      float U=A.u*u+B.u*v+C.u*w,V=A.v*u+B.v*v+C.v*w;
      int xi=min(m.w-1,int((U-floorf(U))*m.w)),yi=min(m.h-1,int((V-floorf(V))*m.h));
      texel=&m.tex[4*(yi*m.w+xi)];if(texel[3]<100)continue;
     }
     z[pos]=d;
     float colr[]={u*A.r+v*B.r+w*C.r,u*A.g+v*B.g+w*C.g,u*A.b+v*B.b+w*C.b};
     for(int i=0;i<3;i++)pixels[pos*4+i]=clamp(colr[i]*(texel?texel[i]/255.f:1.f),0.f,255.f);
     #ifdef FIELD
     if(A.pad==1||A.pad==2){
       int m=A.pad==1?3:2;
       float U=A.u*u+B.u*v+C.u*w,V=A.v*u+B.v*v+C.v*w;
       int idx=3*(m*N*N+int((V-floorf(V))*N)*N+int((U-floorf(U))*N));
       float value=.27f+.73f*materials[idx]/145.f;
       for(int ch=0;ch<3;ch++)pixels[pos*4+ch]=min(255.f,pixels[pos*4+ch]*value);
     }
     pixels[pos*4+3]=encode(d);
     #else
     pixels[pos*4+3]=clamp(36+int(207*d/(out?24:side?8.f:5.6f)+.5),1,248);
     #endif
    }
   }
  }
  #ifdef FIELD
  // Median depth preserves silhouettes. Filter only matching surfaces
  // so a pixel at a chair edge cannot end up halfway across the room.
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){
    int dst=((top+y)*1280+left+x)*4,src=(y*SS*W+x*SS)*4;
    int samples[SS*SS];
    for(int i=0;i<SS*SS;i++)samples[i]=pixels[src+4*(i/SS*W+i%SS)+3];
    nth_element(samples,samples+4,samples+9);
    int depth=samples[4],sum[3]={},count=0;
    for(int i=0;i<SS*SS;i++){
      const uint8_t*sample=&pixels[src+4*(i/SS*W+i%SS)];
      if(abs(int(sample[3])-depth)>3)continue;
      for(int j=0;j<3;j++)sum[j]+=sample[j];
      count++;
    }
    // Contact shading in each offline view. Ignore large discontinuities.
    float occlusion=0,glow=0;
    for(int r:{3,9,18})for(int axis:{-W,W,-1,1}){
      int q=src+4*r*axis;
      if(q<0||q>=int(pixels.size()))continue;
      int dz=depth-pixels[q+3];
      if(dz>0&&dz<24)occlusion+=min(1.f,dz*1.8f/r);
      glow+=max(0,int(pixels[q])+pixels[q+1]-399)/111.f;
    }
    // Indirect fill plus the pendant cones. Reconstruct the surface
   // position so highlights stay fixed as the capture rotates.
   float sx=((x+.5f)/w-.5f)*width,sy=(.5f-(y+.5f)/h)*height;
   float d=5.5f-depth*(11.f/254.f);
   float X=cs*sx+sn*(c*d-s*sy),Y=c*sy+s*d,Z=-sn*sx+cs*(c*d-s*sy);
   float dx=X-roundf(X/2.28f)*2.28f,dz=Z-(id%2?-.53f:.13f);
   float beam=expf(-(.84f*dx*dx+.72f*dz*dz)*max(.55f,1.3f+.38f*Y));
   float strip=expf(-2.7f*(Z+1.97f)*(Z+1.97f))*(.6f+.4f*cosf(2.55f*X));
   float pool=beam+.75f*strip;
   float ambient=(.72f+.15f*(1-Y*Y*.21f))*(1-.18f*powf(abs(X)*.25f,6.f));
   float shade=(ambient+pool*.48f)*(1-.057f*occlusion);
    for(int j=0;j<3;j++){
      float albedo=float(sum[j])/count;
      float val=albedo*(shade-.047f*j*pool)+glow*(j==0?6:j==1?4.2f:2.1f);
      if(albedo>172)val=max(val,albedo);
      val=(val-76)*1.09f+76;
      sheet[dst+j]=clamp(val,0.f,255.f);
    }
    sheet[dst+3]=depth;
  }
  #else
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){
   int dst=((row*H+y)*cols*W+col*W+x)*4,src=(y*W+x)*4;
   // Bleed edge color into the empty gutter before 4:2:0 compression.
   if(pixels[src+3]==255){
    sheet[dst]=74;sheet[dst+1]=60;sheet[dst+2]=52;
    for(int off:{-1,1,W,-W})if(src+4*off>=0&&src+4*off<W*H*4&&pixels[src+4*off+3]<255){
      copy_n(&pixels[src+4*off],3,&sheet[dst]);break;
    }
   }else copy_n(&pixels[src],4,&sheet[dst]);
  }
  #endif
 }
 #ifdef FIELD
 ofstream dest(string("tmp/")+argv[1]+".rgba",ios::binary);dest.write((char*)sheet.data(),sheet.size());
 #else
 uint8_t* bytes=nullptr;
 auto n=WebPEncodeRGBA(sheet.data(),cols*W,rows*H,cols*W*4,85,&bytes);
 if(!n)return 1;
 ofstream dest(string("city/views/")+argv[1]+".webp",ios::binary);dest.write((char*)bytes,n);
 #endif
}
