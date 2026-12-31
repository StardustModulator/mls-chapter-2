# Shared studio, materials and machine parts for the course films. Z is up. Run through render.py.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
MATS={}
def mat(n):
    if n in MATS: return MATS[n]
    P={'shell':('#F2F1EF',0,.34,.35),'dark':('#2A2D30',.35,.38,.2),'sand':('#E5A960',0,.4,.3),'steel':('#B8C5CD',1,.24,0),'brass':('#C18747',1,.3,0),'rubber':('#1C1C1C',0,.75,0),'floor':('#F4F5F4',0,.62,0),'sky':('#89A4AB',0,.4,.3),'pale':('#DCE2E6',0,.4,.2),'lead':('#A9A7AC',.6,.55,0),'ink':('#434240',0,.6,0),'hot':('#B58271',0,.5,.2)}
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; I=b.inputs
    if n=='glass': I['Base Color'].default_value=(.97,.99,1,1); I['Transmission Weight'].default_value=1; I['Roughness'].default_value=0; I['IOR'].default_value=1.45; m.surface_render_method='DITHERED'; m.use_raytrace_refraction=True
    elif n=='water': I['Base Color'].default_value=lin('#DAEFF4'); I['Transmission Weight'].default_value=1; I['Roughness'].default_value=0; I['IOR'].default_value=1.33; m.use_raytrace_refraction=True
    elif n=='pane': I['Base Color'].default_value=lin('#DAEFF4'); I['Transmission Weight'].default_value=1; I['Roughness'].default_value=.02; I['IOR'].default_value=1.1; m.use_raytrace_refraction=True
    else:
        c,me,ro,co=P[n]; I['Base Color'].default_value=lin(c); I['Metallic'].default_value=me; I['Roughness'].default_value=ro; I['Coat Weight'].default_value=co; I['Coat Roughness'].default_value=.15
    MATS[n]=m; return m
TRACK=[]
def obj(name,me,m=None,parent=None,loc=(0,0,0),rot=(0,0,0),bevel=0,smooth=True):
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.parent=parent
    if m and me: me.materials.append(mat(m) if isinstance(m,str) else m)
    if smooth and me and hasattr(me,'polygons'):
        for p in me.polygons: p.use_smooth=True
    if bevel:
        b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=3; b.limit_method='ANGLE'; b.angle_limit=math.radians(40); b.harden_normals=True
    return o
def empty(parent=None,loc=(0,0,0),rot=(0,0,0),track=True):
    o=obj('e',None,None,parent,loc,rot); o.empty_display_size=.01
    if track: TRACK.append(o)
    return o
def box(s,m='shell',parent=None,loc=(0,0,0),rot=(0,0,0),b=.03):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts); me=bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); return obj('box',me,m,parent,loc,rot,min(b,min(s)/2.3))
AX={'x':(0,math.pi/2,0),'y':(math.pi/2,0,0),'z':(0,0,0)}
def cyl(r,h,m='dark',parent=None,loc=(0,0,0),axis='z',r2=None,b=.015,seg=72,rot=None):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=h); me=bpy.data.meshes.new('cyl'); bm.to_mesh(me); bm.free(); return obj('cyl',me,m,parent,loc,rot or AX[axis],min(b,h/2.3,r/2.3))
def ball(r,m='shell',parent=None,loc=(0,0,0)):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=48,v_segments=28,radius=r); me=bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free(); return obj('ball',me,m,parent,loc)
def torus(R,r,m='sand',parent=None,loc=(0,0,0),axis='z'):
    vs=[];fs=[];N,M=96,14
    for i in range(N):
        a=i/N*math.tau
        for j in range(M):
            t=j/M*math.tau; vs.append(((R+r*math.cos(t))*math.cos(a),(R+r*math.cos(t))*math.sin(a),r*math.sin(t))); fs.append((i*M+j,((i+1)%N)*M+j,((i+1)%N)*M+(j+1)%M,i*M+(j+1)%M))
    me=bpy.data.meshes.new('t'); me.from_pydata(vs,[],fs); return obj('torus',me,m,parent,loc,AX[axis])
def lathe(prof,m,parent=None,loc=(0,0,0),seg=128,closed=False):
    vs=[];fs=[];n=len(prof)
    for i in range(seg):
        a=i/seg*math.tau
        for r,z in prof: vs.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(seg):
        for j in range(n if closed else n-1): fs.append((i*n+j,((i+1)%seg)*n+j,((i+1)%seg)*n+(j+1)%n,i*n+(j+1)%n))
    me=bpy.data.meshes.new('l'); me.from_pydata(vs,[],fs); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); return obj('lathe',me,m,parent,loc)
def link(L,w,d,m='shell',parent=None,taper=.78,b=.03,loc=(0,0,0)):
    """A rounded bar along +x, thickness d along y, w tall at the root."""
    a,e=w/2,w/2*taper; P=[(a*math.cos(t),a*math.sin(t)) for t in [math.pi/2+math.pi*i/20 for i in range(21)]]+[(L+e*math.cos(t),e*math.sin(t)) for t in [-math.pi/2+math.pi*i/20 for i in range(21)]]; n=len(P)
    vs=[(x,-d/2,z) for x,z in P]+[(x,d/2,z) for x,z in P]; fs=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    me=bpy.data.meshes.new('link'); me.from_pydata(vs,[],fs); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); return obj('link',me,m,parent,loc,(0,0,0),b)
def drum(r,h,parent=None,axis='y',loc=(0,0,0),ring='sand',m='dark',bolts=8):
    g=empty(parent,loc,AX[axis],track=False); cyl(r,h,m,g,b=.02)
    for s in (-1,1):
        torus(r*.66,r*.045,ring,g,(0,0,s*(h/2+.002))); cyl(r*.24,.02,'steel',g,(0,0,s*h/2),b=.005)
        for i in range(bolts): a=i/bolts*math.tau; cyl(r*.055,.014,'steel',g,(r*.83*math.cos(a),r*.83*math.sin(a),s*h/2),b=.002,seg=12)
    return g
def tube(pts,r,m='rubber',parent=None):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=5; s=c.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u=True; s.order_u=4
    for p,q in zip(s.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new('tube',c); bpy.context.scene.collection.objects.link(o); o.parent=parent; c.materials.append(mat(m)); return o
def text(t,size,m='ink',loc=(0,0,0),rot=(0,0,0),parent=None,depth=.02,font=None,align='CENTER'):
    c=bpy.data.curves.new('txt','FONT'); c.body=t; c.size=size; c.extrude=depth; c.align_x=align; c.bevel_depth=.004
    if font: c.font=font
    o=bpy.data.objects.new('txt',c); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.parent=parent; c.materials.append(mat(m)); return o
def glass(r=.36,h=1.05,parent=None,loc=(0,0,0),water=0):
    g=empty(parent,loc); t=.028
    out=[(0,0),(r*.7,0),(r*.76,.02),(r*.8,.06),(r*.9,h*.55),(r,h-.012)]; inn=[(r-t*.4,h),(r-t,h-.012),(r*.9-t,h*.55),(r*.8-t,.13),(r*.62,.1),(0,.095)]
    b=lathe(out+inn,'glass',g); s=b.modifiers.new('s','SUBSURF'); s.levels=1; s.render_levels=1
    if water:     # overlaps the glass a hair (no air gap), and extra rings keep the corners crisp
        T=h*water; ro=lambda z:r*(.8+.2*z/h)-t+.006; w=lathe([(0,.094),(r*.5,.094),(r*.72-t,.097),(ro(.12)-.012,.108),(ro(.14),.13),(ro(.16),.15),(ro(T-.012),T-.012),(ro(T)-.0005,T-.002),(ro(T)-.006,T),(ro(T)-.03,T),(r*.4,T),(0,T)],'water',g)
    return g
def shards(r=.36,h=1.05,n=70,seed=4):
    """Pieces of the same glass. Each piece remembers its centre."""
    random.seed(seed); seg,rows=168,72; pts=[]; C=[(random.random()*math.tau,random.random()*h) for _ in range(n)]; cells={}
    R=lambda z: r*(.76+.24*(z/h))
    for i in range(seg):
        for j in range(rows):
            a,z=(i+.5)/seg*math.tau,(j+.5)/rows*h; k=min(range(n),key=lambda q:((((a-C[q][0]+math.pi)%math.tau-math.pi)*r)**2+(z-C[q][1])**2)); cells.setdefault(k,[]).append((i,j))
    out=[]
    for k,qs in cells.items():
        V={};vs=[];fs=[]
        def v(i,j):
            q=(i%seg,j)
            if q not in V: a,z=i/seg*math.tau,j/rows*h; V[q]=len(vs); vs.append(Vector((R(z)*math.cos(a),R(z)*math.sin(a),z)))
            return V[q]
        for i,j in qs: fs.append((v(i,j),v(i+1,j),v(i+1,j+1),v(i,j+1)))
        c=sum(vs,Vector())/len(vs); me=bpy.data.meshes.new('sh'); me.from_pydata([p-c for p in vs],[],fs); o=obj('sh',me,'glass',None,c); q=o.modifiers.new('m','SMOOTH'); q.factor=.5; q.iterations=10; s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.022; TRACK.append(o)
        a=math.atan2(c.y,c.x); sp=.5+random.random()*1.5; out.append(dict(o=o,c=c.copy(),v=Vector((math.cos(a)*sp,math.sin(a)*sp,.5+random.random()*2)),w=Vector([random.uniform(-7,7) for _ in range(3)]),size=len(qs)))
    return out
def shard_state(s,t,g=6.0):
    """Where a piece is t seconds after the break: flight, one small bounce, then rest."""
    c,v=s['c'],s['v']; fl=.02; T=(v.z+math.sqrt(v.z**2+2*g*max(0,c.z-fl)))/g
    if t<=T: return c+v*t-Vector((0,0,.5*g*t*t)), s['w']*t
    p=Vector((c.x+v.x*T,c.y+v.y*T,fl)); vz=.22*(g*T-v.z); T2=2*vz/g; u=min(t-T,T2); lay=Vector((math.pi/2*round(s['w'].x*T/(math.pi/2)),math.pi/2*round(s['w'].y*T/(math.pi/2)),s['w'].z*T)); k=min(1,(t-T)/max(.05,T2)); r=s['w']*T
    return p+Vector((v.x*.35*u,v.y*.35*u,max(0,vz*u-.5*g*u*u))), r.lerp(lay,k)
# ---- the studio ---------------------------------------------------------------------------
def studio(engine='CYCLES',samples=48,w=1920,h=804,world=.5):
    s=bpy.context.scene; s.render.resolution_x,s.render.resolution_y=w,h; s.render.fps=24; s.render.image_settings.file_format='PNG'; s.render.image_settings.compression=30
    s.view_settings.view_transform='Khronos PBR Neutral'; s.view_settings.look='None'; s.view_settings.exposure=-.12
    s.render.engine=engine
    if engine=='CYCLES':
        p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices(); [setattr(d,'use',d.type=='METAL') for d in p.devices]
        c=s.cycles; c.device='GPU'; c.samples=samples; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_use_gpu=True; c.max_bounces=10; c.transmission_bounces=10; c.glossy_bounces=4; c.diffuse_bounces=3; c.caustics_refractive=False; c.caustics_reflective=False; c.blur_glossy=.5; s.render.use_persistent_data=True
    else:
        e=s.eevee; e.taa_render_samples=samples; e.use_raytracing=True; e.ray_tracing_options.resolution_scale='1'; e.use_shadow_jitter_viewport=True
    s.render.use_motion_blur=True; s.render.motion_blur_shutter=.4
    W=bpy.data.worlds.new('w'); s.world=W; W.use_nodes=True; bg=W.node_tree.nodes['Background']; bg.inputs[0].default_value=lin('#DCE6EB'); bg.inputs[1].default_value=world
def cyc(depth=9,width=70,front=40):
    P=[(-front,0),(depth-4,0)]+[(depth-4+4*math.sin(a),4-4*math.cos(a)) for a in [math.pi/2*i/16 for i in range(1,17)]]+[(depth,22)]; n=len(P); vs=[(x,y,z) for x in (-width,width) for y,z in P]; me=bpy.data.meshes.new('cyc'); me.from_pydata(vs,[],[(i,i+1,n+i+1,n+i) for i in range(n-1)]); return obj('cyc',me,'floor')
def area(loc,aim,size,power,color='#FFFFFF',sy=None,parent=None):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=size; l.size_y=sy or size; l.energy=power; l.color=lin(color)[:3]; o=bpy.data.objects.new('a',l); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(aim)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.parent=parent; return o
CAM=None
def camera(lens=70,f=5.6):
    global CAM; c=bpy.data.cameras.new('c'); c.lens=lens; c.dof.use_dof=True; c.dof.aperture_fstop=f; o=bpy.data.objects.new('c',c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o; CAM=o; return o
def shoot(pos,aim,lens=None,focus=None,f=None):
    CAM.location=pos; d=Vector(aim)-Vector(pos); CAM.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); CAM.data.dof.focus_distance=(Vector(focus)-Vector(pos)).length if focus else d.length
    if lens: CAM.data.lens=lens
    if f: CAM.data.dof.aperture_fstop=f
def ss(u,a=0,b=1): u=max(0,min(1,(u-a)/(b-a))); return u*u*u*(u*(6*u-15)+10)
def mix(a,b,u): return a+(b-a)*u if not isinstance(a,(tuple,list)) else tuple(x+(y-x)*u for x,y in zip(a,b))
def ik(l1,l2,x,z,up=1):
    d=min(math.hypot(x,z),(l1+l2)*.9999); c=(d*d-l1*l1-l2*l2)/(2*l1*l2); b=-up*math.acos(max(-1,min(1,c))); a=math.atan2(z,x)-math.atan2(l2*math.sin(b),l1+l2*math.cos(b)); return a,b
# rotation that lifts +x towards +z by angle a is -a about y
class Arm:
    """The course's own arm: waist, shoulder, elbow, wrist, and a two-jaw gripper or a hand mount."""
    def __init__(s,l1=2.1,l2=1.8,h=1.15,loc=(0,0,0),tool='grip',k=1):
        s.l1,s.l2,s.h=l1,l2,h; s.root=empty(None,loc); R=s.root
        cyl(.78,.12,'dark',R,(0,0,.06),b=.03); cyl(.5,.62,'shell',R,(0,0,.43),r2=.42,b=.04); [cyl(.045,.05,'steel',R,(.66*math.cos(a),.66*math.sin(a),.13),b=.008,seg=6) for a in [i*math.tau/8+.2 for i in range(8)]]
        s.waist=empty(R,(0,0,.78)); W=s.waist; torus(.43,.018,'sand',W,(0,0,-.02)); cyl(.43,.1,'dark',W,(0,0,.03)); [box((.34,.13,.62),'shell',W,(0,y,.32),b=.06) for y in (-.31,.31)]
        s.sh=empty(W,(0,0,h-.78)); drum(.31,.8,s.sh); link(l1,.5,.42,'shell',s.sh,.76,.05); box((l1*.5,.45,.09),'dark',s.sh,(l1*.5,0,0),b=.03); tube([(.1,.3,.2),(.5,.33,.26),(l1*.6,.31,.24),(l1-.1,.3,.22),(l1+.05,.27,.05)],.028,'rubber',s.sh)
        s.el=empty(s.sh,(l1,0,0)); drum(.235,.6,s.el); link(l2,.36,.3,'shell',s.el,.72,.04); box((l2*.42,.33,.065),'dark',s.el,(l2*.5,0,0),b=.02); tube([(.05,.24,.08),(.4,.23,.17),(l2*.7,.2,.15),(l2-.05,.2,.05)],.02,'rubber',s.el)
        s.wr=empty(s.el,(l2,0,0)); drum(.165,.42,s.wr); cyl(.11,.24,'shell',s.wr,(.2,0,0),'x',b=.02); s.roll=empty(s.wr,(.34,0,0)); cyl(.15,.07,'dark',s.roll,(0,0,0),'x'); torus(.13,.012,'sand',s.roll,(.036,0,0),'x'); s.tool=empty(s.roll,(.05,0,0)); s.reach=.39
        if tool=='grip': s.grip()
    def grip(s):
        T=s.tool; box((.2,.98,.24),'dark',T,(.1,0,0),b=.035); box((.03,.8,.07),'steel',T,(.205,0,0),b=.01); s.jaws=[]
        for k in (-1,1):
            j=empty(T,(.2,0,0)); box((.16,.15,.2),'shell',j,(.05,k*.055,0),b=.025); box((.62,.075,.16),'sand',j,(.4,k*.06,0),b=.02); box((.3,.045,.2),'rubber',j,(.55,k*.005,0),b=.015); s.jaws.append((j,k))
        s.open(.9); s.tip=.2+.55
    def open(s,g):
        s.g=g
        for j,k in s.jaws: j.location.y=k*(g/2+.018)
    def pose(s,x,z,pitch=0,yaw=0,roll=0,up=1,back=None):
        """Put the tool point at distance x from the waist axis and height z, tool pitched (0 = level, -pi/2 = down)."""
        r=s.reach+(back if back is not None else getattr(s,'tip',0)); wx,wz=x-r*math.cos(pitch),z-s.h-r*math.sin(pitch); a,b=ik(s.l1,s.l2,wx,wz,up); s.waist.rotation_euler=(0,0,yaw); s.sh.rotation_euler=(0,-a,0); s.el.rotation_euler=(0,-b,0); s.wr.rotation_euler=(0,-(pitch-a-b),0); s.roll.rotation_euler=(roll,0,0)
class Hand:
    """Three fingers and a thumb, pointing along +x of its parent."""
    L=(.52,.42,.3)
    def __init__(s,parent,r=.3):
        s.g=empty(parent); G=s.g; cyl(.34,.34,'shell',G,(.2,0,0),'x',b=.05); cyl(.36,.06,'dark',G,(.05,0,0),'x'); torus(.33,.014,'sand',G,(.375,0,0),'x'); s.r=r; s.F=[]
        for a in (math.pi,.62,0,-.62):
            m=empty(G,(.4,0,0),(a,0,0)); b=empty(m,(0,0,r)); box((.14,.2,.16),'dark',b,(-.03,0,0),b=.03); J=[]; cur=b
            for i,l in enumerate(s.L):
                j=empty(cur,(0 if i==0 else s.L[i-1],0,0)); w=.16*.9**i; drum(w*.62,w*1.25,j,bolts=0); link(l,w,w*.8,('shell','pale','shell')[i],j,.86,.02); J.append(j); cur=j
            tip=ball(.078,'rubber',cur,(s.L[2]-.005,0,0)); tip.scale=(1.2,1,1); tube([(-.02,.075,.06),(.12,.075,.075),(.4,.07,.06)],.009,'brass',J[0]); s.F.append(J)
    def set(s,rad,x,bend=.35,which=None):
        """Put every fingertip at distance rad from the hand axis, x along it."""
        for n,J in enumerate(s.F):
            R=rad[n] if isinstance(rad,(list,tuple)) else rad; X=x[n] if isinstance(x,(list,tuple)) else x
            e=-bend; tx,tz=X-.4-s.L[2]*math.cos(e),R-s.r-s.L[2]*math.sin(e); a,b=ik(s.L[0],s.L[1],tx,tz,1); J[0].rotation_euler=(0,-a,0); J[1].rotation_euler=(0,-b,0); J[2].rotation_euler=(0,-(e-a-b),0)
