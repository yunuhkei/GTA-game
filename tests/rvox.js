// Batch 139 story voices. Over http (as GitHub Pages serves the game) with sound on:
// every recorded line has its file; a scene's voices load, play in step with their subtitles (a subtitle stays up until its voice ends, no voice is cut off,
// none starts late), STATIC goes through the radio filter, the music and game sounds dip under a voice and come back, each file is fetched once and reused,
// a tapped-through line stops its voice, sound off silences voices, a missing file is harmless; on file:// (no voices) the old text pacing is kept.
// usage: node tests/rvox.js
const path=require('path'),http=require('http'),fs=require('fs');let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/node22/lib/node_modules/playwright'))}
const FILE=process.env.RFILE||path.resolve(__dirname,'..','Racer_Prototype.html'),root=path.dirname(FILE);
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  /* the files */
  const dur=JSON.parse(fs.readFileSync(path.join(root,'assets/vox/durations.json'))),qc=JSON.parse(fs.readFileSync(path.join(root,'story/vo_qc.json')));
  const missing=Object.keys(dur).filter(id=>!fs.existsSync(path.join(root,'assets/vox',id+'.mp3')));
  ok(Object.keys(dur).length>=180&&!missing.length,Object.keys(dur).length+' recorded lines, every one has its file'+(missing.length?' MISSING '+missing.slice(0,5):''));
  const low=Object.entries(qc).filter(([k,v])=>v.match!=null&&v.match<.85);
  ok(!low.length,'every clip was transcribed again and matches its subtitle (lowest '+Math.min(...Object.values(qc).map(v=>v.match==null?1:v.match)).toFixed(2)+')');
  const mb=Object.keys(dur).reduce((a,id)=>a+fs.statSync(path.join(root,'assets/vox',id+'.mp3')).size,0)/1e6;
  ok(mb<9,'all voices '+mb.toFixed(1)+' MB, fetched a scene at a time');

  const srv=http.createServer((q,s)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);s.end();return}
    s.writeHead(200,{'Content-Type':f.endsWith('.mp3')?'audio/mpeg':f.endsWith('.html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
  const port=srv.address().port;
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--autoplay-policy=no-user-gesture-required']});
  const ctx=await browser.newContext({viewport:{width:640,height:360}});await ctx.addInitScript('window.__keepBuf=1;window.__shot=1;window.__testK1=1');
  const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()=='error'&&!/GL Driver|GPU stall|swiftshader|Failed to load resource|NotSupportedError|no supported source/i.test(m.text()))errs.push(m.text())});
  const fetched=[];page.on('request',r=>{if(/assets\/vox\//.test(r.url()))fetched.push(r.url().split('/').pop())});
  await page.goto('http://127.0.0.1:'+port+'/'+path.basename(FILE)+'?go=1&scale=.4&fixed=1&env=day&story=new');
  await page.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const R=await page.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
    audioStart();for(let i=0;i<100&&!AU.ready;i++)await sl(100);
    const mv=()=>MUS.g?MUS.g.gain.value:MUS.el?MUS.el.volume:-1;const out={n:Object.keys(VOXD).length,ready:AU.ready,bus:!!AU.voxBus,duck:!!AU.duck,lines:[],cut:[],late:[],radio:0,musV:[],duckV:[]};
    /* spy: every voice that starts, when, how long, through what */
    const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){if(this.buffer&&this.buffer.duration>.3&&STORY.dlg)this.__t0=AU.ctx.currentTime;return st.apply(this,a)};
    const conn=AudioBufferSourceNode.prototype.connect;AudioBufferSourceNode.prototype.connect=function(n,...a){if(n instanceof BiquadFilterNode&&n.type=='bandpass')this.__radio=1;return conn.call(this,n,...a)};
    const vs=voxStop;window.voxStop=function(){const s=STORY.voxSrc;if(s&&s.__t0!=null){const left=s.buffer.duration-(AU.ctx.currentTime-s.__t0);if(left>.12)out.cut.push([STORY.dlg&&STORY.dlg.i,+left.toFixed(2)])}return vs()};
    /* the prologue again, now that sound is on (the first one ran before the page had sound, as it does before the first tap) */
    storyActorKill();STORY.dlg=null;const sc=STORY_CH[1].steps[0];let done=0;storyScene(sc,()=>{done=1});
    let li=-1,lt=0;const T0=performance.now();
    while(!done&&performance.now()-T0<90000){await sl(50);   /* the game runs on its own clock, in real time like a player sees it */
      const D=STORY.dlg;if(!D)break;const t=(performance.now()-T0)/1000;
      if(D.i!=li){li=D.i;lt=t;const l=D.lines[li];out.lines.push({i:li,who:l&&l[0],id:l&&l[2]&&l[2].id,t:+t.toFixed(2),rec:!!(l&&l[2]&&VOXD[l[2].id])})}
      const s=STORY.voxSrc,cur=out.lines[out.lines.length-1];
      if(s&&s.__t0!=null&&!cur.vt){cur.vt=+(t-cur.t).toFixed(2);cur.vd=+s.buffer.duration.toFixed(2);cur.radio=!!s.__radio;cur.sd=+storyDur(D.lines[D.i]).toFixed(2)}
      if(s&&cur.vt!=null&&!cur.mid&&t-cur.t-cur.vt>.6&&cur.vd>1){cur.mid=1;out.duckV.push(AU.duck.gain.value);out.musV.push(mv())}
    }
    out.done=done;out.cutN=out.cut.length;out.secs=+((performance.now()-T0)/1000).toFixed(1);
    await sl(1500);out.duckAfter=AU.duck.gain.value;out.musAfter=mv();
    /* cached: decoded once */
    const id0=sc.lines.find(l=>l[2]&&VOXD[l[2].id])[2].id;out.cached=!!(STORY.vox[id0]&&STORY.vox[id0].buf);
    /* tapping through: line 0 then at once line 1, only one voice at a time and line 0's stops */
    STORY.dlg=null;storyScene(sc,()=>{});await sl(600);const s0=STORY.voxSrc;storyLine(1);await sl(600);out.tapStop=!!s0&&STORY.voxSrc!==s0;storySceneEnd();out.afterEnd=!STORY.voxSrc;
    /* sound off */
    sndSet(false);await sl(400);out.busOff=AU.voxBus.gain.value;sndSet(true);await sl(400);out.busOn=AU.voxBus.gain.value;
    /* a file that is not there */
    VOXD.nope_00=2;voxLoad('nope_00');await sl(800);out.badOk=!!(STORY.vox.nope_00&&STORY.vox.nope_00.bad);out.badDur=storyDur(['MARGO','A line with no file at all here.',{id:'nope_00'}]);
    return out});
  const voicedLines=R.lines.filter(l=>l.rec);
  ok(R.ready&&R.bus&&R.duck&&R.n==Object.keys(dur).length,'sound on: a voice bus and a duck for the rest; '+R.n+' recorded lines known to the page');
  ok(R.done&&voicedLines.length>=10&&voicedLines.every(l=>l.vd>0),'the prologue plays through with sound: '+voicedLines.length+' recorded lines heard ('+R.secs+' s)');
  ok(voicedLines.every(l=>l.vt!=null&&l.vt<.9),'every voice starts with its subtitle (latest '+Math.max(...voicedLines.map(l=>l.vt||9)).toFixed(2)+' s after it)');
  ok(!R.cutN,'no voice is cut off by the next subtitle'+(R.cutN?' '+JSON.stringify(R.cut):''));
  const gaps=voicedLines.map(l=>{const nx=R.lines.find(q=>q.i==l.i+1);return nx?+(nx.t-l.t-l.vt-l.vd).toFixed(2):null}).filter(g=>g!=null);
  ok(gaps.every(g=>g>-.1&&g<1.2),'natural pacing: the next line comes '+Math.min(...gaps).toFixed(2)+'–'+Math.max(...gaps).toFixed(2)+' s after a voice ends');
  ok(voicedLines.filter(l=>l.who=='STATIC').every(l=>l.radio)&&voicedLines.filter(l=>l.who!='STATIC').every(l=>!l.radio),'DJ Static sounds like a radio, the people at the gas station do not');
  ok(R.duckV.every(v=>v<.8)&&R.duckAfter>.95,'game sounds dip under a voice ('+Math.max(...R.duckV).toFixed(2)+') and come back after ('+R.duckAfter.toFixed(2)+')');
  ok(R.musV.every(v=>v<0||v<=R.musAfter*.5+.01),'music dips under a voice ('+Math.max(...R.musV).toFixed(2)+' vs '+R.musAfter.toFixed(2)+' after)');
  const twice=fetched.filter((u,i)=>fetched.indexOf(u)!=i);
  ok(R.cached&&!twice.length,'each voice file fetched once and reused ('+fetched.length+' fetches, the scene played twice)');
  ok(R.tapStop&&R.afterEnd,'tapping to the next line stops the last voice; ending the scene stops it too');
  ok(R.busOff<.05&&R.busOn>.95,'sound off silences the voices, sound on brings them back');
  ok(R.badOk&&R.badDur>2,'a missing file is skipped and its line is paced by its text');
  /* a new story: the prologue starts before the first tap, with no sound; the first tap starts the sound and the line on screen is voiced from its start */
  const p3=await ctx.newPage();p3.on('pageerror',e=>errs.push(e.message));await p3.goto('http://127.0.0.1:'+port+'/'+path.basename(FILE)+'?go=1&scale=.4&fixed=1&env=day&story=new');
  await p3.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const W=await p3.evaluate(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<50&&!STORY.dlg;i++)await sl(100);const D=STORY.dlg;if(!D)return {};const i0=D.i,t0=D.t,ctx0=!!AU.ctx;
    audioStart();await sl(700);return {ctx0,i0,t0:+t0.toFixed(2),i1:D.i,t1:+D.t.toFixed(2),voice:!!STORY.voxSrc}});
  ok(W.ctx0===false&&W.voice&&W.i1==W.i0&&W.t1<1,'new story: the first tap starts the sound and the line on screen ('+W.i0+') is voiced from its start '+JSON.stringify(W));
  srv.close();
  /* file:// : no voices, the text pacing as before */
  const p2=await ctx.newPage();await p2.goto('file://'+FILE+'?go=1&scale=.4&fixed=1&env=day');await p2.waitForFunction(()=>window.RACER&&window.RACER.BOOT.genMs,null,{timeout:180000});
  const F=await p2.evaluate(()=>{const l=STORY_CH[1].steps[0].lines[3];return {d:storyDur(l),want:Math.max(2.2,Math.min(6.5,1.3+l[1].length*.052)),ctx:!!AU.ctx}});
  ok(!F.ctx&&Math.abs(F.d-F.want)<1e-6,'before the first tap (no sound yet) a line is paced by its text, as before');
  ok(errs.length==0,'no page errors '+errs.slice(0,3).join(' | '));
  for(const l of R.lines)console.log('     '+JSON.stringify(l));
  await browser.close();process.exit(bad?1:0)})();
