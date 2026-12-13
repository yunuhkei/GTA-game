/* ===== GTA layer: on-foot play, enter/exit/carjack, pedestrians, cash. Rides on the racer's own driving + physics. ===== */
(function(){
"use strict";
const FOOT={on:0,x:0,y:0,z:0,yaw:0,vy:0,gr:1,sp:0,ph:0,punchT:0,jumpHeld:0,cyaw:0,hint:0,kills:0,jacks:0,punches:0};
const PARK={x:0,y:0,z:0,yaw:0,pitch:0,roll:0};
const GT={FOOT,PARK,peds:[],mesh:null,cash:0,msg:"",msgT:0,spawnT:0};
window.GTA=GT;GT.api={};
const SIN=Math.sin,COS=Math.cos,TAU2=Math.PI*2;
const PR=mulberry(7771);
const rnd=(a,b)=>a+PR()*(b-a);
const say=(t,s)=>{GT.msg=t;GT.msgT=s||2.4};

/* ---------- collision against the city's static colliders ---------- */
function blocked(x,z,y,r){
  if(!QH.cst)return false;
  const cs=QH.ccs,n=QH.cnc,cx=Math.floor((x+W.half)/cs),cz=Math.floor((z+W.half)/cs);
  if(cx<0||cz<0||cx>=n||cz>=n)return false;
  const ci=cz*n+cx,nR=QH.nR,nC=QH.nC,CR=QH.CR,CC_=QH.CC,CO=QH.CO;
  for(let k=QH.cst[ci];k<QH.cst[ci+1];k++){
    const i=QH.cli[k];
    if(i<nR){
      const b=5*i;if(y>CR[b+4]-.35)continue;
      if(x>CR[b]-r&&x<CR[b+2]+r&&z>CR[b+1]-r&&z<CR[b+3]+r)return true;
    }else if(i<nR+nC){
      const b=5*(i-nR);if(y>CC_[b+4]-.2||y<CC_[b+3]-1.5)continue;
      const dx=x-CC_[b],dz=z-CC_[b+1],rr=CC_[b+2]+r;if(dx*dx+dz*dz<rr*rr)return true;
    }else{
      const b=7*(i-nR-nC);if(y>CO[b+6]-.35)continue;
      const dx=x-CO[b],dz=z-CO[b+1],c=CO[b+4],s=CO[b+5];
      const u=dx*c+dz*s,v=-dx*s+dz*c;
      if(Math.abs(u)<Math.abs(CO[b+2])+r&&Math.abs(v)<Math.abs(CO[b+3])+r)return true;
    }
  }
  return false;
}
const groundY=(x,z,y)=>groundAt(x,z,y);

/* ---------- meshes (a tiny blocky person, built with the car-mesh helpers) ---------- */
function build(parts){
  const t=new CGB,k=1/3;
  for(const p of parts)cgBox(t,p[0]*k,p[1]*k,p[2]*k,p[3]*k,p[4]*k,p[5]*k,p[6],0);
  return _mkMesh(G.gl,t,m=>m==CGM.paint?[255,255,255]:CGCOL[m]);
}
function pedMeshes(){
  if(GT.mesh||!G.gl)return GT.mesh;
  const SK=CGM.plate,PA=CGM.carbon,HR=CGM.ink,SH=CGM.paint;
  GT.mesh={
    whole:build([[0,1.12,0,.22,.31,.12,SH],[0,1.55,0,.11,.13,.11,SK],[0,1.69,-.01,.12,.05,.12,HR],[0,.43,0,.2,.43,.1,PA],[-.29,1.1,0,.055,.3,.07,SH],[.29,1.1,0,.055,.3,.07,SH]]),
    torso:build([[0,1.12,0,.22,.31,.12,SH],[0,1.55,0,.11,.13,.11,SK],[0,1.69,-.01,.12,.05,.12,HR],[0,.86,0,.215,.1,.125,PA]]),
    legL:build([[0,-.42,0,.095,.42,.105,PA],[0,-.82,-.04,.1,.05,.14,CGM.under]]),
    arm:build([[0,-.27,0,.06,.28,.07,SH],[0,-.58,0,.055,.07,.06,SK]])
  };
  return GT.mesh;
}
const _B=new Float32Array(16),_L=new Float32Array(16),_O=new Float32Array(16);
const U=8192/3;
function drawPart(mesh,bx,by,bz,yaw,lie,ox,oy,oz,sw){
  // body matrix (yaw about up, tipped over when lying) times a limb matrix (offset + swing about the joint)
  M4.trs(_B,bx,by,bz,-yaw,lie,0,3/8192,3/8192,3/8192);
  M4.trs(_L,ox*U,oy*U,oz*U,0,sw,0,1,1,1);
  M4.mul(_O,_B,_L);
  drawCarMesh(mesh,_O);
}
function pedBegin(){
  const t=G.gl,e=G.P.car;
  t.useProgram(e.p);setEnvU(e);
  t.uniformMatrix4fv(e.u.uVP,!1,R.VP);t.uniform4fv(e.u.uMat,CARM.mat);t.uniform1f(e.u.uGl,0);
  attrs(3);t.disable(t.CULL_FACE);
  t.uniform3f(e.u.uBr,0,0,0);t.uniform1f(e.u.uAlpha,1);t.uniform3f(e.u.uWh,0,1,0);
  t.uniform4f(e.u.uArch,0,0,0,0);t.uniform4f(e.u.uDm,0,0,0,0);t.uniform4f(e.u.uCr,0,0,0,0);t.uniform1f(e.u.uZc,0);
}
function pedDraw1(x,y,z,yaw,col,ph,amp,lie,punch){
  const m=GT.mesh,e=G.P.car;
  carPaintU(e,col);
  if(!lie&&!punch&&Math.hypot(x-R.cx,z-R.cz)>26){drawPart(m.whole,x,y,z,yaw,0,0,0,0,0);return}
  const sw=SIN(ph)*amp;
  // lying: tip the whole body over (pitch about the feet)
  drawPart(m.torso,x,y,z,yaw,lie,0,0,0,0);
  drawPart(m.legL,x,y,z,yaw,lie,-.11,.85,0,sw);
  drawPart(m.legL,x,y,z,yaw,lie,.11,.85,0,-sw);
  drawPart(m.arm,x,y,z,yaw,lie,-.29,1.38,0,-sw*.8);
  drawPart(m.arm,x,y,z,yaw,lie,.29,1.38,0,punch?-1.5+punch*.3:sw*.8);
}
const SHIRTS=[[.85,.15,.12],[.15,.4,.85],[.9,.75,.15],[.2,.65,.3],[.8,.8,.82],[.55,.2,.7],[.95,.5,.1],[.1,.1,.12]];
const HERO=[.9,.1,.08];
function drawAll(){
  if(!G.gl||!pedMeshes())return;
  const a=R.alpha;
  pedBegin();
  if(FOOT.on)pedDraw1(FOOT.x,FOOT.y,FOOT.z,FOOT.yaw,HERO,FOOT.ph,Math.min(.9,FOOT.sp*.18+.02),0,FOOT.punchT>0?FOOT.punchT/.25:0);
  for(const p of GT.peds){
    if(Math.hypot(p.x-R.cx,p.z-R.cz)>110||!M4.sphereIn(R.PL,p.x,p.y+1,p.z,1.2))continue;
    pedDraw1(p.x,p.y,p.z,p.yaw,SHIRTS[p.col],p.ph,p.st==0?.55:.1,p.st==2?Math.min(1.5,p.dt*8):0,0);
  }
}
const _hd=heliDraw;
heliDraw=function(){_hd();try{drawAll()}catch(e){if(!GT.drawErr){GT.drawErr=1;console.error("ped draw",e)}}};

/* ---------- parked car is drawn at its own pose while the player is on foot ---------- */
const CF=["x","y","z","yaw","pitch","roll","px","py","pz","pyaw","ppitch","proll"];
let saved=null;
function swapIn(){
  if(!FOOT.on||saved)return;
  saved={};for(const k of CF)saved[k]=C[k];saved.braking=C.braking;saved.boosting=C.boosting;
  C.x=C.px=PARK.x;C.y=C.py=PARK.y;C.z=C.pz=PARK.z;C.yaw=C.pyaw=PARK.yaw;
  C.pitch=C.ppitch=PARK.pitch;C.roll=C.proll=PARK.roll;C.braking=0;C.boosting=0;
}
function swapOut(){if(!saved)return;for(const k in saved)C[k]=saved[k];saved=null}
function wrapCarDraw(){
  if(!R.carDraw||R.carDraw._g)return;
  const f=R.carDraw;
  R.carDraw=function(){swapIn();try{f()}finally{swapOut()}};R.carDraw._g=1;
  const g=R.carGlass;
  if(g){R.carGlass=function(){swapIn();try{g()}finally{swapOut()}};}
}
const _sp=shdPass;
shdPass=function(){swapIn();try{return _sp()}finally{swapOut()}};

/* ---------- state changes ---------- */
function canSwitch(){return !(typeof MENU!=="undefined"&&MENU.open)&&!UI.paused&&!UI.mapOpen&&!GAME.state&&!CC.on&&!TUM.on&&running&&!(EV&&EV.run)&&!GAME.lock&&!(typeof STORY!=="undefined"&&STORY.camOn);}
function exitCar(){
  if(FOOT.on||!canSwitch())return;
  if(C.speed>9){say("TOO FAST TO BAIL OUT",1.4);return}
  Object.assign(PARK,{x:C.x,y:C.y,z:C.z,yaw:C.yaw,pitch:C.pitch,roll:C.roll});
  const rx=COS(C.yaw),rz=SIN(C.yaw);
  let ok=0;
  for(const side of [-1,1,-1.6,1.6]){
    const x=C.x+rx*side*2.1,z=C.z+rz*side*2.1;
    if(terrainH(x,z)<.3||blocked(x,z,C.y,.4))continue;
    FOOT.x=x;FOOT.z=z;ok=1;break;
  }
  if(!ok){FOOT.x=C.x+rx*-2.1;FOOT.z=C.z+rz*-2.1}
  FOOT.y=groundY(FOOT.x,FOOT.z,C.y+1);FOOT.yaw=C.yaw;FOOT.cyaw=C.yaw;FOOT.vy=0;FOOT.sp=0;FOOT.gr=1;
  FOOT.on=1;IN.nitro=0;C.vx=C.vz=C.vy=0;C.speed=0;
  if(!FOOT.hint){FOOT.hint=1;say("ON FOOT: W/S walk · A/D turn · SHIFT run · SPACE jump · V punch · X enter car",5)}
}
function nearestJack(){
  let best=null,bd=4.8*4.8;
  for(const c of TR.cars){
    if(!c.alive)continue;
    const dx=c.x-FOOT.x,dz=c.z-FOOT.z,d=dx*dx+dz*dz;
    if(d<bd&&Math.abs((c.y??FOOT.y)-FOOT.y)<3){bd=d;best=c}
  }
  return best;
}
function nearPark(){const dx=PARK.x-FOOT.x,dz=PARK.z-FOOT.z;return dx*dx+dz*dz<5.2*5.2}
function enterCar(){
  if(!FOOT.on||!canSwitch())return;
  if(nearPark()){
    FOOT.on=0;saved=null;
    carPlace(PARK.x,PARK.z,PARK.yaw,PARK.y);
    C.pitch=C.ppitch=PARK.pitch;C.roll=C.proll=PARK.roll;C.shield=0;
    return;
  }
  const j=nearestJack();
  if(j){
    const cop=j.kind===1;
    const x=j.x,z=j.z,yaw=j.yaw,y=j.y??groundY(x,z,FOOT.y+1);
    trKill(j,0);
    FOOT.on=0;saved=null;
    let pick=(PR()*CAR_ROSTER.length)|0;if(pick==CARSEL.cur)pick=(pick+1)%CAR_ROSTER.length;
    carSelect(pick);
    carPlace(x,z,yaw,y);C.shield=0;
    FOOT.jacks++;
    ECON.add(cop?0:Math.round(rnd(40,120)));
    say(cop?"COP CAR STOLEN":"CARJACKED: "+CAR_ROSTER[pick].name.toUpperCase(),2.4);
    try{cop?copTrigger(3,"hit a cop"):copTrigger(2,"carjack")}catch(e){}
  }
}
function punch(){
  if(!FOOT.on||FOOT.punchT>0||!canSwitch())return;
  FOOT.punchT=.25;
  const fx=SIN(FOOT.yaw),fz=-COS(FOOT.yaw);
  for(const p of GT.peds){
    if(p.st==2)continue;
    const dx=p.x-FOOT.x,dz=p.z-FOOT.z,d=Math.hypot(dx,dz);
    if(d<1.7&&(dx*fx+dz*fz)>0){
      killPed(p,fx*3,fz*3);
      const cash=Math.round(rnd(8,60));ECON.add(cash);say("+$"+cash,1.4);
      FOOT.punches++;
      try{copTrigger(1,"assault")}catch(e){}
      break;
    }
  }
}
function killPed(p,vx,vz){p.st=2;p.dt=0;p.vx=vx;p.vz=vz;p.life=7;FOOT.kills++}

GT.api={exitCar,enterCar,punch,killPed,nearestJack};
addEventListener("keydown",e=>{
  if(e.repeat)return;
  if(e.code=="KeyX"){FOOT.on?enterCar():exitCar()}
  else if(e.code=="KeyV")punch();
},true);

/* ---------- pedestrians walk the sidewalks of the city roads ---------- */
function cityRoads(){return ROADS.filter(r=>r.city&&r.n>12&&r.style!=4&&r.style!=5)}
let CR_=null;
function spawnPed(){
  CR_=CR_||cityRoads();if(!CR_.length)return;
  const px=FOOT.on?FOOT.x:C.x,pz=FOOT.on?FOOT.z:C.z;
  for(let tries=0;tries<10;tries++){
    const r=CR_[(PR()*CR_.length)|0],i=(4+PR()*(r.n-9))|0;
    const d=Math.hypot(r.X[i]-px,r.Z[i]-pz);
    if(d<35||d>135)continue;
    const side=PR()<.5?-1:1;
    const p={r,f:i+PR(),dir:PR()<.5?-1:1,side,off:r.hw*r.wk[i]+(r.sw?r.sw*.5+.4:RSH*.55)+PR()*.5,
      x:0,y:0,z:0,yaw:0,ph:PR()*6,spd:rnd(1.1,1.7),col:(PR()*SHIRTS.length)|0,st:0,dt:0,vx:0,vz:0,life:0,flee:0};
    placeOnRoad(p,0);
    if(r.wk[i]<.9||blocked(p.x,p.z,p.y,.3))continue;
    GT.peds.push(p);return;
  }
}
function placeOnRoad(p,dt){
  const r=p.r;let f=p.f;
  let i=Math.floor(f);
  if(i<1||i>r.n-3){p.st=3;return}
  const x0=r.X[i],z0=r.Z[i],x1=r.X[i+1],z1=r.Z[i+1],L=Math.hypot(x1-x0,z1-z0)||1;
  p.f+=p.dir*(p.spd*(p.flee?2.6:1))*dt/L;
  f=p.f;i=Math.floor(f);if(i<1||i>r.n-3){p.st=3;return}
  const k=f-i,tx=(r.X[i+1]-r.X[i])/L,tz=(r.Z[i+1]-r.Z[i])/L;
  const nx=-tz*p.side,nz=tx*p.side;
  p.x=r.X[i]+(r.X[i+1]-r.X[i])*k+nx*p.off;
  p.z=r.Z[i]+(r.Z[i+1]-r.Z[i])*k+nz*p.off;
  const ty=p.dir*tx,tzz=p.dir*tz;
  const want=Math.atan2(ty,-tzz);
  let da=want-p.yaw;da=Math.atan2(SIN(da),COS(da));p.yaw+=da*Math.min(1,dt*8);
  p.y=groundY(p.x,p.z,r.Y[i]+.5);
  p.ph+=dt*p.spd*(p.flee?6:4.6);
}
function pedsStep(dt){
  const ref=FOOT.on?FOOT:C;
  GT.spawnT-=dt;
  if(GT.peds.length<14&&GT.spawnT<=0&&!(EV&&EV.run)){spawnPed();GT.spawnT=.25}
  const cx=COS(C.yaw),cz=SIN(C.yaw),fx=SIN(C.yaw),fz=-COS(C.yaw);
  for(let k=GT.peds.length-1;k>=0;k--){
    const p=GT.peds[k];
    if(p.st==0){
      placeOnRoad(p,dt);
      const dx=p.x-ref.x,dz=p.z-ref.z;
      if(dx*dx+dz*dz>150*150)p.st=3;
      if(!FOOT.on&&C.speed>5&&Math.abs(dx)<12&&Math.abs(dz)<12){
        // run over?
        const lx=dx*fx+dz*fz,ly=dx*cx+dz*cz;
        if(Math.abs(lx)<2.5&&Math.abs(ly)<1.25&&Math.abs(p.y-C.y)<2.2){
          killPed(p,C.vx*.8,C.vz*.8);p.vy=5;
          const cash=Math.round(rnd(5,30));ECON.add(cash);
          say("RUN OVER  +$"+cash,1.6);
          try{copTrigger(1,"ped")}catch(e){}
        }else if(lx>0&&lx<10&&Math.abs(ly)<4&&!p.flee){p.flee=1;p.dir=-p.dir}
      }
    }else if(p.st==2){
      p.dt+=dt;p.life-=dt;
      p.x+=p.vx*dt;p.z+=p.vz*dt;p.vx*=Math.max(0,1-3*dt);p.vz*=Math.max(0,1-3*dt);
      const g=groundY(p.x,p.z,p.y+1);
      p.vy=(p.vy||0)-24*dt;p.y+=p.vy*dt;if(p.y<g){p.y=g;p.vy=0}
      if(p.life<=0)p.st=3;
    }
    if(p.st==3)GT.peds.splice(k,1);
  }
}

/* ---------- walking ---------- */
function footStep(dt){
  const steer=C.steer||0,fwd=(IN.thr?1:0)-(IN.brk?1:0)*.6;
  const run=UI.keys.ShiftLeft||UI.keys.ShiftRight||IN.nitro;
  FOOT.yaw+=steer*2.6*dt;
  const sp=fwd>0?(run?6.4:2.9):fwd<0?1.7:0;
  const target=fwd*(fwd>0?(run?6.4:2.9):1.7);
  FOOT.sp+=((Math.abs(target))-FOOT.sp)*Math.min(1,dt*10);
  const dx=SIN(FOOT.yaw)*Math.sign(fwd||1)*FOOT.sp*dt*(fwd?1:0),dz=-COS(FOOT.yaw)*Math.sign(fwd||1)*FOOT.sp*dt*(fwd?1:0);
  // step on each axis so walls slide instead of stick
  const nx=FOOT.x+dx,nz=FOOT.z+dz;
  const canX=!blocked(nx,FOOT.z,FOOT.y,.38)&&terrainH(nx,FOOT.z)>.15&&groundY(nx,FOOT.z,FOOT.y+.8)-FOOT.y<.8;
  if(canX)FOOT.x=nx;
  const canZ=!blocked(FOOT.x,nz,FOOT.y,.38)&&terrainH(FOOT.x,nz)>.15&&groundY(FOOT.x,nz,FOOT.y+.8)-FOOT.y<.8;
  if(canZ)FOOT.z=nz;
  // the parked car is solid too
  {
    const ox=FOOT.x-PARK.x,oz=FOOT.z-PARK.z,c=COS(PARK.yaw),s=SIN(PARK.yaw);
    const lf=ox*SIN(PARK.yaw)-oz*COS(PARK.yaw),lr=ox*c+oz*s;
    if(Math.abs(lf)<2.4&&Math.abs(lr)<1.15&&Math.abs(FOOT.y-PARK.y)<1.4){
      const pushR=(1.15-Math.abs(lr)),pushF=(2.4-Math.abs(lf));
      if(pushR<pushF){const sg=lr>=0?1:-1;FOOT.x+=c*sg*pushR;FOOT.z+=s*sg*pushR}
      else{const sg=lf>=0?1:-1;FOOT.x+=SIN(PARK.yaw)*sg*pushF;FOOT.z+=-COS(PARK.yaw)*sg*pushF}
    }
  }
  // vertical
  const g=groundY(FOOT.x,FOOT.z,FOOT.y+.8);
  if(IN.hand&&FOOT.gr&&!FOOT.jumpHeld){FOOT.vy=7.2;FOOT.gr=0}
  FOOT.jumpHeld=IN.hand?1:0;
  FOOT.vy-=24*dt;FOOT.y+=FOOT.vy*dt;
  if(FOOT.y<=g){FOOT.y=g;FOOT.vy=0;FOOT.gr=1}
  else if(FOOT.gr&&FOOT.y-g<.3&&FOOT.vy<=0){FOOT.y=g}
  else FOOT.gr=FOOT.y<=g+.05?1:0;
  FOOT.ph+=dt*FOOT.sp*2.3;
  if(FOOT.punchT>0)FOOT.punchT-=dt;
  FOOT.cyaw+=Math.atan2(SIN(FOOT.yaw-FOOT.cyaw),COS(FOOT.yaw-FOOT.cyaw))*Math.min(1,dt*4);
  // mirror onto the car record so cops, traffic and the map all see the player where they stand
  C.px=C.x;C.py=C.y;C.pz=C.z;C.pyaw=C.yaw;
  C.x=FOOT.x;C.y=FOOT.y;C.z=FOOT.z;C.vx=C.vz=C.vy=0;C.speed=0;C.kmh=0;C.fwd=0;C.lat=0;C.shield=3;
  C.yaw=FOOT.yaw;C.braking=0;C.boosting=0;
  C.gs=C.gsp=C.gf=FOOT.y;
  // keep the "safe respawn" spot fresh
  C.safeX=FOOT.x;C.safeZ=FOOT.z;C.safeY=FOOT.y;C.safeYaw=FOOT.yaw;
}

/* ---------- hook into the main loop ---------- */
const _cs=carStep;
carStep=function(t){ if(FOOT.on){footStep(t);return} _cs(t) };
const _ws=worldStep;
worldStep=function(t){
  wrapCarDraw();
  if(FOOT.on){
    if(GAME.state){ // busted or wrecked on foot: get back in the car so the normal flow can respawn it
      FOOT.on=0;saved=null;carPlace(PARK.x,PARK.z,PARK.yaw,PARK.y);
    }
  }
  _ws(t);
  if(GT.msgT>0)GT.msgT-=t;
  pedsStep(t);
  if(FOOT.on){IN.nitro=0}
};
// the car's own keys must not drive a parked car: read them for walking, then zero
const _ui=uiInputs;
uiInputs=function(t){_ui(t)};

/* camera while on foot */
const _cam=camStep;
camStep=function(t,e){
  if(!FOOT.on||CC.on||(typeof KC!=="undefined"&&KC.t>0&&KC.c)||(typeof STORY!=="undefined"&&STORY.camOn))return _cam(t,e);
  const a=e?1:R.alpha;
  const x=lerp(C.px,C.x,a),y=lerp(C.py,C.y,a),z=lerp(C.pz,C.z,a);
  const yaw=FOOT.cyaw+(C.orbY||0),dist=4.6;
  const fx=SIN(yaw),fz=-COS(yaw);
  CAM.tx=x+fx*3;CAM.ty=y+1.5;CAM.tz=z+fz*3;
  let cx=x-fx*dist,cz=z-fz*dist;
  let cy=Math.max(y+2.1,groundY(cx,cz,y+2)+1.1);
  CAM.x=cx;CAM.y=cy;CAM.z=cz;CAM.fov=1.0;
};

/* ---------- little HUD: cash, prompts, touch buttons ---------- */
const css=document.createElement("style");
css.textContent="#gta{position:fixed;inset:0;pointer-events:none;z-index:9;font-family:'RUI','Barlow Condensed','Arial Narrow',system-ui,sans-serif;color:#fff}"+
"#gta .pr{position:absolute;left:50%;bottom:22%;transform:translateX(-50%);padding:8px 16px;border-radius:8px;background:#000b;font-size:20px;font-weight:700;letter-spacing:.05em;opacity:0;transition:opacity .15s;white-space:nowrap}"+
"#gta .msg{position:absolute;left:50%;top:20%;transform:translateX(-50%);font-size:30px;font-weight:800;letter-spacing:.06em;text-shadow:0 2px 0 #000,0 0 14px #000;opacity:0;transition:opacity .25s;text-align:center;max-width:90vw}"+
"#gta button{pointer-events:auto;position:absolute;border:2px solid #fff8;background:#000a;color:#fff;font:800 15px/1 inherit;font-family:inherit;letter-spacing:.06em;padding:9px 12px;border-radius:12px;touch-action:none}"+
"#gta .bx{left:calc(14px + env(safe-area-inset-left));top:42%}"+
"#gta .bp{left:calc(118px + env(safe-area-inset-left));top:42%;display:none}";
document.head.appendChild(css);
const box=document.createElement("div");box.id="gta";
box.innerHTML='<div class="msg"></div><div class="pr"></div><button class="bx">EXIT CAR</button><button class="bp">PUNCH</button>';
document.body.appendChild(box);
const elMsg=box.querySelector(".msg"),elPr=box.querySelector(".pr"),bx=box.querySelector(".bx"),bp=box.querySelector(".bp");
const press=(el,fn)=>{el.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();fn()})};
press(bx,()=>FOOT.on?enterCar():exitCar());press(bp,punch);
setInterval(()=>{
  const live=running&&!UI.paused&&!(typeof MENU!=="undefined"&&MENU.open);
  box.style.display=live?"block":"none";
  if(!live)return;
    bx.textContent=FOOT.on?(nearPark()?"ENTER CAR":nearestJack()?"CARJACK":"ENTER CAR"):"EXIT CAR";
  bp.style.display=FOOT.on?"block":"none";
  let pr="";
  if(FOOT.on){
    if(nearPark())pr="X — ENTER YOUR CAR";
    else if(nearestJack())pr="X — CARJACK";
  }
  elPr.textContent=pr;elPr.style.opacity=pr?1:0;
  elMsg.textContent=GT.msg;elMsg.style.opacity=GT.msgT>0?1:0;
},100);
})();
