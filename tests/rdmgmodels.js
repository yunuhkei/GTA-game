// (batch 122) Three damage models. In the crash cam the car crushes deep; back on the road it shows a set model by the health bar: first crash LIGHT,
// second MEDIUM, third HEAVY (fourth wrecks). The same stage and side always give the same shape. Shots: in each crash and after each.
// usage: RFILE=... node tests/rdmgmodels.js [name]
const L=require('./rlib.js');const name=process.argv[2]||'dmgmodels';
(async()=>{
  const T=await L.launch({q:'go=1&scale=1&tier=1&env=day',w:900,h:506,mobile:false,traffic:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const shot=async(tag)=>{await T.ev(()=>{const {C,UI,CAM,R}=RACER;const a=C.yaw,sy=Math.sin(a),cy=Math.cos(a);
      CAM.x=C.x-sy*5.2+cy*4.0;CAM.z=C.z+cy*5.2+sy*4.0;CAM.y=C.y+1.6;CAM.tx=C.x;CAM.ty=C.y+.55;CAM.tz=C.z;CAM.fov=.5;R.alpha=1;RACER.renderOnce(UI.cw,UI.ch)});
    await L.sleep(150);const p=L.SP+'/shots/'+name+'_'+tag+'.png';await T.page.screenshot({path:p});return p};
  const place=()=>T.ev(()=>{const {C,ROADS,UI}=RACER;UI.paused=true;UI.showStats=false;UI.hud.style.display='none';window.camStep=function(){};
    const r=ROADS.find(q=>q.id=='ring'),i=Math.round(.3*r.n),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i]));RACER.carPlace(r.X[i]+Math.cos(a)*r.hw*.5,r.Z[i]+Math.sin(a)*r.hw*.5,a,r.Y[i]+.5);C.vx=C.vz=0});
  await place();await T.ev(()=>dmgReset());
  const shots=[];const res=[];
  for(let k=1;k<=3;k++){
    const a=await T.ev((k)=>{const {C}=RACER;const B=CARM.body;
      window.__disp=()=>{const f=new Int16Array(B.ab),p=DMG.pf16;let mx=0,sum=0;for(let v=0;v<B.nv;v++){const d=Math.hypot(f[v*8]-p[v*8],f[v*8+1]-p[v*8+1],f[v*8+2]-p[v*8+2])/8192;mx=Math.max(mx,d);sum+=d}return {mx:+mx.toFixed(3),mean:+(sum/B.nv*1000).toFixed(2)}};
      C.t+=10;CC.on=1;CC.crashT=C.t;impactAdd(0,40,0,0,C.x,C.z,0,1);dmgConsume();dmgDents(1);C.t+=.4;impactAdd(0,30,0,0,C.x,C.z,1,0);dmgConsume();dmgDents(1);
      return {inCC:__disp(),hp:+DMG.hp.toFixed(2)}},k);
    shots.push(await shot('crash'+k));
    const b=await T.ev(()=>{CC.on=0;dmgSoften();const m=__disp();const st=dmgStage();
      /* the same model again: identical */ const f1=new Int16Array(CARM.body.ab).slice();dmgStageModel();const f2=new Int16Array(CARM.body.ab);let same=1;for(let i=0;i<f1.length;i++)if(f1[i]!=f2[i]){same=0;break}
      return {after:m,st,hp:+dmgHp().toFixed(2),same,wrecked:DMG.wrecked}});
    shots.push(await shot('after'+k));res.push(Object.assign(a,b));console.log(k,JSON.stringify(Object.assign(a,b)));
  }
  ok(res.map(r=>r.st).join()=='1,2,3','crash 1, 2, 3 give the light, medium, heavy model (stages '+res.map(r=>r.st).join()+', health '+res.map(r=>r.hp).join(' / ')+')');
  ok(res.every(r=>r.inCC.mx>r.after.mx),'in the crash the car is crushed deeper than its model after (deepest '+res.map(r=>r.inCC.mx+' -> '+r.after.mx).join(', ')+' m)');
  ok(res[0].after.mean<res[1].after.mean&&res[1].after.mean<res[2].after.mean,'each model is more damaged than the last (mean '+res.map(r=>r.after.mean).join(' < ')+' mm)');
  ok(res.every(r=>r.same),'the same stage gives the same shape every time');
  ok(res.every(r=>!r.wrecked),'three crashes do not wreck the car');
  ok(T.errs.length==0,'no console errors '+T.errs.slice(0,3).join(' | '));
  require('child_process').execSync(`python3 -c "from PIL import Image\nps=${JSON.stringify(shots).replace(/"/g,"'")}\nims=[Image.open(p) for p in ps]\nw,h=ims[0].size\nS=Image.new('RGB',(w*2,h*3))\nfor i,im in enumerate(ims):S.paste(im,((i%2)*w,(i//2)*h))\nS.save('${L.SP}/shots/${name}_sheet.png')"`);
  console.log(L.SP+'/shots/'+name+'_sheet.png');await T.close();process.exit(bad?1:0)})();
