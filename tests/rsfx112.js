// Batch 112 sounds and music, as changed in batch 114 (rock music, no metal sounds, a synthesised nitro, a real-life mix, sounds placed where they happen). A spy on sfxPlay records what plays.
// SOUNDS: 10 recorded effects decode, none of them metal; a drift brings up the tyre-squeal loop (and the synthesised hiss drops back) with a chirp as it starts;
// nitro is a synthesised roar + air rush; hits get louder with strength (a knock, a damped crunch, a crash); a pole is a dull crunch, a pillar crunches concrete; sounds come from where they happen; the till is quiet and silent for a building;
// a real drive into a building makes a hit sound; smashing through a building plays crash + concrete + glass + rubble; a takedown crashes out there; the jingles run.
// MUSIC: 15 rock tracks in three moods (race / chase / free); the mood follows events and the police; a held change of mood fades into a track of the new mood;
// served over http (as the artifact is) the track is fetched into a blob: URL and loads (an mp3 with a real duration).
// usage: RFILE=... node tests/rsfx112.js
const path=require('path'),http=require('http'),fs=require('fs');let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/node22/lib/node_modules/playwright'))}
const FILE=process.env.RFILE||path.resolve(__dirname,'..','Racer_Prototype.html');
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--autoplay-policy=no-user-gesture-required']});
  const ctx=await browser.newContext({viewport:{width:640,height:360}});await ctx.addInitScript('window.__keepBuf=1;window.__shot=1;window.__testK1=1');
  const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()=='error'&&!/GL Driver|GPU stall|swiftshader|Failed to load resource|NotSupportedError|no supported source/i.test(m.text()))errs.push(m.text())});
  await page.goto('file://'+FILE+'?go=1&scale=.4&fixed=1&env=day');
  await page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const A=await page.evaluate(async()=>{audioStart();for(let i=0;i<100&&!SFX.fx;i++)await new Promise(r=>setTimeout(r,100));
    window.__log=[];const orig=sfxPlay;window.sfxPlay=function(n,v,r,p,d,lp){__log.push({n,v:v*(SFX_LV[n]||1),r,p,d,lp,car:p==null||p===AU.car,ui:p===AU.master});return orig(n,v,r,p,d,lp)};
    const ok=window.sfxKnock;window.sfxKnock=function(k){__log.push({n:'knock',v:k,car:true});return ok(k)};
    return {bufs:Object.keys(SFX.buf).sort(),squeal:!!SFX.L.squeal,nos:!!AU.nosG,roll:!!AU.rollG,car:!!AU.car&&AU.car.constructor.name,ready:SFX.ready}});
  const want=['crashD','crashE','crashF','glassA','glassB','rubble','concrete','chirp','squeal','whoosh'],metal=['crashA','crashB','crashC','hitA','hitB','hitC','hitD','hitE','thud1','thud2','scr1','scr2','scr3','clangA','clangB','clangC','scrapfall','nitro','boost'];
  const miss=want.filter(n=>!A.bufs.includes(n)),left=metal.filter(n=>A.bufs.includes(n));
  ok(!miss.length,'the 10 effects decode'+(miss.length?' (missing '+miss.join(' ')+')':''));
  ok(!left.length,'no metal clangs, knocks, scrapes or nitro recordings are in the game'+(left.length?' (still: '+left.join(' ')+')':''));
  ok(A.squeal&&A.nos&&A.roll&&A.car=='PannerNode'&&!A.ready,'the squeal loop, the synthesised nitro and road rumble run on a 3D panner on the car; the engine is the synthesised one');
  const R=await page.evaluate(async()=>{const {C,UI,ROADS,TR}=RACER;const out={};const names=()=>{const l=__log.map(q=>q.n);__log.length=0;return l};const wait=ms=>new Promise(r=>setTimeout(r,ms));
    UI.paused=true;const AUo=audioUpdate;window.audioUpdate=()=>{};const au=()=>{UI.paused=false;AUo();UI.paused=true};
    const r=ROADS.find(q=>q.id=='ring'),i=Math.round(r.n*.3),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i]));
    TR.max=0;TR.cars.forEach(c=>c.alive=0);TR.nAlive=0;COP.spawnT=99;
    RACER.carPlace(r.X[i],r.Z[i],a,r.Y[i]+.4);for(let k=0;k<30;k++)RACER.worldStep(1/120);
    const hold=f=>{f();au()};
    /* drifting */
    names();for(let k=0;k<12;k++){hold(()=>{C.grounded=1;C.speed=25;C.drift=.85;C.dActive=1;C.slip=.4});await wait(40)}
    out.squealG=SFX.L.squeal.g.gain.value;out.tireG=AU.tireG.gain.value;out.chirp=names().filter(n=>n=='chirp').length;
    for(let k=0;k<12;k++){hold(()=>{C.grounded=1;C.speed=25;C.drift=0;C.dActive=0;C.slip=0});await wait(40)}
    out.squealOff=SFX.L.squeal.g.gain.value;
    /* nitro */
    names();for(let k=0;k<10;k++){hold(()=>{C.boosting=1;C.speed=50});await wait(40)}
    names();out.boostG=AU.nosG.gain.value;out.airG=AU.airG.gain.value;out.nosF=AU.nos.frequency.value;out.engF=AU.eng.frequency.value;
    for(let k=0;k<20;k++){hold(()=>{C.boosting=0});await wait(40)}out.boostOff=AU.nosG.gain.value+AU.airG.gain.value;names();
    /* the car's panner follows the car; the listener is the camera */
    out.carPos=[AU.car.positionX.value-C.x,AU.car.positionZ.value-C.z];out.lis=[AU.ctx.listener.positionX.value-CAM.x,AU.ctx.listener.positionZ.value-CAM.z];
    /* impacts of each kind (recorded the way carStep records them) */
    const hit=async(kind,src,vn)=>{SFX.impT=-9;C.shield=0;IMP.nk=kind;impactAdd(src,vn,0,0,C.x,C.z,1,0);au();const l=__log.slice();names();await wait(200);return l};
    const lv=l=>Math.max(0,...l.map(q=>q.v||0));
    const wall=await hit(0,0,28),mid=await hit(0,0,12),pole=await hit(1,0,20),pillar=await hit(2,0,20),bank=await hit(0,1,12),small=await hit(0,0,4);out.soft=(await hit(0,0,1.5)).map(q=>q.n);
    out.wall=wall.map(q=>q.n);out.mid=mid.map(q=>q.n);out.pole=pole.map(q=>q.n);out.pillar=pillar.map(q=>q.n);out.bank=bank.map(q=>q.n);out.small=small.map(q=>q.n);
    out.lvWall=lv(wall.filter(q=>/^crash/.test(q.n)));out.lvMid=lv(mid.filter(q=>/^crash/.test(q.n)));out.midLp=mid.some(q=>q.lp>0);out.allCar=[wall,mid,pole,small].every(l=>l.every(q=>q.car));
    /* the till: quiet, on the interface */
    sfxCash();const cash=__log.slice();names();out.cash=cash[0]&&cash[0].v;out.cashUi=cash[0]&&cash[0].ui;
    /* a scrape: the same wall hit every frame for half a second makes one sound, not sixty */
    SFX.impT=-9;let n=0;const t0=AU.ctx.currentTime;for(let k=0;k<30;k++){IMP.nk=0;impactAdd(0,8,0,0,C.x,C.z,1,0);au();n+=names().length;await wait(16)}out.scrapeN=n;out.scrapeS=AU.ctx.currentTime-t0;
    /* a real drive into a small building, 20 m/s straight at it */
    let real=null;
    for(const j of WRECK.I){const top=QH.CO[j*7+6];if(top-WRECK.D[j]>12)continue;const ox=QH.CO[j*7],oz=QH.CO[j*7+1],hx=QH.CO[j*7+2],cs=QH.CO[j*7+4],sn=QH.CO[j*7+5];
      const px=ox+cs*(hx+9),pz=oz+sn*(hx+9);if(Math.abs(terrainH(px,pz)-WRECK.D[j])>1)continue;
      const yaw=Math.atan2(-cs,sn);RACER.carPlace(px,pz,yaw,terrainH(px,pz)+.5);C.shield=0;names();const n0=IMP.n;
      for(let k=0;k<150;k++){C.vx=-cs*20;C.vz=-sn*20;RACER.worldStep(1/120);if(k%6==0){au();await wait(2)}if(IMP.n>n0)break}
      au();await wait(30);const l=names();if(IMP.n>n0){real={j,l,vn:IMP.last.vn,kind:IMP.last.kind};break}}
    out.real=real;
    /* smashing through a building */
    const j=WRECK.I.find(q=>QH.CO[q*7+6]-WRECK.D[q]<12&&!wreckDown(q));names();SFX.impT=-9;const cc=window.sfxCash;let cashN=0;window.sfxCash=()=>{cashN++};const m0=ECON.money;out.punch=wreckHit(j,110,110);await wait(50);out.punchL=names();out.punchCash=cashN;out.paid=ECON.money-m0;window.sfxCash=cc;
    /* a building coming down out there: from the building */
    const P0=AU.ctx.createPanner,pans=[];AU.ctx.createPanner=function(){const p=P0.call(this);pans.push(p);return p};
    const j2=WRECK.I.find(q=>!wreckDown(q)&&Math.hypot(QH.CO[q*7]-C.x,QH.CO[q*7+1]-C.z)>30&&Math.hypot(QH.CO[q*7]-C.x,QH.CO[q*7+1]-C.z)<200);
    names();sfxCollapse(1,QH.CO[j2*7],QH.CO[j2*7+1]);AU.ctx.createPanner=P0;const cl=names();
    out.collapse={n:cl.length,pans:pans.length,at:pans.length?Math.hypot(pans[0].positionX.value-QH.CO[j2*7],pans[0].positionZ.value-QH.CO[j2*7+1]):-1};
    /* a takedown out there, and the jingles */
    sfxTakedown({x:C.x+20,z:C.z});const td=__log.slice();out.td=names();out.tdOut=td.every(q=>!q.car&&!q.ui);let je=0;try{sfxJingle(true);sfxJingle(false);sfxPsst(1)}catch(e){je=e.message}out.jingleErr=je;
    window.audioUpdate=AUo;
    /* music: moods */
    const ev0=EV.run,h0=COP.heat;out.moods=[];out.moods.push(musMood());COP.heat=2;out.moods.push(musMood());COP.heat=0;EV.run={ev:{type:'race'}};out.moods.push(musMood());EV.run={ev:{type:'escape'}};out.moods.push(musMood());EV.run=ev0;COP.heat=h0;
    out.list=MUSL.map(m=>m[1]).join(',');
    /* a held chase fades into a chase track */
    out.mood0=MUS.mood;out.src0=MUS.el&&MUS.el.src;let t=1000;MUS.lt=t;COP.heat=2;for(let k=0;k<80;k++){t+=.05;musUpdate(t,false)}COP.heat=0;
    out.mood1=MUS.mood;out.src1=MUS.el&&MUS.el.src;out.fade1=MUS.fade;
    for(let k=0;k<200;k++){t+=.05;musUpdate(t,false)}out.mood2=MUS.mood;out.src2=MUS.el&&MUS.el.src;
    return out});
  const L=x=>x.join(' ');
  console.log('     '+JSON.stringify({squealG:R.squealG,tireG:R.tireG,chirp:R.chirp,squealOff:R.squealOff,boostG:R.boostG,airG:R.airG,boostOff:R.boostOff,lvWall:R.lvWall,lvMid:R.lvMid,cash:R.cash,scrapeN:R.scrapeN,moods:R.moods}));
  ok(R.squealG>0.3&&R.tireG<0.06&&R.chirp==1&&R.squealOff<0.05,'a drift: the squeal loop comes up ('+R.squealG.toFixed(2)+'), the synthesised hiss drops back, one chirp as it starts; silent after');
  ok(R.boostG>0.08&&R.airG>0.05&&Math.abs(R.nosF-R.engF/2)<R.engF*0.1&&R.boostOff<0.02,'nitro: an intake roar an octave under the engine ('+R.nosF.toFixed(0)+' Hz) and a rush of air while it lasts, gone after');
  ok(Math.hypot(...R.carPos)<0.5&&Math.hypot(...R.lis)<0.5,'the car\'s sounds come from the car, the listener is the camera');
  ok(R.wall.some(n=>/^crash/.test(n)),'a wall at 28 m/s (63 mph) crashes: '+L(R.wall));
  ok(R.mid.some(n=>/^crash/.test(n))&&R.midLp&&R.lvWall>2.5*R.lvMid,'a 27 mph hit is a damped crunch, well under a big crash ('+R.lvMid.toFixed(2)+' vs '+R.lvWall.toFixed(2)+'): '+L(R.mid));
  ok(R.small.length&&R.small.every(n=>n=='knock'),'a 9 mph knock is a dull synthesised knock: '+L(R.small));
  ok(R.pole.length&&!R.pole.some(n=>/clang|hit|thud|scr/.test(n)),'a pole: a dull crunch, no metal: '+L(R.pole));
  ok(R.pillar.includes('concrete'),'a pillar crunches concrete: '+L(R.pillar));
  ok(R.bank.includes('knock'),'a bank: a knock: '+L(R.bank));
  ok(R.allCar,'the hits come from the car');
  ok(R.soft.length==0,'a 1.5 m/s nudge is silent');
  ok(R.cash<0.3&&R.cashUi,'the till is quiet ('+(R.cash||0).toFixed(2)+') and not in the world');
  ok(R.scrapeN<=Math.ceil(R.scrapeS/0.4)+1,'a scrape along a wall, hit every frame for '+R.scrapeS.toFixed(2)+' s: '+R.scrapeN+' sounds (one per 0.4 s), not one a frame');
  ok(R.real&&R.real.l.some(n=>/^(crash|knock)/.test(n)),'driving into a building at 45 mph makes a hit sound: '+(R.real?L(R.real.l)+' (vn '+R.real.vn.toFixed(1)+', kind '+R.real.kind+')':'no hit'));
  ok(R.punch===2&&['concrete','rubble'].every(n=>R.punchL.includes(n))&&R.punchL.some(n=>/^crash/.test(n))&&R.punchL.some(n=>/^glass/.test(n)),'smashing through a building: '+L(R.punchL));
  ok(R.punchCash==0&&R.paid>0,'paid $'+R.paid+' for the building, without the till\'s ding');
  ok(R.collapse.n>=2&&R.collapse.pans>=2&&R.collapse.at<1,'a building coming down out there sounds from the building ('+R.collapse.n+' sounds, '+R.collapse.pans+' panners)');
  ok(R.td.some(n=>/^crash/.test(n))&&R.tdOut,'a takedown crashes out there, from that car: '+L(R.td));
  ok(!R.jingleErr,'the win and lose jingles and the nitro hiss play without errors');
  ok(R.list.split(',').length==15&&['race','chase','free'].every(m=>R.list.split(',').filter(q=>q==m).length>=4),'15 rock tracks: '+R.list);
  ok(R.moods.join()=='free,chase,race,chase','the mood: free, chase with the police after you, race in an event, chase in an escape');
  const mood=s=>{const m=/r(\d+)\.mp3/.exec(s||'');return m&&R.list.split(',')[+m[1]-1]};
  ok(R.mood0=='free'&&mood(R.src0)=='free','it starts with a free-roam track: '+(R.src0||'').split('/').pop());
  ok(R.mood1=='chase'&&mood(R.src1)=='chase','four seconds of being chased fade into a chase track: '+(R.src1||'').split('/').pop());
  ok(R.mood2=='free'&&mood(R.src2)=='free','and calm again, back to free roam: '+(R.src2||'').split('/').pop());
  /* over http, as the artifact serves it: fetched into a blob and loaded */
  const root=path.dirname(FILE);
  const srv=http.createServer((q,s)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);s.end();return}
    s.writeHead(200,{'Content-Type':f.endsWith('.mp3')?'audio/mpeg':f.endsWith('.html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
  const port=srv.address().port;const p2=await ctx.newPage();p2.on('pageerror',e=>errs.push(e.message));
  await p2.goto('http://127.0.0.1:'+port+'/'+path.basename(FILE)+'?go=1&scale=.4&fixed=1&env=day');
  await p2.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  const H=await p2.evaluate(async()=>{audioStart();for(let i=0;i<100&&!(MUS.el&&MUS.el.src);i++)await new Promise(r=>setTimeout(r,100));
    for(let i=0;i<100&&!(MUS.el.duration>0);i++)await new Promise(r=>setTimeout(r,100));return {src:MUS.el.src,dur:MUS.el.duration,err:MUS.el.error&&MUS.el.error.code,cache:Object.keys(MUS.cache).length}});
  srv.close();
  ok(/^blob:/.test(H.src)&&H.dur>30&&!H.err,'over http the track is fetched into a blob and loads ('+(H.dur||0).toFixed(0)+' s)');
  ok(errs.length==0,'no page errors '+errs.slice(0,3).join(' | '));
  await browser.close();process.exit(bad?1:0)})();
