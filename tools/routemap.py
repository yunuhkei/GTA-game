# draws routemap.json (from tests/rroutemap.js): the roads near each route in grey, the route in green (start) to red (end), turn boards as yellow dots with their order
import json,sys
from PIL import Image,ImageDraw
D=json.load(open(sys.argv[1]));out=sys.argv[2]
for id,e in D['ev'].items():
    P=e['pts'];xs=[p[0] for p in P];zs=[p[1] for p in P]
    x0,x1,z0,z1=min(xs)-150,max(xs)+150,min(zs)-150,max(zs)+150
    W=1100;s=W/max(x1-x0,z1-z0);H=int((z1-z0)*s)+1;W=int((x1-x0)*s)+1
    im=Image.new('RGB',(W,H),(28,30,34));d=ImageDraw.Draw(im)
    tp=lambda x,z:((x-x0)*s,(z-z0)*s)
    for r in D['roads']:
        q=[tp(*p) for p in r['pts'] if x0-50<p[0]<x1+50 and z0-50<p[1]<z1+50]
        if len(q)>1:
            d.line(q,fill=(90,170,255) if r['bend'] else (120,80,60) if r.get('city') else (140,140,150) if r['style']==1 else (85,88,95),width=max(1,int(r['hw']*2*s)))
            m=q[len(q)//2];d.text((m[0]+3,m[1]+3),r['id'],fill=(150,150,160))
    n=len(P)
    for i in range(n-1):
        t=i/max(1,n-1);d.line([tp(*P[i]),tp(*P[i+1])],fill=(int(60+195*t),int(230-170*t),70),width=3)
    for k,c in enumerate(e['cps']):
        x,y=tp(*c);d.ellipse([x-4,y-4,x+4,y+4],outline=(255,255,255))
    for k,b in enumerate(e['tb']):
        x,y=tp(b[0],b[1]);d.ellipse([x-5,y-5,x+5,y+5],fill=(255,210,40));d.text((x+6,y-6),str(k+1),fill=(255,230,120))
    x,y=tp(*P[0]);d.rectangle([x-7,y-7,x+7,y+7],outline=(80,255,120),width=3)
    d.text((8,8),e['name']+'  '+id+'  turn boards '+str(len(e['tb'])),fill=(255,255,255))
    im.save(out+'/route_'+id+'.png');print(out+'/route_'+id+'.png')
