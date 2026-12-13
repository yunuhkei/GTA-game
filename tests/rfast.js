// Temporary fast travel: pin on the map -> FAST TRAVEL puts the car in a lane at the pin, facing along it, stopped; it drives on from there; blocked during a race.
// usage: RFILE=<html> RACER_OUT=<dir> node tests/rfast.js
const L=require('./rlib.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  const T=await L.launch({q:'go=1&scale=.4&fixed=1',w:667,h:375,mobile:false,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const ev=T.ev;
  const pairs=[['ring',.3,'sfnu3',.45],['mp',.2,'btp',.5],['eh',.5,'bv',.3],['nh1',.4,'sh3',.4],['sh',.3,'mojp',.5],['cr',.3,'sfnv3',.5]];
  const res=await ev(pairs=>{const {C,ROADS,UI,IN}=RACER;const out=[];
    const placeOn=(id,f)=>{const r=ROADS.find(q=>q.id==id),i=Math.max(2,Math.min(r.n-4,Math.round(f*r.n))),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i]));RACER.carPlace(r.X[i],r.Z[i],a,r.Y[i]+.5);RACER.camStep(0,true)};
    for(const [a,fa,b,fb] of pairs){placeOn(a,fa);COP.w=2;COP.heat=1;GAME.wanted=true;const rb=ROADS.find(q=>q.id==b);if(!rb){out.push({b,miss:1});continue}const gi=Math.round(fb*rb.n);
      UI.paused=false;mapOpenNow();NAV.pend={x:rb.X[gi],z:rb.Z[gi]};hudDraw();const bt=MAPV.btns.find(q=>q.label=='FAST TRAVEL');const r={b,btn:!!bt};
      if(bt){mapDown('f',bt.x+4,bt.y+4);mapUp('f');r.closed=!UI.mapOpen;r.d=Math.hypot(C.x-rb.X[gi],C.z-rb.Z[gi]);r.v=Math.hypot(C.vx,C.vz);r.cops=COP.w;r.wanted=GAME.wanted;
        /* drive on for 4 s */const y0=C.y;IN.thr=1;IN.auto=false;for(let s=0;s<240;s++){IN.thr=1;RACER.worldStep(1/120)}IN.thr=0;r.drive=Math.hypot(C.x-rb.X[gi],C.z-rb.Z[gi]);r.sp=C.speed;r.fin=isFinite(C.x+C.y+C.z);r.onRoad=!!navSnap(C.x,C.z,15);r.dy=C.y-y0}
      UI.mapOpen=false;out.push(r)}
    /* during a race it says no */
    mapOpenNow();const rb=ROADS.find(q=>q.id=='ring');NAV.pend={x:rb.X[10],z:rb.Z[10]};const x0=C.x;hudDraw();const bt=MAPV.btns.find(q=>q.label=='FAST TRAVEL');EV.run={fake:1};mapDown('g',bt.x+4,bt.y+4);mapUp('g');const race={moved:Math.abs(C.x-x0)>1,msg:NAV.pendMsg,open:UI.mapOpen};EV.run=null;UI.mapOpen=false;
    return {list:out,race}},pairs);
  for(const r of res.list){ if(r.miss){console.log('skip '+r.b);continue}
    ok(r.btn&&r.closed&&r.d<14&&r.v==0&&!r.cops&&!r.wanted,'FAST TRAVEL to '+r.b+': lands '+r.d.toFixed(1)+' m from the pin, stopped, map closed, cops off');
    ok(r.fin&&r.sp>10&&r.onRoad,'  and drives away from there ('+(r.sp*2.237).toFixed(0)+' mph after 2 s full throttle, still on a road: '+r.onRoad+')')}
  ok(!res.race.moved&&res.race.open&&/race/i.test(res.race.msg),'during a race it does nothing and says "'+res.race.msg+'"');
  const errs=T.errs;console.log('errs',errs.length?errs:0);ok(!errs.length,'no page errors');
  await T.page.screenshot({path:(process.env.RACER_OUT||'.')+'/fast_after.png'});
  await T.close();console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
})();
