// (batch 132) JUDDER: the racers and the traffic move at 60 Hz, the world steps at 120 Hz. Drawn with the world's in-between (R.alpha) a car went forward,
// back, forward; drawn with trAlpha() it moves on smoothly. In a race, frame by frame (50 and 60 fps), the nearest racer's drawn position: how uneven its
// steps are (the mean change from one frame's step to the next, over the mean step).
const L=require('./rlib.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  const T=await L.launch({w:320,h:180,q:'go=1',traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  for(const fps of[50,45,60]){
    const r=await T.ev(fps=>{const ev=EV.list.find(e=>e.type=='race'&&!e.story&&!e.street);evStart(ev);const ms=1000/fps;
      for(let k=0;k<Math.round(4.2*fps);k++){RACER.IN.thr=1;RACER.frame(ms)}  /* through the countdown and away */
      const st={old:[],nw:[]};let car=null;
      for(let k=0;k<fps*3;k++){RACER.IN.thr=1;RACER.frame(ms);
        if(!car){car=EV.run.racers.map(c=>c).filter(c=>c.alive).sort((a,b)=>Math.hypot(a.x-RACER.C.x,a.z-RACER.C.z)-Math.hypot(b.x-RACER.C.x,b.z-RACER.C.z))[0]}
        const a0=RACER.R.alpha,a1=trAlpha();st.old.push([car.px+(car.x-car.px)*a0,car.pz+(car.z-car.pz)*a0]);st.nw.push([car.px+(car.x-car.px)*a1,car.pz+(car.z-car.pz)*a1])}
      const m=P=>{const d=[];for(let i=1;i<P.length;i++)d.push(Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));let j=0,s=0;for(let i=1;i<d.length;i++)j+=Math.abs(d[i]-d[i-1]);for(const v of d)s+=v;return {j:j/(d.length-1),mean:s/d.length}};
      const o=m(st.old),n=m(st.nw);evQuit();return {o:o.j/o.mean,n:n.j/n.mean,v:n.mean*fps}},fps);
    ok(r.n<0.12&&(fps==60||r.n<r.o*0.5),`${fps} fps, a racer at ${(r.v*2.237).toFixed(0)} mph: unevenness of its steps ${(r.o*100).toFixed(0)} % before, ${(r.n*100).toFixed(0)} % now`);
  }
  ok(!T.errs.length,'no page errors '+JSON.stringify(T.errs.slice(0,3)));
  await T.close();console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
})();
