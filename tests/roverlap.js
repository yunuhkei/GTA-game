// Roads that overlap (batch 99): where two roads' asphalt covers the same spot, the surfaces must meet (a junction) or pass well clear (an overpass), and nothing solid may stand in a road's lanes.
// Checks: 1 no step over 0.9 m between two roads' asphalt anywhere (a branch's flat end used to stand up to 2.8 m out of the south highway's jump hills and the San Francisco boulevard);
//         2 no deck less than 7.5 m above a road it crosses; 3 nothing solid (a bridge pier, a pole) in any lane.   usage: node racer/tests/roverlap.js
const L=require('./rlib.js');
(async()=>{
  const T=await L.launch({q:'go=1&scale=.3&fixed=1',w:240,h:160,mobile:false});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:300000});
  let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
  const S=await T.ev(()=>{const cs=QH.cs,nc=QH.nc,steps=[],low=[],solid=new Map();let pts=0;
    for(const A of ROADS){if(!A.X)continue;for(let i=0;i<A.n-1;i++){const j=i+1,dx=A.X[j]-A.X[i],dz=A.Z[j]-A.Z[i],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
      for(let t=0;t<1;t+=2/l){const hwA=A.hw*(A.wk[i]+(A.wk[j]-A.wk[i])*t);for(let off=-hwA+0.5;off<=hwA-0.5;off+=1.5){pts++;
        const x=A.X[i]+dx*t+nx*off,z=A.Z[i]+dz*t+nz*off,yA=A.Y[i]+(A.Y[j]-A.Y[i])*t+off*(A.cf[i]+(A.cf[j]-A.cf[i])*t);
        if(trStatic(x,z,0.3,yA+0.6)){const k=A.id+'@'+Math.round(x/15)+','+Math.round(z/15);solid.set(k,A.id+' at '+Math.round(x)+','+Math.round(z))}
        const c=Math.floor((z+W.half)/cs)*nc+Math.floor((x+W.half)/cs),near=new Map();
        for(let q=QH.st[c];q<QH.st[c+1];q++){const s=QH.li[q],B=ROADS[QH.segR[s]];if(B===A)continue;const bi=QH.segI[s],bj=bi+1<B.n?bi+1:0,ax=B.X[bi],az=B.Z[bi],ex=B.X[bj]-ax,ez=B.Z[bj]-az,l2=ex*ex+ez*ez||1;let u=((x-ax)*ex+(z-az)*ez)/l2;u=u<0?0:u>1?1:u;const d=Math.hypot(x-ax-ex*u,z-az-ez*u),m=near.get(B);if(!m||d<m.d)near.set(B,{d,bi,bj,u,ex,ez,l2,ax,az})}
        for(const [B,m] of near){const hwB=B.hw*(B.wk[m.bi]+(B.wk[m.bj]-B.wk[m.bi])*m.u);if(m.d>hwB-0.3)continue;const lb=Math.sqrt(m.l2),px=m.ax+m.ex*m.u,pz=m.az+m.ez*m.u,lat=(x-px)*(-m.ez/lb)+(z-pz)*(m.ex/lb),
          yB=B.Y[m.bi]+(B.Y[m.bj]-B.Y[m.bi])*m.u+lat*(B.cf[m.bi]+(B.cf[m.bj]-B.cf[m.bi])*m.u),g=Math.abs(yA-yB);
          if(g>0.9&&g<4.5)steps.push([g,A.id+'/'+B.id+' at '+Math.round(x)+','+Math.round(z)]);else if(g>=4.5&&g<7.5)low.push([g,A.id+'/'+B.id+' at '+Math.round(x)+','+Math.round(z)])}}}}}
    const top=a=>a.sort((p,q)=>q[0]-p[0]).slice(0,4).map(e=>e[1]+' '+e[0].toFixed(2)+' m').join('; ');
    return{pts,steps:steps.length,stepTop:top(steps),low:low.length,lowTop:top(low),solid:[...solid.values()]}});
  ok(S.steps===0,'1 where two roads share asphalt they meet: no step over 0.9 m ('+S.pts+' points on every road\'s lanes'+(S.steps?'; '+S.steps+' steps: '+S.stepTop:'')+')');
  ok(S.low===0,'2 every overpass deck is 7.5 m or more above the road under it'+(S.low?' ('+S.low+' low: '+S.lowTop+')':''));
  ok(S.solid.length===0,'3 nothing solid stands in any lane'+(S.solid.length?' ('+S.solid.slice(0,5).join('; ')+')':''));
  console.log(bad?bad+' FAILED':'all passed');await T.close();process.exit(bad?1:0)})();
