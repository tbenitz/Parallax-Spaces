import ctypes as C,os
os.environ["EGL_PLATFORM"]="surfaceless"
e=C.CDLL('libEGL.so.1');g=C.CDLL('libGLESv2.so.2')
P=C.c_void_p;I=C.c_int
e.eglGetDisplay.restype=P
d=P(e.eglGetDisplay(0))
assert e.eglInitialize(d,None,None)
cfg=P();n=I()
assert e.eglChooseConfig(d,(I*5)(0x3033,1,0x3040,64,0x3038),C.byref(cfg),1,C.byref(n)) and n.value
e.eglCreateContext.restype=P
ctx=P(e.eglCreateContext(d,cfg,None,(I*3)(0x3098,3,0x3038)))
assert e.eglMakeCurrent(d,None,None,ctx)
# Optional Linux GLES3 test, run from project root. Exercise both panes as
# seen by a shared orbit camera. Mark unresolved depth samples in magenta.
from pathlib import Path
import subprocess
from math import radians
import re
source=Path('city/rgbd.js').read_text()
def shader(name):
    return re.search('const '+name+'=\x60([^\x60]+)',source).group(1)
fragment=shader('photoShader').replace('${stackGLSL}',shader('stackGLSL'))
assert 'return vec4(pixel.rgb,lo+.001);' in fragment
fragment=fragment.replace('return vec4(pixel.rgb,lo+.001);',
    'return vec4(pixel.a>.993?vec3(1.,0.,1.):vec3(0.,1.,0.),lo+.001);')
fragment=fragment.replace('if(best.a==0.)best=uncovered',
    'if(best.a>0.)best.rgb=vec3(.5);else best=uncovered')
assert 'best.rgb=vec3(.5)' in fragment
vertex="""
out vec3 p,eye;
out float vz;
uniform float x,side;
void main(){
 vec2 xy=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
 vec3 camera=vec3(sin(x)*11.7,1.55,cos(x)*11.7);
 vec3 right=vec3(cos(x),0.,-sin(x)),F=normalize(-camera),up=cross(right,F);
 p=vec3(xy*vec2(side>.5?2.8:4.,2.),0.);
 eye=side>.5?vec3(-camera.z,camera.y,camera.x-4.):camera-vec3(0.,0.,2.8);
 vec3 pt=side>.5?vec3(4.,p.y,-p.x):vec3(p.xy,2.8);
 vec3 d=pt-camera;vz=-dot(d,F);
 gl_Position=vec4(dot(d,right)/.62,dot(d,up)/.31,0.,-vz);
 if(eye.z<0.)gl_Position=vec4(0.);
}
"""
program=g.glCreateProgram()
prefix='#version 300 es\nprecision highp float;\n'
fragment='#define varying in\n#define gl_FragColor outputRGB\nout vec4 outputRGB;\n'+fragment
for stage,code in [(35633,vertex),(35632,fragment)]:
    t=g.glCreateShader(stage)
    g.glShaderSource(t,1,C.byref(C.c_char_p((prefix+code).encode())),None)
    g.glCompileShader(t)
    g.glGetShaderiv(t,35713,C.byref(n))
    log=C.create_string_buffer(8192)
    g.glGetShaderInfoLog(t,8192,None,log)
    assert n.value,log.value
    g.glAttachShader(program,t)
g.glLinkProgram(program)
g.glGetProgramiv(program,35714,C.byref(n))
assert n.value
g.glUseProgram(program)
W,H=320,160
g.glGenFramebuffers(1,C.byref(n))
g.glBindFramebuffer(36160,n)
g.glGenRenderbuffers(1,C.byref(n))
g.glBindRenderbuffer(36161,n)
g.glRenderbufferStorage(36161,32856,W,H)
g.glFramebufferRenderbuffer(36160,36064,36161,n)
g.glViewport(0,0,W,H)
g.glGenTextures(1,C.byref(n))
g.glBindTexture(3553,n)
g.glTexParameteri(3553,10241,9729)
def uniform(name,*values):
    location=g.glGetUniformLocation(program,name.encode())
    assert location>=0
    getattr(g,'glUniform%df'%len(values))(location,*map(C.c_float,values))
uniform('lum',1)
def upload(name,width,height):
    raw=subprocess.check_output(['convert','art/fields/'+name+'.webp','-flip','-depth','8','rgba:-'])
    assert len(raw)==width*height*4
    g.glTexImage2D(3553,0,35907,width,height,0,6408,5121,raw)
for far in (False,True):
    if far:
        upload('district',2400,300)
    total=failed=recovered=0
    for room in (0,6,4):
        if far:
            uniform('region',room/10,.8,.1,.2)
        else:
            upload(str(room),1280,720)
            uniform('region',0,0,1,1)
        for angle in range(0,91,5):
            uniform('x',radians(angle))
            g.glClear(16384)
            for side in (0,1):
                uniform('side',side)
                g.glDrawArrays(5,0,4)
            buf=C.create_string_buffer(W*H*4)
            g.glReadPixels(0,0,W,H,6408,5121,buf)
            assert g.glGetError()==0
            raw=buf.raw
            coverage=raw[3::4].count(255)
            assert coverage>10000
            total+=coverage
            failed+=sum(r>220 and green<90 for r,green in zip(raw[::4],raw[1::4]))
            recovered+=sum(r<90 and green>220 for r,green in zip(raw[::4],raw[1::4]))
    print('district' if far else 'near',total,'pixels',recovered,'background hits',failed,'unresolved')
    assert recovered>0 and failed==0

# Test moving screen pixels separately from weaker reflected light.
uniform('region',0,0,1,1)
for room,kind,device,yaw in [(12,1,(0,-.18,-2.55,2.46),0),(18,2,(.1,-.945,.44,.56),-.28)]:
    from math import sin,cos
    upload(str(room),1280,720)
    uniform('device',*device)
    for angle in (0,45):
        uniform('x',radians(angle))
        def frame(time,power):
            uniform('deviceInfo',sin(yaw),cos(yaw),power,time)
            g.glClear(16384)
            for side in (0,1):
                uniform('side',side)
                g.glDrawArrays(5,0,4)
            g.glReadPixels(0,0,W,H,6408,5121,buf)
            return buf.raw
        a,b=frame(1,kind),frame(8,kind)
        changed=sum(a[i:i+3]!=b[i:i+3] for i in range(0,len(a),4))
        print(room,angle,changed,'animated pixels')
        assert changed>3 and frame(1,0)==frame(8,0)
        strong=sum(max(abs(a[i+j]-b[i+j]) for j in range(3))>35 for i in range(0,len(a),4))
        assert 0<strong<5000, (room,angle,strong)
