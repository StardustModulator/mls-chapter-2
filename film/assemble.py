# film/assemble.py <frames folder> <score folder> <model folder> : joins the rendered shots, mixes voice, music and effects, writes media/films
import sys,os,re,json,subprocess,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
F,SC,M=sys.argv[1:4]; only=sys.argv[4:]; src=open('src/films.js').read(); os.makedirs('media/films',exist_ok=True); k=Kokoro(M+'/kokoro-v1.0.int8.onnx',M+'/voices-v1.0.bin')
CUT=dict(prologue=['m1','m2','m3','m4','m5'],finale=['n1','n2','n3','n4','n5'])
for name,shots in CUT.items():
    if only and name not in only: continue
    lst=f'{F}/{name}.txt'; n=0
    with open(lst,'w') as o:
        for s in shots:
            for f in sorted(x for x in os.listdir(f'{F}/{s}') if x.endswith('.png')): o.write(f"file '{F}/{s}/{f}'\nduration {1/24:.6f}\n"); n+=1
    music,sr=sf.read(f'{SC}/{name}.wav'); voice=np.zeros(len(music)); body=re.search(name+r": \[(.*?)\]\],?\n",src,re.S).group(1)
    for a,z,t in re.findall(r"\[([\d.]+), ([\d.]+), '(.*?)'",body):
        w,r=k.create(t,voice='af_heart',speed=.93,lang='en-us'); w=np.interp(np.arange(0,len(w),r/sr),np.arange(len(w)),w); d=len(w)/sr; i=int(float(a)*sr); w=w[:max(0,len(voice)-i)]; voice[i:i+len(w)]+=w*.95; print(name,a,z,'speech %.1f s'%d,'TOO LONG' if d>float(z)-float(a)+.3 else '')
    e=np.convolve(np.abs(voice),np.ones(4800)/4800,'same'); duck=1-.55*np.clip(e*14,0,1); mix=music*duck[:,None]+voice[:,None]; mix/=max(1,np.abs(mix).max()/.95); sf.write(f'{F}/{name}.wav',mix,sr)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',lst,'-i',f'{F}/{name}.wav','-vf',"scale=1600:-2,format=yuv420p",'-r','24','-c:v','libx264','-preset','slow','-crf','19','-c:a','aac','-b:a','160k','-movflags','+faststart','-shortest',f'media/films/{name}.mp4'],check=True); print(name,n,'frames')
