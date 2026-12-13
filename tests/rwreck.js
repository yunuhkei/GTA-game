// Buildings (batch 111): only a bad crash brings one down (a house needs ~72 mph nearly head-on; 55 mph or a glancing 80 mph hit leaves it standing),
// and a broken building stands up again 40 s later once you are away from it and not looking at it.
// usage: RFILE=... node tests/rwreck.js
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:240,h:160,mobile:false,traffic:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const o=await T.ev(()=>{const {C,UI,R}=RACER;UI.paused=true;const out={};
    const j=WRECK.I.find(q=>QH.CO[q*7+6]-WRECK.D[q]<10),k=WRECK.I.find(q=>QH.CO[q*7+6]-WRECK.D[q]>28&&Math.hypot(QH.CO[q*7]-QH.CO[j*7],QH.CO[q*7+1]-QH.CO[j*7+1])>400);
    out.h=[+(QH.CO[j*7+6]-WRECK.D[j]).toFixed(1),+(QH.CO[k*7+6]-WRECK.D[k]).toFixed(1)];
    out.house55=wreckHit(j,24.6,24.6);out.houseGlance80=wreckHit(j,18,35.8);out.house75=wreckHit(j,33.5,33.5);
    out.block75=wreckHit(k,33.5,33.5);out.block100=wreckHit(k,44.7,44.7);
    out.down=WRECK.S.filter(s=>s).length;
    /* stay close and look at it: it stays down */
    const s0=WRECK.S.find(s=>s&&s.j===j),put=(d,look)=>{const x=s0.x+d,z=s0.z;RACER.carPlace(x,z,look?-Math.PI/2:Math.PI/2,terrainH(x,z)+.5)};
    put(40,true);R.time+=45;wreckUpdate();out.near=!!WRECK.S.find(s=>s&&s.j===j);
    put(150,true);R.time+=1;wreckUpdate();out.farLooking=!!WRECK.S.find(s=>s&&s.j===j);
    put(150,false);R.time+=1;wreckUpdate();out.farAway=!!WRECK.S.find(s=>s&&s.j===j);out.pieces=WRECK.P.filter(P=>WRECK.S[P.s]==null).length;
    out.again=wreckHit(j,33.5,33.5);
    return out});
  console.log(JSON.stringify(o));
  /* (batch 112) smashing through at an insane speed: driven for real into a house at 224 mph and into the same house at 150 mph */
  const P=await T.ev(()=>{const {C,UI,IN,R}=RACER;UI.paused=true;IN.assist=false;IN.lane=false;CC.enabled=true;const out=[];
    for(const S of WRECK.S.map((s,i)=>s?i:-1).filter(i=>i>=0))wreckRespawn(S);
    const cand=WRECK.I.filter(q=>{const h=QH.CO[q*7+6]-WRECK.D[q];return h>5&&h<14});
    const tryHit=(v)=>{for(const j of cand){if(wreckDown(j))continue;const b=_wb(j);
        for(const [ux,uz,hd] of [[b[4],b[5],b[2]],[-b[4],-b[5],b[2]],[-b[5],b[4],b[3]],[b[5],-b[4],b[3]]]){
          /* a clear run-up of 40 m and 30 m clear beyond, on fairly level ground */
          let clear=true;const gy=WRECK.D[j];for(let d=hd+1.6;d<hd+28&&clear;d+=1.5){const x=b[0]+ux*d,z=b[1]+uz*d;if(trStatic(x,z,1.1,terrainH(x,z)+.5)||Math.abs(terrainH(x,z)-gy)>2.5)clear=false}
          for(let d=hd+1.6;d<hd+15&&clear;d+=1.5){const x=b[0]-ux*d,z=b[1]-uz*d;if(trStatic(x,z,1.1,terrainH(x,z)+.5)||Math.abs(terrainH(x,z)-gy)>2.5)clear=false}
          if(!clear)continue;
          const x0=b[0]+ux*(hd+22),z0=b[1]+uz*(hd+22),yaw=Math.atan2(-ux,uz);RACER.carPlace(x0,z0,yaw,terrainH(x0,z0)+.4);C.vx=-ux*v;C.vz=-uz*v;C.shield=0;dmgReset();
          const n0=WRECK.punched||0,hp0=dmgHp(),t0=TUM.n;let vOut=0,through=0,cc=0,tum=0,top=0;
          for(let s=0;s<120*1.2;s++){RACER.worldStep(1/120);if(CC.on)cc=1;if(TUM.on)tum=1;const al=-((C.x-b[0])*ux+(C.z-b[1])*uz);if(!through&&al>hd+3){through=1;vOut=Math.hypot(C.vx,C.vz);top=QH.CO[j*7+6]-WRECK.D[j]}}
          return {j,h:+(QH.CO[j*7+6]-WRECK.D[j]).toFixed(1),v,punched:(WRECK.punched||0)-n0,through,mphIn:Math.round(v*2.237),mphOut:Math.round(vOut*2.237),cc,tum,tumN:TUM.n-t0,hpLost:+((hp0-dmgHp())*100).toFixed(1),top:+top.toFixed(1),down:wreckDown(j)}}}return null};
    out.push(tryHit(100));const fast=out[0];
    /* it stands up again, solid */ {const si=WRECK.S.findIndex(s=>s&&s.j===fast.j);if(si>=0)wreckRespawn(si);fast.solidAgain=QH.CO[fast.j*7+6]-WRECK.D[fast.j]>5}
    cand.splice(0,cand.length,fast.j);out.push(tryHit(67));
    return out});
  console.log(JSON.stringify(P));
  const [F,S]=P;
  ok(F&&F.punched==1&&F.through&&F.top<0,'at 224 mph head-on into a house the car smashes THROUGH it (the building is no longer solid: '+(F&&F.top)+')');
  ok(F&&F.mphOut>=0.5*F.mphIn&&F.mphOut<F.mphIn,'and comes out the far side at '+(F&&F.mphOut)+' mph (from '+(F&&F.mphIn)+')');
  ok(F&&F.cc&&F.tum&&F.hpLost>5,'it is still a crash: the crash movie, the car rolls ('+(F&&F.cc)+' '+(F&&F.tum)+'), it costs health ('+(F&&F.hpLost)+' %), it just carries on through');
  ok(F&&F.solidAgain,'when it stands up again it is solid again');
  ok(S&&S.punched==0&&!S.through&&S.down,'at 150 mph the same house comes down the old way and the car crashes into it');
  ok(!o.house55,'a house ('+o.h[0]+' m) hit at 55 mph stays standing');
  ok(!o.houseGlance80,'a house hit at 80 mph at a glancing angle stays standing');
  ok(o.house75,'a house hit head-on at 75 mph comes down');
  ok(!o.block75&&o.block100,'a '+o.h[1]+' m block needs more: 75 mph leaves it, 100 mph brings it down');
  ok(o.near&&o.farLooking,'it stays down while you are near (40 m) or looking at it, even after 40 s');
  ok(!o.farAway&&o.pieces==0,'40 s later, 150 m away and looking away, it stands up again (rubble gone)');
  ok(o.again,'and it can be knocked down again');
  ok(T.errs.length==0,'no console errors '+T.errs.slice(0,3).join(' | '));
  await T.close();process.exit(bad?1:0)})();
