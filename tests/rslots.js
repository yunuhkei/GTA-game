// (batch 137) FIVE SAVE SLOTS: a save from before slots becomes slot 1 untouched; new game / load / overwrite / delete each keep the other slots whole;
// a switch the page was closed in the middle of is finished on the next open; the old game cannot write into the new slot while the page goes away.
const L=require('./rlib.js');
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  const T=await L.launch({q:'scale=.5',w:667,h:375});
  const P=T.page,ready=()=>P.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const yesNav=async()=>{await Promise.all([P.waitForNavigation({timeout:60000}),T.ev(()=>document.getElementById('slotyes').click())]);await ready()};
  await ready();
  /* an old save (no slots yet) */
  await T.ev(()=>{for(const k of Object.keys(localStorage))localStorage.removeItem(k);
    localStorage.setItem('racer.story',JSON.stringify({ch:3,step:2,car:'cc_h_warden',cars:{cc_h_warden:1}}));localStorage.setItem('racer.money','12345');
    localStorage.setItem('racer.cars',JSON.stringify({owned:{cc_h_warden:true,k1:true,cc_n_drifter:true},prog:2}));localStorage.setItem('racer.sound','off');localStorage.setItem('racer.events','{"x":{"m":3}}')});
  await P.reload();await ready();
  let s=await T.ev(()=>({cur:SLOT.cur,slot:localStorage.getItem('racer.slot'),money:ECON.money,st:localStorage.getItem('racer.story'),btn:document.getElementById('slotsb').textContent}));
  ok(s.cur==1&&s.slot=='1'&&s.money==12345&&/"ch":3/.test(s.st)&&s.btn=='SAVE 1',`an old save is slot 1, untouched ($${s.money}, start screen says "${s.btn}")`);
  await T.ev(()=>document.getElementById('slotsb').click());
  const rows=await T.ev(()=>[...document.querySelectorAll('#slotls .row')].map(r=>r.innerText.replace(/\s+/g,' ')));
  ok(rows.length==5&&/CHAPTER 3/.test(rows[0])&&/12,345/.test(rows[0])&&/PLAYING/.test(rows[0])&&rows.slice(1).every(r=>/EMPTY/.test(r)),'the panel lists 5 slots: '+rows[0]);
  await P.screenshot({path:L.SP+'/shots/slots.png'});
  /* NEW GAME in slot 2 (asks first) */
  await T.ev(()=>document.querySelector('#slotls button[data-a=new][data-n="2"]').click());
  const q=await T.ev(()=>getComputedStyle(document.getElementById('slotq')).display+' '+document.getElementById('slotqt').innerText);
  ok(/^flex/.test(q),'it asks first: '+q.slice(5));
  await T.ev(()=>document.getElementById('slotno').click());
  ok(await T.ev(()=>SLOT.cur==1&&getComputedStyle(document.getElementById('slotq')).display=='none'),'NO: nothing happens');
  await T.ev(()=>document.querySelector('#slotls button[data-a=new][data-n="2"]').click());
  await yesNav();
  s=await T.ev(()=>({cur:SLOT.cur,money:ECON.money,st:localStorage.getItem('racer.story'),b1:JSON.parse(localStorage.getItem('racer.slot.1')||'null'),snd:localStorage.getItem('racer.sound')}));
  ok(s.cur==2&&s.money==5000&&s.st==null&&s.b1&&s.b1.k['racer.money']=='12345'&&s.snd=='off',`new game in slot 2 ($${s.money}, no story); slot 1 kept whole; settings shared (sound ${s.snd})`);
  /* play a bit in slot 2, then load slot 1 */
  await T.ev(()=>{ECON.add(2222,1);statAdd('wins')});
  await T.ev(()=>{slotUiOpen();document.querySelector('#slotls button[data-a=load][data-n="1"]').click()});
  await yesNav();
  s=await T.ev(()=>({cur:SLOT.cur,money:ECON.money,b2:JSON.parse(localStorage.getItem('racer.slot.2')||'null'),b1:localStorage.getItem('racer.slot.1'),ev:localStorage.getItem('racer.events')}));
  ok(s.cur==1&&s.money==12345&&s.b2&&s.b2.k['racer.money']=='7222'&&JSON.parse(s.b2.k['racer.stats']).wins==1&&s.b1==null&&s.ev=='{"x":{"m":3}}',`load slot 1: $${s.money} and its records back; slot 2 kept ($${s.b2&&s.b2.k['racer.money']}, 1 win); one copy of slot 1 only`);
  /* OVERWRITE: copy this game into slot 3, then delete slot 3 */
  await T.ev(()=>{slotUiOpen();document.querySelector('#slotls button[data-a=copy][data-n="3"]').click();document.getElementById('slotyes').click()});
  s=await T.ev(()=>JSON.parse(localStorage.getItem('racer.slot.3')||'null'));
  ok(s&&s.k['racer.money']=='12345'&&/"ch":3/.test(s.k['racer.story']),'copied into slot 3');
  await T.ev(()=>document.querySelector('#slotls button[data-a=copy][data-n="2"]').click());
  const q2=await T.ev(()=>document.getElementById('slotqt').innerText);
  ok(/Overwrite save 2/.test(q2)&&/deleted for good/.test(q2),'overwriting a full slot warns: '+q2.replace(/\s+/g,' '));
  await T.ev(()=>document.getElementById('slotno').click());
  await T.ev(()=>{document.querySelector('#slotls button[data-a=del][data-n="3"]').click();document.getElementById('slotyes').click()});
  s=await T.ev(()=>({b3:localStorage.getItem('racer.slot.3'),b2:!!localStorage.getItem('racer.slot.2'),cur:SLOT.cur,money:ECON.money}));
  ok(s.b3==null&&s.b2&&s.cur==1&&s.money==12345,'deleted slot 3; slot 2 and the game in play untouched');
  /* a switch cut off half way (after step 2): finished on the next open */
  await T.ev(()=>{slotStash();localStorage.setItem('racer.slotGo','2')});
  await P.reload();await ready();
  s=await T.ev(()=>({cur:SLOT.cur,money:ECON.money,go:localStorage.getItem('racer.slotGo'),b1:JSON.parse(localStorage.getItem('racer.slot.1')||'null')}));
  ok(s.cur==2&&s.money==7222&&s.go==null&&s.b1&&s.b1.k['racer.money']=='12345','a switch cut off half way is finished on the next open; nothing lost');
  /* the old game cannot write into the new slot while the page goes away */
  s=await T.ev(()=>{SLOT.lock=true;ECON.money=99;ECON.save();localStorage.setItem('racer.sound','on');const r={m:localStorage.getItem('racer.money'),snd:localStorage.getItem('racer.sound')};SLOT.lock=false;ECON.load();localStorage.setItem('racer.sound','off');return r});
  ok(s.m=='7222'&&s.snd=='on','while a switch runs the game\'s saves are held (settings are not)');
  /* deleting the slot you are in starts it over */
  await T.ev(()=>{slotUiOpen();document.querySelector('#slotls button[data-a=del][data-n="2"]').click()});
  await yesNav();
  s=await T.ev(()=>({cur:SLOT.cur,money:ECON.money,b1:!!localStorage.getItem('racer.slot.1')}));
  ok(s.cur==2&&s.money==5000&&s.b1,'deleting the slot in play starts it over; slot 1 kept');
  /* the game still starts and drives in the slot; statistics kept */
  await T.ev(()=>{slotUiClose();document.getElementById('go').click()});
  await T.ev(()=>{for(let k=0;k<240;k++){RACER.IN.thr=1;RACER.worldStep(1/120)}RACER.IN.thr=0;for(let k=0;k<5;k++)statTick(0.4,30);statSave()});
  s=await T.ev(()=>JSON.parse(localStorage.getItem('racer.stats')||'{}'));
  ok(s.km>0&&s.play>1,`statistics kept per slot (${s.play} s, ${s.km} km)`);
  const E=T.errs.filter(e=>!/favicon|ERR_FILE_NOT_FOUND|version\.txt|net::/.test(e));
  ok(!E.length,'no page errors '+JSON.stringify(E.slice(0,3)));
  await T.close();console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
})();
