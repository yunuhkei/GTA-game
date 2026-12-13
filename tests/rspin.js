// (batch 133) SPIN-OUTS: a racer you PIT and your own car spun by a hit turn right round while they slide, scrub off their speed, and end nearly at rest:
// no stop half way round, no launch off in the direction they end up facing.
const L=require('./rlib.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  const T=await L.launch({w:320,h:180,q:'go=1',traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  /* a racer, spun at 75 mph with a 4 rad/s spin (a middling PIT) */
  const r=await T.ev(()=>{TR.max=0;for(const o of TR.cars)if(o.alive)trKill(o,0);  /* no traffic: nothing else to bump into while it spins */
    const ev=EV.list.find(e=>e.type=='race'&&!e.story&&!e.street);evStart(ev);
    for(let k=0;k<120*9;k++){RACER.IN.thr=k<120*3.2?1:0;RACER.IN.brk=k<120*3.2?0:1;RACER.worldStep(1/120)}
    const al=EV.run.racers.filter(c=>c.alive),gap=c=>Math.min(Math.hypot(c.x-RACER.C.x,c.z-RACER.C.z),...TR.cars.filter(o=>o.alive&&o!==c).map(o=>Math.hypot(o.x-c.x,o.z-c.z))),c=al.sort((a,b)=>gap(b)-gap(a))[0];RACER.IN.thr=0;for(const o of al)if(o!==c){o.x+=4000;o.px=o.x;o.v=0}  /* the other racers out of the way */c.spinT=4;c.ks=4;c.sdir=c.yaw;c.v=33.5;c.kx=c.kz=0;
    let rot=0,py=c.yaw,endV=null,endK=null,after=0,k=0,s0=null;
    for(;k<120*8;k++){RACER.IN.thr=0;RACER.IN.brk=1;RACER.worldStep(1/120);rot+=angd(c.yaw,py);py=c.yaw;
      if(endV==null&&!(c.spinT>0)){endV=Math.hypot(c.vx,c.vz);endK=k}
      if(endK!=null&&k-endK<180)after=Math.max(after,Math.hypot(c.vx,c.vz));}
    evQuit();return {rot:Math.abs(rot)*180/Math.PI,endV,endT:endK/120,after}});
  ok(r.rot>330&&r.endV<4&&r.after<r.endV+15,`a racer spun at 75 mph turns ${r.rot.toFixed(0)} degrees, stops spinning after ${r.endT.toFixed(1)} s at ${(r.endV*2.237).toFixed(0)} mph, and pulls away gently (${(r.after*2.237).toFixed(0)} mph in the next 1.5 s)`);
  /* you, spun at 67 mph with a 3.5 rad/s spin, gas held down */
  const p=await T.ev(()=>{const {ROADS,C,IN}=RACER;const rd=ROADS.find(q=>q.id=='ring'),i=Math.round(.3*rd.n),a=Math.atan2(rd.X[i+1]-rd.X[i],-(rd.Z[i+1]-rd.Z[i]));
    RACER.carPlace(rd.X[i],rd.Z[i],a,rd.Y[i]+.5);for(let k=0;k<60;k++)RACER.worldStep(1/120);
    C.vx=Math.sin(a)*30;C.vz=-Math.cos(a)*30;C.speed=30;C.wyaw=3.5;C.spinT=4;C.spinM=1;
    let rot=0,py=C.yaw,endV=null,endK=null,after=0;
    for(let k=0;k<120*6;k++){IN.thr=1;RACER.worldStep(1/120);rot+=angd(C.yaw,py);py=C.yaw;
      if(endV==null&&!(C.spinT>0)){endV=Math.hypot(C.vx,C.vz);endK=k}
      if(endK!=null&&k-endK<60)after=Math.max(after,Math.hypot(C.vx,C.vz))}
    IN.thr=0;return {rot:Math.abs(rot)*180/Math.PI,endV,endT:endK/120,after}});
  ok(p.rot>300&&p.endV<4&&p.after<p.endV+6,`your car spun at 67 mph turns ${p.rot.toFixed(0)} degrees, stops spinning after ${p.endT.toFixed(1)} s at ${(p.endV*2.237).toFixed(0)} mph; gas held, ${(p.after*2.237).toFixed(0)} mph half a second later`);
  ok(!T.errs.length,'no page errors '+JSON.stringify(T.errs.slice(0,3)));
  await T.close();console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
})();
