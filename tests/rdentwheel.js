// A dented traffic car's wheels must stay round: shots of a car with a heavy dent on its front corner, its wheels at four turns.
// usage: RFILE=... node tests/rdentwheel.js [name]
const L=require('./rlib.js');const name=process.argv[2]||'dentwheel';
(async()=>{
  const T=await L.launch({q:'go=1&scale=1&fixed=1&env=day',w:640,h:360,mobile:false,traffic:true});
  await T.page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:120000});
  const out=[];
  for(let k=0;k<4;k++){
    await T.ev(k=>{const {C,UI,ROADS,R,TR}=RACER;UI.paused=true;const r=ROADS.find(q=>q.id=='ring'),i=Math.round(r.n*.3),a=Math.atan2(r.X[i+1]-r.X[i],-(r.Z[i+1]-r.Z[i]));
      TR.max=0;TR.cars.forEach(c=>c.alive=0);TR.nAlive=0;
      const e=LG.ofRoad[ROADS.findIndex(q=>q.id=='ring')][0][1];const u=Math.round(e.n*.3);const c=trPlace(e,u,0,3,0,7);
      const fx=Math.sin(a),fz=-Math.cos(a),lx=Math.cos(a),lz=Math.sin(a);
      c.state=1;c.wt=0;c.vx=c.vz=0;c.v=0;c.x=c.px=r.X[i]+fx*4+lx*3.2;c.z=c.pz=r.Z[i]+fz*4+lz*3.2;c.y=c.py=r.Y[i];c.yaw=c.pyaw=a+Math.PI*.62;c.pitch=c.roll=0;
      c.dn=new Float32Array([-c.hw,c.hl*.72,.55,1.1, c.hw*.9,-c.hl*.7,.45,.9, 0,0,0,0]);c.dmg=.6;
      c.wr=k*1.5708;c.wt1=null;
      RACER.carPlace(r.X[i]-lx*1.5,r.Z[i]-lz*1.5,a,r.Y[i]+.4);C.vx=C.vz=0;RACER.camStep(0,true);R.alpha=1;RACER.renderOnce(UI.cw,UI.ch)},k);
    await L.sleep(120);const p=L.SP+'/shots/'+name+k+'.png';await T.page.screenshot({path:p,clip:{x:300,y:60,width:340,height:200}});out.push(p)}
  require('child_process').execSync(`python3 -c "from PIL import Image\nps=${JSON.stringify(out).replace(/"/g,"'")}\nims=[Image.open(p) for p in ps]\nw,h=ims[0].size\nS=Image.new('RGB',(w*2,h*2))\nfor i,im in enumerate(ims):S.paste(im,((i%2)*w,(i//2)*h))\nS.save('${L.SP}/shots/${name}_sheet.png')"`);
  console.log(L.SP+'/shots/'+name+'_sheet.png',T.errs.slice(0,3));await T.close()})();
