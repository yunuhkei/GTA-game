// (batch 131) ONLINE: two copies of the game connect through a local PeerServer (npm package 'peer'; PEER_MOD=<path to it> if it is not installed here),
// see each other's car, and race an event together (invite, join, a shared start, who won).
const L=require('./rlib.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  const pm=process.env.PEER_MOD||'peer',{ExpressPeerServer}=require(pm),http=require('http'),express=require(pm=='peer'?'express':require('path').join(pm,'..','express'));
  const app=express(),srv=http.createServer(app);app.use('/',ExpressPeerServer(srv,{path:'/'}));srv.listen(9000,'127.0.0.1');
  await L.sleep(500);
  const q='go=1&peerhost=127.0.0.1&peerport=9000';
  const A=await L.launch({q,w:667,h:375}),B=await L.launch({q,w:667,h:375});
  for(const T of[A,B])await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const lib=await A.ev(()=>typeof Peer);ok(lib=='function','1 the connection library is in the page ('+lib+')');
  await A.ev(()=>{NET.name='ALPHA';netHost()});
  await A.page.waitForFunction(()=>NET.peer&&NET.peer.open,null,{timeout:20000}).catch(async e=>{console.log('host status:',await A.ev(()=>NET.status),A.errs.slice(0,3));throw e});
  const code=await A.ev(()=>NET.code);
  await B.ev(c=>{NET.name='BRAVO';netJoin(c)},code);
  let con=false;try{await B.page.waitForFunction(()=>NET.on&&NET.them,null,{timeout:30000});await A.page.waitForFunction(()=>NET.on&&NET.them,null,{timeout:10000});con=true}catch(e){}
  const st=await B.ev(()=>NET.status);
  ok(con,'2 the guest joins with the code '+code+' ('+st+')');
  if(!con){await A.close();await B.close();srv.close&&srv.close();process.exit(1)}
  const nm=await Promise.all([A.ev(()=>NET.them.name),B.ev(()=>NET.them.name)]);
  ok(nm[0]=='BRAVO'&&nm[1]=='ALPHA','3 each sees the other\'s name ('+nm.join(' / ')+')');
  /* both on the ring road, A 25 m ahead of B; A drives on */
  const place=(T,f)=>T.ev(f=>{const {ROADS}=RACER;const r=ROADS.find(q=>q.id=='ring'),i=Math.max(1,Math.round(f*r.n)),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i]));RACER.carPlace(r.X[i]+Math.cos(a)*r.hw*.5,r.Z[i]+Math.sin(a)*r.hw*.5,a,r.Y[i]+.5);RACER.camStep(0,true)},f);
  await place(A,.3005);await place(B,.3);
  await L.sleep(2500);
  const s=await Promise.all([A.ev(()=>({x:RACER.C.x,z:RACER.C.z})),B.ev(()=>{const c=NET.car;return c&&{x:c.x,z:c.z,seen:c.seen,drawn:RACER.TR?RACER.TR.drawn:null,rtt:Math.round(NET.rtt)}})]);
  const d=s[1]?Math.hypot(s[0].x-s[1].x,s[0].z-s[1].z):1e9;
  ok(s[1]&&s[1].seen&&d<3,'4 the guest has the host\'s car where the host is ('+d.toFixed(2)+' m off, round trip '+(s[1]&&s[1].rtt)+' ms)');
  await B.page.screenshot({path:L.SP+'/shots/net_guest.png'});
  /* 4b the pose sent is the matrix the car is drawn with: upright it is the car's own yaw; in a tumble the friend's car rolls with it */
  const pz=await A.ev(()=>{const q=netMyPose();return {da:Math.abs(angd(q.a,RACER.C.yaw)),p:q.p,r:q.r}});
  ok(pz.da<0.02&&Math.abs(pz.p)<0.1&&Math.abs(pz.r)<0.1,'4b upright: the pose sent is the car\'s heading ('+pz.da.toFixed(3)+' rad off)');
  const mt=await A.ev(()=>{RACER.C.yaw=0.7;RACER.C.pitch=0.25;RACER.C.roll=-0.4;RACER.C.pyaw=0.7;RACER.C.ppitch=0.25;RACER.C.proll=-0.4;const o=carPose(new Float32Array(16),1,1,0,1),q=netMyPose();
    const rt=(p)=>{const cy=Math.cos(q.a),sy=Math.sin(q.a),cp=Math.cos(q.p),sp=Math.sin(q.p),cr=Math.cos(q.r),sr=Math.sin(q.r);const x=p[0]*cr-p[1]*sr,y=p[0]*sr+p[1]*cr,z=p[2];const y2=y*cp+z*sp,z2=z*cp-y*sp;return [cy*x+sy*z2,y2,sy*x-cy*z2]};
    let e=0;[[1,0,0],[0,1,0],[0,0,1]].forEach((u,k)=>{const w=rt(u);for(let j=0;j<3;j++)e=Math.max(e,Math.abs(w[j]-(k==2?-1:1)*o[k*4+j]))});RACER.C.pitch=RACER.C.roll=RACER.C.ppitch=RACER.C.proll=0;return e});
  ok(mt<1e-4,'4c the traffic renderer rebuilds the exact same orientation from the angles sent (max error '+mt.toExponential(1)+')');
  await A.ev(()=>{const C=RACER.C;C.shield=0;C.vx=Math.sin(C.yaw)*62;C.vz=-Math.cos(C.yaw)*62;C.speed=62;tumbleStart(2,0,6,6,'test')});
  await L.sleep(900);
  const tb=await Promise.all([A.ev(()=>({on:TUM.on,q:netMyPose()})),B.ev(()=>({r:NET.car.roll,p:NET.car.pitch,tum:NET.car.tum}))]);
  const tilt=Math.max(Math.abs(tb[1].r),Math.abs(tb[1].p)),tiltA=Math.max(Math.abs(tb[0].q.r),Math.abs(tb[0].q.p));
  console.log(JSON.stringify(tb));ok(tb[1].tum&&tilt>0.3,'4d the host rolls (tumbling, tilt '+tiltA.toFixed(2)+' rad): the guest sees the car tumble (tilt '+tilt.toFixed(2)+' rad)');
  await A.page.waitForFunction(()=>!TUM.on&&!CC.on,null,{timeout:20000}).catch(()=>{});
  const sc=await A.ev(()=>{CC.enabled=true;crashStart('test');const s=CC.scale;return s});
  ok(sc==1,'4e online the crash movie runs at full speed (no slow motion: scale '+sc+')');
  await A.page.waitForFunction(()=>!CC.on,null,{timeout:20000}).catch(()=>{});
  const kc=await A.ev(()=>{killCamStart({x:RACER.C.x+5,z:RACER.C.z,y:RACER.C.y,alive:true});return KC.t});
  ok(!(kc>0),'4f online no kill cam on a takedown');
  /* 4g bumping: the host parked; the guest drives into it at 20 m/s from 12 m behind */
  await place(A,.3005);await A.ev(()=>{const C=RACER.C;C.vx=C.vz=0;C.speed=0;C.shield=0});
  await L.sleep(1500);
  const hit=await B.ev(async()=>{const C=RACER.C,c=NET.car;C.shield=0;const a=Math.atan2(c.x-C.x,-(c.z-C.z));const d=Math.hypot(c.x-C.x,c.z-C.z);RACER.carPlace(c.x-Math.sin(a)*12,c.z+Math.cos(a)*12,a,c.y+.5);C.shield=0;
    C.vx=Math.sin(a)*20;C.vz=-Math.cos(a)*20;C.speed=20;let minD=99,hitT=null;for(let k=0;k<120;k++){RACER.worldStep(1/120);const dd=Math.hypot(c.x-C.x,c.z-C.z);minD=Math.min(minD,dd);if(NET.hitT!=null&&hitT==null)hitT=k}
    return {minD,hitT,v:Math.hypot(C.vx,C.vz),d0:d}});
  ok(hit.hitT!=null&&hit.minD>2.5&&hit.v<14,'4g the guest drives into the parked host at 45 mph: it hits ('+(hit.hitT!=null)+'), does not pass through (closest '+hit.minD.toFixed(1)+' m between centres), slows to '+(hit.v*2.237).toFixed(0)+' mph');
  /* 5 a race together: the host starts, the guest joins, both start within a moment of each other */
  const id=await A.ev(()=>{const ev=EV.list.find(e=>e.type=='race'&&!e.story&&!e.street);netEvStart(ev);return ev.id});
  await B.page.waitForFunction(()=>EV.card&&EV.card.title=='RACE INVITE',null,{timeout:10000}).catch(()=>{});
  const inv=await B.ev(()=>EV.card&&EV.card.title+' / '+EV.card.sub);
  ok(/RACE INVITE/.test(inv||''),'5 the guest gets the invite ('+inv+')');
  await B.ev(()=>EV.card.btns[0].act());
  await Promise.all([A.page.waitForFunction(()=>EV.run,null,{timeout:10000}),B.page.waitForFunction(()=>EV.run,null,{timeout:10000})]).catch(()=>{});
  const t0=await Promise.all([A.ev(()=>EV.run&&[EV.run.ev.id,Date.now()-0]),B.ev(()=>EV.run&&[EV.run.ev.id,Date.now()-0])]);
  ok(t0[0]&&t0[1]&&t0[0][0]==id&&t0[1][0]==id,'  both are in '+id);
  /* 6 the finish: the host is 2.4 s faster */
  await A.ev(()=>{EV.run.t=100;evFinish(true)});await B.ev(()=>{EV.run.t=102.4;evFinish(true)});
  await L.sleep(1500);
  const res=await Promise.all([A.ev(()=>NET.lastRes),B.ev(()=>NET.lastRes)]);
  ok(res[0]=='YOU BEAT BRAVO  BY 2.4 S'&&res[1]=='ALPHA WON  BY 2.4 S','6 who won: "'+res[0]+'" / "'+res[1]+'"');
  /* 7 leaving */
  await B.ev(()=>netLeave());await L.sleep(1500);
  const gone=await A.ev(()=>({on:NET.on,car:!!NET.car,st:NET.status}));
  ok(!gone.on&&!gone.car,'7 when the guest leaves the host is told ('+gone.st+')');
  ok(!A.errs.length&&!B.errs.length,'no page errors '+JSON.stringify(A.errs.concat(B.errs).slice(0,4)));
  await A.close();await B.close();try{srv.close()}catch(e){}
  console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
})();
