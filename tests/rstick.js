// (batch 117) A racer you knock at LOW speed must not stick to your car: PIT its rear quarter (or shove its side) at 18-45 mph and keep driving on;
// it must come off your car (contact for at most ~1 s in all), keep sliding instead of stopping dead against you, and get going again.
// usage: RFILE=... node tests/rstick.js   (EV=x_coast by default)
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:240,h:160,mobile:false,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const res=await T.ev(([id,STALE])=>{const {C,IN,UI}=RACER;UI.paused=true;IN.assist=false;IN.auto=false;
    const ev=EV.list.find(e=>e.id==id);evStart(ev);const out=[];let s=0;const step=()=>{RACER.worldStep(1/120);s++};
    while(EV.run&&EV.run.t<4&&s<120*20)step();
    /* which way IN.steer turns the car */
    RACER.carPlace(C.x,C.z,C.yaw,C.y+.3);const yA=C.yaw;C.vx=Math.sin(C.yaw)*15;C.vz=-Math.cos(C.yaw)*15;for(let k=0;k<30;k++){IN.thr=.5;IN.steer=1;step()}const SG=angd(C.yaw,yA)>0?1:-1;IN.steer=0;
    const V=[4,6,8,11,14,18],kinds=[['pit',-1.7],['angle',-3.2],['side',0.2],['turned',1.6],['turned',2.7]];
    for(let h=0;h<V.length*kinds.length*2;h++){if(!EV.run||EV.run.t>60){if(EV.run)evQuit();evStart(EV.list.find(e=>e.id==id));let q=0;while(EV.run&&EV.run.t<4&&q++<2400)step()}
      const rs=TR.cars.filter(c=>c.alive&&c.kind==2&&c.race&&c.state==3&&c.race.done<0&&!(c.spinT>0));if(!rs.length){for(let k=0;k<240;k++)step();continue}
      const v=V[h%V.length],kd=kinds[((h/V.length)|0)%kinds.length],side=h&1?1:-1;
      const c=rs[h%rs.length],R=c.race;c.v=v;c.kx=c.kz=c.ks=0;c.loose=0;c.stk=0;c.rev=0;
      const sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),back=kd[1];
      const px=c.x+Math.cos(c.yaw)*side*2.6+sy*back,pz=c.z+Math.sin(c.yaw)*side*2.6-cy*back;
      const ang=kd[0]=='angle'?-side*.45:0,yP=c.yaw+ang;
      if(kd[0]=='turned'){/* a racer spun round in front of you (sideways or backwards), crawling; you come up behind it at 20-40 mph and drive on */
        RACER.carPlace(c.x-sy*7,c.z+cy*7,c.yaw,c.y+.4);c.yaw=c.pyaw=c.yaw+side*kd[1];c.v=2;c.spinT=0;
        if(STALE){c.hitT=C.t+60;c.pHitT=C.t+60}
        c.kx=c.kz=c.ks=0;
        C.vx=sy*(v+5);C.vz=-cy*(v+5);C.wyaw=0}else{
      RACER.carPlace(px,pz,yP,c.y+.4);const lat=-side*(h%2?6:3.5);
      if(ang){C.vx=Math.sin(yP)*(v+5);C.vz=-Math.cos(yP)*(v+5)}else{C.vx=sy*v*1.05+Math.cos(c.yaw)*lat;C.vz=-cy*v*1.05+Math.sin(c.yaw)*lat}C.wyaw=0;}let glue=0,gl=0;
      const s0=R.s;const tr=[];let rin=0,pin=0,yerr=0,nT=0,hit=0,spun=0,contact=0,first=-1,minV=99,gained=-1,v2=-1,longest=0,run=0;
      const y0=kd[0]=='turned'?C.yaw:c.yaw;for(let k=0;k<120*8;k++){IN.thr=kd[0]=='turned'?(C.speed<v+5?.6:0):k<360?.7:1;IN.brk=0;IN.steer=ang?Math.max(-1,Math.min(1,angd(k<180?yP:y0,C.yaw)*SG*2.5)):k<40?-side*.35:Math.max(-1,Math.min(1,angd(y0,C.yaw)*SG*2.5));step();
        if(!c.alive||!c.race||c.state!=3)break;
        if(c.spinT>0)spun=1;if(k%12==0&&k<720)tr.push([k/120,+c.v.toFixed(1),+(c.spinT||0).toFixed(2),+angd(c.yaw,y0).toFixed(2),+Math.hypot(c.kx||0,c.kz||0).toFixed(1),c.rev||0,+(c.stk||0).toFixed(1),+Math.hypot(C.x-c.x,C.z-c.z).toFixed(1),+C.speed.toFixed(1),c.hitT!=null&&C.t-c.hitT<.1&&Math.hypot(C.x-c.x,C.z-c.z)<6.5?1:0,+(c.sdir!=null?angd(c.sdir,y0):0).toFixed(2),+(c.loose||0).toFixed(2)]);
        const touch=c.hitT!=null&&C.t-c.hitT<1/100&&C.t>=c.hitT&&Math.hypot(C.x-c.x,C.z-c.z)<6.5;
        if(touch){const dx=C.x-c.x,dz=C.z-c.z,dl=Math.hypot(dx,dz)||1;rin+=(c.vx*dx+c.vz*dz)/dl;pin+=-(C.vx*dx+C.vz*dz)/dl;yerr+=Math.abs(angd(c.yaw,y0));nT++;hit=1;if(first<0)first=k;contact+=1/120;run+=1/120;longest=Math.max(longest,run)}else run=0;
        if(touch&&c.v<6){gl+=1/120;glue=Math.max(glue,gl)}else if(!touch)gl=0;
        if(first>=0&&k-first<240)minV=Math.min(minV,c.v);
        if(first>=0&&k-first==240)v2=c.v;
        if(gained<0&&R.s-s0>40)gained=k/120}
      IN.thr=0;IN.steer=0;
      out.push({h,v,kd:kd[0],hit,spun,contact:+contact.toFixed(2),longest:+longest.toFixed(2),minV:+minV.toFixed(1),v2:+v2.toFixed(1),gained:gained<0?-1:+gained.toFixed(1),glue:+glue.toFixed(2),tr:glue>.4?tr:0,yerr:+(yerr/(nT||1)).toFixed(2),state:c.state});
      RACER.carPlace(C.x,C.z,C.yaw,C.y+.3);C.vx=C.vz=0;for(let k=0;k<120;k++){IN.brk=1;step()}IN.brk=0}
    return out},[process.env.EV||"x_coast",!!process.env.STALE]);
  for(const r of res)console.log('     '+JSON.stringify(r));
  const hits=res.filter(r=>r.hit&&r.state==3);
  ok(hits.length>=res.length*.5,'the player hit the racer in '+hits.length+' of '+res.length+' tries');
  const glued=hits.filter(r=>r.glue>0.4||(r.minV<4&&r.longest>0.8));
  ok(!glued.length,'no racer is stopped and pinned on your car (longest slow contact '+Math.max(...hits.map(r=>r.glue)).toFixed(2)+' s, longest contact '+Math.max(...hits.map(r=>r.longest)).toFixed(2)+' s, total '+Math.max(...hits.map(r=>r.contact)).toFixed(2)+' s; '+glued.length+' stuck)');
  const slow=hits.filter(r=>r.gained<0||r.gained>7);
  ok(!slow.length,'every racer hit gets going again (40 m along its route within 7 s): '+slow.length+' did not; spun out in '+hits.filter(r=>r.spun).length);
  ok(T.errs.length==0,'no console errors '+T.errs.slice(0,3).join(' | '));
  await T.close();process.exit(bad?1:0)})();
