# Two short films about one mug. Prologue: a tangled trip. Finale: the same start and end, joined by one exact screw.
from kit import *
AXP=Vector((.35,.25,0)); AXN=Vector((.2,-.16,1)).normalized(); TURN=math.radians(-160); SLIDE=1.05
def screw(u,v=None): return Matrix.Translation(AXP+AXN*SLIDE*(u if v is None else v))@Matrix.Rotation(TURN*u,4,AXN)@Matrix.Translation(-AXP)
PA=Matrix.Translation((-2.11,.68,.98))@Matrix.Rotation(math.radians(200),4,'Z'); PB=screw(1)@PA
LAST={}
def put(o,M):
    e=M.to_euler('XYZ',LAST[o.name]) if o.name in LAST else M.to_euler('XYZ'); LAST[o.name]=e; o.location=M.translation; o.rotation_euler=e
def mug(m='shell',band='sand',track=True):
    g=empty(None,track=track); R,H,w=.4,1.0,.045; e=.03
    out=[(0,-H/2),(R-e,-H/2),(R-.008,-H/2+.01),(R,-H/2+e),(R,H/2-w/2),(R-w*.15,H/2-w*.12),(R-w/2,H/2),(R-w*.85,H/2-w*.12),(R-w,H/2-w/2),(R-w,-H/2+w*1.6),(R-w*1.6,-H/2+w),(0,-H/2+w)]
    lathe(out,m,g); tube([(R-.03,0,.27),(R+.1,0,.3),(R+.3,0,.24),(R+.3,0,-.02),(R+.22,0,-.2),(R+.08,0,-.25),(R-.03,0,-.25)],.05,m,g)
    if band: lathe([(R+.004,-.34),(R+.004,-.25)],band,g); ball(.05,'dark',g,(0,-(R-w/2),H/2))
    return g
def stands():
    cyl(.62,.44,'shell',None,(PA.translation.x,PA.translation.y,.22),b=.03); torus(.6,.012,'sand',None,(PA.translation.x,PA.translation.y,.445))
    b=empty(None,track=False); b.matrix_world=PB@Matrix.Translation((0,0,-.56)); cyl(.55,.08,'shell',b,b=.02); torus(.53,.012,'sand',b,(0,0,.043))
    c=(PB@Matrix.Translation((0,0,-.62))).translation; cyl(.07,c.z,'dark',None,(c.x,c.y,c.z/2)); ball(.12,'dark',None,c); cyl(.42,.06,'dark',None,(c.x,c.y,.03),b=.02)
def room(f=3.2):
    cyc(9); area((-4,-6,7.5),(0,0,1),4.5,900,'#FFF3E2'); area((6.5,-3,5),(.5,0,1.2),3,300,'#EAF4F8'); area((1,6,6.5),(0,0,1.2),6,380,'#FFFFFF',2); camera(60,f); stands()
# ---- the tangled trip: a smooth curve through hand-made poses ----
def key(x,y,z,rx,ry,rz): return Matrix.Translation((x,y,z))@Euler([math.radians(a) for a in (rx,ry,rz)]).to_matrix().to_4x4()
WAY=[PA,key(-2.25,.4,1.75,8,-12,230),key(-1.35,-.6,2.6,60,30,300),key(.1,-.7,1.9,120,-40,380),key(-.35,.2,.95,170,20,460),key(.85,.4,2.2,60,60,560),key(2.1,.5,3.05,-30,20,470),PB@Matrix.Translation((0,0,.45)),PB]
P=[m.translation.copy() for m in WAY]; Q=[m.to_quaternion() for m in WAY]
for i in range(1,len(Q)):
    if Q[i].dot(Q[i-1])<0: Q[i].negate()
def cat(a,b,c,d,u): return .5*((2*b)+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3)
def trip(u):
    s=max(0,min(.99999,u))*(len(WAY)-1); i=int(s); f=s-i; g=lambda L,k:L[max(0,min(len(L)-1,k))]
    p=cat(g(P,i-1),g(P,i),g(P,i+1),g(P,i+2),f); q=[cat(*(g(Q,i+k)[j] for k in (-1,0,1,2)),f) for j in range(4)]; from mathutils import Quaternion
    r=Quaternion(q); r.normalize(); return Matrix.Translation(p)@r.to_matrix().to_4x4()
def here():
    room(2.2); m=mug(); put(m,PA)
    def f(t): u=t/4; shoot((-3.5+.8*u,-6.6+.7*u,1.9),(-2.02,.65,.92),62)
    return f
def going():
    room(4.5); m=mug()
    def f(t): u=ss(t,.4,7.7); M=trip(u); put(m,M); c=M.translation; shoot((-1.2+2.0*t/8,-10.6,2.5),(c.x*.3,0,1.2+c.z*.22),41,focus=c)
    return f
def there():
    room(2.4); m=mug(); put(m,PB); c=PB.translation
    def f(t): u=t/4; shoot((c.x+2.2-.7*u,-6.6+.5*u,c.z+.8),(c.x-.08,c.y,c.z-.12),58)
    return f
def ghosts(n=17):
    G=[mug('pale',None,True) for _ in range(n)]; return G
def tangle():
    room(6); a=mug(); put(a,PA); b=mug(); put(b,PB); G=ghosts(); M=[trip((i+1)/(len(G)+1)) for i in range(len(G))]
    def f(t):
        for i,g in enumerate(G): put(g,M[i]); s=ss(t,.2+i*.14,.7+i*.14); g.scale=(max(.001,s),)*3
        shoot((1.4-1.6*t/6,-11.2,3.0),(.25,0,1.62),40,focus=(0,-.4,1.8))
    return f
def clear():
    room(6); a=mug(); put(a,PA); b=mug(); put(b,PB); G=ghosts(); M=[trip((i+1)/(len(G)+1)) for i in range(len(G))]
    def f(t):
        for i,g in enumerate(G): put(g,M[i]); s=1-ss(t,.3+i*.09,.9+i*.09); g.scale=(max(.001,s),)*3
        shoot((-.2+.2*t/6,-11.2+.9*t/6,3.0-.3*t/6),(.25,0,1.62),40,focus=(0,-.4,1.6))
    return f
# ---- the one screw ----
def rod(r=.028): o=cyl(r,1,'sand',empty(None),(0,0,.5),b=.002); g=o.parent; put(g,Matrix.Translation(AXP-AXN*.02)@AXN.to_track_quat('Z','Y').to_matrix().to_4x4()); return g
def dots(n=64,r=.026):
    c=PA@Vector((0,0,0)); D=[]
    for i in range(n): o=ball(r,'sand',empty(None)); D.append((o.parent,(i+.5)/n)); o.parent.location=screw((i+.5)/n)@c
    return D
def pair():
    room(5); a=mug(); put(a,PA); b=mug('sky','sky'); put(b,PB)
    def f(t): u=t/5; shoot((-2.6+1.2*u,-10.6,2.9),(.25,0,1.55),41,focus=(-.8,-.4,1.3))
    return f
def line():
    room(5); a=mug(); put(a,PA); b=mug('sky','sky'); put(b,PB); g=rod()
    def f(t): s=ss(t,.4,3.4); g.scale=(1,1,max(.001,4.3*s)); shoot((-1.4+.9*t/5,-10.6+.5*t/5,2.9),(.3,0,1.68),41,focus=(.3,0,1.8))
    return f
def turnslide():
    room(5); a=mug(); b=mug('sky','sky'); put(b,PB); g=rod(); g.scale=(1,1,4.3)
    def f(t): v=ss(t,.3,2.3); u=ss(t,2.7,5.5); put(a,screw(u,v)@PA); shoot((-.5+.6*t/6,-10.1,2.9),(.3,0,1.68),41,focus=(0,-.3,1.6))
    return f
def curl():
    room(4); a=mug(); g=rod(); g.scale=(1,1,4.3); D=dots()
    def f(t):
        u=ss(t,.3,5.5); put(a,screw(u)@PA)
        for o,w in D: o.scale=(max(.001,ss(u,w,w+.03)),)*3
        an=mix(-1.95,-1.25,t/6); shoot((.3+10.2*math.cos(an),10.2*math.sin(an),4.4-.6*t/6),(.35,.4,1.72),42,focus=(screw(u)@PA).translation)
    return f
def rest():
    room(6); a=mug(); put(a,PB); s=mug('pale',None); put(s,PA); g=rod(); g.scale=(1,1,4.3); D=dots()
    def f(t): u=ss(t,0,6); shoot((1.5,-9.6-1.7*u,3.0+.2*u),(.3,0,1.72),42,focus=(1,0,1.9))
    return f
def hero():
    room(5); a=mug(); put(a,PB); s=mug('pale',None); put(s,PA); g=rod(); g.scale=(1,1,4.2); D=dots()
    def f(t): shoot((-1.9,-17.2,3.2),(-2.8,0,1.95),45,focus=(.6,0,1.8))
    return f
SHOTS={'hero':dict(dur=1,make=hero),'m1':dict(dur=4,make=here),'m2':dict(dur=8,make=going),'m3':dict(dur=4,make=there),'m4':dict(dur=6,make=tangle),'m5':dict(dur=6,make=clear),
 'n1':dict(dur=5,make=pair),'n2':dict(dur=5,make=line),'n3':dict(dur=6,make=turnslide),'n4':dict(dur=6,make=curl),'n5':dict(dur=6,make=rest)}
