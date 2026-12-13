'use strict';
/* ===== safe houses, the economy hooks (a stub), and what happens when you are wrecked or busted ===== */
/* THE MONEY SYSTEM IS NOT DECIDED. Nothing here invents a price or a payout: ECON is a set of hooks that do nothing yet, SAFE.price is null (unknown) for every house but the free first one, and
   repairs cost nothing. Once there are numbers, fill in SAFE.price[id], ECON.money, ECON.buy and ECON.repairCost; the game already calls them at the right moments. */
/* MONEY: you start with 5,000. Events pay (68_events.js); cars cost money in the car menu (a price from the car's top speed: 1,500 + 6 x (top - 240 km/h)^2, the Kestrel S is free);
   garages other than the first cost 15,000 (stop on the pad of a locked one); repairs are free; BUSTED costs 8 % of your money (at most 10,000). Saved in localStorage. */
const ECON = {
  money: 5000,
  key: 'racer.money',
  load() {
    try {
      const v = parseFloat(localStorage.getItem(this.key));
      if (isFinite(v)) this.money = v;
    } catch (e) {}
  },
  save() {
    try {
      localStorage.setItem(this.key, String(Math.round(this.money)));
    } catch (e) {}
  },
  add(n, quiet) {
    this.money = Math.max(0, this.money + n);
    this.save();
    if (!quiet && Math.abs(n) >= 100 && typeof sfxCash == 'function') sfxCash(); /* (batch 107) the till: paid, or paying */
  },
  price(id) {
    const p = SAFE.price[id];
    return p == null ? null : p;
  },
  canBuy(id) {
    const p = this.price(id);
    return p != null && this.money >= p;
  },
  buy(id) {
    const p = this.price(id);
    if (p == null || this.money < p || SAFE.owned[id]) return false;
    this.add(-p);
    safeUnlock(id);
    return true;
  },
  repairCost(dmgTotal) {
    return 0;
  },
  carPrice(id) {
    const i = CAR_ROSTER.findIndex(q => q.id == id);
    if (i < 0) return 0;
    const r = carRank(i);
    if (r == 0) return 0;
    return Math.round((2500 + 18 * r * r) / 500) * 500;
  } /* by the car's rank on the ladder (51_garage.js) */,
  buyCar(id) {
    const p = this.carPrice(id);
    if (this.money < p) return false;
    this.add(-p);
    carUnlock(id);
    return true;
  },
  onCarUnlock(id) {},
  onBusted() {
    const f = Math.min(10000, Math.round(this.money * 0.08));
    if (f > 0) {
      this.add(-f, 1);
      GAME.fine = f;
    }
  },
  onWrecked() {
    GAME.fine = 0;
  },
  onRepair(cost) {},
  onUnlock(id) {}
};
const SAFE = {owned: {}, price: {}, pads: [], t: 0, svc: 0, at: null, msg: '', msgT: 0, last: 'home', visit: null, key: 'racer.save'};
/* the pad in front of each garage door: centre, half sizes, and the heading that leaves the garage towards the road */
function safeInit() {
  SAFE.pads.length = 0;
  for (const s of SAFEHOUSES) {
    const sd = s.side || -1,
      nx = -s.sn,
      nz = s.cs,
      dx = -sd * nx,
      dz = -sd * nz,
      hl = 4.6,
      hw = 4.4,
      cx = s.x + dx * 3.2,
      cz = s.z + dz * 3.2; /* the pad is the bay inside the garage building */
    /* pad axes: along the door direction (dd) and along the wall (t) */
    s.dd = [dx, dz];
    s.t = [s.cs, s.sn];
    s.pad = {x: cx, z: cz, hl, hw};
    s.yaw = Math.atan2(dx, -dz);
    s.y = terrainH(cx, cz);
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1]
    ])
      s.y = Math.max(s.y, terrainH(cx + dx * hl * a + s.cs * hw * b, cz + dz * hl * a + s.sn * hw * b));
    s.y += 0.08;
    SAFE.pads.push(s);
    if (!(s.id in SAFE.owned)) SAFE.owned[s.id] = s.id == 'home';
    if (!(s.id in SAFE.price)) SAFE.price[s.id] = s.id == 'home' ? 0 : 15000;
  }
  safeLoad();
}
function safeLoad() {
  try {
    const j = JSON.parse(localStorage.getItem(SAFE.key) || 'null');
    if (j && j.owned) for (const k in j.owned) if (k in SAFE.owned) SAFE.owned[k] = !!j.owned[k];
    if (j && j.last) SAFE.last = j.last;
  } catch (e) {}
  SAFE.owned.home = true;
}
function safeSave() {
  try {
    localStorage.setItem(SAFE.key, JSON.stringify({owned: SAFE.owned, last: SAFE.last}));
  } catch (e) {}
}
/* the hook for the money system: call this once a house has been paid for */
function safeUnlock(id) {
  if (id in SAFE.owned) {
    SAFE.owned[id] = true;
    safeSave();
    ECON.onUnlock(id);
    return true;
  }
  return false;
}
function safeNear(x, z, ownedOnly) {
  let b = null,
    bd = 1e18;
  for (const s of SAFE.pads) {
    if (ownedOnly && !SAFE.owned[s.id]) continue;
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d < bd) {
      bd = d;
      b = s;
    }
  }
  return b;
}
function safeToast(t, sec, evMsg) {
  if (EV.run && !evMsg) return;
  SAFE.msg = t;
  SAFE.msgT = sec || 2.6;
} /* mid-event, nothing pops up but the event's own messages */
/* is the car on the pad, and slow enough? */
function safeOnPad(s) {
  const dx = C.x - s.pad.x,
    dz = C.z - s.pad.z,
    a = dx * s.dd[0] + dz * s.dd[1],
    b = dx * s.t[0] + dz * s.t[1];
  return Math.abs(a) < s.pad.hl - 0.4 && Math.abs(b) < s.pad.hw - 0.4 && Math.abs(C.y - s.y) < 2.5;
}
/* called every fixed step: servicing while parked on a pad */
/* drive-through repair: inside the bay of a repair shop the car is fixed at once (body, dents, parts, lamps, tyres), at any speed; once per pass */
function repairStep(dt) {
  if (GAME.state || TUM.on) return;
  for (const p of REPAIRS) {
    const dx = C.x - p.x,
      dz = C.z - p.z;
    if (dx * dx + dz * dz > 400) {
      if (SAFE.rpIn === p) SAFE.rpIn = null;
      continue;
    }
    const a = dx * p.cs + dz * p.sn,
      b = -dx * p.sn + dz * p.cs,
      inside = Math.abs(a) < p.L / 2 - 0.8 && Math.abs(b) < p.W / 2 - 0.2;
    if (!inside) {
      if (SAFE.rpIn === p && Math.abs(a) > p.L / 2 + 2) SAFE.rpIn = null;
      continue;
    }
    if (SAFE.rpIn === p) continue;
    SAFE.rpIn = p;
    const hurt = DMG.total > 0 || DMG.z.some(v => v > 0) || C.flatT > 0;
    dmgReset();
    C.flatT = 0;
    C.nos = 1;
    SAFE.rpT = 1.2;
    /* (a repair shop fills the nitro too) */ SAFE.repairs = (SAFE.repairs || 0) + 1;
    safeToast(hurt ? 'REPAIRED' : 'ALL GOOD', 2);
    if (hurt && typeof sparkAt === 'function') for (let k = 0; k < 3; k++) sparkAt(C.x, C.y + 1, C.z, 0, 0, 8, 3);
  }
}
/* (batch 111) LANE / ROAD ASSIST THROUGH A REPAIR SHOP: steer out of your lane towards a shop's slip road and the assist takes you along it,
   through the bay and back into the lane; it lets go when you steer, as on the road. Returns the turn rate it asks for, or null when you are not on a slip road. */
function repairAssist(af) {
  let hit = null,
    hk = 0;
  for (const p of REPAIRS) {
    const dx = C.x - p.x,
      dz = C.z - p.z;
    if (dx * dx + dz * dz > (p.rA || 48) ** 2) continue; /* (batch 112) the slip road is 600 m long now */
    repairPath(p);
    const P = p.path,
      lock = SAFE.rpLock === p;
    let bk = 0,
      bd = 1e9;
    for (let k = 0; k < p.pn; k++) {
      const ex = P[k * 2] - C.x,
        ez = P[k * 2 + 1] - C.z,
        d2 = ex * ex + ez * ez;
      if (d2 < bd) {
        bd = d2;
        bk = k;
      }
    }
    const d = Math.sqrt(bd),
      sp = p.sep[bk];
    if (lock) {
      /* (batch 112) a fast car lags the line on the long bend: it holds anywhere between the lane and the slip road, until you steer back towards the road */
      if (d > Math.max(4, sp + 1) || sp < 0.7) continue;
      const lx = p.lane[bk * 2],
        lz = p.lane[bk * 2 + 1],
        ux = (P[bk * 2] - lx) / sp,
        uz = (P[bk * 2 + 1] - lz) / sp;
      if ((C.steer || 0) * (Math.cos(C.yaw) * ux + Math.sin(C.yaw) * uz) < -0.12) continue;
    } else {
      /* taken only when you are heading out of your lane towards the shop: over 0.9 m out of the lane's middle and still moving out at over 0.5 m/s (a car that only runs close to the edge stays on the road);
         (batch 112) or steering towards it while a little way out (at 300 mph a flick of the stick moves the car only a few tens of cm before the assist would pull it back) */
      if (sp < 1.2 || d > sp + 1) continue;
      const lx = p.lane[bk * 2],
        lz = p.lane[bk * 2 + 1],
        ux = (P[bk * 2] - lx) / sp,
        uz = (P[bk * 2 + 1] - lz) / sp;
      const ka = Math.max(0, bk - 1),
        kb = Math.min(p.pn - 1, bk + 1),
        qx = p.lane[kb * 2] - p.lane[ka * 2],
        qz = p.lane[kb * 2 + 1] - p.lane[ka * 2 + 1],
        ql = Math.hypot(qx, qz) || 1,
        vq = (C.vx * qx + C.vz * qz) / ql; /* moving out relative to the lane, which bends too */
      const out = (C.x - lx) * ux + (C.z - lz) * uz,
        vout = C.vx * ux + C.vz * uz - (vq * (qx * ux + qz * uz)) / ql,
        want = (C.steer || 0) * (Math.cos(C.yaw) * ux + Math.sin(C.yaw) * uz); /* (batch 112) the stick pushed towards the shop */
      if ((out < 0.9 || vout < 0.5) && !(want > 0.12 && out > 0.2 && vout > 0)) continue;
    }
    hit = p;
    hk = bk;
    break;
  }
  if (!hit) {
    SAFE.rpLock = null;
    return null;
  }
  const P = hit.path,
    k1 = Math.max(0, hk - 1),
    k2 = Math.min(hit.pn - 1, hk + 1),
    tx = P[k2 * 2] - P[k1 * 2],
    tz = P[k2 * 2 + 1] - P[k1 * 2 + 1],
    tl = Math.hypot(tx, tz) || 1,
    al0 = (tx * Math.sin(C.yaw) - tz * Math.cos(C.yaw)) / tl,
    s = al0 >= 0 ? 1 : -1;
  if (Math.abs(al0) < 0.55) {
    SAFE.rpLock = null;
    return null;
  } /* only along it, either way (within ~55 degrees) */
  SAFE.rpLock = hit;
  SAFE.rpN = [-tz / tl, tx / tl, (C.x - P[hk * 2]) * (-tz / tl) + (C.z - P[hk * 2 + 1]) * (tx / tl)]; /* (batch 112) the slip road's sideways direction and how far off it the car is: 40_car.js pulls the car onto it */
  /* (batch 112) aim by where the car is going (at 300 mph it slides a little) and look 0.4 s ahead, not 0.7 s, so a car swinging out too fast is caught before the bay's wall */
  const ld = Math.max(8, af * 0.4),
    kt = clamp(hk + s * Math.round(ld / 2), 0, hit.pn - 1),
    px = P[kt * 2],
    pz = P[kt * 2 + 1],
    vh = C.yaw,
    al = angd(Math.atan2(px - C.x, -(pz - C.z)), vh),
    dl = Math.hypot(px - C.x, pz - C.z) || ld;
  return (2 * af * Math.sin(clamp(al, -0.6, 0.6))) / dl;
}
function safeStep(dt) {
  SAFE.t += dt;
  if (SAFE.msgT > 0) SAFE.msgT -= dt;
  repairStep(dt);
  if (SAFE.rpT > 0) SAFE.rpT -= dt;
  let on = null;
  const s0 = safeNear(C.x, C.z, false);
  if (s0 && (s0.x - C.x) ** 2 + (s0.z - C.z) ** 2 < 30 * 30 && safeOnPad(s0)) on = s0;
  if (!on || GAME.state) {
    if (SAFE.svc > 0) SAFE.svc = Math.max(0, SAFE.svc - dt * 2);
    if (!on) SAFE.visit = null;
    SAFE.at = on;
    return;
  }
  SAFE.at = on;
  if (C.speed < 9 && C.grounded) {
    if (C.speed > 1.2) {
      const k = Math.max(0, 1 - dt * 1.4);
      C.vx *= k;
      C.vz *= k;
    } /* the pad slows you down */
    SAFE.svc += dt;
    if (SAFE.svc >= 1.5 && SAFE.visit !== on.id) {
      SAFE.visit = on.id;
      SAFE.svc = 0;
      if (SAFE.owned[on.id]) {
        const dmg = DMG.total > 0 || DMG.z.some(v => v > 0),
          cost = ECON.repairCost(DMG.total);
        dmgReset();
        SAFE.last = on.id;
        safeSave();
        if (dmg) ECON.onRepair(cost);
        copClear(true);
        C.safeX = C.x;
        C.safeZ = C.z;
        C.safeY = C.y;
        C.safeYaw = C.yaw;
        safeToast(dmg ? 'REPAIRED & SAVED' : 'SAVED', 2.6);
      } else {
        const p = ECON.price(on.id);
        if (ECON.buy(on.id)) {
          safeToast('GARAGE BOUGHT  -' + evMoney(p), 3);
          SAFE.visit = null;
        } else safeToast('GARAGE FOR SALE  ' + evMoney(p) + '  (you have ' + evMoney(ECON.money) + ')', 3);
      }
    }
  } else SAFE.svc = Math.max(0, SAFE.svc - dt);
}
/* ---------------- wrecked / busted ---------------- */
const GAME = {state: 0, t: 0, msg: '', why: '', lock: 0}; /* state 0 playing, 1 wrecked, 2 busted */
function gameEnd(state, msg) {
  if (GAME.state) return;
  GAME.state = state;
  GAME.t = 0;
  GAME.msg = msg;
  GAME.lock = 1;
  if (state == 1) ECON.onWrecked();
  else ECON.onBusted();
}
function gameWrecked() {
  /* wrecked with the police after you is not a getaway: you are put back on the road where you crashed, still wanted (gameRespawn) */
  GAME.wanted = !EV.run && typeof COP != 'undefined' && COP.heat > 0;
  gameEnd(1, EV.run && (C.t - (C.hitByT ?? -9) < 2.5 || (CC.tdn && C.t - (CC.crashT ?? -99) < 12)) ? 'TAKEN DOWN' : 'WRECKED');
} /* a racer put you out: say so */
function gameBusted() {
  if (typeof sfxJingle == 'function' && AU.ready) sfxJingle(false);
  gameEnd(2, 'BUSTED');
  if (typeof statAdd == 'function') statAdd('busts');
}
function gameStep(dt) {
  if (!GAME.state) {
    if (DMG.wrecked) gameWrecked();
    return;
  }
  GAME.t += dt;
  if (GAME.t > 3.4 && !(GAME.wanted && GAME.state == 1 && CC.on)) {
    if (GAME.wanted && GAME.state == 1) gameRespawnWanted();
    else gameRespawn();
  }
}
/* wrecked while wanted: back on the road at the last good spot before the crash (where the crash movie puts you), repaired, the stars and the cops
   left as they were (they wait out the wreck screen where they are), so the chase goes on; a short shield and some speed so you are not caught on the spot */
function gameRespawnWanted() {
  respawn(); /* the last spot on the road before the crash (the crash movie sets it to just before the crash) */
  const v = 18;
  C.vx = Math.sin(C.yaw) * v;
  C.vz = -Math.cos(C.yaw) * v;
  C.speed = v;
  C.camYaw = C.yaw;
  camStep(0, true);
  IN.thr = IN.brk = IN.hand = IN.nitro = 0;
  dmgReset();
  C.shield = 3;
  COP.bust = 0;
  GAME.state = 0;
  GAME.lock = 0;
  GAME.wanted = false;
  C.flash = 1;
  safeToast('Back on the road  ·  still wanted', 3);
}
/* back to the nearest garage you own: repaired, no heat, no cops */
function gameRespawn() {
  GAME.wanted = false;
  const s = safeNear(C.x, C.z, true) || SAFE.pads[0];
  if (s) {
    const x = s.pad.x,
      z = s.pad.z;
    carPlace(x, z, s.yaw, s.y + 0.4);
    C.camYaw = s.yaw;
    C.vx = C.vz = 0;
    camStep(0, true);
  }
  IN.thr = IN.brk = IN.hand = IN.nitro = 0;
  C.speed = 0;
  dmgReset();
  copClear(true);
  GAME.state = 0;
  GAME.lock = 0;
  C.flash = 1;
  SAFE.svc = 0;
  SAFE.visit = s ? s.id : null;
  if (s) SAFE.last = s.id;
  safeToast('Back at ' + (s ? s.name : 'the garage'), 3);
}
/* inputs are taken away while the end screen runs */
function gameLockInputs() {
  const f = C.vx * Math.sin(C.yaw) - C.vz * Math.cos(C.yaw);
  IN.thr = 0;
  IN.brk = f > 1.5 ? 1 : 0;
  IN.hand = f > 1.5 ? 0 : 1;
  IN.nitro = 0;
  IN.auto = false;
}
/* ---- drawing: the pads on the ground (called from fxDraw with its quad function), the HUD parts ---- */
function safePads(quad) {
  const t = SAFE.t;
  for (const s of SAFE.pads) {
    const dx = s.x - C.x,
      dz = s.z - C.z;
    if (dx * dx + dz * dz > 360000) continue;
    const own = SAFE.owned[s.id],
      p = s.pad,
      a = s.dd,
      b = s.t,
      y = s.y,
      pulse = 0.55 + 0.2 * Math.sin(t * 3 + s.x * 0.01),
      act = SAFE.at === s ? SAFE.svc / 1.5 : 0;
    const r = own ? 0.2 + act * 0.5 : 0.9,
      g = own ? 1 : 0.35,
      bl = own ? 0.5 : 0.3,
      al = pulse + act * 0.3;
    quad(
      p.x - a[0] * p.hl - b[0] * p.hw,
      y,
      p.z - a[1] * p.hl - b[1] * p.hw,
      p.x + a[0] * p.hl - b[0] * p.hw,
      y,
      p.z + a[1] * p.hl - b[1] * p.hw,
      p.x + a[0] * p.hl + b[0] * p.hw,
      y,
      p.z + a[1] * p.hl + b[1] * p.hw,
      p.x - a[0] * p.hl + b[0] * p.hw,
      y,
      p.z - a[1] * p.hl + b[1] * p.hw,
      r,
      g,
      bl,
      al
    );
  }
}
function safeHud(c, W_, H_, u) {
  /* servicing ring */
  if (SAFE.at && SAFE.svc > 0 && !GAME.state && !MENU.open) {
    const k = Math.min(1, SAFE.svc / 1.5),
      cx = W_ * 0.5,
      cy = H_ * 0.62,
      rad = u * 0.5;
    c.save();
    c.lineWidth = u * 0.09;
    c.strokeStyle = 'rgba(255,255,255,.25)';
    c.beginPath();
    c.arc(cx, cy, rad, 0, TAU);
    c.stroke();
    c.strokeStyle = SAFE.owned[SAFE.at.id] ? '#4be07a' : '#ff6a4a';
    c.beginPath();
    c.arc(cx, cy, rad, -PI / 2, -PI / 2 + TAU * k);
    c.stroke();
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = '800 ' + Math.round(u * 0.28) + 'px ' + UIF;
    c.fillText(SAFE.owned[SAFE.at.id] ? 'SERVICING' : 'LOCKED', cx, cy + rad + u * 0.4);
    c.restore();
  } else if (SAFE.at && !GAME.state && C.speed >= 9 && SAFE.msgT <= 0) {
    c.save();
    c.textAlign = 'center';
    c.fillStyle = 'rgba(255,255,255,.85)';
    c.font = '700 ' + Math.round(u * 0.26) + 'px ' + UIF;
    c.shadowColor = 'rgba(0,0,0,.7)';
    c.shadowBlur = 4;
    c.fillText('slow down to use the garage', W_ * 0.5, H_ * 0.62);
    c.restore();
  }
  if (SAFE.msgT > 0) dashToast(c, W_, H_, u, SAFE.msg, Math.min(1, SAFE.msgT * 1.5)); /* (an amber trip-computer line) */
  /* wrecked / busted screen */
  if (GAME.state) {
    const k = Math.min(1, GAME.t / 1.2),
      f = GAME.t > 2.6 ? Math.min(1, (GAME.t - 2.6) / 0.7) : 0;
    c.save();
    c.fillStyle = 'rgba(0,0,0,' + (0.35 * k + 0.65 * f) + ')';
    c.fillRect(0, 0, W_, H_);
    c.globalAlpha = k;
    c.textAlign = 'center';
    c.font = '900 ' + Math.round(u * 1.1) + 'px ' + UIF;
    fxText(
      c,
      GAME.msg,
      W_ * 0.5,
      H_ * 0.5,
      u * 1.15,
      GAME.state == 2 ? '#7fb4ff' : '#ff6a4a',
      'center',
      GAME.state == 2 ? 'rgba(90,150,255,.7)' : 'rgba(255,80,40,.7)'
    );
    if (GAME.state == 2 && GAME.fine > 0) {
      c.font = '800 ' + Math.round(u * 0.32) + 'px ' + UIF;
      c.fillStyle = '#ffb0a0';
      c.fillText('FINE  -' + evMoney(GAME.fine), W_ * 0.5, H_ * 0.5 + u * 0.6);
    }
    c.font = '700 ' + Math.round(u * 0.3) + 'px ' + UIF;
    c.fillStyle = 'rgba(255,255,255,.85)';
    c.fillText(GAME.state == 2 ? 'The cops got you.' : GAME.wanted ? 'The cops are still on you.' : 'The car is finished.', W_ * 0.5, H_ * 0.5 + u * 0.55);
    c.restore();
  }
}
