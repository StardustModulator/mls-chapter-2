# tools/voice.py words.json <model folder> <part i/n> : records each line that has no recording yet, into media/audio. Then tools/voice.py index words.json
import sys,json,os,re,subprocess
OUT='media/audio'; os.makedirs(OUT,exist_ok=True)
def say(t):   # write it the way it should be spoken
    t=t.replace('\u00a0',' ')
    t=re.sub(r'\(([^()]*,[^()]*)\)',lambda m:', '+re.sub(r', *',' ... ',m[1])+' ' if re.fullmatch(r'[−\d., +txyz-]+',m[1]) else m[0],t); t=re.sub(r'\b(at|to|from) ([AB])\b',r'\1 point \2',t); t=re.sub(r' +([,.;:])',r'\1',t)
    t=re.sub(r'(\d) ?N·m\b',r'\1 newton metres',t); t=t.replace('N·m','newton metres'); t=re.sub(r'(\d) ?N\b',r'\1 newtons',t); t=re.sub(r'\brad ?/ ?s\b','radians per second',t); t=re.sub(r'(?<![\d.])1 newtons\b','1 newton',t); t=re.sub(r'(?<![\d.])1 radians\b','1 radian',t)
    t=t.replace('°',' degrees').replace('×',' times ').replace('÷',' divided by ').replace('=',' equals ').replace('%',' percent').replace('≈',' about ').replace('−','minus ').replace('–',' to ').replace('½','a half').replace('π','pi').replace('²',' squared').replace('/',' over ')
    t=re.sub(r'\bpp?\. ?(\d)',r'page \1',t); t=re.sub(r'(\d) ?cm\b',r'\1 centimetres',t); t=re.sub(r'(\d) ?mm\b',r'\1 millimetres',t); t=re.sub(r'(\d) ?m\b',r'\1 metres',t); t=re.sub(r'(\d) ?kg\b',r'\1 kilograms',t); t=re.sub(r'(?<![\d.])1 (centimetre|millimetre|metre|kilogram|degree)s\b',r'1 \1',t); return re.sub(r'\s*\n\s*','\n',t).strip()
if __name__=='__main__':
    if sys.argv[1]=='index':
        L=json.load(open(sys.argv[2])); ok={k:k+'.mp3' for k in L if os.path.exists(f'{OUT}/{k}.mp3')}; json.dump(ok,open('src/voice.json','w')); print(len(ok),'of',len(L),'recorded'); sys.exit()
    import numpy as np; from kokoro_onnx import Kokoro
    L=json.load(open(sys.argv[1])); M=sys.argv[2]; i,n=map(int,sys.argv[3].split('/')); k=Kokoro(M+'/kokoro-v1.0.int8.onnx',M+'/voices-v1.0.bin')
    for key,x in sorted(L.items())[i::n]:
        f=f'{OUT}/{key}.mp3'
        if os.path.exists(f): continue
        A=[]
        for part in say(x['t']).split('\n'):
            a,sr=k.create(part,voice='af_heart',speed=.96,lang='en-us'); A+=[a,np.zeros(int(sr*.32),np.float32)]
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af','loudnorm=I=-18:TP=-2','-ar','44100','-b:a','56k','-f','mp3',f+'.part'],input=np.concatenate(A).astype(np.float32).tobytes(),check=True); os.replace(f+'.part',f)
    print('done',i)
