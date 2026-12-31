# tools/webp.py in out [width] : picture to WebP (this Mac's ffmpeg has no WebP encoder)
import sys; from PIL import Image
i=Image.open(sys.argv[1]).convert('RGB'); w=int(sys.argv[3]) if len(sys.argv)>3 else i.width
if w<i.width: i=i.resize((w,round(i.height*w/i.width)),Image.LANCZOS)
i.save(sys.argv[2],quality=86,method=6)
