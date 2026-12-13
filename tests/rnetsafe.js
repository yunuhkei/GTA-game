// (batch 139) ONLINE safety without a server: messages from the friend's game are fed straight into netMsg, as a broken or tampered copy could send them.
// Nothing a message says can pay money, start a race you did not accept, finish one, or touch the save; broken messages are dropped whole; a race result is shown once.
// usage: node tests/rnetsafe.js
const L=require('./rlib.js');let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:320,h:200,mobile:false});
await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:300000});
const R=await T.ev(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));const W=n=>{for(let i=0;i<n;i++)RACER.worldStep(1/120)};W(60);const out={};
  const tx=[];window.netTx=m=>tx.push(m);const toasts=[];const st=window.safeToast;window.safeToast=(s,d)=>{toasts.push(s);return st&&st(s,d)};
  const save=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^racer\./.test(k)&&!/net|sound|music|slotT|last/i.test(k))o[k]=localStorage.getItem(k)}return JSON.stringify(o)};
  NET.on=true;netMsg({t:'hi',name:'pal',car:'k1',paint:[.2,.3,.4]});out.them=NET.them&&NET.them.name;
  const m0=ECON.money,s0=save(),ev=EV.list.find(e=>!e.story&&!e.street);
  /* junk */
  let thrown=0;const junk=[null,1,'x',[],{},{t:'s'},{t:'s',ts:'a',x:1,y:1,z:1,a:0,p:0,r:0,v:0},{t:'s',ts:1,x:NaN,y:0,z:0,a:0,p:0,r:0,v:0},{t:'s',ts:1,x:1e12,y:0,z:0,a:0,p:0,r:0,v:0},
    {t:'hi',name:{a:1},paint:['a','b','c']},{t:'hi',name:'x'.repeat(5000),paint:[1e9,-5,2]},{t:'q',a:'zz'},{t:'q',a:-1e15},{t:'fin',id:ev.id,tm:1},{t:'go',id:ev.id,d:0},{t:'acc',id:ev.id},{t:'go',id:'nope'},{t:'inv',id:'nope'},{t:'money',v:1e9},{t:'cash',add:99999},{t:'__proto__'}];
  const nb=NET.buf.length;for(const m of junk){try{netMsg(m)}catch(e){thrown++;out.err=String(e)}}W(240);
  out.thrown=thrown;out.bufAdded=NET.buf.length-nb;out.rtt=NET.rtt;out.paint=NET.them&&NET.them.paint;out.name=NET.them&&NET.them.name;
  out.run=!!EV.run;out.money=ECON.money-m0;out.save=save()==s0;
  /* a good pose is still taken */
  netMsg({t:'s',ts:Math.round(performance.now()),x:C.x+5,y:C.y,z:C.z,a:0,p:0,r:0,v:3,b:0,tm:0,sh:0,m:1400});out.goodPose=NET.buf.length-nb;
  /* an invite for a real event, accepted: one race, one result */
  netMsg({t:'inv',id:ev.id,name:ev.name});out.card=EV.card&&EV.card.title;EV.card.btns[0].act();out.acc=tx.some(m=>m.t=='acc');
  netMsg({t:'go',id:ev.id,d:100});netMsg({t:'go',id:ev.id,d:100});await sl(600);W(120);out.run2=!!EV.run&&EV.run.ev.id==ev.id;out.race=!!NET.race;
  netMsg({t:'fin',id:ev.id,tm:'soon',ok:true});out.themOk=NET.race&&NET.race.them&&NET.race.them.ok;
  netMsg({t:'fin',id:ev.id,tm:61.5,ok:true});netMsg({t:'fin',id:ev.id,tm:12,ok:true});
  out.money2=ECON.money-m0;out.stillRunning=!!EV.run;
  const tc=toasts.length;evQuit();W(240);out.results=toasts.slice(tc).filter(s=>/BEAT|WON|TIE|NOBODY/.test(s));out.fins=tx.filter(m=>m.t=='fin').length;
  netMsg({t:'fin',id:ev.id,tm:1,ok:true});out.after=toasts.slice(tc).filter(s=>/BEAT|WON|TIE|NOBODY/.test(s)).length;
  out.money3=ECON.money-m0;return out});
console.log(JSON.stringify(R));
ok(R.them=='PAL','a friend says hi');
ok(R.thrown==0,'21 broken or tampered messages: none throws '+(R.err||''));
ok(R.bufAdded==0&&R.goodPose==1,'broken poses are dropped whole (none of 4 taken), a good one is still taken');
ok(R.rtt>=0&&R.rtt<1e4&&isFinite(R.rtt),'a bad ping answer leaves the round trip alone ('+R.rtt+')');
ok(Array.isArray(R.paint)&&R.paint.every(v=>v>=0&&v<=1)&&R.name.length<=12,'a bad paint or a huge name is cleaned ('+JSON.stringify(R.paint)+', '+R.name.length+' letters)');
ok(!R.run,'a GO or ACCEPT nobody asked for starts nothing');
ok(R.money==0&&R.save,'no message changes the money or the save');
ok(R.card=='RACE INVITE'&&R.acc&&R.run2&&R.race,'a real invite, accepted: the race starts once');
ok(R.themOk===false,'a finish time that is not a number counts as not finished');
ok(R.money2==0&&R.stillRunning,"the friend finishing pays nothing and does not end your race");
ok(R.results.length==1&&R.fins==1&&R.after==R.results.length,'one result, one finish sent, a late finish message changes nothing ('+R.results.join(' | ')+')');
ok(R.money3==0,'quitting the online race pays nothing');
ok(T.errs.filter(e=>/PAGEERROR/.test(e)).length==0,'no page errors '+T.errs.slice(0,3).join(' | '));
await T.close();process.exit(bad?1:0)})();
