// STYLE page (batch 106): paint, rims and tyres bought per car in a garage; try-on, buy, use, revert, save; the car page only switches owned paints.
// usage: RFILE=<html> RACER_OUT=<dir> node tests/rstyle.js
const L=require('./rlib.js');let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  const T=await L.launch({q:'go=1&scale=.4&fixed=1&env=day',w:844,h:390,mobile:true,traffic:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const r=await T.ev(()=>{const {C,UI}=RACER,o={};UI.paused=true;STY.own={};STY.sel={};stySave();
    const s=SAFE.pads.find(q=>q.id=='home');RACER.carPlace(s.pad.x,s.pad.z,s.yaw,s.y+.4);SAFE.at=s;C.speed=0;garageEnter();if(DASH.fadeFn)DASH.fadeFn();DASH.fadeFn=null;DASH.fadeDir=0;DASH.fade=0;
    const Lm=menuLayout(UI.w,UI.h,UI.btnU);o.hasKey=Lm.b.some(b=>b.id=='style');
    const tapId=id=>{const b=MENU.btns.find(q=>q.id==id);if(!b)return false;menuTap(b.x+b.w/2,b.y+b.h/2);return true};
    const draw=()=>{let e='';try{menuDraw(UI.ctx,UI.w,UI.h,UI.btnU)}catch(x){e=x.message}return e};
    const cars=[CAR_ROSTER.findIndex(d=>d.id=='cc_h_warden'),CAR_ROSTER.findIndex(d=>d.id=='j1')];o.cars=[];
    for(const ci of cars){const d=CAR_ROSTER[ci],id=d.id,q={id,cc:!!d.cc};CAROWN.owned[id]=true;MENU.i=ci;CARM.idx=-1;menuPreview(ci);MENU.tab=2;STY.tab=0;q.err=draw();
      const p0=Array.from(CARM.paint),w0=CARM.wheels[0].n;
      /* try on a paint, then walk away: it comes off */
      ECON.money=1e5;tapId('p_13');q.tryOn=Array.from(CARM.paint).join()!=p0.join();q.noCharge=ECON.money==1e5;tapId('tab1');q.reverted=Array.from(CARM.paint).join()==p0.join();
      /* no money: refused */
      STY.tab=0;draw();tapId('p_13');ECON.money=100;tapId('buy');q.poor=!styOwned(id,'p',13)&&ECON.money==100;
      /* money: bought, worn, saved */
      ECON.money=1e5;tapId('buy');q.paid=1e5-ECON.money;q.paint=CAROWN.color[id]==13&&styOwned(id,'p',13);
      /* switch back to factory (free) and to 13 again (free, owned) */
      tapId('p_0');q.fac=CAROWN.color[id]==0;const m1=ECON.money;tapId('p_13');q.free=ECON.money==m1&&CAROWN.color[id]==13;
      /* rims: a design, a colour, calipers */
      STY.tab=1;draw();tapId('w_4');tapId('buy');q.wheel=CARM.wheels[0].n!=w0;tapId('r_4');tapId('buy');tapId('c_2');tapId('buy');
      /* tyres: stripe and smoke */
      STY.tab=2;draw();const w1=CARM.wheels[0].n;tapId('t_2');tapId('buy');q.stripe=CARM.wheels[0].n>w1;tapId('s_3');tapId('buy');q.smoke=CARM.smoke&&CARM.smoke.join();
      q.spent=1e5-ECON.money;q.sel=JSON.stringify(STY.sel[id]);q.err2=draw();
      /* the car page: only its owned paints */
      MENU.tab=0;draw();q.carPaints=MENU.btns.filter(b=>/^paint/.test(b.id)).map(b=>b.id).join(',');
      o.cars.push(q)}
    o.saved=JSON.parse(localStorage.getItem('racer.style'));
    /* a reload of the saved look: styleOf after forgetting the state */
    STY.ld=0;STY.own={};STY.sel={};const so=styleOf(CAR_ROSTER[cars[1]].id);o.reload=!!(so.w&&so.r&&so.c&&so.t&&so.s);
    /* renders without a GL error */
    RACER.renderOnce(UI.cw,UI.ch);o.gl=RACER.G.gl.getError();
    menuClose();if(DASH.fadeFn)DASH.fadeFn();return o});
  console.log(JSON.stringify(r));
  ok(r.hasKey,'in a garage the car menu has a STYLE key');
  for(const q of r.cars){const k=q.id+': ';
    ok(!q.err&&!q.err2,k+'the STYLE page draws (3 tabs)');
    ok(q.tryOn&&q.noCharge&&q.reverted,k+'tapping a paint tries it on for free; leaving the tab takes it off');
    ok(q.poor,k+'without the money it is not bought');
    ok(q.paid==3000&&q.paint,k+'a pearl paint costs $3,000 and goes on');
    ok(q.fac&&q.free,k+'switching between factory and an owned paint is free');
    ok(q.wheel&&q.stripe&&q.smoke,k+'rim design and sidewall stripe change the wheel mesh; the smoke colour is set ('+q.smoke+')');
    ok(q.spent==3000+2500+800+500+1000+1500,k+'total spent $'+q.spent+' (paint, design, rim colour, calipers, stripe, smoke); worn: '+q.sel);
    ok(q.carPaints=='paint0,paint13',k+'the car page lists only its own paints ('+q.carPaints+')')}
  ok(r.reload,'the look is saved and loads back');
  ok(r.gl==0,'renders with no GL error');
  console.log('errs',T.errs.length?T.errs:0);ok(!T.errs.length,'no page errors');
  await T.close();console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
