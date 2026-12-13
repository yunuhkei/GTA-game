// (batch 136) A SPINNING RACER IS NO WALL: you drive into a racer you have just spun out (still sliding, still spinning) with the gas held, and you
// push it along or glance off it: you do not stop dead against it.
const L=require('./rlib.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
const MODE=process.argv[2]||'';
(async()=>{
  const T=await L.launch({w:320,h:180,q:'go=1',traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const run=(sc)=>T.ev((sc)=>{const {C,IN}=RACER;TR.max=0;for(const o of TR.cars)if(o.alive&&o.kind!=2)trKill(o,0);
    const ev=EV.list.find(e=>e.type=='race'&&!e.story&&!e.street);evStart(ev);
    for(let k=0;k<120*6;k++){IN.thr=k<120*3.2?1:0;IN.brk=k<120*3.2?0:1;RACER.worldStep(1/120)}
    for(const o of TR.cars)if(o.alive&&o.kind!=2)trKill(o,0);
    const al=EV.run.racers.filter(c=>c.alive),c=al[0];for(const o of al)if(o!==c){o.x+=4000;o.px=o.x;o.v=0}
    /* put you on a straight bit of the ring road, the racer just ahead of you */
    const rd=RACER.ROADS.find(q=>q.id=='ring'),i=Math.round(.3*rd.n),a=Math.atan2(rd.X[i+1]-rd.X[i],-(rd.Z[i+1]-rd.Z[i])),hx=Math.sin(a),hz=-Math.cos(a),rx=Math.cos(a),rz=Math.sin(a);
    RACER.carPlace(rd.X[i],rd.Z[i],a,rd.Y[i]+.5);for(let k=0;k<30;k++)RACER.worldStep(1/120);
    const vp=sc.vp,vr=sc.vr;C.vx=hx*vp;C.vz=hz*vp;C.speed=vp;C.wyaw=0;
    c.x=C.x+hx*sc.ahead+rx*sc.side;c.z=C.z+hz*sc.ahead+rz*sc.side;c.y=C.y;c.px=c.x;c.pz=c.z;c.yaw=a+sc.yaw;c.pyaw=c.yaw;
    if(sc.spin){c.spinT=4;c.ks=sc.spin;c.sdir=a;}else{c.spinT=0;c.ks=0;c.sdir=null}c.v=vr;c.kx=c.kz=0;c.loose=0;c.hitT=-9;
    let minV=vp,touch=0,k=0,v1=0;const t0=C.t;
    for(;k<120*1.5;k++){IN.thr=1;IN.brk=0;IN.steer=0;RACER.worldStep(1/120);const sp=Math.hypot(C.vx,C.vz);minV=Math.min(minV,sp);if(C.t-(c.hitT??-9)<0.02&&c.hitT>=t0)touch++}
    v1=Math.hypot(C.vx,C.vz);const rv=Math.hypot(c.vx,c.vz);IN.thr=0;evQuit();return {minV,v1,touch,rv}},sc);
  const S=[
    {n:'behind, it spins at 30 mph, you at 45',vp:20,vr:13.4,ahead:6,side:0,yaw:1.2,spin:3},
    {n:'behind, it spins at 15 mph, you at 45',vp:20,vr:6.7,ahead:6,side:0,yaw:1.6,spin:2.5},
    {n:'beside, it spins at 35 mph, you at 40',vp:18,vr:15.6,ahead:1,side:2.3,yaw:1.0,spin:3},
    {n:'behind, not spinning, 30 mph, you at 45',vp:20,vr:13.4,ahead:6,side:0,yaw:0,spin:0},
  ];
  for(const sc of S){const r=await run(sc);
    console.log(`${sc.n}: lowest ${(r.minV*2.237).toFixed(0)} mph, after 1.5 s ${(r.v1*2.237).toFixed(0)} mph, racer ${(r.rv*2.237).toFixed(0)} mph, touching ${r.touch} steps`);
    sc.r=r}
  if(MODE!='show'){
    for(const sc of S.slice(0,3))ok(sc.r.minV>sc.vp*0.5&&sc.r.v1>sc.vp*0.8,`${sc.n}: you keep going (lowest ${(sc.r.minV*2.237).toFixed(0)} mph, ${(sc.r.v1*2.237).toFixed(0)} mph after 1.5 s)`);
  }
  ok(!T.errs.length,'no page errors '+JSON.stringify(T.errs.slice(0,3)));
  await T.close();console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
})();
