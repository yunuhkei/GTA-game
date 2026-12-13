// GTA layer (src/97_gta.js): get out of the car, walk, punch a pedestrian, carjack a traffic car, get back in and drive off.
// usage: node tests/rgta.js   (RFILE=<file> to test another build, RACER_OUT=<dir> for the screenshot)
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({q:'go=1&scale=.5&fixed=1',w:844,h:390,mobile:true,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs&&window.GTA,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const money0=await T.ev(()=>{const {UI}=RACER;UI.paused=false;try{STORY.camOn=false;STORY.open=false}catch(e){}
    const r=ROADS.find(q=>q.id=='sfnu3'),i=Math.round(r.n*.5),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i]));
    RACER.carPlace(r.X[i]+Math.cos(a)*3,r.Z[i]+Math.sin(a)*3,a,r.Y[i]+.5);return ECON.money});
  await L.sleep(1500);
  /* 1. out of the car */
  const A=await T.ev(()=>{GTA.api.exitCar();return{on:GTA.FOOT.on,d:Math.hypot(GTA.FOOT.x-GTA.PARK.x,GTA.FOOT.z-GTA.PARK.z)}});
  ok(A.on==1&&A.d>1.2&&A.d<4,'1 exit car: on foot, '+A.d.toFixed(1)+' m from the car');
  /* 2. walk: hold forward for 3 s of game time */
  const B=await T.ev(()=>{const {IN,C}=RACER;const x0=GTA.FOOT.x,z0=GTA.FOOT.z;for(let s=0;s<360;s++){IN.thr=1;worldStep(1/120)}IN.thr=0;
    return{d:Math.hypot(GTA.FOOT.x-x0,GTA.FOOT.z-z0),carSpeed:C.speed}});
  ok(B.d>6&&B.d<12,'2 walking 3 s: '+(B.d*2.237/3).toFixed(1)+' mph average ('+B.d.toFixed(1)+' m)');
  /* 3. pedestrians appear on the sidewalks (seeded, capped) */
  const P=await T.ev(()=>{for(let s=0;s<120*12;s++)worldStep(1/120);return{n:GTA.peds.length,bad:GTA.peds.filter(p=>!isFinite(p.x+p.y+p.z)).length}});
  ok(P.n>=3&&P.n<=14&&P.bad==0,'3 pedestrians: '+P.n+' around');
  /* 4. punch one: cash and a crime */
  const Q=await T.ev(()=>{const p=GTA.peds.find(q=>q.st==0);if(!p)return{none:1};p.spd=0;p.x=GTA.FOOT.x+Math.sin(GTA.FOOT.yaw);p.z=GTA.FOOT.z-Math.cos(GTA.FOOT.yaw);p.y=GTA.FOOT.y;
    const m=ECON.money,k=GTA.FOOT.kills;GTA.api.punch();return{dm:ECON.money-m,dk:GTA.FOOT.kills-k,st:p.st}});
  ok(!Q.none&&Q.dm>0&&Q.dk==1&&Q.st==2,'4 punch: +$'+Q.dm+', pedestrian down');
  /* 5. back in the car */
  const D=await T.ev(()=>{GTA.FOOT.x=GTA.PARK.x+1.8;GTA.FOOT.z=GTA.PARK.z;GTA.api.enterCar();return{on:GTA.FOOT.on,d:Math.hypot(C.x-GTA.PARK.x,C.z-GTA.PARK.z)}});
  ok(D.on==0&&D.d<.5,'5 enter your car: driving again, at the parked spot');
  /* 6. exit, then carjack a traffic car */
  const J=await T.ev(()=>{GTA.api.exitCar();const c=TR.cars.find(c=>c.alive&&c.kind!==1);if(!c)return{none:1};
    GTA.FOOT.x=c.x+2;GTA.FOOT.z=c.z;GTA.FOOT.y=c.y;GTA.PARK.x+=500;const alive0=TR.nAlive,jacks=GTA.FOOT.jacks;GTA.api.enterCar();
    return{on:GTA.FOOT.on,jacks:GTA.FOOT.jacks-jacks,gone:c.alive==0,dx:Math.hypot(C.x-c.x,C.z-c.z)}});
  ok(!J.none&&J.on==0&&J.jacks==1&&J.gone,'6 carjack: traffic car taken, now driving it');
  /* 7. drive off with the original physics */
  const V=await T.ev(()=>{const {IN,C}=RACER;for(let s=0;s<120*6;s++){IN.thr=1;IN.brk=0;worldStep(1/120)}IN.thr=0;return{mph:C.speed*2.237}});
  ok(V.mph>20,'7 driving after the jack: '+V.mph.toFixed(0)+' mph after 6 s');
  /* 8. screenshot on foot */
  await T.ev(()=>{C.vx=C.vz=0;C.speed=0;GTA.api.exitCar();for(let s=0;s<120;s++)worldStep(1/120);RACER.camStep(0,true);RACER.renderOnce(UI.cw,UI.ch)});
  await T.page.screenshot({path:L.SP+'/shots/gta_foot.png'});
  console.log('shot',L.SP+'/shots/gta_foot.png');
  ok(T.errs.length==0,'9 no page errors'+(T.errs.length?': '+T.errs.slice(0,3).join(' | '):''));
  await T.close();process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
