// (batch 138) POLICE AND HEAT: speeding seen by a patrol starts a chase (never at legal speeds); a chase in sight escalates; losing them counts as an escape;
// wanted = no new event (RESTART / RETRY still work); the police turn up in about one race in three, capped at 2 stars, cleared by RESTART, going on after the finish;
// never in an online race.  usage: node racer/tests/rcops2.js
const L=require('./rlib.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:240,h:160,mobile:false,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  await T.ev(()=>{const {C,IN,UI,TR}=RACER;UI.paused=true;IN.assist=false;IN.auto=false;COP.on=true;copSetDiff('medium');
    window.T3={ring:ROADS.find(q=>q.id=='ring'),reset(frac,spd){const r=T3.ring,n=r.n,i=Math.round(n*frac),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i]));TR.cars.forEach(c=>c.alive=0);TR.nAlive=0;TR.seedBase=20240601;trInit();copClear(true);dmgReset();GAME.state=0;GAME.lock=0;
        RACER.carPlace(r.X[i]+Math.cos(a)*5.5,r.Z[i]+Math.sin(a)*5.5,a,r.Y[i]+.5);C.vx=Math.sin(a)*spd;C.vz=-Math.cos(a)*spd;T3.idx=i;T3.spd=spd;T3.travelled=0},
      drive(){const r=T3.ring,n=r.n;let bi=T3.idx,bd=1e18;for(let k=-6;k<=30;k++){const i=((T3.idx+k)%n+n)%n,d=(r.X[i]-C.x)**2+(r.Z[i]-C.z)**2;if(d<bd){bd=d;bi=i}}T3.travelled+=((bi-T3.idx+n)%n)*r.ds;T3.idx=bi;
        const look=Math.max(6,C.speed*.7),ti=((bi+Math.round(look/r.ds))%n+n)%n,tj=(ti+1)%n,ta=Math.atan2(r.X[tj]-r.X[ti],-(r.Z[tj]-r.Z[ti])),tx=r.X[ti]+Math.cos(ta)*5.5,tz=r.Z[ti]+Math.sin(ta)*5.5;
        C.steer=Math.max(-1,Math.min(1,angd(Math.atan2(tx-C.x,-(tz-C.z)),C.yaw)*2.2));IN.thr=C.speed<T3.spd?1:0;IN.brk=C.speed>T3.spd+4?1:0}}});
  /* 1. passing a patrol: 20 passes at each speed, 4 m to its side */
  const S=await T.ev(()=>{const out={};const {C,IN}=RACER;
    for(const mph of [60,80,130]){let n=0,ch=0;const v=mph/2.237;
      for(let k=0;k<40;k++){T3.reset(.1+k*.02,0);for(let s=0;s<60;s++)RACER.worldStep(1/120);
        COP.t=200;COP.lastPatrol=COP.t;const c=trSpawnCop(false);if(!c)continue;for(let s=0;s<30;s++)RACER.worldStep(1/120);if(!c.alive)continue;
        const hx=Math.sin(c.yaw),hz=-Math.cos(c.yaw),rx=Math.cos(c.yaw),rz=Math.sin(c.yaw);RACER.carPlace(c.x-hx*45+rx*4,c.z-hz*45+rz*4,c.yaw,c.y+.5);C.vx=hx*v;C.vz=hz*v;C.speed=v;
        n++;for(let s=0;s<120*2.5;s++){C.steer=0;IN.thr=C.speed<v?1:0;IN.brk=0;RACER.worldStep(1/120);if(COP.heat>0)break}
        if(COP.heat>0&&COP.crimes&&/speed/.test(COP.crimes[COP.crimes.length-1].why))ch++;copClear(true)}
      out[mph]={n,ch}}IN.thr=0;return out});
  console.log('passing a patrol 4 m to its side:',JSON.stringify(S));
  ok(S[60].ch==0&&S[60].n>=10,`legal speed (60 mph): never chased (${S[60].ch} of ${S[60].n} passes)`);
  ok(S[130].ch>=S[130].n*0.3&&S[130].ch<S[130].n,`130 mph: chased ${S[130].ch} of ${S[130].n} passes (some, not every one)`);
  /* 2. a chase in sight gets worse with time; losing them is an escape */
  const E=await T.ev(()=>{T3.reset(.3,0);statLoad();const e0=STAT.escapes;copTrigger(1,'event');const h0=COP.heat;let t2=-1,maxH=0;
    /* in sight the whole time (a fresh call where you are), and no police car near to crash into: only time adds heat */
    for(let s=0;s<120*150;s++){copCall();for(const c of TR.cars)if(c.alive&&c.kind==1)trKill(c,0);RACER.worldStep(1/120);if(GAME.state)break;if(COP.heat>=2&&t2<0)t2=s/120;maxH=Math.max(maxH,COP.heat)}
    const st=GAME.state;GAME.state=0;
    /* now get far away from all of them */
    T3.reset(.8,0);COP.heat=Math.max(1,COP.heat);COP.w=Math.max(COP.w,COP.D.thr[1]+1);COP.was=1;COP.lkx=0;COP.lkz=0;COP.sightT=30;let lost=-1;
    for(let s=0;s<120*60;s++){RACER.worldStep(1/120);if(COP.heat==0){lost=s/120;break}}
    for(let s=0;s<10;s++)RACER.worldStep(1/120);return {h0,t2,maxH,st,lost,esc:STAT.escapes-e0}});
  ok(E.h0==1&&E.t2>40&&E.t2<120&&E.maxH<=3,`a chase kept in sight escalates: 1 star -> 2 after ${E.t2.toFixed(0)} s (highest ${E.maxH} in 150 s${E.st?', then busted':''})`);
  ok(E.lost>0&&E.esc==1,`lost them after ${E.lost.toFixed(1)} s out of sight: "YOU LOST THEM", escapes +${E.esc}`);
  /* 3. wanted: no new event; a race with police; RESTART clears them */
  const G=await T.ev(()=>{T3.reset(.3,0);for(let s=0;s<60;s++)RACER.worldStep(1/120);const ev=EV.list.find(e=>e.type=='race'&&!e.story&&!e.street&&e.R&&e.R.S[e.R.n-1]>1500);
    copTrigger(2,'event');const h=COP.heat;EV.card=evOfferCard(ev);const card=EV.card;const st=card&&card.btns&&card.btns.find(b=>b.label=='START');if(st)st.act();const blocked=!EV.run;
    copClear(true);for(const c of TR.cars)if(c.alive&&c.kind==1)trKill(c,0);if(st)st.act();const started=!!EV.run;
    const r=EV.run;r.copAt=1;let go=-1,maxH=0;
    for(let s=0;s<120*12&&EV.run;s++){RACER.IN.thr=r.t>0?1:0;RACER.worldStep(1/120);if(r.copGo&&go<0){go=r.t;heatAdd(600)}if(r.copGo)maxH=Math.max(maxH,COP.heat)}
    const during={go,maxH,on:COP.on,cap:COP.cap,cops:TR.cars.filter(c=>c.alive&&c.kind==1&&c.cm>0).length};
    evRestart();for(let s=0;s<10;s++)RACER.worldStep(1/120);
    const after={heat:COP.heat,cops:TR.cars.filter(c=>c.alive&&c.kind==1).length,on:COP.on,run:!!EV.run,copAt:EV.run&&EV.run.copAt};
    /* the police again, then finish: the chase goes on, and blocks the next event */
    EV.run.copAt=1;for(let s=0;s<120*8&&!EV.run.copGo;s++){RACER.IN.thr=EV.run.t>0?1:0;RACER.worldStep(1/120)}RACER.IN.thr=0;
    const h2=COP.heat;evFinish(true);EV.card=null;for(let s=0;s<30;s++)RACER.worldStep(1/120);const fin={heat:COP.heat,cap:COP.cap,on:COP.on};
    const ev2=EV.list.find(e=>e.type=='trial'&&!e.story);EV.card=evOfferCard(ev2);EV.card.btns.find(b=>b.label=='START').act();const blocked2=!EV.run;
    if(EV.run)evQuit();copClear(true);return {h,blocked,started,during,after,h2,fin,blocked2}});
  ok(G.h==2&&G.blocked,'wanted (2 stars): START on an event card does nothing but "LOSE THE COPS FIRST"');
  ok(G.started,'with no heat the same START starts the race');
  ok(G.during.go>=0&&G.during.on&&G.during.maxH<=2&&G.during.maxH>=1&&G.during.cap==2,`in the race the police turn up at the planned point (${G.during.go.toFixed(1)} s): chase on, never more than 2 stars even after big crimes (${G.during.maxH})`);
  ok(G.after.heat==0&&G.after.cops==0&&G.after.run&&!G.after.on,'RESTART: the race from its start line with no heat and no police');
  ok(G.h2>=1&&G.fin.heat>=1&&G.fin.cap==0&&G.fin.on&&G.blocked2,`finished with the police on: the chase goes on (${G.fin.heat} star${G.fin.heat>1?'s':''}, no cap), and the next event waits until you lose them`);
  /* 4. how often: 400 race starts */
  const F=await T.ev(()=>{const ev=EV.list.find(e=>e.type=='race'&&!e.story&&!e.street&&e.R&&e.R.S[e.R.n-1]>1500);let n=0,y=0,pos=[];COP.raceLast=false;
    for(let k=0;k<400;k++){const r={ev,copsWas:true};copRacePlan(r);n++;if(r.copAt){y++;pos.push(r.copAt/ev.R.S[ev.R.n-1])}}
    NET.on=true;const r2={ev,copsWas:true};let on=0;for(let k=0;k<50;k++){copRacePlan(r2);if(r2.copAt)on++}NET.on=false;
    const tr=EV.list.find(e=>e.type=='trial'&&!e.story);const r3={ev:tr,copsWas:true};let tt=0;for(let k=0;k<50;k++){copRacePlan(r3);if(r3.copAt)tt++}
    return {frac:y/n,lo:Math.min(...pos),hi:Math.max(...pos),online:on,trial:tt}});
  ok(F.frac>0.15&&F.frac<0.35,`the police turn up in ${(F.frac*100).toFixed(0)} % of races (Normal), ${(F.lo*100).toFixed(0)}-${(F.hi*100).toFixed(0)} % of the way round`);
  ok(F.online==0&&F.trial==0,'never in an online race, never in a time trial');
  const E2=T.errs.filter(e=>!/favicon|ERR_FILE_NOT_FOUND|version\.txt|net::/.test(e));
  ok(!E2.length,'no page errors '+JSON.stringify(E2.slice(0,3)));
  await T.close();console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
})();
