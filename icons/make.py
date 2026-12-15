# App icons from the Gemini artwork (icons/source/gemini-original.jpg, 2048 px, Dec 2026).
# Run from icons/: python3 make.py. Flattens the JPEG's background noise to one color, then writes every size.
from PIL import Image,ImageDraw
import numpy as np,os
os.makedirs('store',exist_ok=True)
src=np.asarray(Image.open('source/gemini-original.jpg').convert('RGB')).astype(int)
BG=(15,28,37)  # #0F1C25, the artwork's background
d=np.abs(src-np.array(BG)).sum(2)
a=np.clip((d-18)/30,0,1)[...,None]          # near-background pixels become exactly the background; edges blend
clean=(src*a+np.array(BG)*(1-a)).round().astype('uint8')
art=Image.fromarray(clean,'RGB')
S=art.size[0]
# artwork reach from the center, as a share of the width (for circle-cropping launchers)
ys,xs=np.where(d>60);R=np.sqrt((xs-S/2)**2+(ys-S/2)**2).max()/S
ZOOM=1.15  # square icons: artwork about 15% larger so it reads at 29 px (still inside Apple's corner rounding)
c=S*(1-1/ZOOM)/2;big=art.crop((round(c),round(c),round(S-c),round(S-c)))
def sized(n):return big.resize((n,n),Image.LANCZOS)
def rounded(n):
    im=sized(n).convert('RGBA');m=Image.new('L',(n,n),0);ImageDraw.Draw(m).rounded_rectangle([0,0,n-1,n-1],radius=int(n*0.22),fill=255);im.putalpha(m);return im
def fit(n,reach,transparent=False):
    # artwork scaled so its farthest point sits at `reach` × n from the center, on background (or transparent)
    k=reach/R;inner=art.resize((round(n*k),)*2,Image.LANCZOS)
    if transparent:
        a2=np.clip((np.abs(np.asarray(inner).astype(int)-np.array(BG)).sum(2)-18)/30,0,1)
        inner=inner.convert('RGBA');inner.putalpha(Image.fromarray((a2*255).astype('uint8')))
        out=Image.new('RGBA',(n,n),(0,0,0,0))
    else:out=Image.new('RGB',(n,n),BG)
    o=(n-inner.size[0])//2;(out.paste(inner,(o,o),inner) if transparent else out.paste(inner,(o,o)));return out
# website / installed app
rounded(512).save('icon-512.png');rounded(192).save('icon-192.png')
sized(180).save('apple-touch-icon.png')
fit(512,0.36).save('icon-maskable-512.png')   # maskable safe zone: circle of radius 0.40
# app stores
sized(1024).save('store/ios-1024.png')                       # Apple: square, no transparency (Apple rounds it)
sized(512).save('store/play-512.png')                        # Google Play listing (Play rounds it)
fit(432,0.30,transparent=True).save('store/android-foreground-432.png')  # adaptive icon: keep inside the 66/108 safe circle
Image.new('RGB',(432,432),BG).save('store/android-background-432.png')
print('reach %.3f of width; background #%02X%02X%02X'%(R,*BG))
# Windows installer shortcut icon
rounded(256).save('../installer/FlightPlanner.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
