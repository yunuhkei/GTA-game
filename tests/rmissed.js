// (batch 118) A race says where to go: skip a checkpoint -> MISSED CHECKPOINT, the guide turns orange and runs back to the gate, driving through it clears it and counts;
// drive against the route -> WRONG WAY. Phone-size shots of both. usage: RFILE=... node tests/rmissed.js [eventId]
const L=require('./rlib.js');const id=process.argv[2]||'x_coast';
(async()=>{
  const T=await L.launch({q:'go=1&scale=1&fixed=1&env=day',w:844,h:390,mobile:true,traffic:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const shot=async n=>{await T.ev(()=>{const {UI}=RACER;UI.paused=false;RACER.camStep(0,true);for(let f=0;f<20;f++)RACER.frame(1000/60);UI.paused=true});const p=L.SP+'/shots/'+n+'.png';await T.page.screenshot({path:p});return p};
  const A=await T.ev((id)=>{const {C,UI,IN}=RACER;UI.paused=true;IN.thr=IN.brk=0;const ev=EV.list.find(e=>e.id==id);EV.card=null;evStart(ev);const r=EV.run,Rt=ev.R,p=Rt.pts;
    for(let s=0;s<120*4&&r.t<0.2;s++)RACER.worldStep(1/120);
    const at=S=>{let k=0;while(k<Rt.n-2&&Rt.S[k+1]<S)k++;return k};
    const put=(S,v,rev)=>{const k=at(S),yaw=Math.atan2(p[k*3+3]-p[k*3],-(p[k*3+5]-p[k*3+2]))+(rev?Math.PI:0);RACER.carPlace(p[k*3],p[k*3+2],yaw,p[k*3+1]+.5);C.vx=Math.sin(yaw)*v;C.vz=-Math.cos(yaw)*v;r.gx=C.x;r.gz=C.z};
    const g=ev.cps[0];window.__g=g;window.__put=put;
    /* jump 90 m past the first gate along the route, without going through it */
    put(g.S+90,20);for(let s=0;s<60;s++){IN.thr=.3;RACER.worldStep(1/120)}
    return {cp:r.cp,miss:!!r.miss,ps:Math.round(r.ps),gS:Math.round(g.S)}},id);
  console.log(JSON.stringify(A));
  ok(A.cp==0&&A.miss,'1 past the first gate without going through it: still checkpoint 1, MISSED CHECKPOINT is up ('+JSON.stringify(A)+')');
  const p1=await shot('missed');
  const B=await T.ev(()=>{const {C,IN}=RACER;const r=EV.run,g=window.__g;
    /* go back before it and drive through it */
    window.__put(g.S-40,18);let cleared=-1;for(let s=0;s<120*4;s++){IN.thr=.5;RACER.worldStep(1/120);if(cleared<0&&r.cp>0)cleared=s/120}
    return {cp:r.cp,miss:!!r.miss,cleared}});
  console.log(JSON.stringify(B));
  ok(B.cp==1&&!B.miss&&B.cleared>=0,'2 driving through it counts it and clears the message ('+JSON.stringify(B)+')');
  const W=await T.ev(()=>{const {C,IN}=RACER;const r=EV.run,g=EV.run.ev.cps[r.cp];
    window.__put(g.S-150,12,true);let ww=0;for(let s=0;s<120*2;s++){IN.thr=.4;RACER.worldStep(1/120);if(r.wwT>1)ww=1}IN.thr=0;return {ww,wwT:+(r.wwT||0).toFixed(2),miss:!!r.miss}});
  ok(W.ww&&!W.miss,'3 driving against the route says WRONG WAY ('+JSON.stringify(W)+')');
  const p2=await shot('wrongway');
  ok(T.errs.length==0,'no console errors '+T.errs.slice(0,3).join(' | '));
  require('child_process').execSync(`python3 -c "from PIL import Image\nims=[Image.open(p) for p in ['${p1}','${p2}']]\nw,h=ims[0].size\nS=Image.new('RGB',(w,h*2))\nfor i,im in enumerate(ims):S.paste(im,(0,i*h))\nS.save('${L.SP}/shots/missed_sheet.png')"`);
  console.log(L.SP+'/shots/missed_sheet.png');await T.close();process.exit(bad?1:0)})();
