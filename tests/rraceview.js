// What a race looks like to the player on a phone (landscape): the bot drives a race, a screenshot every few seconds with the HUD, in a contact sheet.
// usage: RFILE=... node tests/rraceview.js [eventId or story id like story_c5_house] [name]   (SHOTS=10, EVERY=8 s)
const L=require('./rlib.js');const id=process.argv[2]||'x_coast',name=process.argv[3]||'raceview';
(async()=>{
  const T=await L.launch({q:'go=1&scale=1&fixed=1&env=day',w:844,h:390,mobile:true,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  await T.ev((id)=>{const {C,UI,IN}=RACER;UI.paused=true;IN.assist=true;
    window.follow=(Rt,vmax)=>{const p=Rt.pts,n=Rt.n;let bi=window.__fi||0,bd=1e18;for(let k=Math.max(0,bi-5);k<Math.min(n,bi+80);k++){const d=(p[k*3]-C.x)**2+(p[k*3+2]-C.z)**2;if(d<bd){bd=d;bi=k}}window.__fi=bi;C.shield=.3;
      const S0=Rt.S[bi],at=(s)=>{let k=bi;while(k<n-1&&Rt.S[k]<s)k++;return k},k1=at(S0+Math.max(9,C.speed*.75)),k2=at(S0+45),k3=at(S0+90);
      const h0=Math.atan2(p[k1*3]-C.x,-(p[k1*3+2]-C.z)),h2=Math.atan2(p[k3*3]-p[k2*3],-(p[k3*3+2]-p[k2*3+2])),h1=Math.atan2(p[k2*3]-p[k1*3],-(p[k2*3+2]-p[k1*3+2])),bend=Math.abs(angd(h2,h1));
      const vt=Math.min(vmax,bend>.05?Math.sqrt(9*45/bend):vmax);C.steer=clamp(angd(h0,C.yaw)*1.8,-1,1);IN.thr=C.speed<vt?1:0;IN.brk=C.speed>vt+3?1:0};
    let ev=EV.list.find(e=>e.id==id);if(!ev)for(const ch in STORY_CH)for(const st of STORY_CH[ch].steps)if(st.k=='ev'&&st.def&&'story_c'+ch+'_'+st.id==id)ev=evBuild(Object.assign({id,story:1,minLen:300},st.def));EV.card=null;evStart(ev);window.__fi=0;window.__ev=ev},id);
  const shots=[],info=[];const N=+(process.env.SHOTS||10),EVERY=+(process.env.EVERY||8);
  for(let i=0;i<N;i++){
    const r=await T.ev((sec)=>{const {C,UI}=RACER;UI.paused=true;const Rt=window.__ev.R;for(let s=0;s<120*sec&&EV.run;s++){if(EV.run.t>=0)follow(Rt,46);RACER.worldStep(1/120)}
      if(!EV.run)return null;UI.paused=false;RACER.camStep(0,true);for(let f=0;f<20;f++){if(EV.run.t>=0)follow(Rt,46);RACER.frame(1000/60)}UI.paused=true;
      return {t:+EV.run.t.toFixed(1),cp:EV.run.cp,ncp:window.__ev.cps.length,mph:Math.round(C.speed*2.237),ps:Math.round(EV.run.ps||0),len:Math.round(window.__ev.len)}},i==0?1:EVERY);
    if(!r)break;info.push(r);const p=L.SP+'/shots/'+name+i+'.png';await T.page.screenshot({path:p});shots.push(p)}
  console.log(JSON.stringify(info));console.log(T.errs.slice(0,3));
  require('child_process').execSync(`python3 -c "from PIL import Image\nps=${JSON.stringify(shots).replace(/"/g,"'")}\nims=[Image.open(p) for p in ps]\nw,h=ims[0].size\nS=Image.new('RGB',(w*2,h*((len(ims)+1)//2)))\nfor i,im in enumerate(ims):S.paste(im,((i%2)*w,(i//2)*h))\nS.save('${L.SP}/shots/${name}_sheet.png')"`);
  console.log(L.SP+'/shots/'+name+'_sheet.png');await T.close()})();
