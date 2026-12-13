"""Compile/link/render the actual GLSL ES 1.00 shaders on Mesa EGL (no car)."""
import ctypes as C
import json
import os
import subprocess
os.environ.setdefault('EGL_PLATFORM', 'surfaceless')
e = C.CDLL('libEGL.so.1')
g = C.CDLL('libGLESv2.so.2')
def bind(lib, name, result, *args):
    fn = getattr(lib, name); fn.restype = result; fn.argtypes = args; return fn
P=C.c_void_p; I=C.c_int; U=C.c_uint; F=C.c_float
getdisplay=bind(e,'eglGetDisplay',P,P)
init=bind(e,'eglInitialize',U,P,P,P)
choose=bind(e,'eglChooseConfig',U,P,P,P,I,P)
create_surface=bind(e,'eglCreatePbufferSurface',P,P,P,P)
create_context=bind(e,'eglCreateContext',P,P,P,P,P)
make_current=bind(e,'eglMakeCurrent',U,P,P,P,P)
display=getdisplay(None); assert init(display,None,None), 'EGL initialization failed'
attrs=(I*13)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
config=P(); count=I(); assert choose(display,attrs,C.byref(config),1,C.byref(count)) and count.value
surface=create_surface(display,config,(I*5)(0x3057,800,0x3056,480,0x3038))
ctx=create_context(display,config,None,(I*3)(0x3098,2,0x3038)); assert ctx and surface
assert make_current(display,surface,surface,ctx)
shader_create=bind(g,'glCreateShader',U,U)
source=bind(g,'glShaderSource',None,U,I,P,P)
compile_shader=bind(g,'glCompileShader',None,U)
shader_iv=bind(g,'glGetShaderiv',None,U,U,P)
shader_log=bind(g,'glGetShaderInfoLog',None,U,I,P,P)
create_program=bind(g,'glCreateProgram',U)
attach=bind(g,'glAttachShader',None,U,U)
link=bind(g,'glLinkProgram',None,U)
program_iv=bind(g,'glGetProgramiv',None,U,U,P)
program_log=bind(g,'glGetProgramInfoLog',None,U,I,P,P)
use=bind(g,'glUseProgram',None,U)
getuniform=bind(g,'glGetUniformLocation',I,U,C.c_char_p)
uniform=bind(g,'glUniform1f',None,I,F)
getattrib=bind(g,'glGetAttribLocation',I,U,C.c_char_p)
enable=bind(g,'glEnableVertexAttribArray',None,U)
vertex=bind(g,'glVertexAttribPointer',None,U,I,U,U,I,P)
draw=bind(g,'glDrawArrays',None,U,I,I)
read=bind(g,'glReadPixels',None,I,I,I,I,U,U,P)
clear=bind(g,'glClear',None,U)
def compile(text, kind):
    sh=shader_create(kind); data=C.c_char_p(text.encode()); source(sh,1,C.byref(data),None);compile_shader(sh)
    ok=I();shader_iv(sh,0x8B81,C.byref(ok))
    log=C.create_string_buffer(8192);shader_log(sh,8192,None,log)
    assert ok.value,log.value.decode();return sh
vs=compile('attribute vec2 a;varying vec2 v_uv;void main(){v_uv=vec2((a.x+1.0)*0.5,(1.0-a.y)*0.5);gl_Position=vec4(a,0.0,1.0);}',0x8B31)
data=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify({fs:require('./tools/vr-hud-turn/gearhud').fs,glyphs:require('./tools/vr-hud-turn/gearhud').GLYPHS,arrows:require('./tools/vr-hud-turn/arrow').shader()}))"]))
def program(fragment):
    pr=create_program();attach(pr,vs);attach(pr,compile(fragment,0x8B30));link(pr)
    ok=I();program_iv(pr,0x8B82,C.byref(ok));log=C.create_string_buffer(8192);program_log(pr,8192,None,log)
    assert ok.value,log.value.decode();return pr
def render(pr, values):
    use(pr)
    for key,val in values.items(): uniform(getuniform(pr,key.encode()),val)
    points=(F*8)(-1,-1,1,-1,-1,1,1,1);a=getattrib(pr,b'a');enable(a);vertex(a,2,0x1406,0,0,points)
    clear(0x4000);draw(5,0,4)
    pixels=(C.c_ubyte*(800*480*4))();read(0,0,800,480,0x1908,0x1401,pixels)
    return pixels
def pixel(p,x,y): return p[((479-y)*800+x)*4+3]>0
pr=program(data['fs'])
for text in ['D'+str(i) for i in range(1,11)]+['P','N','R']:
    values=dict(u_g_on=1,u_g_stage={'D':0,'P':1,'N':2,'R':3}[text[0]],u_g_num=int(text[1:] or 0),u_g_x=190,u_g_y=220,u_g_size=28)
    p=render(pr,values)
    for i,char in enumerate(text):
        for y,row in enumerate(data['glyphs'][char]):
            for x,bit in enumerate(row):
                assert pixel(p,190+i*24+x*4+2,220+y*4+2)==(bit=='1'),(text,x,y)
    assert not pixel(p,400,240), 'gear entered speed centre'
p=render(pr,dict(values,u_g_on=0));assert not any(p), 'disabled gear is not transparent'
pr=program(data['arrows'])
for size in [20,28,40,64]:
    extent=int(size*.55+.5)+int(size*.5+.5);gap=int(size*.6+.5)
    for side in ['left','right']:
        v=dict(u_left=int(side=='left'),u_right=int(side=='right'),u_y=240,u_margin=190,u_pair_x=500,u_gap=gap,u_size=size,u_r=0,u_g=.85,u_b=.3)
        p=render(pr,v)
        points=[x for x in range(800) if pixel(p,x,240)]
        assert points and min(points)>=480 and max(points)<800
        if side=='left': assert 500<=min(points)<=501 and max(points)==500+extent-1,(size,side,min(points),max(points))
        else: assert min(points)==500+extent+gap and 500+2*extent+gap-2<=max(points)<=500+2*extent+gap-1,(size,side,min(points),max(points))
        assert not pixel(p,400,240), 'arrow entered speed centre'
print('OpenGL ES: both shaders compiled/linked; D1-D10/P/N/R glyph pixels and 8 arrow renders passed')
