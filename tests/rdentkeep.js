// (batch 117) A crash leaves its shape for good: a big crash in the crash cam, then back on the road (dmgSoften) -> the dents stay as deep as the crash made them,
// and driving on without hitting anything does not change them. Shots of the car before / after. usage: RFILE=... node tests/rdentkeep.js [name]
const L=require('./rlib.js');const name=process.argv[2]||'dentkeep';
(async()=>{
  const T=await L.launch({q:'go=1&scale=1&tier=1&env=day',w:900,h:506,mobile:false,traffic:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const shot=async(tag)=>{await T.ev(()=>{const {C,ROADS,UI,CAM,R}=RACER;const a=C.yaw,sy=Math.sin(a),cy=Math.cos(a);
      CAM.x=C.x+sy*5.8+cy*4.2;CAM.z=C.z-cy*5.8+sy*4.2;CAM.y=C.y+1.4;CAM.tx=C.x;CAM.ty=C.y+.55;CAM.tz=C.z;CAM.fov=.5;R.alpha=1;RACER.renderOnce(UI.cw,UI.ch)});
    await L.sleep(150);const p=L.SP+'/shots/'+name+'_'+tag+'.png';await T.page.screenshot({path:p});return p};
  const place=()=>T.ev(()=>{const {C,ROADS,UI}=RACER;UI.paused=true;UI.showStats=false;UI.hud.style.display='none';window.camStep=function(){};
    const r=ROADS.find(q=>q.id=='ring'),i=Math.round(.3*r.n),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i]));RACER.carPlace(r.X[i]+Math.cos(a)*r.hw*.5,r.Z[i]+Math.sin(a)*r.hw*.5,a,r.Y[i]+.5);C.vx=C.vz=0});
  await place();await T.ev(()=>dmgReset());const p0=await shot('clean');
  const D=await T.ev(()=>{const {C}=RACER;const B=CARM.body;
    const disp=()=>{const f=new Int16Array(B.ab),p=DMG.pf16;let mx=0,sum=0;for(let v=0;v<B.nv;v++){const d=Math.hypot(f[v*8]-p[v*8],f[v*8+1]-p[v*8+1],f[v*8+2]-p[v*8+2])/8192;mx=Math.max(mx,d);sum+=d}return {mx:+mx.toFixed(3),mean:+(sum/B.nv*1000).toFixed(2)}};
    /* the crash: the crash cam is on, a wall at 70 mph nose first, then the left side */
    CC.on=1;impactAdd(0,31,0,0,C.x,C.z,0,1);dmgConsume();dmgDents(1);C.t+=.5;impactAdd(0,18,0,0,C.x,C.z,1,0);dmgConsume();dmgDents(1);const inCC=disp();
    CC.on=0;dmgSoften();const after=disp();
    /* driving on for 10 s without a hit */
    UI.paused=false;C.vx=Math.sin(C.yaw)*20;C.vz=-Math.cos(C.yaw)*20;for(let k=0;k<1200;k++){RACER.worldStep(1/120)}UI.paused=true;const later=disp();
    /* a small hit on the road dents more, but never springs the old dent back */
    impactAdd(0,14,0,0,C.x,C.z,0,-1);dmgConsume();dmgDents(1);const more=disp();
    return {inCC,after,later,more,parts:PP.map(p=>p&&p.d?{off:p.off,a:+p.a.toFixed(2)}:null)}});
  console.log(JSON.stringify(D));
  await place();const p1=await shot('after');
  ok(D.after.mx>=D.inCC.mx*0.6&&D.after.mx>0.12,'(batch 122) back on the road the car shows its damage model, not a clean car (deepest dent '+D.inCC.mx+' m in the crash, '+D.after.mx+' m back on the road)');
  ok(Math.abs(D.later.mean-D.after.mean)<0.05&&D.later.mx==D.after.mx,'driving on without a hit changes nothing (mean '+D.after.mean+' -> '+D.later.mean+' mm)');
  ok(D.more.mean>=D.later.mean,'a later hit adds to it ('+D.later.mean+' -> '+D.more.mean+' mm)');
  ok(T.errs.length==0,'no console errors '+T.errs.slice(0,3).join(' | '));
  require('child_process').execSync(`python3 -c "from PIL import Image\nims=[Image.open(p) for p in ['${p0}','${p1}']]\nw,h=ims[0].size\nS=Image.new('RGB',(w*2,h))\nfor i,im in enumerate(ims):S.paste(im,(i*w,0))\nS.save('${L.SP}/shots/${name}_sheet.png')"`);
  console.log(L.SP+'/shots/'+name+'_sheet.png');await T.close();process.exit(bad?1:0)})();
