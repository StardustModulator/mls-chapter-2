#!/usr/bin/env python3
# film/run.py still <outdir> <samples> <w> <h> film:shot:frame ...      single frames
# film/run.py shots <outdir> <samples> <w> <h> <workers> film:shot ...  whole shots, resumable, in 24-frame chunks
import sys,os,subprocess,importlib.util
from concurrent.futures import ThreadPoolExecutor
D=os.path.dirname(os.path.abspath(__file__)); B='/Applications/Blender.app/Contents/MacOS/Blender'
def go(film,shot,out,extra):
    r=subprocess.run([B,'-b','--factory-startup','-P',D+'/render.py','--',film,shot,out,*extra],capture_output=True,text=True); t=r.stdout+r.stderr
    if 'DONE' not in t or 'Error' in t: print(film,shot,extra,'\n'.join([l for l in t.splitlines() if 'Error' in l or ' line ' in l][-6:]),flush=True)
mode,out,sm,w,h=sys.argv[1:6]; A=sys.argv[6:]; ex=['--samples',sm,'--size',w,h]; os.makedirs(out,exist_ok=True)
if mode=='still': jobs=[(*x.split(':')[:2],out,[*ex,'--frames',x.split(':')[2]]) for x in A]; n=3
else: n=int(A[0]); jobs=[(f,s,f'{out}/{s}',[*ex,'--part',f'{i}/{p}']) for x in A[1:] for f,s,p in [(*x.split(':')[:2],int(x.split(':')[2]) if x.count(':')>1 else 4)] for i in range(p)]
with ThreadPoolExecutor(n) as P: list(P.map(lambda j:go(*j),jobs))
print('finished',len(jobs))
