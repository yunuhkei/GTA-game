#!/usr/bin/env python3
"""Builds the single self-contained racer file: racer/src/template.html + the numbered src/*.js modules (+ baked car data).
Usage: python3 racer/build.py [out.html]   (default: ../Racer_Prototype.html)"""
import sys,os,glob,re
here=os.path.dirname(os.path.abspath(__file__))
out=sys.argv[1] if len(sys.argv)>1 else os.path.join(here,'Racer_Prototype.html')
tpl=open(os.path.join(here,'src','template.html'),encoding='utf-8').read()
files=sorted(glob.glob(os.path.join(here,'src','[0-9][0-9]_*.js')))
js='\n'.join(open(f,encoding='utf-8').read() for f in files)
assert '</script' not in js
# OPTIMIZATION: the built game is minified with Terser when it is installed (npm install): comments and spaces go, local names shrink.
# Top-level names stay as they are (the tests and the page reach them by name). Set RACER_NOMIN=1 to build unminified (for debugging).
import subprocess,shutil
_ter=os.path.join(here,'node_modules','.bin','terser')
if not os.environ.get('RACER_NOMIN') and os.path.exists(_ter):
  _MK={'/*TEXB64*/':'__TEXB64__:0','/*SFXB64*/':'__SFXB64__:0','/*VOXD*/':'__VOXD__:0','/*SAVE0*/':'__SAVE0__:0'}   # the data markers survive minifying as sentinels, then go back
  for _a,_b in _MK.items():js=js.replace(_a,_b)
  _r=subprocess.run([_ter,'--compress','passes=2','--mangle','--comments','false','--ecma','2020'],input=js.encode('utf-8'),capture_output=True)
  if _r.returncode==0 and len(_r.stdout)>1000:
    _n0=len(js);js=_r.stdout.decode('utf-8');print('minified JS %d -> %d bytes'%(_n0,len(js)))
    for _a,_b in _MK.items():
      _o=js;js=js.replace(_b,_a).replace(_b.replace('"',"'"),_a)
      assert _a in js,'marker lost in minifying: '+_a
  else:
    for _a,_b in _MK.items():js=js.replace(_b,_a)
    print('terser failed, building unminified:',_r.stderr.decode()[:300])
elif not os.environ.get('RACER_NOMIN'):print('(terser not installed: building unminified; run npm install here to shrink the game)')
import base64
# (batch 27) the UI fonts, embedded so the file stays self-contained: Barlow Condensed (SIL OFL) as "RUI", Share Tech Mono (SIL OFL) as "RLCD"
fd=os.path.join(here,'assets','fonts');faces=[]
for fn in sorted(os.listdir(fd)):
  m=re.match(r'(rui|rlcd)-(\d+)(i?)\.woff2$',fn)
  if not m:continue
  b=base64.b64encode(open(os.path.join(fd,fn),'rb').read()).decode()
  faces.append('@font-face{font-family:"%s";font-weight:%s;font-style:%s;font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2")}'%(m.group(1).upper(),m.group(2),'italic' if m.group(3) else 'normal',b))
# (batch 47) photo textures (CC0, Poly Haven): assets/tex/*.jpg become data URLs in TEXB64
td=os.path.join(here,'assets','tex');tex=[]
if os.path.isdir(td):
  for fn in sorted(os.listdir(td)):
    if fn.endswith('.jpg'):tex.append("%s:'data:image/jpeg;base64,%s'"%(fn[:-4],base64.b64encode(open(os.path.join(td,fn),'rb').read()).decode()))
# (batch 56) the recorded sounds and the music are parked for now (the user wants the synthesised sounds back): set REC_AUDIO=True to embed them again
REC_AUDIO=False
# (batch 54) sounds (CC0 / CC-BY, OpenGameArt; see assets/sfx/CREDITS.md): assets/sfx/*.wav|mp3 become base64 strings in SFXB64
sd=os.path.join(here,'assets','sfx');sfx=[]
# (batch 107) the owner asked for sound effects for the things that had none: these are embedded even with REC_AUDIO off (the synthesised engine, wind, tyres, siren and crashes stay)
FX107={'tyrepop','splash','collapse','heli','hornA','hornB','hornC','passby','gravel','land','garage','start','cash','click'}
# (batch 112) the owner asked for more sounds (drifting, crashing, boosting and the rest): recorded crashes, hits, glass, metal, debris, tyre squeal, nitro (the engine and wind stay synthesised)
FX107|={'crashD','crashE','crashF','glassA','glassB','rubble','concrete','chirp','squeal','whoosh'}   # (batch 114) the metal clangs, knocks, scrapes and the nitro recordings are out (the owner heard a metal pan); crashA-C have sheet steel in them
if os.path.isdir(sd):
  for fn in sorted(os.listdir(sd)):
    if (REC_AUDIO or fn.rsplit('.',1)[0] in FX107) and (fn.endswith('.wav') or fn.endswith('.mp3')):sfx.append("%s:'%s'"%(fn.rsplit('.',1)[0],base64.b64encode(open(os.path.join(sd,fn),'rb').read()).decode()))
if '/*SFXB64*/' in js:js=js.replace('/*SFXB64*/',','.join(sfx))
# (batch 109) the owner's save, carried over from the old page's cloud save: assets/save/save0.json (racer.* keys) becomes SAVE0, written into browser storage once (00_save0.js)
sv=os.path.join(here,'assets','save','save0.json')
if '/*SAVE0*/' in js:
  import json as _j
  js=js.replace('/*SAVE0*/',(','.join('%s:%s'%(_j.dumps(k),_j.dumps(v)) for k,v in _j.load(open(sv)).items())) if os.path.isfile(sv) else '')
# (batch 58/139) story voices: assets/vox/<line id>.mp3 are published beside the page (fetched when needed, like the music);
# the page only gets VOXD, each recorded line's length in seconds (assets/vox/durations.json, written by tools/vo_split.py)
vd=os.path.join(here,'assets','vox');vox=[]
if os.path.isfile(os.path.join(vd,'durations.json')):
  import json as _j2
  for k,d in sorted(_j2.load(open(os.path.join(vd,'durations.json'))).items()):
    if os.path.isfile(os.path.join(vd,k+'.mp3')):vox.append("%s:%.2f"%(k,d))
if '/*VOXD*/' in js:js=js.replace('/*VOXD*/',','.join(vox))
# (batch 112) music (CC0, OpenGameArt; see assets/music/CREDITS.md) is no longer embedded: assets/music/*.mp3 are published beside the page and fetched as they are needed (49_sfx.js MUSL)
assert '/*TEXB64*/' in js
js=js.replace('/*TEXB64*/',','.join(tex))
# (batch 57/60) the loading screens: assets/load/ls1-20.jpg (in-engine action shots) go into the template as data URIs
for k in range(1,41):
  f=os.path.join(here,'assets','load','ls%d.jpg'%k)
  if os.path.exists(f):tpl=tpl.replace('url(LS%d)'%k,"url('data:image/jpeg;base64,%s')"%base64.b64encode(open(f,'rb').read()).decode())
assert '/*FONTS*/' in tpl
# (batch 131) online play: PeerJS (MIT, assets/lib/peerjs.min.js) in its own script before the game
_pj=os.path.join(here,'assets','lib','peerjs.min.js')
_pjs=open(_pj,encoding='utf-8').read() if os.path.isfile(_pj) else ''
assert '</script' not in _pjs
tpl=tpl.replace('/*PEERJS*/',_pjs)
html=tpl.replace('/*FONTS*/','\n'.join(faces)).replace('/*SRC*/',js)
# (batch 130) the build's version (00_ver.js): a hash of the page, and version.txt beside it, so the GitHub Pages copy can tell a phone that a newer build is out
import hashlib
_ver=hashlib.sha1(html.encode('utf-8')).hexdigest()[:12]
assert '__RACER_VER__' in html
html=html.replace('__RACER_VER__',_ver)
open(os.path.join(os.path.dirname(os.path.abspath(out)),'version.txt'),'w').write(_ver+'\n')
open(out,'w',encoding='utf-8').write(html)
print('wrote',os.path.normpath(out),len(html),'bytes from',len(files),'modules')
