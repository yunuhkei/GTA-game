// RESTART in the pause console: only during an event or a story mission (not free roam, not a street race); it puts you back on the start line with a fresh countdown,
// the same racers, full health; a story mission stays the story's current job.
// usage: RFILE=<html> RACER_OUT=<dir> node tests/rrestart.js
const L=require('./rlib.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  const T=await L.launch({q:'go=1&scale=.4&fixed=1',w:844,h:390,mobile:false,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const res=await T.ev(()=>{const {C,UI,IN}=RACER;const out={};
    const keys=()=>{UI.paused=false;pauseOpen();DASH.pT0=performance.now()-2000;PAUSE.btns=pauseLayout(UI.w,UI.h,UI.btnU||40).b;return PAUSE.btns.filter(b=>b.key).map(b=>b.id)};
    const tap=id=>{const b=PAUSE.btns.find(q=>q.id==id);if(!b)return false;pauseTap(b.x+b.w/2,b.y+b.h/2);return true};
    out.free=keys();pauseClose();
    const byType={};for(const e of EV.list){if(!byType[e.type])byType[e.type]=e}
    out.types=[];
    for(const ty of Object.keys(byType)){const ev=byType[ty];const r={ty,id:ev.id};evStart(ev);if(!EV.run){r.nostart=1;out.types.push(r);continue}
      const x0=C.x,z0=C.z,nR=EV.run.racers.length;
      /* drive for 8 s, take some damage */
      for(let s=0;s<960;s++){IN.thr=1;RACER.worldStep(1/120)}IN.thr=0;DMG&&(DMG.hp!=null)&&(DMG.hp=.3);
      r.moved=Math.hypot(C.x-x0,C.z-z0);r.t=EV.run?EV.run.t:null;
      r.keys=keys();r.tapped=tap('restart');r.paused=UI.paused;
      r.run=!!EV.run;r.same=EV.run&&EV.run.ev===ev;r.t2=EV.run?EV.run.t:null;r.back=Math.hypot(C.x-x0,C.z-z0);r.v=Math.hypot(C.vx,C.vz);r.nR=nR;r.nR2=EV.run?EV.run.racers.length:-1;r.hp=DMG.hp;
      for(let s=0;s<120;s++)RACER.worldStep(1/120);r.fin=isFinite(C.x+C.y+C.z);
      evQuit();out.types.push(r)}
    /* a story mission: the story's current job stays the same event after a restart */
    const sev=Object.assign({},byType.race||EV.list[0],{story:1});STORY.curEv=sev;evStart(sev);for(let q=0;q<600;q++)RACER.worldStep(1/120);keys();tap('restart');out.story={cur:STORY.curEv===sev,run:EV.run&&EV.run.ev===sev,t:EV.run&&EV.run.t};EV.run.ev.story=0;evQuit();STORY.curEv=null;
    /* a street race: no restart */
    EV.run={ev:{street:1,type:'race'},racers:[],copsWas:COP.on};out.street=pauseLayout(UI.w,UI.h,30).b.filter(b=>b.key).map(b=>b.id);EV.run=null;
    return out});
  ok(!res.free.includes('restart'),'free roam: no RESTART key ('+res.free.join(', ')+')');
  for(const r of res.types){ if(r.nostart){ok(false,r.ty+' '+r.id+' did not start');continue}
    ok(r.keys.includes('restart')&&r.tapped&&!r.paused,r.ty+' ('+r.id+'): RESTART is in the pause console ('+r.keys.join(', ')+') and tapping it closes the console');
    ok(r.run&&r.same&&r.t2<=-2.9&&r.back<6&&r.v<0.5&&r.nR2==r.nR&&r.hp>0.99&&r.fin,'  back on the start line ('+r.back.toFixed(1)+' m from it after driving '+r.moved.toFixed(0)+' m), countdown again (t '+r.t2.toFixed(1)+'), '+r.nR2+'/'+r.nR+' racers, health '+Math.round(r.hp*100)+'%')}
  ok(res.story.cur&&res.story.run&&res.story.t<=-2.9,'story mission: after RESTART it is still the story\'s current job');
  ok(!res.street.includes('restart'),'street race: no RESTART key ('+res.street.join(', ')+')');
  console.log('errs',T.errs.length?T.errs:0);ok(!T.errs.length,'no page errors');
  await T.close();console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
})();
