// Cars landing on cars (batch 110): your car dropped on a parked car lands on its roof, rides there, slides off and ends on the road; a wreck thrown up over you lands on your roof
// and falls off when you drive away; a racer dropped on you lands on your roof and drives off it. Nothing passes through, no NaN.
// usage: RFILE=... node tests/rstack.js
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:240,h:160,mobile:false,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const A=await T.ev(()=>{const {C,IN,UI,ROADS}=RACER;UI.paused=true;IN.assist=false;IN.auto=false;IN.thr=0;IN.brk=0;
    const r=ROADS.find(q=>q.id=='ring'),i=Math.round(r.n*.3),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i])),fx=Math.sin(a),fz=-Math.cos(a);
    const e=LG.ofRoad[ROADS.findIndex(q=>q.id=='ring')][0][1],u=Math.round(e.n*.3);
    const park=()=>{TR.max=0;TR.cars.forEach(c=>c.alive=0);TR.nAlive=0;const c=trPlace(e,u,0,3,0,7);c.state=1;c.wt=0;c.rec=0;c.block=1;c.life=99;c.vx=c.vz=c.v=c.om=0;c.x=c.px=r.X[i];c.z=c.pz=r.Z[i];
      c.y=c.py=groundAt(c.x,c.z,r.Y[i]+1);c.yaw=c.pyaw=a;c.pitch=c.roll=0;c.air=0;c.rf=null;TR.nAlive=1;trTick(1/60);return c};
    const step=n=>{for(let k=0;k<n;k++){RACER.worldStep(1/120);if(k&1)trTick(1/60)}};
    const out={};
    /* 1 dropped straight down on its roof, then nudged off sideways */
    let c=park();const top=trTop(c);RACER.carPlace(c.x,c.z,a,c.y);C.y=C.py=top+2.5;C.vx=C.vz=C.vy=0;C.grounded=0;C.shield=0;
    let minRel=9,rode=0,nan=0;for(let k=0;k<180;k++){step(1);if(!isFinite(C.y+C.x))nan=1;if(Math.hypot(C.x-c.x,C.z-c.z)<1)minRel=Math.min(minRel,C.y-trTop(c));if(C.rf===c&&C.grounded)rode++}
    out.drop={minRel:+minRel.toFixed(2),rode,yOnRoof:+(C.y-trTop(c)).toFixed(2),onTop:C.rf===c,nan};
    const lx=Math.cos(a),lz=Math.sin(a);C.vx=lx*7;C.vz=lz*7;step(240);
    const g=groundAt(C.x,C.z,C.y+.5);out.off={dy:+(C.y-g).toFixed(2),rf:!!C.rf,gr:C.grounded,side:+Math.hypot(C.x-c.x,C.z-c.z).toFixed(1),nan:!isFinite(C.y)};
    /* 2 jumping onto it from behind at 15 m/s, 2 m up: over its roof and down in front, never through it */
    c=park();RACER.carPlace(c.x-fx*5.5,c.z-fz*5.5,a,c.y);C.y=C.py=trTop(c)+1.5;C.vx=fx*15;C.vz=fz*15;C.vy=0;C.grounded=0;
    let through=0;minRel=9;for(let k=0;k<360;k++){step(1);const dl=(C.x-c.x)*fx+(C.z-c.z)*fz,dt=(C.x-c.x)*lx+(C.z-c.z)*lz;if(Math.abs(dl)<c.hl&&Math.abs(dt)<c.hw){const rel=C.y-trTop(c);minRel=Math.min(minRel,rel);if(rel<-.6)through=1}}
    out.jump={through,minRel:+minRel.toFixed(2),ahead:+(((C.x-c.x)*fx+(C.z-c.z)*fz)).toFixed(1),dy:+(C.y-groundAt(C.x,C.z,C.y+.5)).toFixed(2),cMoved:+Math.hypot(c.x-r.X[i],c.z-r.Z[i]).toFixed(2)};
    /* 3 a wreck thrown up over you lands on your roof; you drive off and it drops on the road */
    c=park();RACER.carPlace(c.x+fx*12,c.z+fz*12,a,c.y);C.vx=C.vz=0;step(30);const n0=IMP.n;
    c.x=c.px=C.x;c.z=c.pz=C.z;c.y=c.py=C.y+PL_H+3;c.vy=0;c.air=1;c.yaw=a;
    let land=-1,minW=9;for(let k=0;k<240;k++){step(1);if(Math.hypot(C.x-c.x,C.z-c.z)<1)minW=Math.min(minW,c.y-(C.y+PL_H));if(land<0&&c.rf===C)land=k/120}
    out.wreck={land,minW:+minW.toFixed(2),onYou:c.rf===C,imp:IMP.n-n0,rel:+(c.y-C.y-PL_H).toFixed(2)};
    IN.thr=1;step(360);IN.thr=0;const gw2=groundAt(c.x,c.z,c.y+.5);
    out.wreckOff={rf:!!c.rf,air:c.air,dy:+(c.y-gw2-trRestH(c)).toFixed(2),gap:+Math.hypot(C.x-c.x,C.z-c.z).toFixed(1),nan:!isFinite(c.y)};
    TR.max=24;return out});
  console.log(JSON.stringify(A));
  ok(!A.drop.nan&&A.drop.minRel>-0.35,'dropped on a parked car: never sank into its roof (lowest '+A.drop.minRel+' m)');
  ok(A.drop.onTop&&A.drop.rode>60&&Math.abs(A.drop.yOnRoof)<0.15,'it rests on the roof ('+A.drop.yOnRoof+' m, '+A.drop.rode+' steps on it)');
  ok(!A.off.rf&&A.off.gr&&Math.abs(A.off.dy)<0.2&&A.off.side>1.5,'pushed sideways it slides off and ends on the road ('+JSON.stringify(A.off)+')');
  ok(!A.jump.through&&A.jump.ahead>2&&Math.abs(A.jump.dy)<0.3,'jumped onto it from behind at 15 m/s: over the roof, never through it, down on the road ahead ('+JSON.stringify(A.jump)+')');
  ok(A.wreck.land>=0&&A.wreck.minW>-0.35&&A.wreck.imp>0,'a wreck thrown up over you lands on your roof and you feel it ('+JSON.stringify(A.wreck)+')');
  ok(!A.wreckOff.rf&&!A.wreckOff.nan&&Math.abs(A.wreckOff.dy)<0.3&&A.wreckOff.gap>3,'you drive off and it drops onto the road ('+JSON.stringify(A.wreckOff)+')');
  /* a racer dropped on you */
  const B=await T.ev(()=>{const {C,IN,UI}=RACER;UI.paused=true;IN.thr=0;IN.brk=1;
    const ev=EV.list.find(e=>e.id=='x_coast');evStart(ev);let s=0;const step=()=>{RACER.worldStep(1/120);s++};
    while(EV.run&&EV.run.t<6&&s<120*20)step();
    const c=TR.cars.find(c=>c.alive&&c.kind==2&&c.race&&c.state==3&&c.race.done<0);if(!c)return null;
    for(let k=0;k<30;k++)step();
    RACER.carPlace(c.x,c.z,c.yaw,c.y);C.vx=C.vz=0;C.shield=0;
    c.y=c.py=C.y+PL_H+2;c.v=0;c.vx=c.vz=0;c.air=1;c.vy=0;c.airT=0;const s0=c.race.s;
    let land=-1,minR=9,nan=0;for(let k=0;k<120*8;k++){IN.brk=1;step();if(!isFinite(c.y+c.x))nan=1;if(Math.hypot(C.x-c.x,C.z-c.z)<1.2)minR=Math.min(minR,c.y-(C.y+PL_H));if(land<0&&c.rf===C)land=k/120}
    return {land,minR:+minR.toFixed(2),nan,rf:!!c.rf,air:c.air,dy:+(c.y-groundAt(c.x,c.z,c.y+.5)).toFixed(2),gained:+(c.race.s-s0).toFixed(1),state:c.state}});
  console.log(JSON.stringify(B));
  ok(B&&B.land>=0&&B.minR>-0.35&&!B.nan,'a racer dropped on you lands on your roof ('+JSON.stringify(B)+')');
  ok(B&&!B.rf&&Math.abs(B.dy)<0.4&&B.gained>20,'and drives off it, back on the road and racing');
  ok(T.errs.length==0,'no console errors '+T.errs.slice(0,3).join(' | '));
  await T.close();process.exit(bad?1:0)})();
