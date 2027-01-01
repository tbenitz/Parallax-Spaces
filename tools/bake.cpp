// Orthographic RGB-D captures of one furnished source. RGB holds
// shaded surface color and A encodes linear axial depth (255 = no surface).
#include <cmath>
#include <vector>
#include <fstream>
#include <algorithm>
#include <cstdint>
using namespace std;

struct V{float x,y,z,u,v,r,g,b,pad;};
struct Mesh {vector<V> v;vector<uint16_t> f;int w,h;vector<unsigned char> tex;};
struct P {float x,y,d;};
int main(int argc,char**argv){
 int id=atoi(argv[1]);
 ifstream file(string("tmp/")+argv[1],ios::binary);
 vector<Mesh> meshes;
 int head[4];
 while(file.read((char*)head,16)){
  Mesh m;m.v.resize(head[0]);m.f.resize(head[1]);m.w=head[2];m.h=head[3];m.tex.resize(m.w*m.h*4);
  file.read((char*)m.v.data(),m.v.size()*sizeof(V));file.read((char*)m.f.data(),m.f.size()*2);file.read((char*)m.tex.data(),m.tex.size());
  meshes.push_back(move(m));
 }
 #include "field.h"
 vector<P> q;
 if(!clean)
  for(const Mesh&m:meshes){
   q.resize(m.v.size());
   for(int i=0;i<int(m.v.size());i++){
    const V&a=m.v[i];float x,y,d;
    float f=sn*a.x+cs*a.z;
    d=5.5f-f*c-(a.y-2)*s;
    x=(cs*a.x-sn*a.z)/width;y=(c*(a.y-2)-s*f)/height;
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
     int pos=x+y*W;float d=u*a.d+v*b.d+w*e.d;if(d>z[pos])continue;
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
     if(A.pad==1||A.pad==2){
       int m=A.pad==1?3:2;
       float U=A.u*u+B.u*v+C.u*w,V=A.v*u+B.v*v+C.v*w;
       int idx=3*(m*N*N+int((V-floorf(V))*N)*N+int((U-floorf(U))*N));
       float value=.54f+.46f*materials[idx]/145.f;
       for(int ch=0;ch<3;ch++)pixels[pos*4+ch]=min(255.f,pixels[pos*4+ch]*value);
     }
     pixels[pos*4+3]=encode(d);
    }
   }
  }

  // Occlusion from depth discontinuities at several radii, using paired
  // samples to avoid darkening slanted planes. Colour never affects depth.
  const float unit=W/2048.f;
  vector<unsigned char> output(pixels.size());
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){
    int a=y*W+x,p=a*4;
    int depth=pixels[p+3];
    if(depth==255){copy_n(&pixels[p],4,&output[p]);continue;}
    float occ=0,glow=0;
    for(int r:{4,18,57}){
      int i=max(1,int(r*unit)),j=max(1,int(i*.71f));
      if(x<i||y<i||x+i>=W||y+i>=H)continue;
      for(int axis:{i,W*i,(W+1)*j,(W-1)*j}){
        int lo=a-axis,hi=a+axis;
        float da=z[a]-z[lo],db=z[a]-z[hi];
        float scale=210.f/r;
        occ+=clamp((da+db)*scale,0.f,1.f)/(1+min(abs(da),abs(db))*4+max(abs(da),abs(db))*.9f);
        for(int l:{lo,hi})glow+=max(0,pixels[l*4]+pixels[l*4+1]-448)/62.f;
      }
    }
    float sx=((x+.5f)/W-.5f)*width,sy=(.5f-(y+.5f)/H)*height;
    float d=5.5f-z[a];
    float X=cs*sx+sn*(c*d-s*sy),Y=c*sy+s*d,Z=-sn*sx+cs*(c*d-s*sy);
    float dx=X-roundf(X/2.28f)*2.28f,dz=Z-(id%2?-.53f:.13f);
    float beam=expf(-(.84f*dx*dx+.72f*dz*dz)*max(.55f,1.3f+.38f*Y));
    float strip=expf(-2.7f*(Z+1.97f)*(Z+1.97f))*(.6f+.4f*cosf(2.55f*X));
    float pool=beam+.75f*strip;
    float ambient=(.76f+.15f*(1-Y*Y*.21f))*(1-.18f*powf(abs(X)*.25f,6.f));
    if(id==6){
      float u=Z+2.2f<X+3.4f?X-.13f:Z-.274f;
      u-=roundf(u/1.427f)*1.427f;
      float v=min(Z+2.1f,X+3.36f);
      float dy=1.42f-Y;
      float spill=expf(-u*u*3.f-v*v*2.1f-dy*dy*.51f);
      float lamp=1/(1+7*((X-2.267f)*(X-2.267f)+(Z+.468f)*(Z+.468f)+2*(Y+.92f)*(Y+.92f)));
      pool=spill*2.38f+lamp*3.2f+1.08f*expf(-.23f*(X*X+Z*Z));
      ambient=.66f;
      if(Y< -1.96f&&abs(X+.12f)<2.5f&&abs(Z-.29f)<1.66f){
        float rx=abs(X+.12f),rz=abs(Z-.29f);
        float motif=abs(cosf(rx*11.92f)+cosf(rz*11.92f));
        float weave=.95f+.07f*sinf(X*427)*cosf(Z*363);
        for(int j=0;j<3;j++)pixels[p+j]=min(255.f,(pixels[p+j]+(motif>1.92f||abs(motif-.51f)<.085f?(46-12*j):0))*weave);
      }
    }
    if(id==6&&Y>-.99f&&Y<1.38f&&(Z< -2.06f||X< -3.29f)){float band=fmodf(Y+1.30f,.45f);ambient*=.62f+.38f*(1.f-expf(-9.f*(.45f-band)));pool*=1.0f-.67f*expf(-8.f*(.45f-band));}
    float shade=(ambient+pool*.48f)*max(.35f,1-.069f*occ);
    for(int j=0;j<3;j++){
      float albedo=pixels[p+j];
      float val=albedo*(shade-.052f*j*pool)+glow*(j==0?5:j==1?3.4f:1.6f);
      if(albedo>182)val=max(val,albedo);
      if(val>202)val=202+53*(val-202)/(val-149);
      output[p+j]=clamp(val,0.f,255.f);
    }
    output[p+3]=depth;
  }
  if(!clean){
    ofstream hi(string("tmp/")+argv[1]+"-"+to_string(k)+".raw",ios::binary);
    hi.write((char*)output.data(),output.size());
  }
  // Match the measured centre depth. Prevent averaging opposing sides
  // of an occlusion into an invented surface.
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){
    int dst=((top+y)*1280+left+x)*4;
    int depth=output[4*(int((y+.5)*H/h)*W+int((x+.5)*W/w))+3],sum[3]={},count=0;
    for(int j=y*H/h;j<(y+1)*H/h;j++)for(int i=x*W/w;i<(x+1)*W/w;i++){
      auto sample=&output[4*(j*W+i)];
      if(abs(int(sample[3])-depth)>3)continue;
      for(int ch=0;ch<3;ch++)sum[ch]+=sample[ch];
      count++;
    }
    for(int ch=0;ch<3;ch++)sheet[dst+ch]=sum[ch]/max(1,count);
    sheet[dst+3]=depth;
  }
 }
 ofstream dest(string("tmp/")+argv[1]+".rgba",ios::binary);dest.write((char*)sheet.data(),sheet.size());
}
