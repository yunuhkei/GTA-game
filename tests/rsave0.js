// (batch 109) The owner's carried-over save: a fresh browser opens the game WITH it (money, story chapter, cars, garages, upgrades), it is written only once
// (progress made after it survives a reload), and a browser that already has it is never overwritten again.
// usage: RFILE=... node tests/rsave0.js
const path=require('path');let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/node22/lib/node_modules/playwright'))}
const FILE=process.env.RFILE||path.resolve(__dirname,'..','Racer_Prototype.html');
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl']});
  const ctx=await browser.newContext({viewport:{width:640,height:360}});
  const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const url='file://'+FILE+'?go=1&scale=.3&fixed=1';
  const boot=async()=>{await page.goto(url);await page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000})};
  await boot();
  const A=await page.evaluate(()=>({money:ECON.money,story:JSON.parse(localStorage.getItem('racer.story')||'{}'),cars:JSON.parse(localStorage.getItem('racer.cars')||'{}'),upg:JSON.parse(localStorage.getItem('racer.upg')||'{}'),
    garages:Object.keys(SAFE.owned).filter(k=>SAFE.owned[k]),mark:localStorage.getItem('racer.save0'),car:RACER.C&&CARM.def&&CARM.def.id,events:Object.keys(JSON.parse(localStorage.getItem('racer.events')||'{}')).length}));
  console.log('     '+JSON.stringify(A));
  ok(A.money==92245,'a fresh browser opens with the saved money: $'+A.money);
  ok(A.story.ch==4,'story chapter '+A.story.ch+', step '+A.story.step);
  ok(['cc_h_warden','cc_n_nitro','k3','cc_h_widow'].every(c=>A.cars.owned&&A.cars.owned[c]),'the four cars are owned: '+Object.keys(A.cars.owned||{}).join(', '));
  ok(A.upg.k3&&A.upg.k3.eng==3,'the upgrades are there (k3: '+JSON.stringify(A.upg.k3)+')');
  ok(A.garages.length>=2,'garages owned: '+A.garages.join(', '));
  ok(A.events>10,'event records: '+A.events);
  ok(A.mark=='v1','marked as done');
  await page.evaluate(()=>{ECON.add(-1245,1)});const m1=await page.evaluate(()=>ECON.money);
  await boot();const B=await page.evaluate(()=>ECON.money);
  ok(m1==91000&&B==91000,'progress after it is kept over a reload ($'+B+'), the save is not written again');
  ok(errs.length==0,'no page errors '+errs.slice(0,3).join(' | '));
  /* the tests' own browsers never get it */
  const ctx2=await browser.newContext({viewport:{width:300,height:200}});await ctx2.addInitScript('window.__testK1=1');const p2=await ctx2.newPage();await p2.goto(url);await p2.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  const C2=await p2.evaluate(()=>({money:ECON.money,mark:localStorage.getItem('racer.save0')}));ok(C2.money==5000&&!C2.mark,'a test browser starts fresh ($'+C2.money+')');
  await browser.close();process.exit(bad?1:0)})();
