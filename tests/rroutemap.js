// Draws race routes over the road map (one picture each, turn boards marked). usage: RFILE=... node tests/rroutemap.js id1,id2 ... (story ids like story_c5_road)
const L=require('./rlib.js');
(async()=>{
  const ids=(process.argv[2]||'story_c5_road,story_c5_house').split(',');
  const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:240,h:160,mobile:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const D=await T.ev((ids)=>{const out={roads:ROADS.map(r=>({id:r.id,hw:r.hw,closed:!!r.closed,style:r.style,city:!!(r.city||r.cityField),bend:!!(r.def&&r.def.bend),pts:Array.from({length:Math.ceil(r.n/2)},(_,k)=>[Math.round(r.X[k*2]||r.X[r.n-1]),Math.round(r.Z[k*2]||r.Z[r.n-1])])})),ev:{}};
    const all={};for(const e of EV.list)all[e.id]=e;
    for(const ch in STORY_CH)for(const st of STORY_CH[ch].steps)if(st.k=='ev'&&st.def){const id='story_c'+ch+'_'+st.id;all[id]=all[id]||{def:Object.assign({id,story:1,minLen:300},st.def)}}
    for(const id of ids){let e=all[id];if(e&&e.def)e=evBuild(e.def);if(!e||!e.R)continue;const R=e.R,p=R.pts,n=R.n,S=R.S;
      const at=q=>{let a=0,b=n-1;while(a<b){const m=(a+b)>>1;if(S[m]<q)a=m+1;else b=m}return a};const lapLen=R.laps?R.lapLen:R.len;
      const tb=navTurnSets(R).filter(t=>t.s<lapLen).map(t=>[Math.round(t.b[0]),Math.round(t.b[2]),+t.H.toFixed(2),Math.round(t.s)]);
      out.ev[id]={name:e.name,pts:Array.from({length:at(lapLen)},(_,k)=>[+p[k*3].toFixed(1),+p[k*3+2].toFixed(1)]),cps:e.cps.map(c=>[Math.round(c.x),Math.round(c.z)]),tb}}
    return out},ids);
  const f=L.SP+'/routemap.json';require('fs').writeFileSync(f,JSON.stringify(D));
  require('child_process').execSync('python3 '+__dirname+'/../tools/routemap.py '+f+' '+L.SP+'/shots',{stdio:'inherit'});await T.close()})();
