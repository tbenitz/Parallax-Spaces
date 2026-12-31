// Bake sparse RGB565 furniture slices from the same packed scene as bake.cpp.
#include <cmath>
#include <vector>
#include <fstream>
#include <algorithm>
#include <cstdint>
using namespace std;
struct V{float x,y,z,u,v,r,g,b,pad;};
struct Mesh {vector<V> v;vector<uint16_t> f;int w,h;vector<unsigned char> tex;};
int main(int argc,char**argv){
 ifstream file(string("tmp/")+argv[1],ios::binary);
 vector<Mesh> meshes;
 int head[4];
 while(file.read((char*)head,16)){
  Mesh m;m.v.resize(head[0]);m.f.resize(head[1]);m.w=head[2];m.h=head[3];m.tex.resize(m.w*m.h*4);
  file.read((char*)m.v.data(),m.v.size()*sizeof(V));file.read((char*)m.f.data(),m.f.size()*2);file.read((char*)m.tex.data(),m.tex.size());
  meshes.push_back(move(m));
 }
 // Sparse photo stack, 64 samples per metre, 8x8x8 blocks.
 // Rasterise every triangle along its dominant axis. Each occupied
 // texel holds RGB565. Zero is transparent.
 const int X=64,Y=32,Z=45;
 vector<uint16_t> grid(X*Y*Z),pool(512);
 for(auto &m:meshes){
  for(auto &v:m.v){v.x=(v.x+4)*64;v.y*=64;v.z=(v.z+2.8f)*64;}
  for(size_t i=0;i<m.f.size();i+=3){
   auto A=m.v[m.f[i]],B=m.v[m.f[i+1]],C=m.v[m.f[i+2]];
   float a[]={A.x,A.y,A.z},b[]={B.x,B.y,B.z},c[]={C.x,C.y,C.z};
   float D=0;int x=0,y=1,z=2;
   for(int j=0;j<3;j++){
    int k=(j+1)%3;
    float d=(b[j]-a[j])*(c[k]-a[k])-(c[j]-a[j])*(b[k]-a[k]);
    if(abs(d)>abs(D)){D=d;x=j;y=k;z=(k+1)%3;}
   }
   if(abs(D)<1e-7)continue;
   for(int u=floor(min({a[x],b[x],c[x]}));u<=max({a[x],b[x],c[x]});u++)
   for(int v=floor(min({a[y],b[y],c[y]}));v<=max({a[y],b[y],c[y]});v++){
    float l=((u+.5-a[x])*(c[y]-a[y])-(v+.5-a[y])*(c[x]-a[x]))/D,
          n=((v+.5-a[y])*(b[x]-a[x])-(u+.5-a[x])*(b[y]-a[y]))/D,h=1-l-n;
    if(min({h,l,n})<-.0001)continue;
    int q[3];q[x]=u;q[y]=v;q[z]=floor(h*a[z]+l*b[z]+n*c[z]);
    if(q[0]<0||q[0]>=512||q[1]<0||q[1]>=256||q[2]<0||q[2]>=360)continue;
    const uint8_t *tex=nullptr;
    if(m.w){
     float U=h*A.u+l*B.u+n*C.u,V=h*A.v+l*B.v+n*C.v;
     tex=&m.tex[4*(int((U-floor(U))*m.w)+int((V-floor(V))*m.h)*m.w)];
     if(tex[3]<100)continue;
    }
    float rgb[]={h*A.r+l*B.r+n*C.r,h*A.g+l*B.g+n*C.g,h*A.b+l*B.b+n*C.b};
    for(int j=0;j<3;j++)rgb[j]=clamp(rgb[j]*(tex?tex[j]/255.f:1.f)*1.14f,0.f,255.f);
    int val=(int(rgb[0])>>3)<<11|(int(rgb[1])>>2)<<5|(int(rgb[2])>>3);
    auto &idx=grid[(q[0]/8)+X*((q[1]/8)+Y*(q[2]/8))];
    if(!idx){idx=pool.size()/512;pool.resize(pool.size()+512);}
    pool[idx*512+q[0]%8+8*(q[1]%8+8*(q[2]%8))]=max(1,val);
   }
  }
 }
 ofstream dest(string("tmp/")+argv[1]+".stack",ios::binary);
 dest.write((char*)grid.data(),grid.size()*2);dest.write((char*)pool.data(),pool.size()*2);
}
