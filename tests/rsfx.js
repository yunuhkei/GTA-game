// The batch 107 sound effects: all 14 decode, and each one plays from its own moment in the game (a spy on sfxPlay records name, volume, pitch, pan).
// tyre burst on a spike strip, a splash into the sea, a building coming down, the helicopter loop, a horn after you hit a car, a car going past, gravel off the road,
// a landing after a jump, the garage door, the engine start, the till, a menu click. Also: a busted fine is silent, the synthesised engine is still the one playing.
// usage: RFILE=... node tests/rsfx.js
const path=require('path');let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/node22/lib/node_modules/playwright'))}
const FILE=process.env.RFILE||path.resolve(__dirname,'..','Racer_Prototype.html');
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--autoplay-policy=no-user-gesture-required']});
  const ctx=await browser.newContext({viewport:{width:640,height:360}});await ctx.addInitScript('window.__keepBuf=1;window.__shot=1;window.__testK1=1');
  const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()=='error'&&!/GL Driver|GPU stall|swiftshader/i.test(m.text()))errs.push(m.text())});
  await page.goto('file://'+FILE+'?go=1&scale=.4&fixed=1&env=day');
  await page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const A=await page.evaluate(async()=>{audioStart();for(let i=0;i<100&&!SFX.fx;i++)await new Promise(r=>setTimeout(r,100));
    window.__log=[];const orig=sfxPlay;window.sfxPlay=function(n,v,r,p){__log.push({n,v,r,p,d:p&&p.positionX?Math.hypot(p.positionX.value-RACER.C.x,p.positionZ.value-RACER.C.z):-1});return orig(n,v,r,p)};
    return {fx:!!SFX.fx,ready:SFX.ready,bufs:Object.keys(SFX.buf).sort(),state:AU.ctx.state,heli:!!SFX.L.heli,gravel:!!SFX.L.gravel}});
  const want=['cash','click','collapse','garage','gravel','heli','hornA','hornB','hornC','land','passby','splash','start','tyrepop'];
  ok(A.fx&&want.every(n=>A.bufs.includes(n)),'all 14 effects decode: '+A.bufs.join(' '));
  ok(!A.ready&&!A.bufs.includes('v8idle'),'the recorded engine stays parked (the synthesised engine plays), as the owner chose in batch 56');
  ok(A.heli&&A.gravel,'the helicopter and gravel loops run');
  const R=await page.evaluate(async()=>{const {C,UI,ROADS,TR,IN}=RACER;const out={};const took=n=>{const l=__log.filter(q=>q.n==n);__log.length=0;return l};const wait=ms=>new Promise(r=>setTimeout(r,ms));
    UI.paused=true;const AUo=audioUpdate;window.audioUpdate=()=>{};/* the frame loop's own (paused, so muted) audio update is held off; the test runs it */const au=()=>{UI.paused=false;AUo();UI.paused=true};const step=n=>{for(let i=0;i<n;i++)RACER.worldStep(1/120);au()};
    out.start=took('start').length;   /* the start played when the sound came on (logged before the spy? then via SFX.startT) */
    out.startT=SFX.startT!=null;
    const r=ROADS.find(q=>q.id=='ring'),i=Math.round(r.n*.3),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i])),fx=Math.sin(a),fz=-Math.cos(a),lx=Math.cos(a),lz=Math.sin(a);
    TR.max=0;TR.cars.forEach(c=>c.alive=0);TR.nAlive=0;COP.spawnT=99;
    /* money */ ECON.add(500);out.cash=took('cash').length;ECON.money=50000;ECON.onBusted();out.fine=took('cash').length;
    /* spikes */ RACER.carPlace(r.X[i],r.Z[i],a,r.Y[i]+.4);step(30);C.flatT=0;C.shield=0;SPIKE.list.push({x:C.x,z:C.z,y:C.y,nx:lx,nz:lz,hw:8,life:5});step(4);out.pop=took('tyrepop').length;SPIKE.list.length=0;C.flatT=0;
    /* a car going past, the other way, 2 m to the side */
    const e=LG.ofRoad[ROADS.findIndex(q=>q.id=='ring')][0][1];
    RACER.carPlace(r.X[i],r.Z[i],a,r.Y[i]+.4);C.vx=fx*25;C.vz=fz*25;step(10);
    const c=trPlace(e,Math.round(e.n*.3),0,3,0,7);c.state=1;c.wt=0;c.x=c.px=C.x+fx*40+lx*2.5;c.z=c.pz=C.z+fz*40+lz*2.5;c.vx=-fx*20;c.vz=-fz*20;
    for(let k=0;k<160;k++){c.x+=c.vx/120;c.z+=c.vz/120;C.vx=fx*25;C.vz=fz*25;RACER.worldStep(1/120);if(k%4==0){au();await wait(4)}}
    const pb=took('passby');out.passby=pb.length;out.pbVol=pb[0]&&pb[0].v;out.pbPan=pb[0]&&pb[0].d;c.alive=0;TR.nAlive=0;
    /* a horn after you hit a car: hornT is set by the collision, the horn sounds a little later */
    RACER.carPlace(r.X[i],r.Z[i],a,r.Y[i]+.4);C.vx=C.vz=0;step(5);const h=trPlace(e,Math.round(e.n*.3),0,3,0,7);h.state=1;h.wt=0;h.x=h.px=C.x+fx*7;h.z=h.pz=C.z+fz*7;h.yaw=h.pyaw=a;h.vx=h.vz=0;h.v=0;
    let hornT=0;for(let k=0;k<240;k++){C.vx=fx*9;C.vz=fz*9;RACER.worldStep(1/120);if(h.hornT>0)hornT=1;if(k%4==0){au();await wait(4)}}
    for(let k=0;k<60;k++){au();await wait(16)}
    out.hornSet=hornT;out.horn=__log.filter(q=>/^horn/.test(q.n)).length;__log.length=0;h.alive=0;TR.nAlive=0;
    /* a landing: dropped from 4 m */ RACER.carPlace(r.X[i],r.Z[i],a,r.Y[i]+.4);C.y=C.py=C.y+4;C.vx=fx*15;C.vz=fz*15;C.grounded=0;C.air=.5;C.vy=-2;step(150);const ld=took('land');out.land=ld.length;out.landVol=ld[0]&&ld[0].v;
    /* gravel: off the road on the grass */
    RACER.carPlace(r.X[i]+lx*(r.hw+14),r.Z[i]+lz*(r.hw+14),a,r.Y[i]+.5);for(let k=0;k<60;k++){C.vx=fx*15;C.vz=fz*15;RACER.worldStep(1/120)}au();await wait(400);au();out.offRoad=!C.onRoad;out.gravelG=SFX.L.gravel.g.gain.value;
    RACER.carPlace(r.X[i],r.Z[i],a,r.Y[i]+.4);for(let k=0;k<30;k++){C.vx=fx*15;C.vz=fz*15;RACER.worldStep(1/120)}au();await wait(400);au();out.gravelRoad=SFX.L.gravel.g.gain.value;
    /* the helicopter */ for(let k=0;k<4;k++){HELI.near=60;au();await wait(350)}out.heliG=SFX.L.heli.g.gain.value;out.synthHeli=AU.heliG.gain.value;HELI.near=1e9;
    /* the sea: the lowest ground near the coast */ let wx=0,wz=0,best=1e9;for(let k=0;k<4000;k++){const x=-5000+(k%64)*160,z=-5000+Math.floor(k/64)*160,hh=terrainH(x,z);if(hh<best){best=hh;wx=x;wz=z}}
    RACER.carPlace(wx,wz,0,Math.max(best,-1.2)+.5);C.vx=0;C.vz=-20;C.onRoad=false;for(let k=0;k<40;k++){RACER.worldStep(1/120);au()}out.seaH=best;out.splash=took('splash').length;
    /* a building */ const j=WRECK.I.find(q=>QH.CO[q*7+6]-WRECK.D[q]<12);RACER.carPlace(QH.CO[j*7]+30,QH.CO[j*7+1],0,terrainH(QH.CO[j*7]+30,QH.CO[j*7+1])+.5);out.wreck=wreckHit(j,60,60);out.collapse=took('collapse').length;
    /* the garage and the engine start */ __log.length=0;const s=SAFE.pads.find(q=>q.id=='home');RACER.carPlace(s.pad.x,s.pad.z,s.yaw,s.y+.4);SAFE.at=s;C.speed=0;C.vx=C.vz=0;garageEnter();if(DASH.fadeFn)DASH.fadeFn();DASH.fadeFn=null;DASH.fadeDir=0;DASH.fade=0;
    out.garageIn=took('garage').length;
    /* a click: a menu button */ PAUSE.btns=pauseLayout(UI.w,UI.h,UI.btnU||40).b;const b=PAUSE.btns.find(q=>!q.round&&!q.knob&&q.w);out.click=b?(pauseTap(b.x+b.w/2,b.y+b.h/2),took('click').length):-1;
    __log.length=0;garageLeave();if(DASH.fadeFn)DASH.fadeFn();DASH.fadeFn=null;DASH.fadeDir=0;DASH.fade=0;out.garageOut=__log.filter(q=>q.n=='garage').length;out.startOut=__log.filter(q=>q.n=='start').length;
    out.engK=sfxEngK(AU.ctx.currentTime);window.audioUpdate=AUo;
    return out});
  console.log('     '+JSON.stringify(R));
  ok(R.startT,'the engine start plays when the sound comes on');
  ok(R.cash==1&&R.fine==0,'money in or out rings the till; a BUSTED fine does not');
  ok(R.pop==1,'driving over a spike strip bursts a tyre (tyrepop)');
  ok(R.passby>=1&&R.pbVol>0.25&&R.pbPan>0.5&&R.pbPan<8,'a car going past the other way 2.5 m off whooshes by (volume '+(R.pbVol||0).toFixed(2)+', from '+(R.pbPan||0).toFixed(1)+' m away, where it passes)');
  ok(R.hornSet&&R.horn>=1,'the driver of a car you hit sounds the horn');
  ok(R.land==1,'a landing from 4 m thumps (volume '+(R.landVol||0).toFixed(2)+')');
  ok(R.offRoad&&R.gravelG>0.3&&R.gravelRoad<0.1,'gravel under the tyres off the road ('+R.gravelG.toFixed(2)+'), silent on the asphalt ('+R.gravelRoad.toFixed(2)+')');
  ok(R.heliG>0.3&&R.synthHeli<0.05,'the helicopter is the recorded rotor ('+R.heliG.toFixed(2)+'), the synthesised one silent');
  ok(R.splash>=1,'driving into the sea splashes (ground '+R.seaH.toFixed(1)+' m)');
  ok(R.wreck&&R.collapse==1,'a building coming down plays the collapse');
  ok(R.garageIn==1&&R.garageOut==1&&R.startOut==1,'the garage door going in and out, the engine started to drive out');
  ok(R.click==1,'a menu button clicks');
  ok(errs.length==0,'no page errors '+errs.slice(0,3).join(' | '));
  await browser.close();process.exit(bad?1:0)})();
