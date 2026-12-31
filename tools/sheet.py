# tools/sheet.py out.png cols cellwidth globs... : a contact sheet
import sys,glob
from PIL import Image
out,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); F=[f for g in sys.argv[4:] for f in sorted(glob.glob(g))]
I=[Image.open(f).convert('RGB') for f in F]; I=[i.resize((w,round(i.height*w/i.width))) for i in I]; h=max(i.height for i in I); r=-(-len(I)//c)
S=Image.new('RGB',(c*(w+6),r*(h+6)))
for n,i in enumerate(I): S.paste(i,(n%c*(w+6),n//c*(h+6)))
S.save(out); print(len(I),S.size)
