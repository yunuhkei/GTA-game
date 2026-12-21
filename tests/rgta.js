// On-foot layer (src/97_char.js, src/98_foot.js): out of the car, walk/jog/sprint/crouch/jump, people, punch, carjack, back in, drive.
// usage: node tests/rgta.js   (RFILE=<file> to test another build, RACER_OUT=<dir> for the screenshots)
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({q:'go=1&scale=.6&fixed=1',w:844,h:390,mobile:true,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs&&window.GTA,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  await T.ev(()=>{const {UI}=RACER;UI.paused=false;try{STORY.camOn=false;STORY.open=false}catch(e){}
    const r=ROADS.find(q=>q.id=='sfnu3'),i=Math.round(r.n*.5),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i]));
    RACER.carPlace(r.X[i]+Math.cos(a)*3,r.Z[i]+Math.sin(a)*3,a,r.Y[i]+.5);C.vx=C.vz=0});
  await L.sleep(1200);
  const A=await T.ev(()=>{GTA.api.exitCar();return{on:GTA.FOOT.on,d:Math.hypot(GTA.FOOT.x-GTA.PARK.x,GTA.FOOT.z-GTA.PARK.z)}});
  ok(A.on==1&&A.d>1&&A.d<4,'1 exit car: on foot, '+A.d.toFixed(1)+' m from the car');
  /* movement with the touch stick: a light push walks, a full push jogs, the sprint button sprints */
  const gaits=await T.ev(()=>{const out={};const run=(name,mag,sprint)=>{
      UI.stickT={x0:100,y0:300,x:100,y:300-mag*Math.max(60,UI.w*.09),lx:0,ly:0};GTA.touchSprint&&0;
      for(let s=0;s<240;s++){worldStep(1/120)}out[name]=GTA.FOOT.sp*2.237};
    run('walk',.3);run('jog',1);UI.stickT=null;for(let s=0;s<120;s++)worldStep(1/120);out.stop=GTA.FOOT.sp*2.237;return out});
  ok(gaits.walk>1.5&&gaits.walk<3.6,'2 walking: '+gaits.walk.toFixed(1)+' mph');
  ok(gaits.jog>7&&gaits.jog<10,'2 jogging: '+gaits.jog.toFixed(1)+' mph');
  ok(gaits.stop<.3,'2 stops quickly when you let go: '+gaits.stop.toFixed(2)+' mph');
  /* accelerates quickly: full speed within 0.5 s */
  const acc=await T.ev(()=>{UI.stickT={x0:100,y0:300,x:100,y:230,lx:0,ly:0};let t=0;for(;t<240&&GTA.FOOT.sp<3.3;t++)worldStep(1/120);UI.stickT=null;for(let s=0;s<120;s++)worldStep(1/120);return t/120});
  ok(acc<.5,'2 reaches jog speed in '+acc.toFixed(2)+' s');
  /* jump and crouch */
  const J=await T.ev(()=>{const y0=GTA.FOOT.y;let top=0;GTA.api.KEYS;document.dispatchEvent(new Event('x'));window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true}));
    for(let s=0;s<120;s++){worldStep(1/120);top=Math.max(top,GTA.FOOT.y-y0)}return{top,gr:GTA.FOOT.gr}});
  ok(J.top>.6&&J.top<1.2&&J.gr==1,'3 jump: '+J.top.toFixed(2)+' m high, landed');
  const Cr=await T.ev(()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC',bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC',bubbles:true}));for(let s=0;s<60;s++)worldStep(1/120);return GTA.FOOT.crouch});
  ok(Cr>.8,'3 crouch: '+Cr.toFixed(2));
  await T.ev(()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC',bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC',bubbles:true}));for(let s=0;s<60;s++)worldStep(1/120)});
  /* people */
  const P=await T.ev(()=>{for(let s=0;s<120*14;s++)worldStep(1/120);return{n:GTA.peds.length,bad:GTA.peds.filter(p=>!isFinite(p.x+p.y+p.z)).length}});
  ok(P.n>=3&&P.n<=18&&P.bad==0,'4 pedestrians: '+P.n);
  /* they react: a punch makes the people around run */
  const Q=await T.ev(()=>{const p=GTA.peds.find(q=>q.st=='walk'||q.st=='idle');if(!p)return{none:1};
    p.x=GTA.FOOT.x+Math.sin(GTA.FOOT.yaw)*1.2;p.z=GTA.FOOT.z-Math.cos(GTA.FOOT.yaw)*1.2;p.y=GTA.FOOT.y;p.r=null;p.sp=0;p.st='idle';
    const other=GTA.peds.find(q=>q!==p&&q.st=='walk'&&Math.hypot(q.x-GTA.FOOT.x,q.z-GTA.FOOT.z)<14);
    const m=ECON.money;GTA.api.attack();return{hp:p.hp,st:p.st,dm:ECON.money-m,fleeing:GTA.peds.filter(q=>q.st=='flee').length}});
  ok(!Q.none&&Q.hp<3&&Q.st=='flee','5 punch: it hurts and the person runs (hp '+Q.hp+')');
  /* kill: lies down, cash */
  const K=await T.ev(()=>{const p=GTA.peds.find(q=>q.st=='flee'||q.st=='walk');p.hp=1;const m=ECON.money;GTA.api.hurt(p,1,2,0);for(let s=0;s<120;s++)worldStep(1/120);return{st:p.st,lie:p.lie,dm:ECON.money-m}});
  ok(K.st=='dead'&&K.lie>1.4&&K.dm>0,'5 down: lies on the ground, +$'+K.dm);
  /* back in the car */
  const D=await T.ev(()=>{GTA.FOOT.x=GTA.PARK.x+1.8;GTA.FOOT.z=GTA.PARK.z;GTA.api.interact();return{on:GTA.FOOT.on,d:Math.hypot(C.x-GTA.PARK.x,C.z-GTA.PARK.z)}});
  ok(D.on==0&&D.d<.5,'6 enter your car');
  /* carjack: takes under a second, the driver runs away */
  const J2=await T.ev(()=>{GTA.api.exitCar();const c=TR.cars.find(c=>c.alive&&c.kind!==1);if(!c)return{none:1};
    GTA.FOOT.x=c.x+1.5;GTA.FOOT.z=c.z;GTA.FOOT.y=c.y;GTA.PARK.x+=500;const n0=GTA.peds.length;GTA.api.interact();
    for(let s=0;s<120;s++){const cc=GTA.FOOT.jack&&GTA.FOOT.jack.car;if(cc){cc.x=c.x;cc.z=c.z}worldStep(1/120)}
    return{on:GTA.FOOT.on,jacks:GTA.FOOT.jacks,gone:c.alive==0,driver:GTA.peds.length>n0,dbg:[GTA.FOOT.jack,n0,GTA.peds.length]}});
  console.log('jack dbg',JSON.stringify(J2));
  ok(!J2.none&&J2.on==0&&J2.jacks==1&&J2.driver,'7 carjack: car taken, driver thrown out');
  const V=await T.ev(()=>{const {IN,C}=RACER;for(let s=0;s<120*5;s++){IN.thr=1;IN.brk=0;worldStep(1/120)}IN.thr=0;return{mph:C.speed*2.237}});
  ok(V.mph>20,'8 driving afterwards: '+V.mph.toFixed(0)+' mph');
  /* screenshots: close up of the people, and a chase camera view */
  await T.ev(()=>{C.vx=C.vz=0;C.speed=0;GTA.api.exitCar();UI.stickT=null;for(let s=0;s<240;s++)worldStep(1/120);RACER.camStep(0,true);RACER.renderOnce(UI.cw,UI.ch)});
  await T.page.screenshot({path:L.SP+'/shots/gta_foot.png'});
  await T.ev(()=>{const f=GTA.FOOT;UI.stickT={x0:100,y0:300,x:100,y:230,lx:0,ly:0};for(let s=0;s<200;s++)worldStep(1/120);f.cyaw+=.5;RACER.camStep(0,true);RACER.renderOnce(UI.cw,UI.ch)});
  await T.page.screenshot({path:L.SP+'/shots/gta_jog.png'});
  /* a few people close up, and the help screen */
  await T.ev(()=>{UI.stickT=null;const f=GTA.FOOT;GTA.peds.length=0;const mk=(dx,dz,pose)=>{const p=GTA.peds.length<0?0:null;};
    for(let k=0;k<5;k++){const L2=HUM.look(()=>Math.random());const a=f.cyaw+(k-2)*.28;const d=4+k%2*1.5;
      const p={x:f.x+Math.sin(a)*d,z:f.z-Math.cos(a)*d,y:f.y,yaw:a+3.14+(k-2)*.3,L:L2,st:'idle',ph:k,sp:0,hp:3,vx:0,vz:0,vy:0,t:k*2,idleT:99,fleeT:0,lie:0,pose:HUM.newPose(),r:null,f:0,dir:1,side:1,off:1,spd:1.3,flail:[0,0,0,0]};GTA.peds.push(p)}
    for(let s=0;s<10;s++)worldStep(1/120);for(const p of GTA.peds)p.idleT=99;RACER.camStep(0,true);RACER.renderOnce(UI.cw,UI.ch)});
  await T.page.screenshot({path:L.SP+'/shots/gta_people.png'});
  await T.ev(()=>{gtaHelpOpen()});await T.page.screenshot({path:L.SP+'/shots/gta_help.png'});await T.ev(()=>{document.getElementById('gtah').style.display='none'});
  console.log('shots in',L.SP+'/shots');
  const M=await T.ev(()=>({mx:HUM.MAXP,nv:HUM.NV,ni:HUM.NI,v:new Set(Array.from({length:40},()=>{const l=HUM.look(()=>Math.random());return JSON.stringify(l.st)+l.pal.map(c=>c.join()).join()})).size}));
  ok(M.nv>1000&&M.nv*M.mx<65536&&M.v>20,'10 person mesh: '+M.nv+' vertices, '+M.v+' of 40 random people look different');
  ok(T.errs.length==0,'9 no page errors'+(T.errs.length?': '+T.errs.slice(0,3).join(' | '):''));
  await T.close();process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
