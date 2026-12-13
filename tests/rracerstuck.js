// Racers you hit (a PIT on the rear quarter, a side shove) must get going again: after each hit the racer has to gain 30 m of route within 8 s.
// usage: RFILE=... node tests/rracerstuck.js   (EV=x_north by default, HITS=24)
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:240,h:160,mobile:false,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const res=await T.ev(([id,hits])=>{const {C,IN,UI}=RACER;UI.paused=true;IN.assist=false;IN.auto=false;
    const ev=EV.list.find(e=>e.id==id);evStart(ev);const out=[];let s=0;const step=()=>{RACER.worldStep(1/120);s++};
    while(EV.run&&EV.run.t<4&&s<120*20)step();
    for(let h=0;h<hits&&EV.run;h++){
      const rs=TR.cars.filter(c=>c.alive&&c.kind==2&&c.race&&c.state==3&&c.race.done<0&&c.v>8);if(!rs.length){for(let k=0;k<240;k++)step();continue}
      const c=rs[h%rs.length],R=c.race,sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),side=h&1?1:-1,back=h%4<2?-1.6:0.4;
      /* the player beside its rear quarter (or its middle), same speed, sliding into it */
      const px=c.x+Math.cos(c.yaw)*side*2.9+sy*back,pz=c.z+Math.sin(c.yaw)*side*2.9-cy*back;
      RACER.carPlace(px,pz,c.yaw,c.y+.4);const lat=-side*(5+(h%3)*3);C.vx=sy*c.v+Math.cos(c.yaw)*lat;C.vz=-cy*c.v+Math.sin(c.yaw)*lat;C.wyaw=0;
      const s0=R.s;let hit=0,spun=0,t=0,gained=-1,maxStill=0,still=0,lastS=R.s,state3=1;
      for(let k=0;k<120*10;k++){IN.thr=0;IN.brk=k>30?1:0;step();if(c.spinT>0)spun=1;if(c.hitT!=null&&C.t-c.hitT<.1)hit=1;
        if(!c.alive||!c.race){state3=0;break}if(c.state!=3)state3=0;
        if(R.s>lastS+.5){lastS=R.s;still=0}else{still+=1/120;maxStill=Math.max(maxStill,still)}
        if(gained<0&&R.s-s0>30)gained=k/120;if(gained>=0&&k>120*3)break}
      out.push({h,id:c.idx??TR.cars.indexOf(c),hit,spun,gained,maxStill:+maxStill.toFixed(1),state3,v:+c.v.toFixed(1),spinT:+(c.spinT||0).toFixed(2),rev:c.rev,stk:+(c.stk||0).toFixed(2),still:+(R.still||0).toFixed(2),yawErr:0});
      /* the player out of the way, back behind the pack */
      RACER.carPlace(C.x-Math.sin(C.yaw)*0,C.z,C.yaw,C.y+.3);C.vx=C.vz=0;
      for(let k=0;k<120;k++)step()}
    return out},[process.env.EV||'x_coast',+(process.env.HITS||24)]);
  for(const r of res)console.log('     '+JSON.stringify(r));
  /* B: a racer thrown over the guard rail (on the outside of it, nose into it) must not grind there for ever */
  const B=await T.ev(()=>{const {C}=RACER;const out=[];
    for(let tr=0;tr<6&&EV.run;tr++){const rs=TR.cars.filter(c=>c.alive&&c.kind==2&&c.race&&c.state==3&&c.race.done<0);if(!rs.length)break;const c=rs[tr%rs.length],R=c.race,Rt=R.Rt,p=Rt.pts;
      let put=null;for(let k=R.fi+20;k<Rt.n-30&&!put;k+=3){const dx=p[k*3+3]-p[k*3],dz=p[k*3+5]-p[k*3+2],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
        for(const sd of [1,-1])for(let d=3;d<16&&!put;d+=.5){const x=p[k*3]+nx*sd*d,z=p[k*3+2]+nz*sd*d;if(railHit(x,z,p[k*3+1],.3)>=0){put={k,x:x+nx*sd*2.2,z:z+nz*sd*2.2,yaw:Math.atan2(-nx*sd,nz*sd),y:p[k*3+1]};break}}}
      if(!put)continue;
      c.x=c.px=put.x;c.z=c.pz=put.z;c.y=c.py=groundAt(put.x,put.z,put.y+2);c.yaw=c.pyaw=put.yaw+.5;c.v=8;c.kx=c.kz=c.ks=0;c.spinT=0;c.loose=0;c.rev=0;c.stk=0;R.fi=put.k;R.s=Rt.S[put.k];
      RACER.carPlace(C.x,C.z,C.yaw,C.y+.2);C.vx=C.vz=0;const s0=R.s;let gained=-1,minV=99,vs=0;
      for(let k=0;k<120*12;k++){IN.thr=0;IN.brk=1;RACER.worldStep(1/120);if(!c.alive||!c.race)break;vs+=c.v;if(gained<0&&R.s-s0>30){gained=k/120;break}}
      out.push({k:put.k,gained,meanV:+(vs/120/12).toFixed(1),state:c.state})}
    return out});
  for(const r of B)console.log('   B '+JSON.stringify(r));
  ok(B.length>0,'B found '+B.length+' spots with a guard rail beside the route');
  ok(B.every(r=>r.gained>=0&&r.gained<7),'B a racer put on the far side of a guard rail is back on its way (30 m along its route) within 7 s: '+B.map(r=>r.gained.toFixed?r.gained.toFixed(1):r.gained).join(', '));
  const hits=res.filter(r=>r.hit);
  ok(hits.length>=res.length*.6,'the player hit the racer in '+hits.length+' of '+res.length+' tries');
  const stuck=hits.filter(r=>r.gained<0||r.gained>8);
  ok(!stuck.length,'every racer hit got going again (30 m along its route within 8 s): '+stuck.length+' stuck, spun out in '+hits.filter(r=>r.spun).length);
  ok(T.errs.length==0,'no console errors '+T.errs.slice(0,3).join(' | '));
  await T.close();process.exit(bad?1:0)})();
