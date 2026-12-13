// Race routes: do they make sense? For every race / death race / trial / takedown (free roam and story) the route's length, its turns (where the turn boards stand:
// navTurnSets: bends of over 0.5 rad), turns per mile, turns bunched together (two boards within 120 m, they read as one mess), U-turns and doubling back over itself.
// Writes a map of each story race. usage: RFILE=... node tests/rroutes.js [onlyStory]
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:240,h:160,mobile:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const res=await T.ev(()=>{const out=[];
    const anal=(ev,tag)=>{const R=ev.R;if(!R)return;const p=R.pts,n=R.n,S=R.S;const lapLen=R.laps?R.lapLen:R.len;
      const at=q=>{let a=0,b=n-1;while(a<b){const m=(a+b)>>1;if(S[m]<q)a=m+1;else b=m}return a};
      const turns=navTurnSets(R).filter(t=>t.s<lapLen).map(t=>({s:Math.round(t.s),th:+t.H.toFixed(2)}));
      let bunched=0,zig=0;for(let i=1;i<turns.length;i++){if(turns[i].s-turns[i-1].s<120)bunched++;if(turns[i].s-turns[i-1].s<200&&Math.sign(turns[i].th)!=Math.sign(turns[i-1].th)&&Math.abs(turns[i].th)>.8&&Math.abs(turns[i-1].th)>.8)zig++}
      const uturn=turns.filter(t=>Math.abs(t.th)>2.4).length;
      /* doubling back: a point within 25 m of an earlier one more than 300 m back (one lap only) */
      let back=0;const L1=Math.min(n,at(lapLen));for(let i=0;i<L1;i+=4)for(let j=0;j<i;j+=4){if(S[i]-S[j]<300)break;if(Math.hypot(p[i*3]-p[j*3],p[i*3+2]-p[j*3+2])<25){back+=4;break}}
      const mi=Math.min(R.len,lapLen)/1609;
      out.push({tag,id:ev.id,name:ev.name,type:ev.type,len:+(R.len/1609).toFixed(1),laps:R.laps||0,lap:+mi.toFixed(1),turns:turns.length,tpm:+(turns.length/mi).toFixed(1),sharp:turns.filter(t=>Math.abs(t.th)>1.2).length,bunched,zig,uturn,backM:Math.round(back*(R.len/n)),pts:Array.from({length:Math.ceil(L1/3)},(_,k)=>[Math.round(p[k*9]),Math.round(p[k*9+2])])})};
    for(const ev of EV.list)if(ev.R&&ev.type!='escape')anal(ev,'free');
    for(const ch in STORY_CH)for(const st of STORY_CH[ch].steps)if(st.k=='ev'&&st.def&&st.def.type!='escape'){const ev=evBuild(Object.assign({id:'story_c'+ch+'_'+st.id,story:1,minLen:300},st.def));if(ev)anal(ev,'c'+ch)}
    return out});
  const only=process.argv[2];
  for(const r of res){if(only&&r.tag=='free')continue;const {pts,...o}=r;console.log(JSON.stringify(o))}
  require('fs').writeFileSync(L.SP+'/routes.json',JSON.stringify(res));console.log(L.SP+'/routes.json');await T.close()})();
