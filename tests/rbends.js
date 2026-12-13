// Batch 115 racing bends: drives a bot round every bend (in along the first street, round the bend, out along the second) with REAL collisions, at the speed its radius allows
// (sqrt(7 R), the same grip a real car has), and checks it gets round (the straight lead-in and run-out are only guides, they are not judged): no hits, no flights or jolts where it meets the streets, on the road all the way.
// usage: RFILE=... node tests/rbends.js
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({file:process.env.RFILE||L.DEFAULT_FILE,q:'go=1&scale=.4&fixed=1',w:300,h:200,mobile:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const R=await T.ev(()=>{
    const {C,IN,UI,ROADS,carStep,carPlace}=RACER;UI.paused=true;IN.assist=false;IN.auto=false;TR.max=0;TR.cars.forEach(c=>c.alive=0);TR.nAlive=0;COP.spawnT=1e9;
    const angd=(a,b)=>{let d=a-b;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};
    const B=ROADS.filter(r=>r.def.bend),out=[];
    for(const r of B){
      /* the path: 60 m straight in along the first street, the bend, 60 m out along the second */
      const n=r.n,P=[],ta=[r.X[1]-r.X[0],r.Z[1]-r.Z[0]],tb=[r.X[n-1]-r.X[n-2],r.Z[n-1]-r.Z[n-2]],la=Math.hypot(...ta),lb=Math.hypot(...tb);
      for(let s=60;s>0;s-=2)P.push([r.X[0]-ta[0]/la*s,r.Z[0]-ta[1]/la*s,0]);for(let i=0;i<n;i++)P.push([r.X[i],r.Z[i],1]);for(let s=2;s<=60;s+=2)P.push([r.X[n-1]+tb[0]/lb*s,r.Z[n-1]+tb[1]/lb*s,0]);
      /* its tightest radius */
      let Rmin=1e9;for(let i=2;i<n-2;i++){const a1=Math.atan2(r.Z[i]-r.Z[i-2],r.X[i]-r.X[i-2]),a2=Math.atan2(r.Z[i+2]-r.Z[i],r.X[i+2]-r.X[i]),l=(r.S[i+2]-r.S[i-2])/2,da=Math.abs(angd(a2,a1));if(da>1e-4)Rmin=Math.min(Rmin,l/da)}
      const v=Math.min(42,Math.sqrt(7*Rmin)),a0=Math.atan2(P[1][0]-P[0][0],-(P[1][1]-P[0][1]));
      carPlace(P[0][0],P[0][1],a0,groundAt(P[0][0],P[0][1],r.Y[0]+5)+.4);C.vx=Math.sin(a0)*v;C.vz=-Math.cos(a0)*v;C.steer=0;C.wyaw=0;C.nos=0;IN.nitro=0;IN.hand=0;IN.brk=0;C.shield=0;
      let joltAt=null,hitAt=null,offAt=null,idx=0,t=0,hits=0,air=0,off=0,jolt=0,vmin=99,pvy=C.vy||0,done=false,inB=0;
      while(t<20){
        let bi=idx,bd=1e18;for(let k=0;k<12&&idx+k<P.length;k++){const d=(P[idx+k][0]-C.x)**2+(P[idx+k][1]-C.z)**2;if(d<bd){bd=d;bi=idx+k}}idx=bi;
        if(idx>=P.length-20){done=true;break}
        const look=Math.max(6,C.speed*.6),ti=Math.min(P.length-1,idx+Math.round(look/2)),want=Math.atan2(P[ti][0]-C.x,-(P[ti][1]-C.z));
        C.steer=Math.max(-1,Math.min(1,angd(want,C.yaw)*2.2));IN.thr=C.speed<v?1:0;IN.brk=C.speed>v+3?1:0;
        carStep(1/120);t+=1/120;
        const onB=P[idx][2];if(onB){inB=1;vmin=Math.min(vmin,C.speed);if(!C.onRoad){off+=1/120;if(!offAt)offAt=[Math.round(C.x),Math.round(C.z),+(C.y-groundAt(C.x,C.z,C.y+3)).toFixed(2)]}}
        if(!C.grounded&&C.air>0.12&&P[idx][2])air++;
        const dvy=Math.abs((C.vy||0)-pvy);if(C.grounded&&P[idx][2]&&dvy>jolt){jolt=dvy;joltAt=[Math.round(C.x),Math.round(C.z),P[idx][2]]}pvy=C.vy||0;
        if(C.hit>4&&P[idx][2]){hits++;if(!hitAt)hitAt=[Math.round(C.x),Math.round(C.z),P[idx][2],idx<P.length/2?0:1,Math.round(C.hit),IMP.last&&IMP.last.src,IMP.last&&IMP.last.kind];C.hit=0}
      }
      out.push({id:r.id,R:Math.round(Rmin),v:Math.round(v*2.237),vmin:Math.round(vmin*2.237),done,hits,air,off:+off.toFixed(2),jolt:+jolt.toFixed(1),x:Math.round(r.X[n>>1]),z:Math.round(r.Z[n>>1]),hitAt,offAt,joltAt})}
    return out});
  const fail=R.filter(q=>!q.done||q.hits||q.air||q.off>0.3||q.jolt>3);
  console.log('     '+R.length+' bends; radius '+Math.min(...R.map(q=>q.R))+'-'+Math.max(...R.map(q=>q.R))+' m, taken at '+Math.min(...R.map(q=>q.v))+'-'+Math.max(...R.map(q=>q.v))+' mph');
  for(const q of fail.slice(0,12))console.log('     '+JSON.stringify(q));
  ok(R.length>=60,'there are racing bends in the towns: '+R.length);
  ok(fail.length<=Math.ceil(R.length*0.05),'driven round at speed: '+(R.length-fail.length)+' of '+R.length+' clean (no hit on the bend, no flight, no jolt, on the road)');
  ok(R.filter(q=>q.done&&!q.hits).every(q=>q.vmin>=q.v*0.75),'they hold their speed round the bend (the slowest '+Math.min(...R.map(q=>q.vmin/q.v)).toFixed(2)+' of the aim)');
  ok(T.errs.length==0,'no page errors '+T.errs.slice(0,3).join(' | '));
  await T.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
