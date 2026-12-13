'use strict';
/* RECORDED SOUNDS, embedded by build.py as base64 in SFXB64 (sources and licences: racer/assets/sfx/CREDITS.md; all CC0). They are decoded when the audio starts.
   (batch 114) THE MIX, redone after the owner said everything was the same volume and some sounds were wrong:
   - LEVELS like real life (SFX_LV): a crash is the loudest thing in the game and its loudness follows how hard the hit was (strength to the power 1.6, so a knock is a fraction of a crash);
     glass, rubble and tyres sit under it; the engine is steady; buttons and the till are quiet. Everything goes through a compressor (50_ui.js) so the loud ones punch without clipping.
   - POSITION: every sound comes from where it happens. The listener is the camera; the car's own sounds (engine, tyres, nitro, hits, landings) come from a panner that follows the car
     (so in the crash movie the crash is out there where the car is), a building coming down from the building, a horn or a crash out there from that car, the helicopter and the siren from
     where they are (direction only: their level already falls off with distance).
   - REMOVED: the metal clangs and knocks (the "metal pan" the owner heard on poles, lamp posts and small bumps), the falling scrap metal, the metal scrape screech, and the till's ding
     when a building comes down (44_wreck.js pays quietly). Small knocks are a soft synthesised body thump instead; middle hits are the car-crash recordings, damped and quieter.
   - NITRO (new): no more rocket recording: a short rush of air as it lights, then a deep intake roar under the engine that climbs with speed, and a blow-off hiss when it stops (all synthesised,
     like the engine). Plus the tyres rolling on the road (a low rumble growing with speed).
   MUSIC (below): 15 CC0 rock and metal tracks (racer/assets/music/CREDITS.md) in three playlists (race, chase, free), streamed from files beside the page, ducked under big crashes. */
const SFXB64 = {
  /*SFXB64*/
};
const SFX = {buf: {}, ready: false, L: {}, prevBoost: 0};
/* how loud each recording is in the world (the files are all normalised to the same peak; these put them back in proportion) */
const SFX_LV = {
  crashA: 1, crashB: 1, crashC: 1, crashD: 1.15, crashE: 1, crashF: 1.15, glassA: 0.5, glassB: 0.6, rubble: 0.75, concrete: 0.7, collapse: 1.1,
  chirp: 0.45, squeal: 0.55, whoosh: 0.45, land: 0.7, tyrepop: 1, splash: 0.85, heli: 1, gravel: 0.7, hornA: 0.9, hornB: 0.9, hornC: 0.9, passby: 0.6,
  garage: 0.5, start: 0.55, cash: 0.22, click: 0.18
};
function sfxLoad(x) {
  const keys = Object.keys(SFXB64);
  if (!keys.length) return;
  let left = keys.length;
  const done = () => {
    if (--left == 0) sfxInit(x);
  };
  for (const k of keys) {
    try {
      const bin = atob(SFXB64[k]),
        u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const p = x.decodeAudioData(
        u.buffer,
        b => {
          SFX.buf[k] = b;
          done();
        },
        () => done()
      );
      if (p && p.catch) p.catch(() => {});
    } catch (e) {
      done();
    }
  }
}
/* (batch 114) a 3D panner: ref = the distance within which it is at full level, roll = how fast it falls off past that (0: direction only) */
function sfxPanner(x, ref, roll) {
  const p = x.createPanner();
  p.panningModel = 'equalpower';
  p.distanceModel = 'inverse';
  p.refDistance = ref;
  p.rolloffFactor = roll;
  p.maxDistance = 3000;
  return p;
}
function sfxPos(p, x, y, z) {
  if (!p) return;
  if (p.positionX) {
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
  } else if (p.setPosition) p.setPosition(x, y, z);
}
/* every frame: the listener is the camera; the car's panner sits on the car; the helicopter's and the siren's on the nearest of them */
function sfxListen(t) {
  const x = AU.ctx,
    Ls = x.listener;
  if (typeof CAM == 'undefined') return;
  let fx = CAM.tx - CAM.x,
    fy = CAM.ty - CAM.y,
    fz = CAM.tz - CAM.z;
  const fl = Math.hypot(fx, fy, fz);
  if (fl < 1e-3) {
    fx = Math.sin(C.yaw);
    fy = 0;
    fz = -Math.cos(C.yaw);
  } else {
    fx /= fl;
    fy /= fl;
    fz /= fl;
  }
  if (Ls.positionX) {
    Ls.positionX.value = CAM.x;
    Ls.positionY.value = CAM.y;
    Ls.positionZ.value = CAM.z;
    Ls.forwardX.value = fx;
    Ls.forwardY.value = fy;
    Ls.forwardZ.value = fz;
    Ls.upX.value = 0;
    Ls.upY.value = 1;
    Ls.upZ.value = 0;
  } else if (Ls.setPosition) {
    Ls.setPosition(CAM.x, CAM.y, CAM.z);
    Ls.setOrientation(fx, fy, fz, 0, 1, 0);
  }
  sfxPos(AU.car, C.x, C.y + 0.6, C.z);
  if (AU.sirP && typeof TR != 'undefined' && TR.cars) {
    let bd = 1e18,
      bc = null;
    for (const c of TR.cars)
      if (c.alive && c.kind == 1 && c.cm && c.state != 1) {
        const d = (c.x - C.x) ** 2 + (c.z - C.z) ** 2;
        if (d < bd) {
          bd = d;
          bc = c;
        }
      }
    if (bc) sfxPos(AU.sirP, bc.x, (bc.y || C.y) + 1.5, bc.z);
  }
  if (AU.heliP && typeof HELI != 'undefined' && HELI.list.length) {
    let bd = 1e18,
      bh = null;
    for (const h of HELI.list) {
      const d = (h.x - C.x) ** 2 + (h.z - C.z) ** 2;
      if (d < bd) {
        bd = d;
        bh = h;
      }
    }
    if (bh) sfxPos(AU.heliP, bh.x, bh.y || C.y + 60, bh.z);
  }
}
/* (batch 114) the synthesised layers: the tyres rolling on the road and the nitro (an intake roar under the engine and a rush of air), all on the car */
function sfxGraph(x, master, mkNoise) {
  try {
    const rn = mkNoise(),
      rf = x.createBiquadFilter();
    rf.type = 'lowpass';
    rf.frequency.value = 170;
    AU.rollG = x.createGain();
    AU.rollG.gain.value = 0;
    rn.connect(rf);
    rf.connect(AU.rollG);
    AU.rollG.connect(AU.car);
    rn.start();
    /* the nitro roar: a sawtooth an octave under the engine through a low-pass, and air through a band-pass */
    AU.nos = x.createOscillator();
    AU.nos.type = 'sawtooth';
    AU.nos.frequency.value = 40;
    const nl = x.createBiquadFilter();
    nl.type = 'lowpass';
    nl.frequency.value = 380;
    nl.Q.value = 2;
    AU.nosF = nl;
    AU.nosG = x.createGain();
    AU.nosG.gain.value = 0;
    AU.nos.connect(nl);
    nl.connect(AU.nosG);
    AU.nosG.connect(AU.car);
    AU.nos.start();
    const an = mkNoise(),
      af = x.createBiquadFilter();
    af.type = 'bandpass';
    af.frequency.value = 900;
    af.Q.value = 0.8;
    AU.airF = af;
    AU.airG = x.createGain();
    AU.airG.gain.value = 0;
    an.connect(af);
    af.connect(AU.airG);
    AU.airG.connect(AU.car);
    an.start();
  } catch (e) {}
}
/* a looping source with its own gain, silent until audioUpdate turns it up (on the car unless told otherwise) */
function sfxLoop(x, name, out) {
  const b = SFX.buf[name];
  if (!b) return null;
  const s = x.createBufferSource();
  s.buffer = b;
  s.loop = true;
  const g = x.createGain();
  g.gain.value = 0;
  s.connect(g);
  g.connect(out || AU.car || AU.master);
  s.start();
  return {s, g};
}
const SFX_ENG = ['v8idle', 'v8load', 'eng1', 'eng2'],
  SFX_F0 = [65.2, 70.9, 64.9, 76.3],
  SFX_EG = [2.4, 1, 0.85, 0.85],
  SFX_EC = [0.22, 0.5, 0.78, 1.02];
function sfxInit(x) {
  if (!AU.master) return;
  const L = SFX.L;
  L.heli = sfxLoop(x, 'heli', AU.heliP);
  for (const n of ['gravel', 'squeal']) L[n] = sfxLoop(x, n);
  SFX.ic = IMP.n;
  SFX.fx = true;
  sfxStart();
  if (!SFX.buf.v8idle) return;
  L.eng = SFX_ENG.map(n => sfxLoop(x, n)).filter(Boolean);
  for (const n of ['skid', 'wind', 'scrape']) L[n] = sfxLoop(x, n);
  L.siren = sfxLoop(x, 'siren', AU.sirP);
  SFX.ready = L.eng.length == SFX_ENG.length;
}
/* (batch 107) how far the engine has faded back in after being started (0 .. 1), for the recorded and the synthesised engine alike */
function sfxEngK(t) {
  return SFX.startT != null ? Math.min(1, Math.max(0, (t - SFX.startT - 0.5) / 1.4)) : 1;
}
/* a one-shot: name, volume (times its level in SFX_LV), pitch, where it goes (an audio node: by default the car; AU.master for the interface), a delay, a low-pass cut-off */
function sfxPlay(name, vol, rate, out, dl, lp) {
  if (!AU.ready || !SFX.buf[name]) return;
  vol *= SFX_LV[name] || 1;
  if (!(vol > 0.004)) return;
  const x = AU.ctx,
    s = x.createBufferSource();
  s.buffer = SFX.buf[name];
  s.playbackRate.value = rate || 1;
  const g = x.createGain();
  g.gain.value = vol;
  if (lp) {
    const f = x.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    s.connect(f);
    f.connect(g);
  } else s.connect(g);
  g.connect(out && out.connect ? out : AU.car || AU.master);
  s.start(dl ? x.currentTime + dl : 0);
}
/* a sound from a place in the world: from there (its own panner: full level within 10 m, half at about 20 m) */
function sfxAt(name, vol, rate, x, z, y, dl, lp, ref) {
  if (!AU.ready || Math.hypot(x - C.x, z - C.z) > 400) return;
  const p = sfxPanner(AU.ctx, ref || 10, 1);
  sfxPos(p, x, y == null ? C.y + 1 : y, z);
  p.connect(AU.master);
  sfxPlay(name, vol, rate, p, dl, lp);
}
/* the engine being started (the first time the sound comes on, and driving out of a garage): the engine fades in under it */
function sfxStart() {
  if (!SFX.buf.start) return;
  sfxPlay('start', 1, 1);
  SFX.startT = AU.ctx.currentTime;
}
/* a menu or console button (the interface: not in the world) */
function sfxClick() {
  sfxPlay('click', 1, 0.95 + Math.random() * 0.1, AU.master);
}
/* money in or out: the till */
function sfxCash() {
  sfxPlay('cash', 1, 1, AU.master);
}
/* a landing after a jump: the suspension bottoming out on the road, harder for a harder landing */
function sfxLand(imp) {
  if (imp > 3) {
    const k = Math.min(1, (imp - 3) / 14);
    sfxPlay('land', 0.25 + 1.1 * Math.pow(k, 1.3), 0.9 + Math.random() * 0.15);
    if (k > 0.35) sfxThump(0.6 * k);
  }
}
/* a horn from a traffic car (after you hit it or cut it up close): from that car */
function sfxHorn(c) {
  if (!c || !c.alive) return;
  const k = (c.seed | 0) % 3;
  sfxAt(['hornA', 'hornB', 'hornC'][k], [0.6, 0.48, 0.42][k] /* levelled: the three takes differ in loudness */, [1, 0.92, 1.06][(c.seed >> 2) % 3 | 0] || 1, c.x, c.z, (c.y || C.y) + 1);
}
/* the spikes: a tyre bursting and the air going out of it */
function sfxTyrePop() {
  if (!SFX.buf.tyrepop) return false;
  sfxPlay('tyrepop', 1, 1);
  sfxThump(0.45);
  return true;
}
/* a building coming down: concrete and steel falling, over a rumble, from the building (a big thing: loud from further off). dl: after a delay (it has to start falling) */
function sfxCollapse(k, x, z, dl) {
  if (!SFX.buf.collapse) return false;
  dl = dl || 0;
  const at = (n, v, r, d) => (x != null ? sfxAt(n, v, r, x, z, C.y + 6, d + dl, 0, 28) : sfxPlay(n, v, r, null, d + dl));
  at('collapse', 0.6 + 0.5 * k, 0.85 + Math.random() * 0.15, 0);
  if (SFX.buf.rubble) at('rubble', 0.4 + 0.4 * k, 0.8 + Math.random() * 0.1, 0.35);
  sfxThump(k, x, z);
  musDuck(0.4);
  return true;
}
/* (batch 116) a piece of a falling building hitting the ground (44_wreck.js): a crunch of concrete or rubble and a thump from where it lands, harder for a faster fall;
   at most a few a second, so a whole building coming down rumbles all the way down instead of going quiet after the first hit */
function sfxDebris(x, y, z, k) {
  if (!AU.ready || !SFX.buf.rubble) return;
  const t = AU.ctx.currentTime;
  if (t - (SFX.dbT || -9) < 0.14) return;
  SFX.dbT = t;
  sfxAt(Math.random() < 0.5 ? 'rubble' : 'concrete', 0.25 + 0.55 * k, 0.75 + Math.random() * 0.35, x, z, y, 0, 900 + 2500 * k, 22);
  if (k > 0.4 && Math.random() < 0.5) sfxThump(0.35 + 0.4 * k, x, z);
}
/* cars going past you: a whoosh from the spot where they pass, timed to the moment of passing (it is started 0.8 s before, as the sound peaks 1.1 s in), louder the faster they go past; and the horns waiting to sound */
function sfxCars(t, mute) {
  if (typeof TR == 'undefined' || !TR.cars) return;
  const dt = Math.min(0.1, Math.max(0, t - (SFX.ct || t)));
  SFX.ct = t;
  for (const c of TR.cars) {
    if (!c.alive) continue;
    if (c.hornT > 0) {
      c.hornT -= dt;
      if (c.hornT <= 0 && !mute) sfxHorn(c);
    }
    const rx = c.x - C.x,
      rz = c.z - C.z,
      d2 = rx * rx + rz * rz;
    if (d2 > 3600 || (c.pbT && t - c.pbT < 2.5)) continue;
    const vx = (c.vx || 0) - C.vx,
      vz = (c.vz || 0) - C.vz,
      v2 = vx * vx + vz * vz;
    if (v2 < 14 * 14) continue;
    const tca = -(rx * vx + rz * vz) / v2;
    if (tca < 0.6 || tca > 0.85) continue;
    const mx = rx + vx * tca,
      mz = rz + vz * tca,
      miss = Math.hypot(mx, mz);
    if (miss > 5.5) continue;
    c.pbT = t;
    if (mute) continue;
    const v = Math.sqrt(v2);
    sfxAt('passby', Math.min(1, (v / 45) * (1.4 - miss / 6)), Math.max(0.8, Math.min(1.35, 0.75 + v / 70)), C.x + mx, C.z + mz, C.y + 0.8);
    /* a driver you scream past within a couple of metres leans on the horn now and then */
    if (c.kind == 0 && miss < 2.6 && v > 22 && Math.random() < 0.35) c.hornT = 0.5 + Math.random() * 0.3;
  }
}
const sfxPick = a => a[Math.floor(Math.random() * a.length)];
/* a low sub thump (felt more than heard): the weight of a big hit; on the car, or at (x, z) */
function sfxThump(k, x, z) {
  try {
    const c = AU.ctx,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(32, t + 0.35);
    g.gain.setValueAtTime(1.1 * k, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g);
    if (x != null) {
      const p = sfxPanner(c, 10, 1);
      sfxPos(p, x, C.y + 2, z);
      p.connect(AU.master);
      g.connect(p);
    } else g.connect(AU.car || AU.master);
    o.start(t);
    o.stop(t + 0.5);
  } catch (e) {}
}
/* (batch 114) a small knock on the body: a short burst of low, dull noise and a thump (no metal ring) */
function sfxKnock(k) {
  try {
    const c = AU.ctx,
      t = c.currentTime,
      n = AU.mkNoise(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = 'lowpass';
    f.frequency.value = 500 + 900 * k;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25 + 0.9 * k, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12 + 0.1 * k);
    n.connect(f);
    f.connect(g);
    g.connect(AU.car || AU.master);
    n.start(t);
    n.stop(t + 0.3);
    sfxThump(0.25 + 0.5 * k);
  } catch (e) {}
}
/* a hit of strength k (0..1) to your car. (batch 114) Loudness follows strength (k^1.6): a knock is a dull thump, a middle hit a damped crunch, a big one the full crash with glass */
function sfxHit(k) {
  const r = () => 0.9 + Math.random() * 0.18;
  SFX.impT = AU.ctx.currentTime;
  SFX.impK = k;
  const L = Math.pow(k, 1.6);
  if (k > 0.6) {
    sfxPlay(sfxPick(['crashD', 'crashE', 'crashF']), 0.55 + 0.9 * L, r() * 0.95);
    sfxThump(k);
    if (k > 0.75 && Math.random() < 0.75) sfxPlay(sfxPick(['glassA', 'glassB']), 0.5 + 0.4 * k, r(), null, 0.04);
    musDuck(0.35);
  } else if (k > 0.28) {
    sfxPlay(sfxPick(['crashD', 'crashE', 'crashF']), 0.15 + 0.9 * L, r() * 1.1, null, 0, 1400 + 2500 * k);
    sfxKnock(0.6 * k);
    musDuck(0.7);
  } else sfxKnock(0.2 + 1.2 * k);
}
/* a pole or a lamp post knocked down: (batch 114) no metal clang: a dull crunch and a thump */
function sfxClang(sp) {
  if (!SFX.buf.crashD) return false;
  const k = Math.min(1, sp / 40);
  sfxPlay(sfxPick(['crashD', 'crashF']), 0.12 + 0.35 * k, 1.15 + Math.random() * 0.15, null, 0, 1200);
  sfxKnock(0.3 + 0.4 * k);
  SFX.impT = AU.ctx.currentTime;
  SFX.impK = k;
  return true;
}
/* smashing through a building: the crash, concrete and glass giving way, the rubble coming down behind you */
function sfxPunch(k) {
  if (!SFX.buf.concrete) return sfxCollapse(1);
  sfxPlay(sfxPick(['crashD', 'crashE', 'crashF']), 1.5, 0.85 + Math.random() * 0.1);
  sfxPlay('concrete', 1.1, 0.8 + Math.random() * 0.1, null, 0.02);
  sfxPlay(sfxPick(['glassA', 'glassB']), 0.8, 0.9 + Math.random() * 0.15, null, 0.06);
  sfxPlay('rubble', 0.7 + 0.4 * k, 0.9 + Math.random() * 0.1, null, 0.22);
  sfxThump(1);
  musDuck(0.25);
  SFX.impT = AU.ctx.currentTime + 0.3;
  SFX.impK = 2;
  return true;
}
/* a racer you wrecked in an event: a crash out there, from that car */
function sfxTakedown(c) {
  if (!SFX.buf.crashD || !c) return;
  sfxAt(sfxPick(['crashD', 'crashE', 'crashF']), 1.6, 0.95, c.x, c.z, (c.y || C.y) + 1);
  sfxAt(sfxPick(['glassA', 'glassB']), 0.6, 1.05, c.x, c.z, (c.y || C.y) + 1, 0.05);
}
/* a short release of air when the nitro runs out or you let go (a blow-off valve), from the car */
function sfxPsst(k) {
  try {
    const x = AU.ctx,
      t = x.currentTime,
      n = AU.mkNoise(),
      f = x.createBiquadFilter(),
      g = x.createGain();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(4200, t);
    f.frequency.exponentialRampToValueAtTime(1600, t + 0.35);
    f.Q.value = 0.9;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22 * k, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    n.connect(f);
    f.connect(g);
    g.connect(AU.car || AU.master);
    n.start(t);
    n.stop(t + 0.45);
  } catch (e) {}
}
/* (batch 114) the nitro lighting: a rush of air sweeping up and a low thump */
function sfxNosKick() {
  try {
    const x = AU.ctx,
      t = x.currentTime,
      n = AU.mkNoise(),
      f = x.createBiquadFilter(),
      g = x.createGain();
    f.type = 'bandpass';
    f.Q.value = 1.1;
    f.frequency.setValueAtTime(350, t);
    f.frequency.exponentialRampToValueAtTime(2600, t + 0.45);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    n.connect(f);
    f.connect(g);
    g.connect(AU.car || AU.master);
    n.start(t);
    n.stop(t + 0.75);
    sfxThump(0.5);
  } catch (e) {}
}
/* a short synthesised jingle: the end of an event (up for a win, down for a loss); the interface, not the world */
function sfxJingle(win) {
  try {
    const x = AU.ctx,
      t0 = x.currentTime,
      N = win ? [523, 659, 784, 1047] : [440, 370, 311, 247];
    N.forEach((f, i) => {
      const t = t0 + i * (win ? 0.11 : 0.16),
        o = x.createOscillator(),
        o2 = x.createOscillator(),
        g = x.createGain();
      o.type = 'triangle';
      o2.type = 'square';
      o.frequency.value = f;
      o2.frequency.value = f * 2;
      const d = i == N.length - 1 ? 0.6 : 0.16;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);
      const g2 = x.createGain();
      g2.gain.value = 0.18;
      o.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(AU.master);
      o.start(t);
      o2.start(t);
      o.stop(t + d + 0.05);
      o2.stop(t + d + 0.05);
    });
  } catch (e) {}
}
/* every new impact the car took (walls, buildings, poles, banks; traffic and landings have their own sounds): a sound for what it was and how hard */
function sfxImpacts(t, mute) {
  if (SFX.ic == null || IMP.n === SFX.ic) return;
  const k0 = Math.min(IMP.n - SFX.ic, IMP.q.length);
  SFX.ic = IMP.n;
  if (mute) return;
  let best = null;
  for (let i = IMP.q.length - k0; i < IMP.q.length; i++) {
    const r = IMP.q[i];
    if ((r.src == 0 || r.src == 1) && (!best || r.vn > best.vn)) best = r;
  }
  if (!best || best.vn < 2) return;
  const k = Math.min(1, best.vn / 30);
  if (t - (SFX.impT || -9) < (k > 0.5 ? 0.15 : 0.4) && k <= (SFX.impK || 0) * 1.25) return; /* one sound per hit, not one per frame of a scrape */
  if (best.kind == 1) sfxClang(best.vn);
  else if (best.src == 1) {
    sfxKnock(0.2 + 0.6 * k);
    SFX.impT = t;
    SFX.impK = k;
  } else {
    sfxHit(Math.max(0.15, k));
    if (best.kind == 2 && SFX.buf.concrete) sfxPlay('concrete', 0.25 + 0.6 * k, 1.1);
  }
}
/* every frame, with either engine: the helicopter, gravel, a splash, cars going past and horns, the hits, drifting, nitro, a jump, the road */
function sfxFx(t, mute) {
  if (!SFX.fx) return;
  const L = SFX.L,
    set = (o, v, tc) => {
      if (o) o.g.gain.setTargetAtTime(v, t, tc || 0.05);
    },
    rate = (o, v) => {
      if (o) o.s.playbackRate.setTargetAtTime(v, t, 0.05);
    };
  /* the helicopter (recorded rotor), from where it is */
  if (L.heli) {
    if (AU.heliG) AU.heliG.gain.setTargetAtTime(0, t, 0.05);
    set(L.heli, mute || typeof HELI == 'undefined' ? 0 : Math.max(0, 1 - HELI.near / 350) * 0.8 * SFX_LV.heli, 0.2);
  }
  /* off the asphalt: gravel and dirt under the tyres, with speed */
  {
    const off = !mute && C.grounded && !C.onRoad && !(C.wet > 0) ? Math.min(1, C.speed / 22) : 0;
    set(L.gravel, off * 1.3 * SFX_LV.gravel, 0.08);
    rate(L.gravel, 0.8 + Math.min(0.5, C.speed / 60));
  }
  /* (batch 114) the tyres rolling on the road: a low rumble that grows with speed */
  if (AU.rollG) AU.rollG.gain.setTargetAtTime(!mute && C.grounded ? Math.min(0.14, 0.012 + C.speed / 600) : 0, t, 0.1);
  /* into the water */
  if (C.wet > 0 && !SFX.wet && !mute) sfxPlay('splash', Math.min(1.3, 0.5 + C.speed / 30), 0.9);
  SFX.wet = C.wet > 0 ? 1 : 0;
  sfxCars(t, mute);
  sfxImpacts(t, mute);
  /* DRIFTING: a real tyre squeal under the synthesised hiss (which drops back), a chirp as the tail steps out */
  {
    const dr = !mute && C.grounded ? (C.drift > 0.3 || C.dActive ? Math.max(C.drift, Math.min(1, C.slip * 3)) : C.slip > 0.22 && C.speed > 9 ? Math.min(1, (C.slip - 0.22) * 3) : 0) : 0,
      sp = Math.min(1, C.speed / 14);
    if (L.squeal) {
      set(L.squeal, dr * sp * 0.75 * SFX_LV.squeal, dr > 0 ? 0.04 : 0.09);
      rate(L.squeal, 0.88 + 0.22 * Math.min(1, (C.slip || 0) * 2) + Math.min(0.12, C.speed / 400));
      if (AU.tireG) AU.tireG.gain.setTargetAtTime(dr * 0.03, t, 0.05);
    }
    if (dr > 0.45 && (SFX.dr || 0) < 0.2 && C.speed > 10 && t - (SFX.chT || -9) > 0.9) {
      sfxPlay('chirp', 0.6 + 0.4 * sp, 0.92 + Math.random() * 0.16);
      SFX.chT = t;
    }
    SFX.dr = dr;
  }
  /* NITRO (batch 114): a rush of air as it lights, a deep intake roar under the engine while it lasts (higher with speed), a hiss of air when it stops */
  {
    const b = !mute && C.boosting ? 1 : 0;
    if (b && !SFX.bo) {
      sfxNosKick();
      SFX.boT = t;
    } else if (!b && SFX.bo && t - (SFX.boT || 0) > 0.35) sfxPsst(0.8);
    SFX.bo = b;
    if (AU.nosG) {
      const ef = AU.eng ? AU.eng.frequency.value : 80,
        sk = Math.min(1, C.speed / 90);
      AU.nos.frequency.setTargetAtTime(ef * 0.5, t, 0.05);
      AU.nosF.frequency.setTargetAtTime(260 + 500 * sk, t, 0.1);
      AU.nosG.gain.setTargetAtTime(b * (0.1 + 0.06 * sk), t, b ? 0.08 : 0.25);
      AU.airF.frequency.setTargetAtTime(700 + 1400 * sk, t, 0.1);
      AU.airG.gain.setTargetAtTime(b * (0.05 + 0.07 * sk), t, b ? 0.1 : 0.2);
    }
  }
  /* a jump: the air rushing past once the car has been off the ground a moment at speed */
  if (!C.grounded && (C.air || 0) > 0.3 && C.speed > 22 && !SFX.airW && !mute) {
    sfxPlay('whoosh', Math.min(1, 0.3 + C.speed / 120), 0.8 + Math.random() * 0.1);
    SFX.airW = 1;
  } else if (C.grounded) SFX.airW = 0;
}
function sfxUpdate(t, rpm, sp, mute) {
  sfxFx(t, mute);
  if (!SFX.ready) return;
  const L = SFX.L,
    set = (o, v, tc) => {
      if (o) o.g.gain.setTargetAtTime(v, t, tc || 0.05);
    },
    rate = (o, v) => {
      if (o) o.s.playbackRate.setTargetAtTime(v, t, 0.05);
    };
  AU.gain.gain.setTargetAtTime(0, t, 0.05);
  AU.windG.gain.setTargetAtTime(0, t, 0.05);
  AU.tireG.gain.setTargetAtTime(0, t, 0.05);
  if (AU.scrG) AU.scrG.gain.setTargetAtTime(0, t, 0.05);
  if (AU.sirG) AU.sirG.gain.setTargetAtTime(0, t, 0.1);
  /* engine: the four takes cross-faded (equal power) by rpm and pitched to it */
  const f = 55 + rpm * 110,
    thr = IN.thr || IN.auto ? 1 : 0,
    eStart = sfxEngK(t) /* (batch 107) the engine fades in for 1.4 s after it is started */,
    vE = mute ? 0 : eStart * (0.5 + 0.35 * rpm + 0.14 * thr + (C.boosting ? 0.1 : 0));
  let ws = 0;
  const W = SFX_EC.map(c => {
    const w = Math.exp(-Math.pow((rpm - c) / 0.17, 2));
    ws += w;
    return w;
  });
  L.eng.forEach((o, i) => {
    set(o, vE * SFX_EG[i] * Math.sqrt(W[i] / ws), 0.04);
    rate(o, Math.max(0.6, Math.min(2.6, f / SFX_F0[i])));
  });
  /* tyres: drifting, sliding, a hard landing */
  const sk = mute
    ? 0
    : (C.grounded && (C.drift > 0.3 || C.dActive) ? 0.4 * Math.max(C.drift, Math.min(1, C.slip * 3)) : 0) + (C.hit > 3 ? 0.12 : 0);
  set(L.skid, sk * 1.3, 0.05);
  rate(L.skid, 0.85 + 0.3 * Math.min(1, (C.slip || 0) * 2));
  /* wind: with speed, louder in a tow */
  set(L.wind, mute ? 0 : sp * sp * 0.4 * (1 + 1.2 * (C.tow || 0)), 0.1);
  rate(L.wind, 0.75 + 0.6 * sp);
  /* metal on a guard rail */
  {
    const on = C.railT > 0 && !mute;
    set(L.scrape, on ? 0.3 + 0.35 * Math.min(1, C.speed / 45) : 0, on ? 0.015 : 0.06);
    rate(L.scrape, 0.8 + Math.min(0.6, C.speed / 80));
  }
  /* the siren of the nearest chasing cop */
  set(L.siren, mute ? 0 : COP.sirenVol * 0.3, 0.1);
}
/* ---------- music: three playlists picked by what you are doing (batch 112) ----------
   15 CC0 rock and metal tracks (racer/assets/music/CREDITS.md; batch 114) ship as files beside the page (assets/music/rN.mp3), not inside it: each is fetched when it is about to play
   (the artifact host only lets media play from blob: URLs, so fetch -> blob; a local file:// page falls back to the plain URL), the last three are kept.
   RACE in an event, CHASE with the police after you (or in an escape), FREE otherwise. A change of mood that holds for 2.5 s fades the track out over
   about a second and starts one of the new mood; a track that ends is followed by the next of the same mood. Shuffled per mood, never the same track twice running. */
const MUSL = [
  ['r1', 'race'], ['r2', 'race'], ['r3', 'race'], ['r4', 'race'], ['r5', 'race'],
  ['r6', 'chase'], ['r7', 'chase'], ['r8', 'chase'], ['r9', 'chase'], ['r10', 'chase'], ['r11', 'chase'],
  ['r12', 'free'], ['r13', 'free'], ['r14', 'free'], ['r15', 'free']
]; /* (batch 114) rock and metal (the owner asked for rock) */
const MUS = {on: true, el: null, g: null, duck: 1, vol: 0.25, fade: 0, mood: null, want: 'free', wantT: 0, cur: -1, ord: {}, oi: {}, cache: {}, keep: [], tok: 0, dir: 'assets/music/', fails: 0, lt: 0};
try {
  MUS.on = localStorage.getItem('racer.music') != 'off';
} catch (e) {}
/* what the music should be doing now */
function musMood() {
  if (typeof EV != 'undefined' && EV.run) return EV.run.ev && /escape|bust|heat/.test(EV.run.ev.type || '') ? 'chase' : 'race';
  if (typeof COP != 'undefined' && COP.heat > 0) return 'chase';
  return 'free';
}
function musStart(x) {
  if (MUS.el || !MUSL.length || !AU.master) return;
  try {
    const el = (MUS.el = new Audio());
    el.preload = 'auto';
    el.addEventListener('ended', () => MUS.cur >= 0 && musPlay(MUS.mood || musMood()));
    el.addEventListener('error', () => {
      if (MUS.unlock) return;
      if (++MUS.fails < 6) setTimeout(() => musPlay(MUS.mood || musMood()), 1500);
    });
    /* (batch 116) PHONES: a phone only lets a page start a sound element from a tap. The first track arrives later (it is fetched), so the element is started right now,
       inside the tap that turned the sound on, with a moment of silence; after that the phone lets it play anything. And any later tap starts it again if it is
       meant to be playing and the phone stopped it (a call, the app in the background). */
    MUS.unlock = 1;
    el.src = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQgAAAAAAAAAAAAAAA==';
    const pu = el.play();
    if (pu && pu.then) pu.then(() => (MUS.unlock = 0), () => (MUS.unlock = 0));
    else MUS.unlock = 0;
    const kick = () => {
      if (x.state == 'suspended' && x.resume) x.resume().catch(() => {});
      if (MUS.on && MUS.el && MUS.cur >= 0 && MUS.el.paused && !document.hidden) MUS.el.play().catch(() => {});
    };
    for (const ev of ['touchend', 'click', 'keydown']) window.addEventListener(ev, kick, true);
    try {
      const src = x.createMediaElementSource(el);
      MUS.g = x.createGain();
      MUS.g.gain.value = 0;
      src.connect(MUS.g);
      MUS.g.connect(x.destination);
    } catch (e) {
      MUS.g = null;
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) el.pause();
      else if (MUS.on && el.src) el.play().catch(() => {});
    });
    MUS.want = musMood();
    musPlay(MUS.want);
  } catch (e) {
    MUS.el = null;
  }
}
/* the next track of a mood (shuffled, not the one just played) */
function musPick(mood) {
  const ids = [];
  MUSL.forEach((m, i) => {
    if (m[1] == mood) ids.push(i);
  });
  if (!ids.length) return -1;
  let o = MUS.ord[mood];
  if (!o || MUS.oi[mood] >= o.length) {
    o = MUS.ord[mood] = ids.sort(() => Math.random() - 0.5);
    if (o.length > 1 && o[0] == MUS.cur) o.push(o.shift());
    MUS.oi[mood] = 0;
  }
  return o[MUS.oi[mood]++];
}
/* a track's playable URL: fetched into a blob (kept for the last three), or the file's own URL if fetch is not allowed (file://) */
function musUrl(i, cb) {
  if (MUS.cache[i]) return cb(MUS.cache[i]);
  const u = MUS.dir + MUSL[i][0] + '.mp3';
  const plain = () => cb(location.protocol == 'file:' ? u : null);
  if (location.protocol == 'file:') return plain(); /* (a page opened from disk cannot fetch; it plays the file directly) */
  try {
    fetch(u)
      .then(r => (r.ok ? r.blob() : Promise.reject()))
      .then(b => {
        const bu = URL.createObjectURL(b.type ? b : new Blob([b], {type: 'audio/mpeg'}));
        MUS.cache[i] = bu;
        MUS.keep.push(i);
        while (MUS.keep.length > 3) {
          const k = MUS.keep.shift();
          if (k != i && MUS.cache[k]) {
            URL.revokeObjectURL(MUS.cache[k]);
            delete MUS.cache[k];
          }
        }
        cb(bu);
      })
      .catch(plain);
  } catch (e) {
    plain();
  }
}
function musPlay(mood) {
  if (!MUS.el) return;
  const i = musPick(mood),
    tok = ++MUS.tok;
  MUS.mood = mood;
  if (i < 0) return;
  musUrl(i, u => {
    if (tok != MUS.tok || !MUS.el) return;
    if (!u) {
      if (++MUS.fails < 6) setTimeout(() => tok == MUS.tok && musPlay(mood), 3000);
      return;
    }
    MUS.cur = i;
    MUS.el.src = u;
    MUS.fade = 0;
    if (MUS.on) MUS.el.play().catch(() => {});
  });
}
/* (batch 129) SOUND: every sound effect (engine, crashes, sirens, the interface) goes through AU.master, so the SOUND switch turns that to 0; the music has its own
   gain (MUS.g) and switch. Both switches are in the pause console. Saved ('racer.sound'). */
const SND = {on: true};
try {
  SND.on = localStorage.getItem('racer.sound') != 'off';
} catch (e) {}
function sndSet(v) {
  SND.on = !!v;
  try {
    localStorage.setItem('racer.sound', SND.on ? 'on' : 'off');
  } catch (e) {}
  if (AU.master && AU.ctx) AU.master.gain.setTargetAtTime(SND.on ? 0.5 : 0, AU.ctx.currentTime, 0.03);
  if (AU.voxBus && AU.ctx) AU.voxBus.gain.setTargetAtTime(SND.on ? 1 : 0, AU.ctx.currentTime, 0.03);
}
function musNext() {
  musPlay(MUS.mood || musMood());
}
function musSet(v) {
  MUS.on = !!v;
  try {
    localStorage.setItem('racer.music', MUS.on ? 'on' : 'off');
  } catch (e) {}
  if (!MUS.el) return;
  if (MUS.on && MUS.el.src) MUS.el.play().catch(() => {});
  else MUS.el.pause();
}
function musDuck(d) {
  MUS.duck = Math.min(MUS.duck, d);
}
/* the music sits under the car; quieter in the pause menu, ducked under a crash and recovering over a second or two; it follows the mood */
function musUpdate(t, mute) {
  if (!MUS.el) return;
  const dt = Math.min(0.1, Math.max(0, t - (MUS.lt || t)));
  MUS.lt = t;
  const w = musMood();
  if (w != MUS.want) {
    MUS.want = w;
    MUS.wantT = 0;
  } else MUS.wantT += dt;
  const change = MUS.want != MUS.mood && MUS.wantT > (MUS.want == 'free' ? 4 : 1.5); /* into a race or a chase quickly, back to cruising after a few calm seconds */
  if (change) {
    MUS.fade = Math.max(0, MUS.fade - dt * 1.1);
    if (MUS.fade <= 0.02) musPlay(MUS.want);
  } else MUS.fade = Math.min(1, MUS.fade + dt * 0.8);
  MUS.duck = Math.min(1, MUS.duck + 0.012);
  const v = MUS.on ? MUS.vol * (mute ? 0.6 : 1) * MUS.duck * MUS.fade * (MUS.mood == 'free' ? 0.85 : 1) * (typeof STORY != 'undefined' && STORY.voxSrc ? 0.4 : 1) : 0; /* (batch 139) music dips under a story voice */
  if (MUS.g) MUS.g.gain.setTargetAtTime(v, t, 0.08);
  else MUS.el.volume = Math.min(1, v);
}
