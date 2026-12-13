// (batch 124) A checkpoint passed off the road (through a gas station's lot, a verge) still counts when you cross its line within 45 m going the race's way; further out, or the wrong way, it does not.
// usage: node tests/rgateside.js
const L=require('./rlib.js');let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:300,h:200,mobile:false,traffic:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const r=await T.ev(()=>{const {C,IN,UI}=RACER;UI.paused=true;const ev=EV.list.find(e=>e.id=='x_coast')||EV.list.find(e=>e.type=='race');EV.card=null;evStart(ev);for(let s=0;s<120*3.2;s++)RACER.worldStep(1/120);
    const tryAt=(lat,dir)=>{const r=EV.run,k=r.cp,p=r.ev.cps[k],ux=p.nz,uz=-p.nx;const x=p.x+p.nx*lat-ux*25*dir,z=p.z+p.nz*lat-uz*25*dir,y=groundAt(x,z,p.y+5);
      C.x=C.px=x;C.z=C.pz=z;C.y=C.py=p.y;r.gx=null;r.gz=null;let cp0=r.cp;for(let s=0;s<120*1.6;s++){C.x+=ux*dir*.3;C.z+=uz*dir*.3;C.vx=ux*dir*36;C.vz=uz*dir*36;C.grounded=1;evThroughGate(r,p)&&(r.cp++,0);if(r.cp>cp0)break}
      const got=r.cp>cp0;r.cp=cp0;return got};
    return{lane:tryAt(2,1),side30:tryAt(30,1),side30l:tryAt(-30,1),side55:tryAt(55,1),wrong:tryAt(30,-1)}});
  console.log(JSON.stringify(r));
  ok(r.lane,'1 down the road through the gate: counts');
  ok(r.side30&&r.side30l,'2 30 m off the road on either side (a gas station lot), going the race\'s way: counts');
  ok(!r.side55,'3 55 m out: does not count');
  ok(!r.wrong,'4 30 m off going the wrong way: does not count');
  console.log('errs',T.errs.length?T.errs:0);await T.close();console.log(bad?bad+' FAILED':'all passed');process.exit(bad||T.errs.length?1:0)})().catch(e=>{console.error(e);process.exit(1)});
