/* ===== On foot: controller, camera, touch and keyboard/mouse controls, pedestrians, enter/exit/carjack, help screen.
   It rides on top of the driving game: the car code is untouched; while you walk, the car record follows you (so police and traffic see you) and the parked car is drawn where you left it. ===== */
var FOOTON = 0; /* read by the touch code in 50_ui.js */
const GTA = (() => {
  'use strict';
  const FOOT = {on: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: 0, cyaw: 0, cpit: 0.18, gr: 1, sp: 0, ph: 0, crouchOn: 0, crouch: 0, punchT: 0, jumpBuf: 0, t: 0, dist: 3.6, camDist: 3.6, jack: null, kills: 0, jacks: 0, punches: 0, lie: 0, pose: HUM.newPose()};
  const PARK = {x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0};
  const GT = {FOOT, PARK, peds: [], spawnT: 0, msg: '', msgT: 0, lx: 0, ly: 0, api: {}, touch: matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window};
  const PR = mulberry(7771);
  const rnd = (a, b) => a + PR() * (b - a);
  const SIN = Math.sin,
    COS = Math.cos,
    clampv = HUM.clamp;
  const say = (t, s) => ((GT.msg = t), (GT.msgT = s || 2.2));
  const angd_ = (a, b) => Math.atan2(SIN(a - b), COS(a - b));

  /* ---------- key bindings (saved on this device) ---------- */
  const KEYS0 = {fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', jump: 'Space', crouch: 'KeyC', interact: 'KeyX', attack: 'KeyV'};
  const KEYLBL = {fwd: 'Walk forward', back: 'Walk back', left: 'Step left', right: 'Step right', sprint: 'Sprint (hold)', jump: 'Jump', crouch: 'Crouch', interact: 'Enter / exit car, carjack', attack: 'Punch'};
  let KEYS = Object.assign({}, KEYS0);
  try {
    Object.assign(KEYS, JSON.parse(localStorage.getItem('gta.keys') || '{}'));
  } catch (e) {}
  const saveKeys = () => {
    try {
      localStorage.setItem('gta.keys', JSON.stringify(KEYS));
    } catch (e) {}
  };
  const down = {};
  const edge = {jump: 0, interact: 0, attack: 0, crouch: 0};
  const bound = () => new Set(Object.values(KEYS));
  const act = a => !!down[KEYS[a]] || (a == 'sprint' && !!down.ShiftRight) || (a == 'sprint' && TB.sprint);

  /* ---------- the world: what blocks a person ---------- */
  function blocked(x, z, y, r) {
    if (!QH.cst) return false;
    const cs = QH.ccs,
      n = QH.cnc,
      cx = Math.floor((x + W.half) / cs),
      cz = Math.floor((z + W.half) / cs);
    if (cx < 0 || cz < 0 || cx >= n || cz >= n) return false;
    const ci = cz * n + cx,
      nR = QH.nR,
      nC = QH.nC,
      CR = QH.CR,
      CC_ = QH.CC,
      CO = QH.CO;
    for (let k = QH.cst[ci]; k < QH.cst[ci + 1]; k++) {
      const i = QH.cli[k];
      if (i < nR) {
        const b = 5 * i;
        if (y > CR[b + 4] - 0.35) continue;
        if (x > CR[b] - r && x < CR[b + 2] + r && z > CR[b + 1] - r && z < CR[b + 3] + r) return true;
      } else if (i < nR + nC) {
        const b = 5 * (i - nR);
        if (y > CC_[b + 4] - 0.2 || y < CC_[b + 3] - 1.5) continue;
        const dx = x - CC_[b],
          dz = z - CC_[b + 1],
          rr = CC_[b + 2] + r;
        if (dx * dx + dz * dz < rr * rr) return true;
      } else {
        const b = 7 * (i - nR - nC);
        if (y > CO[b + 6] - 0.35) continue;
        const dx = x - CO[b],
          dz = z - CO[b + 1],
          c = CO[b + 4],
          s = CO[b + 5],
          u = dx * c + dz * s,
          v = -dx * s + dz * c;
        if (Math.abs(u) < Math.abs(CO[b + 2]) + r && Math.abs(v) < Math.abs(CO[b + 3]) + r) return true;
      }
    }
    return false;
  }

  /* ---------- state changes ---------- */
  const busy = () => (typeof MENU !== 'undefined' && MENU.open) || UI.paused || UI.mapOpen || GAME.state || CC.on || TUM.on || !running || (EV && EV.run) || GAME.lock || (typeof STORY !== 'undefined' && STORY.camOn);
  let hiddenBtns = null;
  function setPedals(hide) {
    if (hide && !hiddenBtns) {
      hiddenBtns = UI.btn.filter(b => b.pedal || b.id == 'drift' || b.guard || b.haz || b.arrow);
      hiddenBtns.forEach(b => {
        b.on = 0;
        UI.btn.splice(UI.btn.indexOf(b), 1);
      });
    } else if (!hide && hiddenBtns) {
      hiddenBtns.forEach(b => UI.btn.push(b));
      hiddenBtns = null;
    }
  }
  const lockOff = () => {
    try {
      if (document.pointerLockElement) document.exitPointerLock();
    } catch (e) {}
  };
  function exitCar() {
    if (FOOT.on || busy()) return;
    if (C.speed > 9) return say('SLOW DOWN FIRST', 1.4);
    Object.assign(PARK, {x: C.x, y: C.y, z: C.z, yaw: C.yaw, pitch: C.pitch, roll: C.roll});
    const rx = COS(C.yaw),
      rz = SIN(C.yaw);
    let ok = 0;
    for (const side of [-1, 1, -1.6, 1.6]) {
      const x = C.x + rx * side * 1.75,
        z = C.z + rz * side * 1.75;
      if (terrainH(x, z) < 0.3 || blocked(x, z, C.y, 0.4)) continue;
      FOOT.x = x;
      FOOT.z = z;
      ok = 1;
      break;
    }
    if (!ok) {
      FOOT.x = C.x - rx * 1.75;
      FOOT.z = C.z - rz * 1.75;
    }
    FOOT.y = groundAt(FOOT.x, FOOT.z, C.y + 1);
    FOOT.yaw = C.yaw;
    FOOT.cyaw = C.yaw;
    FOOT.cpit = 0.2;
    FOOT.vx = FOOT.vz = FOOT.vy = FOOT.sp = 0;
    FOOT.gr = 1;
    FOOT.crouchOn = FOOT.crouch = 0;
    FOOT.on = 1;
    FOOTON = 1;
    IN.nitro = 0;
    C.vx = C.vz = C.vy = 0;
    C.speed = 0;
    setPedals(true);
  }
  function backInCar(x, z, yaw, y) {
    FOOT.on = 0;
    FOOTON = 0;
    FOOT.jack = null;
    saved = null;
    lockOff();
    carPlace(x, z, yaw, y);
    C.shield = 0;
    setPedals(false);
  }
  const nearPark = () => (PARK.x - FOOT.x) ** 2 + (PARK.z - FOOT.z) ** 2 < 5.2 * 5.2;
  function nearestJack() {
    let best = null,
      bd = 4.2 * 4.2;
    for (const c of TR.cars) {
      if (!c.alive) continue;
      const d = (c.x - FOOT.x) ** 2 + (c.z - FOOT.z) ** 2;
      if (d < bd && Math.abs((c.y ?? FOOT.y) - FOOT.y) < 3) {
        bd = d;
        best = c;
      }
    }
    return best;
  }
  function interact() {
    if (!FOOT.on) return exitCar();
    if (busy() || FOOT.jack) return;
    if (nearPark()) {
      backInCar(PARK.x, PARK.z, PARK.yaw, PARK.y);
      C.pitch = C.ppitch = PARK.pitch;
      C.roll = C.proll = PARK.roll;
      return;
    }
    const j = nearestJack();
    if (j) {
      FOOT.jack = {t: 0, car: j, yaw: Math.atan2(j.x - FOOT.x, -(j.z - FOOT.z))};
    }
  }
  /* the jack takes about 0.7 s: you pull the door open, the driver is thrown out and runs, you get in */
  function jackStep(dt) {
    const J = FOOT.jack;
    J.t += dt;
    FOOT.yaw += angd_(J.yaw, FOOT.yaw) * Math.min(1, dt * 12);
    if (!J.car.alive) return (FOOT.jack = null);
    if (!J.out && J.t > 0.35) {
      J.out = 1;
      const c = J.car,
        rx = COS(c.yaw),
        rz = SIN(c.yaw),
        L = HUM.look(PR);
      GT.peds.push(makePed(c.x - rx * 1.6, c.z - rz * 1.6, c.y ?? FOOT.y, c.yaw + 1.6, L, 'flee'));
      GT.peds[GT.peds.length - 1].fleeT = 14;
      danger(c.x, c.z, 28, 'crime');
    }
    if (J.t > 0.75) {
      const c = J.car,
        cop = c.kind === 1;
      const x = c.x,
        z = c.z,
        yaw = c.yaw,
        y = c.y ?? groundAt(x, z, FOOT.y + 1);
      trKill(c, 0);
      let pick = (PR() * CAR_ROSTER.length) | 0;
      if (pick == CARSEL.cur) pick = (pick + 1) % CAR_ROSTER.length;
      carSelect(pick);
      backInCar(x, z, yaw, y);
      FOOT.jacks++;
      if (!cop) ECON.add(Math.round(rnd(40, 120)));
      say(cop ? 'POLICE CAR STOLEN' : 'CARJACKED  ·  ' + CAR_ROSTER[pick].name.toUpperCase(), 2.4);
      try {
        cop ? copTrigger(3, 'hit a cop') : copTrigger(2, 'carjack');
      } catch (e) {}
    }
  }
  function attack() {
    if (!FOOT.on || FOOT.punchT > 0 || busy() || FOOT.jack) return;
    FOOT.punchT = 0.3;
    const fx = SIN(FOOT.yaw),
      fz = -COS(FOOT.yaw);
    danger(FOOT.x, FOOT.z, 14, 'fight');
    for (const p of GT.peds) {
      if (p.st == 'dead') continue;
      const dx = p.x - FOOT.x,
        dz = p.z - FOOT.z,
        d = Math.hypot(dx, dz);
      if (d < 1.9 && dx * fx + dz * fz > 0.2 * d) {
        hurt(p, 1 + (PR() < 0.35 ? 1 : 0), fx * 3.5, fz * 3.5);
        FOOT.punches++;
        try {
          copTrigger(1, 'assault');
        } catch (e) {}
        break;
      }
    }
  }

  /* ---------- people ---------- */
  function makePed(x, z, y, yaw, L, st) {
    return {x, y, z, yaw, L, st: st || 'walk', ph: PR() * 6, sp: 0, hp: 3, vx: 0, vz: 0, vy: 0, t: 0, idleT: rnd(6, 20), fleeT: 0, lie: 0, pose: HUM.newPose(), r: null, f: 0, dir: 1, side: 1, off: 1, spd: rnd(1.15, 1.6), flail: [0, 0, 0, 0]};
  }
  let CR_ = null;
  const cityRoads = () => ROADS.filter(r => r.city && r.n > 12 && r.style != 4 && r.style != 5);
  function spawnPed() {
    CR_ = CR_ || cityRoads();
    if (!CR_.length) return;
    const px = FOOT.on ? FOOT.x : C.x,
      pz = FOOT.on ? FOOT.z : C.z;
    for (let tries = 0; tries < 10; tries++) {
      const r = CR_[(PR() * CR_.length) | 0],
        i = (4 + PR() * (r.n - 9)) | 0;
      const d = Math.hypot(r.X[i] - px, r.Z[i] - pz);
      if (d < 30 || d > 120) continue;
      const p = makePed(0, 0, 0, 0, HUM.look(PR), 'walk');
      p.r = r;
      p.f = i + PR();
      p.dir = PR() < 0.5 ? -1 : 1;
      p.side = PR() < 0.5 ? -1 : 1;
      p.off = r.hw * r.wk[i] + (r.sw ? r.sw * 0.5 + 0.4 : RSH * 0.55) + PR() * 0.5;
      place(p, 0);
      if (r.wk[i] < 0.9 || blocked(p.x, p.z, p.y, 0.3)) continue;
      GT.peds.push(p);
      return;
    }
  }
  /* move along the sidewalk polyline of the road; returns false when it runs out */
  function place(p, dt) {
    const r = p.r;
    let i = Math.floor(p.f);
    if (i < 1 || i > r.n - 3) return (p.st = 'gone'), false;
    const L = Math.hypot(r.X[i + 1] - r.X[i], r.Z[i + 1] - r.Z[i]) || 1;
    p.f += (p.dir * p.sp * dt) / L;
    i = Math.floor(p.f);
    if (i < 1 || i > r.n - 3) return (p.st = 'gone'), false;
    const k = p.f - i,
      tx = (r.X[i + 1] - r.X[i]) / L,
      tz = (r.Z[i + 1] - r.Z[i]) / L;
    p.x = r.X[i] + (r.X[i + 1] - r.X[i]) * k - tz * p.side * p.off;
    p.z = r.Z[i] + (r.Z[i + 1] - r.Z[i]) * k + tx * p.side * p.off;
    if (dt) p.yaw += angd_(Math.atan2(p.dir * tx, -p.dir * tz), p.yaw) * Math.min(1, dt * 7);
    p.y = groundAt(p.x, p.z, r.Y[i] + 0.5);
    return true;
  }
  /* something scary happened here: nearby people react */
  function danger(x, z, rad, kind) {
    for (const p of GT.peds) {
      if (p.st == 'dead' || p.st == 'down') continue;
      const dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz);
      if (d > rad) continue;
      p.st = 'flee';
      p.fleeT = 8 + PR() * 6;
      /* run along the road away from the danger */
      if (p.r) {
        const i = Math.max(1, Math.min(p.r.n - 3, Math.floor(p.f))),
          tx = p.r.X[i + 1] - p.r.X[i],
          tz = p.r.Z[i + 1] - p.r.Z[i];
        p.dir = (dx * tx + dz * tz >= 0 ? 1 : -1) * (PR() < 0.12 ? -1 : 1);
      }
    }
  }
  function hurt(p, dmg, vx, vz) {
    p.hp -= dmg;
    if (p.hp <= 0) {
      p.st = 'dead';
      p.t = 0;
      p.vx = vx;
      p.vz = vz;
      p.vy = 3.2;
      p.flail = [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)];
      FOOT.kills++;
      const cash = Math.round(rnd(8, 60));
      ECON.add(cash);
      say('+$' + cash, 1.4);
      danger(p.x, p.z, 30, 'crime');
    } else {
      p.st = 'flee';
      p.fleeT = 10;
      p.vx = vx * 0.4;
      p.vz = vz * 0.4;
      danger(p.x, p.z, 16, 'fight');
    }
  }
  function pedsStep(dt) {
    const ref = FOOT.on ? FOOT : C;
    GT.spawnT -= dt;
    if (GT.peds.length < 18 && GT.spawnT <= 0 && !(EV && EV.run)) {
      spawnPed();
      GT.spawnT = 0.25;
    }
    const cx = COS(C.yaw),
      cz = SIN(C.yaw),
      fx = SIN(C.yaw),
      fz = -COS(C.yaw);
    for (let k = GT.peds.length - 1; k >= 0; k--) {
      const p = GT.peds[k];
      p.t += dt;
      const dx = p.x - ref.x,
        dz = p.z - ref.z,
        d2 = dx * dx + dz * dz;
      if (d2 > 150 * 150 && p.st != 'dead') p.st = 'gone';
      if (p.st == 'walk' || p.st == 'flee' || p.st == 'idle') {
        /* the speed they want */
        const want = p.st == 'flee' ? 5.4 : p.st == 'idle' ? 0 : p.spd;
        p.sp += (want - p.sp) * Math.min(1, dt * (p.st == 'flee' ? 5 : 3));
        if (p.r) {
          if (!place(p, dt)) {
            if (p.st == 'gone') GT.peds.splice(k, 1);
            continue;
          }
        } else {
          /* a person without a road (a driver thrown out of a car): run away from where they stand */
          const a = p.yaw;
          p.x += SIN(a) * p.sp * dt;
          p.z += -COS(a) * p.sp * dt;
          p.y = groundAt(p.x, p.z, p.y + 0.5);
          if (blocked(p.x, p.z, p.y, 0.3)) p.yaw += 2.2 * dt;
        }
        if (p.st == 'flee') {
          p.fleeT -= dt;
          if (p.fleeT <= 0) p.st = 'walk';
        } else if (p.st == 'walk') {
          p.idleT -= dt;
          if (p.idleT <= 0) {
            p.st = 'idle';
            p.idleT = rnd(3, 7);
          }
        } else if (p.st == 'idle') {
          p.idleT -= dt;
          if (p.idleT <= 0) {
            p.st = 'walk';
            p.idleT = rnd(10, 30);
          }
          p.yaw += angd_(Math.atan2(-dx, dz), p.yaw) * Math.min(1, dt * 2) * (d2 < 100 ? 1 : 0); /* looks at you */
        }
        /* a fast car coming at them: jump out of the way */
        if (!FOOT.on && C.speed > 9 && d2 < 14 * 14 && p.st != 'flee') {
          const lx = dx * fx + dz * fz;
          if (lx > 0 && lx < 14 && Math.abs(dx * cx + dz * cz) < 5) {
            p.st = 'flee';
            p.fleeT = 6;
          }
        }
        /* run over */
        if (!FOOT.on && C.speed > 4 && d2 < 12 * 12) {
          const lx = dx * fx + dz * fz,
            ly = dx * cx + dz * cz;
          if (Math.abs(lx) < 2.5 && Math.abs(ly) < 1.25 && Math.abs(p.y - C.y) < 2.2) {
            p.hp = 0;
            hurt(p, 1, C.vx * 0.85, C.vz * 0.85);
            p.vy = 4.5;
            try {
              copTrigger(1, 'ped');
            } catch (e) {}
            say('RUN OVER', 1.2);
          }
        }
        /* pose */
        const po = p.pose;
        const sp = p.sp;
        const cyc = HUM.lerp(1.4, 4.2, HUM.clamp((sp - 1) / 5.5, 0, 1));
        p.ph += ((Math.PI * 2 * sp) / cyc) * dt;
        Object.assign(po, HUM.newPose());
        HUM.gait(po, sp, p.ph);
        const f = HUM.clamp(sp / 0.9, 0, 1);
        for (const q of ['hipL', 'hipR', 'kneeL', 'kneeR', 'shL', 'shR', 'elL', 'elR', 'lean', 'twist']) po[q] *= f;
        HUM.idle(po, p.t + k);
        if (p.st == 'idle') {
          po.shR = -1.6; /* a hand to the ear: on the phone */
          po.elR = 2.1;
          po.headP += 0.15;
        }
        if (p.st == 'flee') {
          po.shL = -1.0 * Math.sin(p.ph);
          po.elL = 1.4;
        }
        p.lie = 0;
      } else if (p.st == 'dead' || p.st == 'down') {
        /* falls over, slides, and the limbs go loose; then lies there for a while */
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.vx *= Math.max(0, 1 - 3.2 * dt);
        p.vz *= Math.max(0, 1 - 3.2 * dt);
        const g = groundAt(p.x, p.z, p.y + 1);
        p.vy -= 24 * dt;
        p.y += p.vy * dt;
        if (p.y < g) {
          p.y = g;
          p.vy = 0;
        }
        p.lie = Math.min(Math.PI / 2, p.lie + dt * 5.5);
        const po = p.pose,
          k2 = Math.min(1, p.t * 5);
        Object.assign(po, HUM.newPose());
        po.hipL = p.flail[0] * 0.7 * k2;
        po.hipR = p.flail[1] * 0.7 * k2;
        po.kneeL = Math.abs(p.flail[0]) * 0.8 * k2;
        po.kneeR = Math.abs(p.flail[1]) * 0.8 * k2;
        po.shL = -1.2 * k2 + p.flail[2] * 0.6;
        po.shR = -1.0 * k2 + p.flail[3] * 0.6;
        po.elL = 0.6;
        po.elR = 0.6;
        po.abd = 0.5 * k2;
        po.lie = p.lie;
        if (p.t > 25) p.st = 'gone';
      }
      if (p.st == 'gone') GT.peds.splice(k, 1);
    }
  }

  /* ---------- the player on foot ---------- */
  const TB = {sprint: 0}; /* touch buttons held */
  function readMove() {
    let mx = 0,
      mz = 0,
      mag = 0;
    if (act('fwd')) mx += 1;
    if (act('back')) mx -= 1;
    if (act('right')) mz += 1;
    if (act('left')) mz -= 1;
    if (mx || mz) {
      const l = Math.hypot(mx, mz);
      mx /= l;
      mz /= l;
      mag = 1;
    }
    const t = UI.stickT;
    if (t) {
      const R_ = Math.max(60, UI.w * 0.09);
      let ax = (t.x - t.x0) / R_,
        ay = (t.y - t.y0) / R_;
      const l = Math.hypot(ax, ay);
      if (l > 0.12) {
        const s = Math.min(1, (l - 0.12) / 0.88);
        mx = -ay / l;
        mz = ax / l;
        mag = s;
      }
    }
    return {mx, mz, mag};
  }
  function footStep(dt) {
    FOOT.t += dt;
    const sprint = act('sprint');
    if (FOOT.jack) {
      jackStep(dt);
      FOOT.vx = FOOT.vz = 0;
    }
    /* camera look from the mouse (pointer lock) and from swipes */
    FOOT.cyaw += GT.lx * 0.0055;
    FOOT.cpit = clampv(FOOT.cpit + GT.ly * 0.0042, -0.55, 1.1);
    GT.lx = GT.ly = 0;
    if (edge.crouch) {
      FOOT.crouchOn = FOOT.crouchOn ? 0 : 1;
      edge.crouch = 0;
    }
    if (sprint && FOOT.crouchOn) FOOT.crouchOn = 0;
    FOOT.crouch += ((FOOT.crouchOn ? 1 : 0) - FOOT.crouch) * Math.min(1, dt * 10);
    const inp = FOOT.jack ? {mx: 0, mz: 0, mag: 0} : readMove();
    const fx = SIN(FOOT.cyaw),
      fz = -COS(FOOT.cyaw),
      rx = COS(FOOT.cyaw),
      rz = SIN(FOOT.cyaw);
    let top = 0;
    if (inp.mag > 0) {
      if (FOOT.crouchOn) top = 1.5 * inp.mag;
      else if (sprint) top = 6.9 * Math.min(1, inp.mag * 1.25);
      else top = inp.mag < 0.45 ? HUM.lerp(0, 1.6, inp.mag / 0.45) : HUM.lerp(1.6, 3.9, (inp.mag - 0.45) / 0.55);
    }
    const wx = (fx * inp.mx + rx * inp.mz) * top,
      wz = (fz * inp.mx + rz * inp.mz) * top;
    /* responsive acceleration: quick to start, quicker to stop; less control in the air */
    const grip = FOOT.gr ? (top > 0 ? 20 : 30) : 5;
    let dvx = wx - FOOT.vx,
      dvz = wz - FOOT.vz;
    const dl = Math.hypot(dvx, dvz),
      mxd = grip * dt;
    if (dl > mxd) {
      dvx = (dvx / dl) * mxd;
      dvz = (dvz / dl) * mxd;
    }
    FOOT.vx += dvx;
    FOOT.vz += dvz;
    FOOT.sp = Math.hypot(FOOT.vx, FOOT.vz);
    /* face where you are going */
    if (FOOT.sp > 0.35 && !FOOT.jack) FOOT.yaw += angd_(Math.atan2(FOOT.vx, -FOOT.vz), FOOT.yaw) * Math.min(1, dt * (sprint ? 9 : 13));
    /* jump with a little buffer so a press just before landing still counts */
    if (edge.jump) {
      FOOT.jumpBuf = 0.14;
      edge.jump = 0;
    }
    FOOT.jumpBuf -= dt;
    if (FOOT.jumpBuf > 0 && FOOT.gr && !FOOT.jack) {
      FOOT.vy = 6.3;
      FOOT.gr = 0;
      FOOT.jumpBuf = 0;
      FOOT.crouchOn = 0;
    }
    /* step along each axis separately so walls slide */
    const r = 0.34;
    let nx = FOOT.x + FOOT.vx * dt,
      nz = FOOT.z + FOOT.vz * dt;
    const stepOK = (x, z) => !blocked(x, z, FOOT.y, r) && terrainH(x, z) > 0.15 && groundAt(x, z, FOOT.y + 0.7) - FOOT.y < 0.6;
    if (stepOK(nx, FOOT.z)) FOOT.x = nx;
    else FOOT.vx = 0;
    if (stepOK(FOOT.x, nz)) FOOT.z = nz;
    else FOOT.vz = 0;
    /* the parked car is solid */
    {
      const ox = FOOT.x - PARK.x,
        oz = FOOT.z - PARK.z,
        c = COS(PARK.yaw),
        s = SIN(PARK.yaw);
      const lf = ox * s - oz * c,
        lr = ox * c + oz * s;
      if (Math.abs(lf) < 2.35 && Math.abs(lr) < 1.1 && Math.abs(FOOT.y - PARK.y) < 1.2) {
        const pr = 1.1 - Math.abs(lr),
          pf = 2.35 - Math.abs(lf);
        if (pr < pf) {
          const sg = lr >= 0 ? 1 : -1;
          FOOT.x += c * sg * pr;
          FOOT.z += s * sg * pr;
        } else {
          const sg = lf >= 0 ? 1 : -1;
          FOOT.x += s * sg * pf;
          FOOT.z += -c * sg * pf;
        }
      }
    }
    /* people are solid too (a soft push) */
    for (const p of GT.peds) {
      if (p.st == 'dead') continue;
      const dx = FOOT.x - p.x,
        dz = FOOT.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.55 && d > 0.001 && Math.abs(p.y - FOOT.y) < 1.2) {
        FOOT.x += (dx / d) * (0.55 - d) * 0.6;
        FOOT.z += (dz / d) * (0.55 - d) * 0.6;
      }
    }
    /* vertical */
    const g = groundAt(FOOT.x, FOOT.z, FOOT.y + 0.7);
    FOOT.vy -= 24 * dt;
    FOOT.y += FOOT.vy * dt;
    if (FOOT.y <= g) {
      if (!FOOT.gr && FOOT.vy < -6) FOOT.landT = 0.18;
      FOOT.y = g;
      FOOT.vy = 0;
      FOOT.gr = 1;
    } else if (FOOT.gr && FOOT.y - g < 0.35 && FOOT.vy <= 0) {
      FOOT.y = g;
      FOOT.vy = 0;
    } else FOOT.gr = 0;
    if (FOOT.landT > 0) FOOT.landT -= dt;
    if (FOOT.punchT > 0) FOOT.punchT -= dt;
    /* the pose */
    const po = FOOT.pose,
      sp = FOOT.sp;
    const cyc = HUM.lerp(1.4, 4.2, HUM.clamp((sp - 1) / 5.5, 0, 1));
    FOOT.ph += ((Math.PI * 2 * sp) / cyc) * dt;
    /* the target pose is built fresh each frame, then the shown pose eases toward it so starts, stops, crouches and landings blend instead of snapping */
    const tp = HUM.newPose();
    HUM.gait(tp, sp, FOOT.ph);
    const f = HUM.clamp(sp / 0.9, 0, 1);
    for (const q of ['hipL', 'hipR', 'kneeL', 'kneeR', 'shL', 'shR', 'elL', 'elR', 'lean', 'twist', 'torsoY', 'pelvY', 'ankL', 'ankR', 'pRoll', 'sway']) tp[q] *= f;
    /* lean into turns: the body tips toward the inside of the corner, more the faster you go */
    const yr = FOOT._py === undefined ? 0 : angd_(FOOT.yaw, FOOT._py) / Math.max(dt, 1e-4);
    FOOT._py = FOOT.yaw;
    FOOT._yr = (FOOT._yr || 0) + (yr - (FOOT._yr || 0)) * Math.min(1, dt * 8);
    tp.roll = HUM.clamp(-FOOT._yr * sp * 0.018, -0.16, 0.16);
    HUM.idle(tp, FOOT.t);
    if (FOOT.crouch > 0.01) HUM.crouch(tp, FOOT.crouch);
    if (!FOOT.gr) HUM.air(tp, HUM.clamp(Math.abs(FOOT.vy) < 5 ? 1 : 0.7, 0, 1), FOOT.vy > 0);
    if (FOOT.landT > 0) HUM.crouch(tp, 0.6 * (FOOT.landT / 0.18));
    if (FOOT.punchT > 0) {
      const e = Math.sin((1 - FOOT.punchT / 0.3) * Math.PI);
      tp.shR = 1.55 * e;
      tp.elR = 0.15;
      tp.shL = -0.5 * e;
      tp.elL = 1.2;
      tp.twist += 0.5 * e;
    }
    if (FOOT.jack) {
      const e = Math.min(1, FOOT.jack.t / 0.3);
      tp.shR = 1.25 * e;
      tp.elR = 0.5;
      tp.lean += 0.15 * e;
    }
    /* ease the shown pose toward the target: fast enough to stay snappy, slow enough that nothing pops */
    const ek = Math.min(1, dt * (FOOT.punchT > 0 || FOOT.jack ? 40 : 28));
    for (const q in tp) po[q] += (tp[q] - po[q]) * ek;
    /* mirror onto the car record so police, traffic and the map see you where you stand */
    C.px = C.x;
    C.py = C.y;
    C.pz = C.z;
    C.pyaw = C.yaw;
    C.x = FOOT.x;
    C.y = FOOT.y;
    C.z = FOOT.z;
    C.vx = C.vz = C.vy = 0;
    C.speed = 0;
    C.kmh = 0;
    C.fwd = C.lat = 0;
    C.shield = 3;
    C.yaw = FOOT.yaw;
    C.braking = 0;
    C.boosting = 0;
    C.gs = C.gsp = C.gf = FOOT.y;
    C.safeX = FOOT.x;
    C.safeZ = FOOT.z;
    C.safeY = FOOT.y;
    C.safeYaw = FOOT.yaw;
  }

  /* ---------- hooks into the game loop ---------- */
  const _cs = carStep;
  carStep = function (t) {
    if (FOOT.on) return footStep(t);
    _cs(t);
  };
  const _ws = worldStep;
  worldStep = function (t) {
    wrapCarDraw();
    if (FOOT.on && GAME.state) backInCar(PARK.x, PARK.z, PARK.yaw, PARK.y); /* busted or wrecked while walking: the normal flow takes over */
    _ws(t);
    if (GT.msgT > 0) GT.msgT -= t;
    pedsStep(t);
    if (FOOT.on) {
      IN.nitro = 0;
      if (hiddenBtns && UI.btn.some(b => b.pedal)) hiddenBtns = null; /* the layout was rebuilt: hide again */
      setPedals(true);
    }
  };
  const _ui = uiInputs;
  uiInputs = function (t) {
    if (FOOTON) {
      GT.lx += UI.lookDX || 0;
      GT.ly += UI.lookDY || 0;
    }
    _ui(t);
  };
  const _dd = dashDraw;
  dashDraw = function (c, W_, H_, u) {
    if (!FOOTON) return _dd(c, W_, H_, u);
    dashMapRing(c, UI.mm);
  };
  /* the parked car is drawn at its own pose while you are on foot */
  const CF = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'px', 'py', 'pz', 'pyaw', 'ppitch', 'proll'];
  let saved = null;
  function swapIn() {
    if (!FOOT.on || saved) return;
    saved = {};
    for (const k of CF) saved[k] = C[k];
    saved.braking = C.braking;
    saved.boosting = C.boosting;
    C.x = C.px = PARK.x;
    C.y = C.py = PARK.y;
    C.z = C.pz = PARK.z;
    C.yaw = C.pyaw = PARK.yaw;
    C.pitch = C.ppitch = PARK.pitch;
    C.roll = C.proll = PARK.roll;
    C.braking = 0;
    C.boosting = 0;
  }
  function swapOut() {
    if (!saved) return;
    for (const k in saved) C[k] = saved[k];
    saved = null;
  }
  function wrapCarDraw() {
    if (!R.carDraw || R.carDraw._g) return;
    const f = R.carDraw;
    R.carDraw = function () {
      swapIn();
      try {
        f();
      } finally {
        swapOut();
      }
    };
    R.carDraw._g = 1;
    const g = R.carGlass;
    if (g)
      R.carGlass = function () {
        swapIn();
        try {
          g();
        } finally {
          swapOut();
        }
      };
  }
  const _sp = shdPass;
  shdPass = function () {
    swapIn();
    try {
      return _sp();
    } finally {
      swapOut();
    }
  };
  /* people are drawn right after the traffic */
  const _hd = heliDraw;
  heliDraw = function () {
    _hd();
    try {
      const items = [],
        a = R.alpha;
      if (FOOT.on) items.push({x: FOOT.x, y: FOOT.y, z: FOOT.z, yaw: FOOT.yaw, scale: 0.97, width: 1, pal: HERO.pal, st: HERO.st, pose: FOOT.pose});
      /* only people that are in view and near, nearest first, at most 14 (phone triangle budget: each person is about 2.3k triangles) */
      const vis = [];
      for (const p of GT.peds) {
        const d2 = (p.x - R.cx) ** 2 + (p.z - R.cz) ** 2;
        if (d2 > 90 * 90 || !M4.sphereIn(R.PL, p.x, p.y + 1, p.z, 1.4)) continue;
        vis.push([d2, p]);
      }
      vis.sort((u, v) => u[0] - v[0]);
      for (const [, p] of vis) {
        if (items.length >= 15 || items.length >= HUM.MAXP) break;
        items.push({x: p.x, y: p.y, z: p.z, yaw: p.yaw, scale: p.L.scale, width: p.L.width, pal: p.L.pal, st: p.L.st, pose: p.pose});
      }
      HUM.draw(items);
    } catch (e) {
      if (!GT.drawErr) {
        GT.drawErr = 1;
        console.error('people draw', e);
      }
    }
  };
  const HERO = {st: {hair: 1, cap: 0, shorts: 0, sleeves: 1, jacket: 1, jcol: [196, 40, 36], hood: 0, pack: 0, glasses: 0, beard: 0}, pal: [HUM.SKIN[1], HUM.HAIR[1], [196, 40, 36], [38, 44, 62], [24, 24, 28], [18, 18, 22]]};
  /* third-person camera: over the shoulder, never inside a wall */
  const _cam = camStep;
  camStep = function (t, e) {
    if (!FOOT.on || CC.on || (typeof KC !== 'undefined' && KC.t > 0 && KC.c) || (typeof STORY !== 'undefined' && STORY.camOn)) return _cam(t, e);
    const a = e ? 1 : R.alpha;
    const x = lerp(C.px, C.x, a),
      y = lerp(C.py, C.y, a),
      z = lerp(C.pz, C.z, a);
    const cp = FOOT.cpit,
      cy = FOOT.cyaw;
    const look = [SIN(cy) * COS(cp), -SIN(cp), -COS(cy) * COS(cp)];
    const rx = COS(cy),
      rz = SIN(cy);
    const hy = y + 1.5 - FOOT.crouch * 0.5;
    const px = x + rx * 0.4,
      pz = z + rz * 0.4;
    const want = 3.5 + HUM.clamp(FOOT.sp / 7, 0, 1) * 0.7;
    let dist = want;
    /* march back along the ray and stop at the first wall or the ground */
    for (let s = 0.4; s <= want; s += 0.25) {
      const qx = px - look[0] * s,
        qy = hy - look[1] * s,
        qz = pz - look[2] * s;
      if (blocked(qx, qz, qy, 0.22) || qy < groundAt(qx, qz, qy + 1) + 0.35) {
        dist = Math.max(0.5, s - 0.3);
        break;
      }
    }
    FOOT.camDist += (dist - FOOT.camDist) * Math.min(1, dist < FOOT.camDist ? 0.6 : 0.08);
    CAM.x = px - look[0] * FOOT.camDist;
    CAM.y = hy - look[1] * FOOT.camDist;
    CAM.z = pz - look[2] * FOOT.camDist;
    CAM.tx = px + look[0] * 6;
    CAM.ty = hy + look[1] * 6;
    CAM.tz = pz + look[2] * 6;
    CAM.fov += (1.0 + HUM.clamp(FOOT.sp / 7, 0, 1) * 0.1 - CAM.fov) * 0.08;
  };

  /* ---------- keyboard and mouse ---------- */
  const typing = () => {
    const a = document.activeElement;
    return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
  };
  let rebind = null;
  addEventListener(
    'keydown',
    e => {
      if (rebind) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.code != 'Escape') {
          KEYS[rebind.a] = e.code;
          saveKeys();
        }
        rebind.done();
        rebind = null;
        return;
      }
      if (typing()) return;
      down[e.code] = 1;
      if (e.repeat) {
        if (FOOT.on && bound().has(e.code)) e.stopImmediatePropagation();
        return;
      }
      if (e.code == KEYS.interact) {
        interact();
        e.stopImmediatePropagation();
        return;
      }
      if (!FOOT.on) return;
      if (e.code == KEYS.jump) edge.jump = 1;
      else if (e.code == KEYS.crouch) edge.crouch = 1;
      else if (e.code == KEYS.attack) attack();
      if (bound().has(e.code) || e.code == 'ShiftRight') e.stopImmediatePropagation(); /* the car's own meaning of these keys stays out of the way */
    },
    true
  );
  addEventListener(
    'keyup',
    e => {
      delete down[e.code];
    },
    true
  );
  addEventListener('blur', () => {
    for (const k in down) delete down[k];
  });
  const cv = document.getElementById('gl');
  cv.addEventListener('mousedown', e => {
    if (!FOOT.on || GT.touch || busy()) return;
    if (document.pointerLockElement != cv) {
      try {
        cv.requestPointerLock();
      } catch (er) {}
    } else if (e.button == 0) attack();
  });
  addEventListener('mousemove', e => {
    if (FOOT.on && document.pointerLockElement == cv) {
      GT.lx += e.movementX;
      GT.ly += e.movementY;
    }
  });

  /* ---------- on-screen controls and prompts ---------- */
  const css = document.createElement('style');
  css.textContent =
    "#gta{position:fixed;inset:0;pointer-events:none;z-index:9;font-family:'RUI','Barlow Condensed','Arial Narrow',system-ui,sans-serif;color:#fff;-webkit-user-select:none;user-select:none}" +
    '#gta .pr{position:absolute;left:50%;bottom:24%;transform:translateX(-50%);padding:7px 16px;border-radius:8px;background:#000b;font-size:19px;font-weight:700;letter-spacing:.05em;opacity:0;transition:opacity .15s;white-space:nowrap}' +
    '#gta .msg{position:absolute;left:50%;top:18%;transform:translateX(-50%);font-size:28px;font-weight:800;letter-spacing:.06em;text-shadow:0 2px 0 #000,0 0 14px #000;opacity:0;transition:opacity .25s;text-align:center;max-width:90vw}' +
    '#gta button{pointer-events:auto;position:absolute;border:2px solid #fff7;background:#000a;color:#fff;font:800 15px/1 inherit;font-family:inherit;letter-spacing:.05em;border-radius:50%;touch-action:none;display:none;align-items:center;justify-content:center;text-align:center;padding:0}' +
    '#gta button.on{background:#fff4;border-color:#fff}' +
    '#gta .bx{border-radius:12px;left:calc(14px + env(safe-area-inset-left));top:40%;width:auto;padding:9px 12px}' +
    '#gta .bj{width:62px;height:62px;right:calc(104px + env(safe-area-inset-right));bottom:calc(120px + env(safe-area-inset-bottom))}' +
    '#gta .ba{width:78px;height:78px;right:calc(18px + env(safe-area-inset-right));bottom:calc(36px + env(safe-area-inset-bottom));border-color:#ff8a70}' +
    '#gta .bs{width:58px;height:58px;right:calc(112px + env(safe-area-inset-right));bottom:calc(36px + env(safe-area-inset-bottom))}' +
    '#gta .bc{width:54px;height:54px;right:calc(30px + env(safe-area-inset-right));bottom:calc(132px + env(safe-area-inset-bottom))}' +
    '#gta .bi{border-radius:12px;right:calc(20px + env(safe-area-inset-right));bottom:calc(206px + env(safe-area-inset-bottom));width:auto;padding:10px 14px}' +
    '#gtah{position:fixed;inset:0;z-index:30;background:#000c;display:none;align-items:center;justify-content:center;font-family:"RUI","Barlow Condensed","Arial Narrow",system-ui,sans-serif;color:#fff}' +
    '#gtah .box{background:#14161c;border:1px solid #fff3;border-radius:14px;max-width:min(94vw,760px);max-height:90vh;overflow:auto;padding:16px 20px}' +
    '#gtah h2{margin:0 0 8px;font-size:22px;letter-spacing:.08em;color:#ffc23a}#gtah h3{margin:14px 0 6px;font-size:15px;letter-spacing:.1em;color:#9bd}' +
    '#gtah p,#gtah li{font-size:16px;line-height:1.35;margin:3px 0}#gtah ul{margin:0;padding-left:18px}' +
    '#gtah table{width:100%;border-collapse:collapse}#gtah td{padding:4px 6px;font-size:16px;border-bottom:1px solid #fff1}' +
    '#gtah button{font:700 15px inherit;font-family:inherit;background:#232734;color:#fff;border:1px solid #fff4;border-radius:8px;padding:5px 12px;min-width:92px;cursor:pointer}' +
    '#gtah .row{display:flex;gap:10px;margin-top:14px}';
  document.head.appendChild(css);
  const box = document.createElement('div');
  box.id = 'gta';
  box.innerHTML =
    '<div class="msg"></div><div class="pr"></div><button class="bx">EXIT CAR</button><button class="bj">JUMP</button><button class="ba">PUNCH</button><button class="bs">SPRINT</button><button class="bc">CROUCH</button><button class="bi">ENTER CAR</button>';
  document.body.appendChild(box);
  const q = s => box.querySelector(s),
    elMsg = q('.msg'),
    elPr = q('.pr'),
    bx = q('.bx'),
    bj = q('.bj'),
    ba = q('.ba'),
    bs = q('.bs'),
    bc = q('.bc'),
    bi = q('.bi');
  const hold = (el, on, off) => {
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.add('on');
      on && on();
    });
    const up = e => {
      e.preventDefault();
      el.classList.remove('on');
      off && off();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  };
  hold(bx, () => interact());
  hold(bi, () => interact());
  hold(bj, () => (edge.jump = 1));
  hold(ba, () => attack());
  hold(bs, () => (TB.sprint = 1), () => (TB.sprint = 0));
  hold(bc, () => (edge.crouch = 1));
  setInterval(() => {
    const live = running && !UI.paused && !(typeof MENU !== 'undefined' && MENU.open);
    box.style.display = live ? 'block' : 'none';
    if (!live) return;
    const touch = GT.touch;
    bx.style.display = touch && !FOOT.on ? 'block' : 'none';
    for (const b of [bj, ba, bs, bc]) b.style.display = touch && FOOT.on ? 'flex' : 'none';
    let pr = '';
    const near = FOOT.on && !FOOT.jack ? (nearPark() ? 'ENTER CAR' : nearestJack() ? 'CARJACK' : '') : '';
    bi.textContent = near;
    bi.style.display = touch && near ? 'block' : 'none';
    if (near && !touch) pr = KEYS.interact.replace('Key', '') + '  ·  ' + near;
    elPr.textContent = pr;
    elPr.style.opacity = pr ? 1 : 0;
    elMsg.textContent = GT.msg;
    elMsg.style.opacity = GT.msgT > 0 ? 1 : 0;
  }, 100);

  /* ---------- help and key bindings (from the pause screen) ---------- */
  const help = document.createElement('div');
  help.id = 'gtah';
  document.body.appendChild(help);
  const keyName = c => (c || '').replace('Key', '').replace('Digit', '').replace('Left', ' L').replace('Right', ' R');
  function helpRender() {
    const rows = Object.keys(KEYS0)
      .map(a => `<tr><td>${KEYLBL[a]}</td><td style="text-align:right"><button data-a="${a}">${keyName(KEYS[a])}</button></td></tr>`)
      .join('');
    help.innerHTML =
      `<div class="box"><h2>HOW TO PLAY</h2>
<h3>DRIVING</h3><ul><li>Gas, brake, drift and nitro are the pedals on screen (touch) or W / S / Space / Shift (keyboard).</li><li>Stop, then press the exit key (or the EXIT CAR button) to get out.</li></ul>
<h3>ON FOOT</h3><ul><li><b>Touch:</b> drag on the left of the screen to walk (a light push walks, a full push jogs). Swipe on the right to look. SPRINT, JUMP and CROUCH are on the right; PUNCH is the big button.</li><li><b>Keyboard and mouse:</b> click the game once to capture the mouse, then look with the mouse. Left click punches.</li><li>Walk up to your car or a traffic car and use the ENTER / CARJACK prompt.</li><li>Hurting people or stealing cars makes the police chase you. Pedestrians run from danger.</li></ul>
<h3>KEYS (click one, then press the new key)</h3><table>${rows}</table>
<div class="row"><button id="gtah-reset">Reset keys</button><button id="gtah-close">Close</button></div></div>`;
    help.querySelectorAll('button[data-a]').forEach(b =>
      b.addEventListener('click', () => {
        b.textContent = 'press a key…';
        rebind = {a: b.dataset.a, done: helpRender};
      })
    );
    help.querySelector('#gtah-reset').onclick = () => {
      KEYS = Object.assign({}, KEYS0);
      saveKeys();
      helpRender();
    };
    help.querySelector('#gtah-close').onclick = () => (help.style.display = 'none');
  }
  window.gtaHelpOpen = () => {
    helpRender();
    help.style.display = 'flex';
  };
  window.GTA = GT;
  GT.api = {exitCar, interact, attack, nearestJack, hurt, danger, KEYS, KEYS0, helpRender, blocked};
  return GT;
})();
