# blender -b --factory-startup -P film/render.py -- <film> <shot> <out> [--eevee] [--samples n] [--size w h] [--frames a,b,c] [--part i/n]
import sys,os,math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode=True
import bpy, importlib, kit
A=sys.argv[sys.argv.index('--')+1:]; opt=lambda n,d,k=1:(d if '--'+n not in A else (A[A.index('--'+n)+1] if k==1 else A[A.index('--'+n)+1:A.index('--'+n)+1+k])); film,shot,out=A[:3]
bpy.ops.wm.read_factory_settings(use_empty=True); W,H=map(int,opt('size',(1920,804),2)); kit.studio('BLENDER_EEVEE' if '--eevee' in A else 'CYCLES',int(opt('samples',48)),W,H)
m=importlib.import_module(film); S=m.SHOTS[shot]; run=S['make'](); n=round(S['dur']*24); s=bpy.context.scene; cam=kit.CAM
fr=[int(x) for x in opt('frames','').split(',') if x]
def bake(f):
    run(f/24)
    for o in kit.TRACK+[cam]: o.keyframe_insert('location',frame=f+1); o.keyframe_insert('rotation_euler',frame=f+1); o.keyframe_insert('scale',frame=f+1)
    for p in ('lens',): cam.data.keyframe_insert(p,frame=f+1)
    cam.data.dof.keyframe_insert('focus_distance',frame=f+1)
for f in (sorted({g+d for g in fr for d in (-1,0,1)}) if fr else range(-1,n+1)): bake(f)
os.makedirs(out,exist_ok=True)
if fr:
    for f in fr: s.frame_set(f+1); s.render.filepath=f'{out}/{shot}_{f:04d}.png'; bpy.ops.render.render(write_still=True)
else:
    i,k=map(int,opt('part','0/1').split('/'))
    for f in range(n*i//k,n*(i+1)//k):
        p=f'{out}/{f:04d}.png'
        if os.path.exists(p) and os.path.getsize(p)>20000: continue
        s.frame_set(f+1); s.render.filepath=p; bpy.ops.render.render(write_still=True)
print('DONE',film,shot,n)
