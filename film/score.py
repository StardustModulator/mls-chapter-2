# film/score.py <outdir>: the soundtrack of each film (music and sound effects), made from scratch with numpy.
import numpy as np, sys, os, soundfile as sf
SR=48000; rng=np.random.default_rng(5); out=sys.argv[1]; os.makedirs(out,exist_ok=True)
def note(m): return 440*2**((m-69)/12)
def lp(x,f):
    X=np.fft.rfft(x); w=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X/(1+(w/f)**4)**.5,len(x))
def bp(x,a,b):
    X=np.fft.rfft(x); w=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X*np.exp(-((np.log(np.maximum(w,1)/np.sqrt(a*b)))/(np.log(b/a)/2))**2),len(x))
class T:
    def __init__(s,d): s.n=int(d*SR); s.b=np.zeros((s.n+SR*6,2)); s.dry=np.zeros_like(s.b)
    def put(s,x,t,g=1,pan=0,dry=False):
        i=int(t*SR); j=min(len(s.b),i+len(x)); x=x[:j-i]*g; B=s.dry if dry else s.b; B[i:j,0]+=x*np.cos((pan+1)*np.pi/4); B[i:j,1]+=x*np.sin((pan+1)*np.pi/4)
    def felt(s,m,t,g=.2,pan=0,d=4.5):   # a soft hammered string
        n=int(d*SR); x=np.arange(n)/SR; f=note(m); y=sum(a*np.sin(2*np.pi*f*k*(1+.00025*k*k)*x+rng.random()*6)*np.exp(-x*(0.7+.55*k)*(f/260)**.4) for k,a in ((1,1),(2,.42),(3,.16),(4,.09),(5,.04))); y*=np.minimum(1,x/.007); h=lp(rng.standard_normal(n)*np.exp(-x*70),900)*.25; s.put(lp(y+h,3200),t,g,pan)
    def pad(s,ms,t,d,g=.05):
        n=int((d+3)*SR); x=np.arange(n)/SR; e=np.clip(x/2.2,0,1)*np.clip((d+3-x)/3,0,1); e=e*e*(3-2*e)
        for i,m in enumerate(ms):
            for c in (-1,1): f=note(m)*(1+c*.0013); s.put((np.sin(2*np.pi*f*x+c)+.3*np.sin(4*np.pi*f*x))*e*(1+.12*np.sin(2*np.pi*(.09+.03*i)*x)),t,g,c*.6)
    def servo(s,t,d,f=170,g=.05,pan=0):  # a motor turning: speed rises, holds, falls
        n=int(d*SR); x=np.arange(n)/SR; u=np.clip(np.minimum(x,d-x)/(d*.38),0,1); u=u*u*(3-2*u); ph=2*np.pi*np.cumsum(f*(.45+.75*u))/SR; y=(np.sin(ph)+.5*np.sin(2*ph+.4)+.28*np.sin(5*ph)+.16*np.sin(11*ph))*u**.7; y+=bp(rng.standard_normal(n),900,3200)*.5*u; s.put(lp(y,3800),t,g,pan,True)
    def click(s,t,g=.2,f=1400,pan=0): n=int(.09*SR); x=np.arange(n)/SR; s.put((np.sin(2*np.pi*f*x)*np.exp(-x*75)+.6*bp(rng.standard_normal(n),1500,5000)*np.exp(-x*120)),t,g,pan)
    def thud(s,t,g=.4): n=int(.5*SR); x=np.arange(n)/SR; s.put(np.sin(2*np.pi*(48*x+34*(1-np.exp(-x*16))/16))*np.exp(-x*9)+lp(rng.standard_normal(n),320)*np.exp(-x*30)*.8,t,g)
    def ting(s,t,g=.1,f=2350,pan=0,d=1.2): n=int(d*SR); x=np.arange(n)/SR; s.put(sum(a*np.sin(2*np.pi*f*r*x)*np.exp(-x*k) for r,a,k in ((1,1,5),(2.32,.5,8),(4.25,.3,13),(6.6,.15,20))),t,g,pan)
    def smash(s,t):
        n=int(1.4*SR); x=np.arange(n)/SR; s.put(bp(rng.standard_normal(n),2600,11000)*(np.exp(-x*16)+.18*np.exp(-x*3.4)),t,.95); s.thud(t,.3)
        for i in range(85): u=rng.random()**2.0*4.0; s.ting(t+.01+u,.055*(1-u/5)*rng.random(),1700+rng.random()*5200,rng.random()*1.6-.8,.35)
    def end(s,name,fade=1.2):
        L=int(2.6*SR); ir=np.stack([lp(rng.standard_normal(L),5200)*np.exp(-np.arange(L)/SR*2.3) for _ in (0,1)],1); ir/=np.sqrt((ir**2).sum(0)); m=len(s.b)+L; w=np.stack([np.fft.irfft(np.fft.rfft(s.b[:,c],m)*np.fft.rfft(ir[:,c],m),m)[:len(s.b)] for c in (0,1)],1); y=(s.b+s.dry+.32*w+0*s.dry)[:s.n]; k=int(fade*SR); y[-k:]*=np.linspace(1,0,k)[:,None]**1.5; y/=max(1,np.abs(y).max()/.82); sf.write(f'{out}/{name}.wav',y,SR,subtype='PCM_16'); print(name,round(s.n/SR,1),'s peak',round(float(np.abs(y).max()),2))
# The same tune as a question (ends open) and as an answer (comes home).
def whoosh(s,t,d,g=.05,pan=0): n=int(d*SR); x=np.arange(n)/SR; s.put(bp(rng.standard_normal(n),260,1500)*np.sin(np.pi*x/d)**2,t,g,pan,True)
a=T(28); a.pad([50,57,62],0,11,.028); a.pad([47,54,59],11.5,5,.026)
for t,m in ((.5,74),(1.9,78),(4.0,81),(4.7,78),(5.4,74),(6.1,83),(6.8,81),(7.5,76),(8.2,85),(8.9,83),(9.8,78),(10.8,74),(12.6,71),(14.2,73)): a.felt(m,t,.12,rng.random()*.6-.3)
for t,m in ((.5,50),(4,47),(8,43),(12.4,45),(16,47),(22,45)): a.felt(m,t,.15)
for i,t in enumerate((4.4,5.6,6.7,7.9,9.0,10.2)): whoosh(a,t,1.25,.12,(-.5+.2*i))
a.ting(11.75,.06,2100,.4); a.thud(11.75,.06)
for i in range(17): a.felt((74,76,78,81,83)[i%5]+(12 if i>9 else 0),16.35+.14*i,.045,-.7+.085*i,1.8)
for i in range(17): a.ting(22.5+.09*i,.018,2600+90*i,-.7+.085*i,.4)
a.pad([50,57,61],21.8,4.6,.03); a.felt(69,24.6,.11); a.felt(73,25.4,.11); a.felt(76,26.2,.11); a.end('prologue')
f=T(28); f.pad([50,57,62],0,5,.028); f.pad([47,54,62],5,5,.028); f.pad([43,50,59],10,6,.03); f.pad([45,52,57],16,5.4,.03); f.pad([50,57,62,66],21.8,5,.036)
for t,m in ((.5,74),(1.9,78),(3.3,81),(5.3,71),(6.4,78),(7.6,83),(10.2,74),(11.2,79),(12.2,83),(13.4,81),(14.6,86),(16.3,76),(17.4,81),(18.5,85),(19.7,88),(22,86),(23.2,81),(24.4,78),(25.4,74)): f.felt(m,t,.125,rng.random()*.6-.3)
for t,m in ((.5,50),(5.3,47),(10.2,43),(16.2,45),(22,50),(25.4,38)): f.felt(m,t,.15)
whoosh(f,5.6,2.8,.1); whoosh(f,10.4,1.9,.1,-.4); whoosh(f,12.8,2.7,.14,.2); f.ting(15.45,.06,2100,.4); f.thud(15.45,.05); whoosh(f,16.4,5,.12); f.ting(21.5,.07,2350,.4); f.end('finale',2)
