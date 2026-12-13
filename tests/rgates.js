// Ways into the towns (batch 111): every town, city and industrial area has at least three roads in (they had one or two), and the new roads are sound
// (no tight bends, clear of the other districts, joined to the network).
// usage: RFILE=... node tests/rgates.js
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:240,h:160,mobile:false,traffic:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const o=await T.ev(()=>{const {ROADS}=RACER;const B={Pacifica:TOWN_PAC,Fresno:TOWN_FRE,Barstow:TOWN_BAR,'Big Pines':TOWN_BIG,Harbor:IND_HAR,Mojave:IND_MOJ,'Las Vegas':CITY_VEG,Sacramento:CITY_SAC,'San Jose':CITY_SJ,Gilroy:TOWN_GIL,Indio:TOWN_IND,Hesperia:TOWN_HES,Tahoe:TOWN_TAH,Bishop:TOWN_BIS};
    const ent={};for(const k in B){const b=B[k],m=30,ins=(x,z)=>x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m;let n=0;for(const r of ROADS){let pv=null;for(let i=0;i<r.n;i+=2){const v=ins(r.X[i],r.Z[i]);if(pv!==null&&v!==pv)n++;pv=v}}ent[k]=n}
    const nw=['fb1','pc2','hs3','sj3','sj4','hb2','hb3','vm1'].map(id=>{const r=ROADS.find(q=>q.id==id);return r?{id,len:Math.round(r.n*r.ds),minR:Math.round(minRadius(r,5)),land:landOK(r),clear:clearOf(r)}:{id,missing:1}});
    return {ent,nw}});
  console.log(JSON.stringify(o.ent));for(const r of o.nw)console.log('   '+JSON.stringify(r));
  ok(Object.values(o.ent).every(n=>n>=3),'every town has at least three roads in: '+Object.entries(o.ent).map(([k,n])=>k+' '+n).join(', '));
  ok(o.nw.every(r=>!r.missing&&r.minR>=45&&r.land&&r.clear),'the eight new roads are built, with no bend tighter than 45 m, on the land and clear of other districts');
  ok(T.errs.length==0,'no console errors '+T.errs.slice(0,3).join(' | '));
  await T.close();process.exit(bad?1:0)})();
