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
from pathlib import Path
import re
# Compile and link the actual tower, asphalt and instanced concrete shaders.
source=Path('city/rgbd.js').read_text()
def shader(name):
    return re.search('const '+name+'=\x60([^\x60]+)',source).group(1)
street=Path('city/streets.js').read_text()
fragment=street.split('const glassTower=')[1].split('fragmentShader:`')[1].split('`')[0].replace('${Fields.stackGLSL}',shader('stackGLSL'))
vertex='#define varying out\n#define attribute in\nuniform mat4 viewMatrix,projectionMatrix,modelMatrix;uniform vec3 cameraPosition;in mat4 instanceMatrix;in vec3 position;in vec2 uv;\n'+street.split('const glassTower=')[1].split('vertexShader:`')[1].split('`')[0]
def check(vertex,fragment):
    fragment='#define texture2D texture\nuniform vec3 cameraPosition;\n'+fragment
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
check(vertex,fragment)
source=Path('city/pavement.js').read_text()
common=shader('common')
for i,body in enumerate(source.split('fragmentShader:common+`')[1:]):
    v='#define varying out\nuniform mat4 viewMatrix,projectionMatrix,modelMatrix;in mat4 instanceMatrix;in vec3 position;\n'
    if i:v+='#define USE_INSTANCING\n'
    check(v+shader('vertexShader'),common+body.split('`')[0])
print('Street shaders linked')
