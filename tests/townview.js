// Draws every town and city's streets from above (Node only, no browser): one PNG per district in $RACER_OUT/towns/, roads at their real width,
// junction plazas in grey, the edge street in blue, roads from outside in orange. Also prints, per district, the street count, the junction count,
// racing bends in green (batch 115); how many junctions are sharp (two streets meeting at 60-120 degrees) and the share of street length that is curved (radius under 150 m).
// usage: node tests/townview.js [id ...]
const fs=require('fs'),path=require('path');const R=path.join(__dirname,'..','src')+'/';
global.window={addEventListener(){}};global.document={getElementById(){return null}};
const files=["00_util.js","20_map1_world.js","20_map2_roads.js","20_organic.js","20_world.js","20_map3_plazas.js"];
const src=files.map(f=>fs.readFileSync(R+f,'utf8').replace(/^'use strict';/,'')).join('\n');
const f=new Function(src+';defineRoads();return {W,ROADS,GRIDS,JUNC:typeof JUNC!="undefined"?JUNC:[],PLAZAS:typeof PLAZAS!="undefined"?PLAZAS:[]}');
const M=f();const OUT=path.join(process.env.RACER_OUT||path.join(require('os').tmpdir(),'racer-tests'),'towns');fs.mkdirSync(OUT,{recursive:true});
const want=process.argv.slice(2);const seen=new Set();const out=[];
for(const g of M.GRIDS){const id=g.city||g.id;if(seen.has(id)||(want.length&&!want.includes(id)))continue;seen.add(id);
  const B=g.box||g.b||(ZB=>ZB)(null);if(!B)continue;const pad=260;const x0=B.x0-pad,x1=B.x1+pad,z0=B.z0-pad,z1=B.z1+pad;
  const rs=M.ROADS.filter(r=>{for(let i=0;i<r.n;i+=2)if(r.X[i]>x0&&r.X[i]<x1&&r.Z[i]>z0&&r.Z[i]<z1)return true;return false});
  const J=(M.JUNC||[]).filter(j=>j.x>x0&&j.x<x1&&j.z>z0&&j.z<z1);
  out.push({id,x0,x1,z0,z1,roads:rs.map(r=>({id:r.id,bend:!!r.def.bend,city:!!r.city,per:/p$/.test(r.id)&&r.closed,hw:r.hw,closed:!!r.closed,pts:Array.from({length:r.n},(_,i)=>[+r.X[i].toFixed(1),+r.Z[i].toFixed(1)])})),
    junc:J.map(j=>({x:j.x,z:j.z,rad:j.rad||10}))});}
fs.writeFileSync(OUT+'/towns.json',JSON.stringify(out));
const py=`
import json,math,sys
from PIL import Image,ImageDraw
D=json.load(open(sys.argv[1]))
for t in D:
  W=t['x1']-t['x0'];H=t['z1']-t['z0'];s=900/max(W,H);im=Image.new('RGB',(int(W*s)+1,int(H*s)+1),(28,34,30));d=ImageDraw.Draw(im)
  P=lambda x,z:((x-t['x0'])*s,(z-t['z0'])*s)
  for j in t['junc']:
    x,z=P(j['x'],j['z']);r=j['rad']*s;d.ellipse([x-r,z-r,x+r,z+r],fill=(70,70,70))
  for r in t['roads']:
    c=(80,220,120) if r['bend'] else (90,150,255) if r['per'] else (230,230,230) if r['city'] else (255,150,40)
    pts=[P(x,z) for x,z in r['pts']]
    if r['closed']:pts.append(pts[0])
    d.line(pts,fill=c,width=max(1,int(2*r['hw']*s)),joint='curve')
  d.text((8,8),t['id'],fill=(255,255,0))
  im.save(sys.argv[2]+'/'+t['id']+'.png')
`;
fs.writeFileSync(OUT+'/draw.py',py);require('child_process').execSync('python3 -I '+OUT+'/draw.py '+OUT+'/towns.json '+OUT);
for(const t of out){const city=t.roads.filter(r=>r.city&&!r.per&&!r.bend),nb=t.roads.filter(r=>r.bend).length;let len=0,curved=0;
  for(const r of city){for(let i=1;i+1<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],c=r.pts[i+1];const l1=Math.hypot(b[0]-a[0],b[1]-a[1]),l2=Math.hypot(c[0]-b[0],c[1]-b[1]);const t1=Math.atan2(b[1]-a[1],b[0]-a[0]),t2=Math.atan2(c[1]-b[1],c[0]-b[0]);let da=Math.abs(t2-t1);if(da>Math.PI)da=2*Math.PI-da;const rad=(l1+l2)/2/Math.max(1e-6,da);len+=l1;if(rad<150)curved+=l1}}
  console.log(t.id.padEnd(5),'streets',String(city.length).padStart(3),' junctions',String(t.junc.length).padStart(3),' curved',(100*curved/Math.max(1,len)).toFixed(0)+'%',' bends',String(nb).padStart(3),' km',(len/1000).toFixed(1))}
console.log('pictures in',OUT);
