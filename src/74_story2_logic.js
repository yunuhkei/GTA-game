/* ===== story mode: running the story (split out of 74_story.js; the build joins the files in name order) ===== */
/* ---- saving ---- */
function storyLoad() {
  try {
    const j = JSON.parse(localStorage.getItem(STORY.key) || 'null');
    if (j) {
      STORY.ch = j.ch || 1;
      STORY.step = j.step | 0;
      STORY.car = j.car || 'cc_h_warden';
      STORY.cars = j.cars || {cc_h_warden: 1};
      if (STORY.cars.cc_n_magnet && STORY.ch == 1) {
        delete STORY.cars.cc_n_magnet;
        STORY.cars.cc_n_drifter = 1;
        if (STORY.car == 'cc_n_magnet') STORY.car = 'cc_n_drifter';
      }
      /* the old prize */ STORY.pos = j.pos || null;
      STORY.done = !!j.done;
      STORY.open = !!j.open;
      STORY.flags = j.flags || {};
      storyFixOld();
    }
  } catch (e) {}
}
function storyFixOld() {
  if (STORY.done && STORY_CH[STORY.ch + 1]) STORY.done = false;
  let last = null;
  for (const ch in STORY_CH) {
    const steps = STORY_CH[ch].steps;
    steps.forEach((q, i) => {
      if (q.k == 'unlock' && (+ch < STORY.ch || (+ch == STORY.ch && i < STORY.step))) {
        STORY.cars[q.car] = 1;
        last = q.car;
      }
    });
  }
  if (last) STORY.car = last;
}
function storySave() {
  try {
    localStorage.setItem(
      STORY.key,
      JSON.stringify({
        ch: STORY.ch,
        step: STORY.step,
        car: STORY.car,
        cars: STORY.cars,
        pos: STORY.pos,
        done: STORY.done,
        open: STORY.open,
        flags: STORY.flags
      })
    );
  } catch (e) {}
}
function storyReset() {
  STORY.ch = 1;
  STORY.step = 0;
  STORY.car = 'cc_h_warden';
  STORY.cars = {cc_h_warden: 1};
  STORY.pos = null;
  STORY.done = false;
  STORY.open = false;
  STORY.flags = {};
  storySave();
}
const storyStep = () => {
  const ch = STORY_CH[STORY.ch];
  return ch && ch.steps[STORY.step];
};
function storyLabel() {
  storyLoad();
  const ch = STORY_CH[STORY.ch];
  if (!ch) return 'STORY';
  const n = ch.steps.filter(s => s.k == 'ev').length,
    d = ch.steps.slice(0, STORY.step).filter(s => s.k == 'ev').length;
  return STORY.step == 0 ? 'Drive' : 'Continue';
}
/* ---- places ---- */
function storyRoadPt(x, z) {
  /* the nearest point of a drivable road, and its direction */ let best = null,
    bd = 1e18;
  for (const r of ROADS) {
    if (r.style == 2 || r.style == 5) continue;
    for (let i = 1; i < r.n - 1; i += 2) {
      const d = (r.X[i] - x) ** 2 + (r.Z[i] - z) ** 2;
      if (d < bd) {
        bd = d;
        best = {r, i};
      }
    }
  }
  return best;
}
function storyAlong(rp, dist, dir) {
  /* a point dist metres along the road from rp, in direction dir (+1 / -1 in sample order) */ const r = rp.r,
    ds = r.ds || r.len / r.n,
    i = Math.max(1, Math.min(r.n - 2, Math.round(rp.i + (dir * dist) / ds))),
    t = _tan(r, i);
  return {x: r.X[i], z: r.Z[i], y: r.Y[i], yaw: Math.atan2(t[0] * dir, -t[1] * dir)};
}
function storyGas() {
  /* Margo's: the gas station on the coast road just south of Pacifica */ let best = null;
  for (const s of RSTOPS) {
    if (s.kind !== 0) continue;
    const d = Math.hypot(s.x + 1794, s.z - 2027);
    if (!best || d < best.d) best = {s, d};
  }
  const s = best ? best.s : {x: -1794, z: 2027},
    rp = storyRoadPt(s.x, s.z),
    t = _tan(rp.r, rp.i);
  let yaw = Math.atan2(t[0], -t[1]);
  /* face south-east, down the coast towards the first race */ const a = storyAlong(rp, 200, 1);
  if (Math.hypot(a.x + 1464, a.z - 2317) > Math.hypot(storyAlong(rp, 200, -1).x + 1464, storyAlong(rp, 200, -1).z - 2317)) yaw += Math.PI;
  /* on the forecourt, between the pumps and the road */ const px = s.x + (rp.r.X[rp.i] - s.x) * 0.42,
    pz = s.z + (rp.r.Z[rp.i] - s.z) * 0.42;
  return {x: px, z: pz, y: terrainH(px, pz), yaw};
}
function storyPlace(p) {
  carPlace(p.x, p.z, p.yaw, p.y + 0.5);
  C.vx = C.vz = 0;
  C.camYaw = p.yaw;
  camStep(0, true);
}
/* ---- begin / continue ---- */
function storyBegin(fresh) {
  storyLoad();
  if (fresh) storyReset();
  if (!STORY.on) STORY.freeCar = CARSEL.cur;
  STORY.on = true;
  STORY.radio = [];
  STORY.rcur = null;
  STORY.dlg = null;
  STORY.st = {};
  if (!STORY.open) {
    const i = CAR_ROSTER.findIndex(d => d.id == STORY.car);
    if (i >= 0) carSelect(i);
  }
  if (STORY.step == 0 || !STORY.pos) storyPlace(storyGas());
  else storyPlace(STORY.pos);
  STORY.title = 3.2;
  COP.on = true;
}
/* back to free roam from the pause menu: the story is saved where it is; your free-roam car comes back */
function storyLeave() {
  if (!STORY.on) return;
  if (EV.run && EV.run.ev.story) evQuit();
  if (STORY.dlg) {
    STORY.dlg = null;
    STORY.camOn = false;
    storyActorKill();
    voxStop();
  }
  STORY.radio = [];
  STORY.rcur = null;
  STORY.curEv = null;
  if (EV.card && EV.card.story) EV.card = null;
  STORY.pos = {x: C.x, z: C.z, y: C.y, yaw: C.yaw};
  storySave();
  STORY.on = false;
  navClear();
  if (STORY.freeCar != null) {
    carSelect(STORY.freeCar);
    carSave();
  }
  safeToast('FREE ROAM  ·  story saved', 2.5);
}
/* a step can depend on a choice: if:'flag' / ifNot:'flag' */
const storyOk = s => !s || ((!s.if || STORY.flags[s.if]) && (!s.ifNot || !STORY.flags[s.ifNot]));
function storyAdvance() {
  const ch = STORY_CH[STORY.ch];
  do {
    STORY.step++;
  } while (ch && ch.steps[STORY.step] && !storyOk(ch.steps[STORY.step]));
  STORY.st = {};
  STORY.pos = {x: C.x, z: C.z, y: C.y, yaw: C.yaw};
  storySave();
}
/* ---- the radio: lines over your driving ---- */
function storyRadio(lines) {
  if (!lines) return;
  voxPreload(lines);
  for (const l of lines) STORY.radio.push(l);
}
const storyDur = l => {
  const id = l[2] && l[2].id,
    v = STORY.vox[id],
    d = (v && v.duration) || (AU.ctx && VOXD[id]) || 0; /* (batch 139) a recorded line lasts as long as its voice */
  return d ? Math.max(1.6, d + 0.45 + (STORY.voxL === l ? STORY.voxLate : 0)) : Math.max(2.2, Math.min(6.5, 1.3 + l[1].length * 0.052)); /* a voice that started late (still loading) keeps its subtitle up to its end */
};
/* ---- scenes ---- */
function storyScene(sc, onDone) {
  const rp = storyRoadPt(C.x, C.z),
    rx = Math.cos(C.yaw),
    rz = Math.sin(C.yaw);
  /* the cameras stay on the road side (buildings and pumps are on the other) */ const side =
    rp && Math.hypot(rp.r.X[rp.i] - C.x, rp.r.Z[rp.i] - C.z) > 3
      ? (rp.r.X[rp.i] - C.x) * rx + (rp.r.Z[rp.i] - C.z) * rz >= 0
        ? 1
        : -1
      : 1;
  STORY.dlg = {lines: sc.lines, i: -1, t: 0, onDone, anchor: {x: C.x, z: C.z, y: C.y, yaw: C.yaw, side}};
  STORY.camOn = true;
  STORY.shot = 'front';
  STORY.shotT = 0;
  STORY.radio = [];
  STORY.rcur = null;
  if (sc.actor) storyActorSpawn(sc.actor);
  voxPreload(sc.lines);
  storyLine(0);
}
function storyLine(i) {
  const D = STORY.dlg;
  if (!D) return;
  D.i = i;
  D.t = 0;
  const l = D.lines[i];
  if (!l) {
    storySceneEnd();
    return;
  }
  const o = l[2] || {};
  if (o.s) {
    STORY.shot = o.s;
    STORY.shotT = 0;
  }
  if (o.a == 'actorGo') storyActorGo();
  else if (o.a == 'actorLeave') storyActorLeave();
  voxPlay(l);
}
function storySceneEnd() {
  const D = STORY.dlg;
  STORY.dlg = null;
  STORY.camOn = false;
  storyActorKill();
  IN.brk = 0;
  voxStop();
  camStep(0, true);
  if (D && D.onDone) D.onDone();
}
/* the actor: a racer car driven along a short route (Jules pulling in, Jules leaving) */
function storyActorSpawn(a) {
  storyActorKill();
  const pc = RACER_POOL.find(p => p.id == a.car);
  if (!pc) return;
  const A = {x: C.x, z: C.z, yaw: C.yaw},
    rp = storyRoadPt(A.x, A.z);
  if (!rp) return;
  const t = _tan(rp.r, rp.i),
    dir = t[0] * Math.sin(A.yaw) - t[1] * Math.cos(A.yaw) >= 0 ? 1 : -1,
    sk = {grip: 12, vmax: 17, vtop: 17, acc: 6, brk: 10, type: pc.type, col: pc.col, car: pc.id, nitro: 0};
  let s, g;
  if (a.place == 'behind') {
    s = storyAlong(rp, 120, -dir);
    s.yaw += Math.PI;
    g = {x: A.x, z: A.z};
  } /* behind you, facing you */ else {
    s = storyAlong(rp, 46, dir);
    g = storyAlong(rp, 52, dir);
  }
  const Rt = evRoute(s, g.x, g.z);
  if (!Rt) return;
  const c = racerSpawn(Rt, 0, 0, 0, sk, 0);
  if (!c) return;
  c.race.name = a.name;
  c.race.who = 'JULES';
  STORY.actor = {c, sk, dir, rp};
}
function storyActorGo() {
  const A = STORY.actor;
  if (A && A.c.alive && A.c.race) A.c.race.go = true;
}
function storyActorLeave() {
  const A = STORY.actor;
  if (!A || !A.c.alive) return;
  const c = A.c,
    rp = storyRoadPt(c.x, c.z);
  if (!rp) return;
  const t = _tan(rp.r, rp.i),
    dir = t[0] * Math.sin(c.yaw) - t[1] * Math.cos(c.yaw) >= 0 ? 1 : -1,
    g = storyAlong(rp, 420, dir);
  const Rt = evRoute({x: c.x, z: c.z, yaw: c.yaw}, g.x, g.z);
  if (!Rt) return;
  trKill(c, 0);
  c.race = null;
  const sk = Object.assign({}, A.sk, {vmax: 24, vtop: 24, acc: 8});
  const n = racerSpawn(Rt, 0, 0, 0, sk, 0);
  if (n) {
    n.race.go = true;
    n.race.name = 'JULES';
    n.race.who = 'JULES';
    A.c = n;
    A.leaving = 1;
  }
}
function storyActorKill() {
  const A = STORY.actor;
  if (A && A.c && A.c.alive) {
    A.c.race = null;
    trKill(A.c, 0);
  }
  STORY.actor = null;
}
/* the scene camera: a few framings round your car, the actor, or both */
function storyCam() {
  const D = STORY.dlg,
    A = D ? D.anchor : {x: C.x, z: C.z, y: C.y, yaw: C.yaw},
    t = STORY.shotT,
    fx = Math.sin(A.yaw),
    fz = -Math.cos(A.yaw),
    rx = Math.cos(A.yaw) * (A.side || 1),
    rz = Math.sin(A.yaw) * (A.side || 1);
  const P = {x: lerp(C.px, C.x, R.alpha), y: lerp(C.py, C.y, R.alpha), z: lerp(C.pz, C.z, R.alpha)},
    ac = STORY.actor && STORY.actor.c && STORY.actor.c.alive ? STORY.actor.c : null,
    Q = ac ? {x: lerp(ac.px, ac.x, R.alpha), y: lerp(ac.py, ac.y, R.alpha), z: lerp(ac.pz, ac.z, R.alpha), yaw: ac.yaw} : null;
  const set = (x, y, z, tx, ty, tz, fov) => {
    CAM.x = x;
    CAM.y = Math.max(y, terrainH(x, z) + 0.6);
    CAM.z = z;
    CAM.tx = tx;
    CAM.ty = ty;
    CAM.tz = tz;
    CAM.fov = fov || 0.8;
  };
  const sh = STORY.shot;
  if (sh == 'actor' && Q) {
    const qx = Math.sin(Q.yaw),
      qz = -Math.cos(Q.yaw),
      qrx = Math.cos(Q.yaw),
      qrz = Math.sin(Q.yaw);
    set(Q.x + qx * 6.5 + qrx * 3.2, Q.y + 1.3, Q.z + qz * 6.5 + qrz * 3.2, Q.x, Q.y + 0.7, Q.z, 0.85);
    return;
  }
  if (sh == 'two' && Q) {
    const mx = (P.x + Q.x) / 2,
      mz = (P.z + Q.z) / 2,
      dx = Q.x - P.x,
      dz = Q.z - P.z,
      l = Math.hypot(dx, dz) || 1,
      nx = -dz / l,
      nz = dx / l,
      d = Math.max(9, l * 0.9);
    set(mx + nx * d, P.y + 2.4, mz + nz * d, mx, P.y + 0.8, mz, 0.9);
    return;
  }
  if (sh == 'side') {
    set(P.x + rx * (7 - t * 0.15), P.y + 1.25, P.z + rz * (7 - t * 0.15), P.x + fx * 0.6, P.y + 0.75, P.z + fz * 0.6, 0.8);
    return;
  }
  if (sh == 'wide') {
    set(P.x + rx * 15 + fx * 12, P.y + 3.2, P.z + rz * 15 + fz * 12, P.x - fx * 2, P.y + 1, P.z - fz * 2, 0.85);
    return;
  }
  if (sh == 'high') {
    const a = A.yaw + 0.6 + t * 0.05;
    set(P.x - Math.sin(a) * 15, P.y + 8.5, P.z + Math.cos(a) * 15, P.x, P.y + 0.5, P.z, 0.9);
    return;
  }
  if (sh == 'grid') {
    set(P.x + fx * (19 - t * 0.4) - rx * 2.4, P.y + 2.0, P.z + fz * (19 - t * 0.4) - rz * 2.4, P.x - fx * 8, P.y + 0.8, P.z - fz * 8, 0.85);
    return;
  }
  if (sh == 'rear') {
    set(P.x - fx * 7 + rx * 1.2, P.y + 1.7, P.z - fz * 7 + rz * 1.2, P.x + fx * 6, P.y + 0.9, P.z + fz * 6, 0.85);
    return;
  }
  /* front: a low three-quarter on the nose, drifting slowly */ set(
    P.x + fx * (5.6 + t * 0.12) + rx * 3.1,
    P.y + 1.05,
    P.z + fz * (5.6 + t * 0.12) + rz * 3.1,
    P.x,
    P.y + 0.65,
    P.z,
    0.78
  );
}
/* ---- voices (when recorded lines exist) ----
   (batch 139) the recorded lines (Runway text to speech, story/vo_batches.json) are files beside the page, assets/vox/<line id>.mp3,
   like the music: fetched when a scene or a radio call starts, decoded once and kept (STORY.vox), so a retry or a replay
   costs nothing. VOXD (written by build.py) lists the recorded lines with their length, so a line is paced to its voice even
   before the file arrives. Under a voice the music and the game's sounds dip (AU.duck, MUS); the voice itself goes round the duck. */
function voxLoad(id, cb) {
  if (!id || !VOXD[id] || !AU.ctx) return;
  const v = STORY.vox[id] || (STORY.vox[id] = {});
  if (v.buf) {
    if (cb) cb(v.buf);
    return;
  }
  if (cb) (v.cbs || (v.cbs = [])).push(cb);
  if (v.req || v.bad) return;
  v.req = 1;
  try {
    fetch('assets/vox/' + id + '.mp3')
      .then(r => {
        if (!r.ok) throw 0;
        return r.arrayBuffer();
      })
      .then(a => new Promise((ok, no) => AU.ctx.decodeAudioData(a, ok, no)))
      .then(b => {
        v.buf = b;
        v.duration = b.duration;
        const c = v.cbs || [];
        v.cbs = null;
        for (const f of c) f(b);
      })
      .catch(() => {
        v.bad = 1;
        v.cbs = null;
      });
  } catch (e) {
    v.bad = 1;
  }
}
function voxPreload(lines) {
  if (lines) for (const l of lines) voxLoad(l[2] && l[2].id);
}
function voxDuck(on) {
  const x = AU.ctx;
  if (AU.duck && x) AU.duck.gain.setTargetAtTime(on ? 0.45 : 1, x.currentTime, on ? 0.05 : 0.25);
}
function voxPlay(l) {
  voxStop();
  const id = l[2] && l[2].id;
  if (!id || !VOXD[id] || !AU.ready || !AU.ctx) return;
  const x = AU.ctx,
    tok = (STORY.voxTok = (STORY.voxTok || 0) + 1),
    t0 = performance.now();
  voxLoad(id, b => {
    /* only the line still on screen, and not a voice that turns up long after its subtitle */
    if (STORY.voxTok != tok || performance.now() - t0 > 900) return;
    const s = x.createBufferSource();
    s.buffer = b;
    let n = s;
    if (l[0] == 'STATIC' || (l[2] && l[2].r)) {
      const f = x.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1700;
      f.Q.value = 0.7;
      s.connect(f);
      n = f;
    }
    const g = x.createGain();
    g.gain.value = AU.voxBus ? 1.1 : 1.4;
    n.connect(g);
    g.connect(AU.voxBus || AU.master);
    s.onended = () => {
      if (STORY.voxSrc == s) {
        STORY.voxSrc = null;
        voxDuck(0);
      }
    };
    s.start();
    STORY.voxSrc = s;
    STORY.voxL = l;
    STORY.voxLate = (performance.now() - t0) / 1000;
    voxDuck(1);
  });
}
function voxWake() {
  /* sound starts with the first tap: the scene on screen then (the prologue) gets its voices from the line it is on */
  if (!STORY.dlg) return voxPreload(STORY.radio);
  const D = STORY.dlg,
    l = D.lines[D.i];
  voxPreload(D.lines);
  if (l && l[2] && VOXD[l[2].id] && !STORY.voxSrc) {
    D.t = 0;
    voxPlay(l);
  }
}
function voxStop() {
  STORY.voxTok = (STORY.voxTok || 0) + 1;
  if (STORY.voxSrc) {
    const s = STORY.voxSrc;
    STORY.voxSrc = null;
    try {
      s.stop();
    } catch (e) {}
    voxDuck(0);
  }
}
/* ---- events ---- */
function storyStartEv(step, retry) {
  if (!retry && typeof copEventBlock == 'function' && copEventBlock()) return; /* (batch 138) lose the police first */
  const d = Object.assign({id: 'story_c' + STORY.ch + '_' + step.id, story: 1, minLen: 300}, step.def);
  if (step.here) d.at = {x: C.x, z: C.z, y: C.y, yaw: C.yaw};
  if (typeof DIFF != 'undefined' && d.type == 'escape') d.stars = Math.min(5, d.stars + (DIFF.lv == 2 ? 1 : 0));
  const ev = evBuild(d);
  if (!ev) {
    safeToast('ROUTE NOT FOUND', 2);
    return;
  }
  {
    const si = CAR_ROSTER.findIndex(q => q.id == STORY.car);
    if (si >= 0 && si != CARSEL.cur) {
      if (STORY.prevCar == null) STORY.prevCar = CARSEL.cur;
      carSelect(si);
    }
  }
  /* story jobs are driven in your story car */ if (d.medalK) {
    ev.gold *= d.medalK;
    ev.silver *= d.medalK;
    ev.bronze *= d.medalK;
  }
  STORY.curEv = ev;
  EV.card = null;
  evStart(ev);
  if (step.pre && !retry && EV.run) {
    EV.run.hold = true;
    storyScene({lines: step.pre}, () => {
      if (EV.run) EV.run.hold = false;
    });
  }
}
function storyEvDone(ev, ok, o) {
  const step = storyStep();
  if (!STORY.on || !step || step.k != 'ev' || ev !== STORY.curEv) return;
  STORY.curEv = null;
  if (STORY.prevCar != null && STORY.open) {
    carSelect(STORY.prevCar);
    STORY.prevCar = null;
    carSave();
  }
  const card = EV.card || EV.pending;
  const pass = ok && (step.need == 'win' ? o.place == 1 : step.need == 'medal' ? o.medal >= 1 : true);
  if (pass) {
    storyAdvance();
    if (card) {
      card.title = step.need == 'escape' ? 'ESCAPED' : 'YOU WON';
      card.btns = [
        {
          label: 'CONTINUE',
          col: '#ff7a1a',
          act: () => {
            EV.card = null;
            storyAfterWin(step);
          }
        }
      ];
    } else storyAfterWin(step);
  } else {
    if (card) {
      if (ok) card.lines.unshift([step.need == 'win' ? 'WIN THE RACE TO MOVE ON' : 'GET A MEDAL TO MOVE ON', '#ffc23d']);
      card.title = 'TRY AGAIN';
      card.btns = [
        {
          label: 'RETRY',
          col: '#ff7a1a',
          act: () => {
            EV.card = null;
            storyStartEv(step, true);
          }
        },
        {
          label: 'LATER',
          col: '#8a94a6',
          act: () => {
            EV.card = null;
          }
        }
      ];
    }
    storyRadio(step.lose);
  }
}
function storyAfterWin(step) {
  if (step.winScene) storyScene(step.winScene, () => {});
  else storyRadio(step.win);
}
function storyBrief(step) {
  const t = {race: 'RACE', trial: 'TIME TRIAL', escape: 'ESCAPE', death: 'DEATH RACE', rage: 'TAKEDOWN'}[step.def.type] || 'EVENT',
    need =
      {
        win: 'Finish first',
        medal: step.def.type == 'death' ? 'Score a medal (wrecks and your place)' : 'Get a medal (bronze or better)',
        escape: 'Lose the cops'
      }[step.need] || '';
  const lines = [
    [step.obj, '#fff'],
    ['To move on: ' + need, '#ffc23d']
  ];
  if (step.def.lineup)
    lines.push([
      'Racers: ' +
        step.def.lineup
          .filter(l => !l.ally)
          .map(l => l.name)
          .join(', ') +
        (step.def.lineup.some(l => l.ally)
          ? '  ·  on your side: ' +
            step.def.lineup
              .filter(l => l.ally)
              .map(l => l.name)
              .join(', ')
          : ''),
      'rgba(233,230,220,.75)'
    ]);
  return {
    offer: 1,
    story: 1,
    title: 'STORY  ·  ' + t,
    sub: step.def.name,
    lines,
    btns: [
      {label: 'START', col: '#ff7a1a', act: () => storyStartEv(step, false)},
      {
        label: 'NOT NOW',
        col: '#8a94a6',
        act: () => {
          EV.card = null;
          STORY.st.dismiss = 1;
        }
      }
    ]
  };
}
/* ---- every step of the world ---- */
function storyTick(dt) {
  if (!STORY.on) return;
  if (STORY.title > 0) STORY.title -= dt;
  /* the radio */ if (!STORY.dlg) {
    if (!STORY.rcur && STORY.radio.length) {
      STORY.rcur = {l: STORY.radio.shift(), t: 0};
      voxPlay(STORY.rcur.l);
    }
    if (STORY.rcur) {
      STORY.rcur.t += dt;
      if (STORY.rcur.t > storyDur(STORY.rcur.l)) STORY.rcur = null;
    }
  }
  /* a scene: the car rolls to a stop, the lines play */ const D = STORY.dlg;
  if (D) {
    STORY.shotT += dt;
    IN.thr = 0;
    IN.brk = 1;
    IN.nitro = 0;
    if (!EV.run || EV.run.t < 0) {
      C.vx *= Math.exp(-dt * 2.5);
      C.vz *= Math.exp(-dt * 2.5);
      if (C.speed < 3) {
        C.vx = C.vz = 0;
        C.wyaw = 0;
      }
    }
    D.t += dt;
    {
      const ac = STORY.actor && STORY.actor.c && STORY.actor.c.alive ? STORY.actor.c : null,
        l = D.lines[D.i],
        o = (l && l[2]) || {};
      if (ac && !STORY.actor.leaving) {
        const dd = Math.hypot(ac.x - D.anchor.x, ac.z - D.anchor.z);
        if (dd < 20 && ac.race) {
          ac.race.done = EV.t;
          ac.v *= Math.exp(-dt * 3.5);
        }
        if (o.a == 'actorGo' && dd > 20 && (D.wait = (D.wait || 0) + dt) < 9) D.t = Math.min(D.t, storyDur(l) - 0.05); /* (batch 139) held for the car at most 9 s (D.t itself is held, so it could never reach 9) */
      }
    }
    if (D.i >= 0 && D.t > storyDur(D.lines[D.i])) storyLine(D.i + 1);
    return;
  }
  if (EV.run || GAME.state || MENU.open) return;
  if (EV.card && !EV.card.offer && !EV.card.garage) return;
  /* a result card is open: wait for CONTINUE */ const step = storyStep();
  if (!step) return;
  const st = STORY.st;
  if (step.k == 'scene') {
    if (!st.started) {
      st.started = 1;
      if (step.at == 'gas') storyPlace(storyGas());
      storyScene(step, () => storyAdvance());
    }
    return;
  }
  if (step.k == 'radio') {
    storyRadio(step.lines);
    storyAdvance();
    return;
  }
  if (step.k == 'choice') {
    if (!st.shown) {
      st.shown = 1;
      EV.card = {
        story: 1,
        title: step.title,
        sub: step.sub,
        lines: [['Choose. It changes how the story ends.', 'rgba(233,230,220,.8)']],
        btns: step.opts.map((o, i) => ({
          label: o.label,
          col: i == 0 ? '#ff7a1a' : '#8a94a6',
          act: () => {
            EV.card = null;
            STORY.flags[step.id] = o.v;
            storySave();
            storyAdvance();
          }
        }))
      };
    }
    return;
  }
  if (step.k == 'open') {
    STORY.open = true;
    storySave();
    storyRadio(step.lines);
    safeToast('FREE ROAM OPEN  ·  story jobs are gold on the map', 4);
    storyAdvance();
    return;
  }
  if (step.k == 'unlock') {
    STORY.cars[step.car] = 1;
    STORY.car = step.car;
    if (typeof carUnlock == 'function') carUnlock(step.car);
    const i = CAR_ROSTER.findIndex(d => d.id == step.car);
    if (i >= 0) {
      carSelect(i);
      STORY.prevCar = null;
      STORY.freeCar = i;
      carSave();
    }
    /* the new car is the one you drive from now on, in free roam too, and it is saved as such (the save kept the OLD car, so after leaving and coming back you were switched between the two) */ safeToast(
      'NEW CAR  ·  ' + step.name,
      3.5
    );
    storyAdvance();
    return;
  }
  if (step.k == 'end') {
    if (!st.shown) {
      st.shown = 1;
      const nx = STORY_CH[STORY.ch + 1],
        car = (CAR_ROSTER.find(d => d.id == (STORY_CH[STORY.ch].steps.filter(q => q.k == 'unlock').pop() || {}).car) || {name: 'new car'})
          .name;
      if (nx) {
        storySave();
        EV.card = {
          story: 1,
          title: 'CHAPTER ' + STORY.ch + ' COMPLETE',
          sub: STORY_CH[STORY.ch].name,
          lines: [
            [(step.won || '') + ' The ' + car + ' is yours.', '#fff'],
            ['Next: ' + step.next, '#ffc23d']
          ],
          btns: [
            {
              label: 'CHAPTER ' + (STORY.ch + 1),
              col: '#ff7a1a',
              act: () => {
                EV.card = null;
                STORY.ch++;
                STORY.step = 0;
                STORY.st = {};
                STORY.title = 3.2;
                storySave();
              }
            }
          ]
        };
      } /* on to the next chapter */ else {
        STORY.done = true;
        storySave();
        EV.card = {
          story: 1,
          title: 'THE END',
          sub: "NOBODY'S CAR",
          lines: [
            [(step.won || '') + ' The ' + car + ' is yours.', '#fff'],
            [STORY.flags.helped ? 'You stopped for Jules. Jules stopped for you.' : 'You never looked back.', '#ffc23d'],
            ['Free roam is all yours: every event, every car.', 'rgba(233,230,220,.75)']
          ],
          btns: [
            {
              label: 'OK',
              col: '#ff7a1a',
              act: () => {
                EV.card = null;
              }
            }
          ]
        };
      }
    }
    return;
  }
  if (step.k == 'ev') {
    if (!st.init) {
      st.init = 1;
      storyRadio(step.drive);
    }
    if (step.here) {
      if (!st.go && !STORY.rcur && !STORY.radio.length && !EV.card) {
        st.go = 1;
        storyStartEv(step, false);
      } else if (st.go && !STORY.curEv) {
        if (C.speed > 15) st.dismiss = 0;
        if (!EV.card && C.speed < 2 && !st.dismiss) EV.card = storyBrief(step);
      }
      return;
    } /* failed and closed: stop anywhere and the card offers it again */
    if (!st.ev) {
      st.ev = evBuild(Object.assign({id: 'story_c' + STORY.ch + '_' + step.id, story: 1, minLen: 300}, step.def));
    }
    const e = st.ev;
    if (!e) return;
    const d = Math.hypot(C.x - e.s.x, C.z - e.s.z);
    st.navT = (st.navT || 0) - dt;
    if (st.navT <= 0 && d > 40 && (!NAV.wp || Math.hypot(NAV.wp.x - e.s.x, NAV.wp.z - e.s.z) > 5) && (!STORY.open || !st.navOnce)) {
      st.navT = 2;
      st.navOnce = 1;
      navSet(e.s.x, e.s.z);
    }
    if (d > 30) st.dismiss = 0;
    if (d < 14 && C.speed < 7 && !EV.card && !st.dismiss) EV.card = storyBrief(step);
    if (EV.card && EV.card.story && EV.card.offer && d > 30) EV.card = null;
  }
}
/* the beam over the next story event */
function storyFx(sprite) {
  if (!STORY.on || EV.run) return;
  const e = STORY.st.ev;
  if (!e) return;
  const d = Math.hypot(e.s.x - C.x, e.s.z - C.z);
  if (d > 1500) return;
  const pulse = 0.75 + 0.25 * Math.sin(EV.t * 4);
  for (let k = 0; k < 52; k++) {
    const y = e.s.y + 4 + k * 5,
      f = 1 - k / 52;
    sprite(e.s.x, y, e.s.z, 1.6 + d * 0.005, 1, 0.82, 0.3, (0.3 + 0.35 * f) * pulse);
    if (k % 4 == 0) sprite(e.s.x, y, e.s.z, 5 + d * 0.012, 1, 0.6, 0.1, 0.12 * f);
  }
  sprite(e.s.x, e.s.y + 1.2, e.s.z, 4, 1, 0.75, 0.2, 0.5);
}
/* ---- taps ---- */
function storyTap(x, y) {
  if (!STORY.on) return false;
  const D = STORY.dlg;
  if (D) {
    const sk = STORY.skipBtn;
    if (sk && x >= sk.x && x <= sk.x + sk.w && y >= sk.y && y <= sk.y + sk.h) {
      voxStop();
      storySceneEnd();
      return true;
    }
    const l = D.lines[D.i],
      shown = l ? Math.min(l[1].length, D.t * 48) : 0;
    if (l && shown < l[1].length) D.t = l[1].length / 48 + 0.01;
    else storyLine(D.i + 1);
    return true;
  }
  const rb = STORY.radioBox;
  if (STORY.rcur && rb && x >= rb.x && x <= rb.x + rb.w && y >= rb.y && y <= rb.y + rb.h) {
    voxStop();
    STORY.rcur = null;
    return true;
  }
  return false;
}
/* ---- the screen ---- */
function storyWrap(c, t, maxW) {
  const w = t.split(' '),
    out = [];
  let line = '';
  for (const s of w) {
    const tr = line ? line + ' ' + s : s;
    if (c.measureText(tr).width > maxW && line) {
      out.push(line);
      line = s;
    } else line = tr;
  }
  if (line) out.push(line);
  return out;
}
function storyHud(c, W_, H_, u) {
  if (!STORY.on) return;
  const D = STORY.dlg;
  c.save();
  /* named racers: a tag over each */ if (EV.run && EV.run.racers) {
    const V = R.VP;
    for (const q of EV.run.racers) {
      if (!q.alive || !q.race || !q.race.name) continue;
      const d = Math.hypot(q.x - C.x, q.z - C.z);
      if (d > 160 || d < 4) continue;
      const wy = q.y + 2.1,
        cw = V[3] * q.x + V[7] * wy + V[11] * q.z + V[15];
      if (cw < 1) continue;
      const sx = (((V[0] * q.x + V[4] * wy + V[8] * q.z + V[12]) / cw) * 0.5 + 0.5) * W_,
        sy = ((-(V[1] * q.x + V[5] * wy + V[9] * q.z + V[13]) / cw) * 0.5 + 0.5) * H_,
        who = STORY_WHO[q.race.who] || null;
      c.globalAlpha = Math.min(1, (160 - d) / 40);
      c.font = 'italic 800 ' + Math.round(u * (who ? 0.3 : 0.22)) + 'px ' + UIF;
      c.textAlign = 'center';
      c.lineWidth = u * 0.06;
      c.strokeStyle = 'rgba(0,0,0,.75)';
      c.strokeText(q.race.name, sx, sy);
      c.fillStyle = who ? who.c : '#e8eef2';
      c.fillText(q.race.name, sx, sy);
    }
    c.globalAlpha = 1;
  }
  if (D) {
    /* letterbox, the line, SKIP */ const bh = H_ * 0.11;
    c.fillStyle = 'rgba(0,0,0,.92)';
    c.fillRect(0, 0, W_, bh);
    c.fillRect(0, H_ - bh, W_, bh);
    const sw = u * 1.5,
      sh = u * 0.5;
    STORY.skipBtn = {x: W_ - sw - u * 0.35, y: (bh - sh) / 2, w: sw, h: sh};
    c.strokeStyle = 'rgba(207,233,245,.6)';
    c.lineWidth = 1.5;
    rr(c, STORY.skipBtn.x, STORY.skipBtn.y, sw, sh, u * 0.08);
    c.stroke();
    c.fillStyle = '#cfe9f5';
    c.font = '700 ' + Math.round(u * 0.22) + 'px ' + UIF;
    c.textAlign = 'center';
    c.fillText('SKIP  ▸▸', STORY.skipBtn.x + sw / 2, STORY.skipBtn.y + sh * 0.68);
    const l = D.lines[D.i];
    if (l) storyLineBox(c, W_, H_, u, l, D.t, true, bh);
    c.restore();
    return;
  }
  if (STORY.rcur) storyLineBox(c, W_, H_, u, STORY.rcur.l, STORY.rcur.t, false, 0);
  else STORY.radioBox = null;
  /* the objective, and the chapter title */ const step = storyStep();
  if (step && step.obj && !EV.run && !STORY.rcur && !EV.card) {
    c.font = '600 ' + Math.round(u * 0.2) + 'px ' + UIF;
    c.textAlign = 'center';
    const t = 'CH ' + STORY.ch + '  ·  ' + step.obj.toUpperCase(),
      tw = c.measureText(t).width + u * 0.9;
    const oy = H_ - u * 0.72,
      ox = W_ * 0.56;
    holoPanel(c, ox - tw / 2, oy, tw, u * 0.42, u * 0.08, 0.4);
    c.fillStyle = '#ffd27a';
    c.fillText('◆ ', ox - tw / 2 + u * 0.3, oy + u * 0.28);
    c.fillStyle = '#e8eef2';
    c.fillText(t, ox + u * 0.1, oy + u * 0.28);
  }
  if (STORY.title > 0) {
    const k = Math.min(1, STORY.title * 1.5, (3.2 - STORY.title) * 3);
    c.globalAlpha = k;
    fxText(c, 'CHAPTER ' + STORY.ch, W_ / 2, H_ * 0.5, u * 0.55, '#ffc23d', 'center');
    fxText(c, STORY_CH[STORY.ch].name, W_ / 2, H_ * 0.5 + u * 1.0, u * 1.0, '#fff', 'center');
  }
  c.restore();
}
function storyLineBox(c, W_, H_, u, l, t, scene, bh) {
  const who = STORY_WHO[l[0]] || STORY_WHO[''],
    o = l[2] || {},
    radio = !scene || who.radio || o.r,
    bw = Math.min(W_ * (scene ? 0.74 : 0.42), u * (scene ? 13 : 8.6)),
    fs = u * (scene ? 0.31 : 0.25);
  c.font = '600 ' + Math.round(fs) + 'px ' + UIF;
  const lines = storyWrap(c, l[1], bw - u * 0.8),
    lh = fs * 1.25,
    h = u * 0.5 + lines.length * lh + u * 0.3,
    x = scene ? (W_ - bw) / 2 : W_ * 0.56 - bw / 2,
    y = scene
      ? H_ - bh - h - u * 0.25
      : H_ - h - u * 0.22; /* the radio sits at the bottom, between the gauges and the pedals (the GPS card is at the top) */
  if (!scene) STORY.radioBox = {x, y, w: bw, h};
  holoPanel(c, x, y, bw, h, u * 0.12, scene ? 0.62 : 0.5);
  /* the speaker: a slanted tag; KZRO 88.8 with a moving level meter when it comes over the radio */
  if (who.n) {
    c.font = 'italic 800 ' + Math.round(u * 0.24) + 'px ' + UIF;
    c.textAlign = 'left';
    c.fillStyle = who.c;
    c.fillText(who.n, x + u * 0.35, y + u * 0.36);
  }
  if (radio) {
    const bx = x + bw - u * 1.9;
    c.font = '400 ' + Math.round(u * 0.17) + 'px ' + LCDF;
    c.fillStyle = 'rgba(207,233,245,.65)';
    c.textAlign = 'left';
    c.fillText(l[0] == 'STATIC' ? 'KZRO 88.8' : 'ON AIR', bx, y + u * 0.34);
    for (let k = 0; k < 6; k++) {
      const a = 0.25 + 0.75 * Math.abs(Math.sin(t * 9 + k * 1.7)) * (t < storyDur(l) - 0.3 ? 1 : 0.2);
      c.fillStyle = who.c;
      c.fillRect(bx + u * 1.05 + k * u * 0.11, y + u * 0.36 - a * u * 0.22, u * 0.07, a * u * 0.22);
    }
  }
  /* the line types itself out */ const n = Math.floor(Math.min(l[1].length, t * 48));
  let left = n;
  c.font = (who.n ? '600 ' : 'italic 600 ') + Math.round(fs) + 'px ' + UIF;
  c.textAlign = 'left';
  c.fillStyle = who.n ? '#f1f4f6' : '#cfe9f5';
  lines.forEach((s, i) => {
    const part = s.slice(0, Math.max(0, left));
    left -= s.length + 1;
    c.fillText(part, x + u * 0.35, y + u * 0.5 + lh * (i + 0.8));
  });
  if (scene && n >= l[1].length && ((t * 2.2) | 0) % 2 == 0) {
    c.fillStyle = 'rgba(207,233,245,.7)';
    c.font = '700 ' + Math.round(u * 0.18) + 'px ' + UIF;
    c.textAlign = 'right';
    c.fillText('TAP ▸', x + bw - u * 0.3, y + h - u * 0.15);
  }
}

/* while the story is guiding you (until the first race is won) the map events, garages' event lists and street racers stay hidden */
const storyGuided = () => typeof STORY != 'undefined' && STORY.on && !STORY.open;
/* the next story job on the world map and the minimap: a gold diamond */
function storyMapIcons(ctx, px, pz, r) {
  if (!STORY.on) return;
  const e = STORY.st && STORY.st.ev;
  if (!e) return;
  const x = px(e.s.x),
    z = pz(e.s.z),
    k = r * 1.6;
  ctx.save();
  ctx.fillStyle = ((EV.t * 3) | 0) & 1 ? '#ffd23a' : '#ffb000';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = Math.max(1, r * 0.25);
  ctx.beginPath();
  ctx.moveTo(x, z - k);
  ctx.lineTo(x + k, z);
  ctx.lineTo(x, z + k);
  ctx.lineTo(x - k, z);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
