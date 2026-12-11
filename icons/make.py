from PIL import Image,ImageDraw
def icon(S,pad=0.0,rounded=True):
    im=Image.new('RGBA',(S,S),(0,0,0,0));d=ImageDraw.Draw(im)
    r=int(S*0.22) if rounded else 0
    d.rounded_rectangle([0,0,S-1,S-1],radius=r,fill=(12,30,79,255))
    s=S*(1-2*pad);o=S*pad;u=lambda x,y:(o+x*s,o+y*s)
    # coverage cone
    d.polygon([u(.5,.36),u(.2,.78),u(.8,.78)],fill=(18,64,224,255))
    # ground
    d.rectangle([u(.12,.78),u(.88,.83)],fill=(217,204,177,255))
    # flight line dots
    for x in (.18,.34,.66,.82): d.ellipse([u(x-.025,.33),u(x+.025,.39)],fill=(255,255,255,200))
    # drone
    d.rounded_rectangle([u(.42,.31),u(.58,.38)],radius=int(s*.02),fill=(255,255,255,255))
    d.line([u(.33,.3),u(.67,.3)],fill=(255,255,255,255),width=max(2,int(s*.022)))
    for x in (.33,.67): d.ellipse([u(x-.07,.265),u(x+.07,.29)],fill=(255,255,255,170))
    d.ellipse([u(.475,.375),u(.525,.42)],fill=(242,169,0,255))
    return im
icon(512).save('icon-512.png');icon(192).save('icon-192.png')
icon(180,rounded=False).convert('RGB').save('apple-touch-icon.png')
icon(512,pad=0.12,rounded=False).save('icon-maskable-512.png')
