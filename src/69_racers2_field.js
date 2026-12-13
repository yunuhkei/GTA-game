/* ===== racers: skills, grid, recovery, street racers (split out of 69_racers.js; the build joins the files in name order) ===== */
function racerCarNear(want, used) {
  let b = null;
  const T = _rTier;
  if (T) want = Math.max(T[0] + 5, Math.min(T[1] - 5, want));
  for (const p of RACER_POOL) {
    if (used && used.has(p.id)) continue;
    if (T && (p.top < T[0] || p.top > T[1])) continue;
    if (!b || Math.abs(p.top - want) < Math.abs(b.top - want)) b = p;
  }
  if (!b && T) {
    for (const p of RACER_POOL) if (p.top >= T[0] && p.top <= T[1] && (!b || Math.abs(p.top - want) < Math.abs(b.top - want))) b = p;
  }
  b = b || RACER_POOL[0];
  if (used) used.add(b.id);
  return b;
}
/* a racer's nitro shows as a flame from its exhausts; +26 % top speed, as yours, from a tank it has to earn (see racerStep) */
const RACER_NZ = 1.26; /* exactly yours */
const RACER_RISK = 1.35; /* (batch 124: 1.2 in 123) */
/* per race, measured (a steady bot at 75 % of its car's cornering, with nitro, on Normal): stock you lose, fully upgraded you win; these races were out of line */
const STORY_SKK = {
  fennec: 0.75,
  deacon: 0.93 /* (batch 124: the boss of chapter 1 got 23 s ahead of a fully upgraded good driver on the longer, windier route; it was level in batch 123) */,
  ray: 0.95,
  saint: 0.91,
  dunes: 0.96,
  road: 0.9 /* (batch 124: was 0.94) */,
  house: 0.74 /* (batch 124: was 0.86) */,
  house2: 0.74,
  crane: 1.04
}; /* fennec, the first race: a photo finish with the engine and tyre upgrades your starting money buys */
function racerStorySk(s) {
  const ch = typeof STORY != 'undefined' && STORY.ch ? STORY.ch : 1,
    id = ((typeof EV != 'undefined' && EV._starting && EV._starting.id) || '').replace(/^story_c\d+_/, '');
  return (
    0.985 /* (batch 124) owner: story racers really try (their corner speed, top speed and pull went up in racerSkillFor); 1.5 % back so a fully upgraded good driver still wins */ *
    (0.77 + (Math.max(0.5, Math.min(0.8, s || 0.7)) - 0.55) * 0.5 + 0.03 * (ch - 1)) *
    (STORY_SKK[id] || 1) *
    ((typeof window != 'undefined' && window.__storySkTest) || 1)
  );
} /* __storySkTest: the story FLOW test (tests/rstory.js) turns the rivals down so its slow bot can get through; how hard the races really are is measured by tests/rstorydiff.js */
function racerSkillFor(pc, sk, nitro) {
  const r = pc.def.real,
    vm = 1 + (r.top / 308 - 1) * 0.75,
    gr = Math.pow(r.lat / 1.05, 0.9),
    ac = Math.pow(3.7 / r.t100, 0.8),
    br = Math.pow(34 / r.brk, 0.9);
  const ak = Math.max(0.7, Math.min(2, 1 + (r.lat - 1.05) * 2.2)),
    gk =
      [0.8, 1.05, 1.12][typeof DIFF != 'undefined' ? DIFF.lv : 1] ||
      1.05; /* (batch 124: was 0.7 / 0.97 / 1.04) */ /* Easy racers take a bend ~16 % slower than you can, Normal ~1.5 %, Hard 2 % past your limit */
  /* (batch 123) owner: racers drive like you, flat out into the bends: RACER_RISK more grip than a careful driver uses (~10 % more corner speed), 5 % more top speed, 12 % more pull */
  return {
    grip: 15 * gr * sk,
    a0: 22 * gr * sk * gk * RACER_RISK,
    a1: 0.0042 * ak * sk * gk * RACER_RISK,
    vmax: (r.top / 3.6) * sk * 1.08,
    vtop: r.top / 3.6,
    acc: 12 * ac * sk * 1.2,
    brk: 21 * br,
    type: pc.type,
    col: pc.col,
    car: pc.id,
    nitro: nitro ? 1 : 0
  };
}
const racerMyTop = () => {
  const d = CAR_ROSTER[CARSEL.cur];
  return d ? (typeof upgReal == 'function' ? upgReal(d).top : d.real.top) : 300;
};
const racerDiff = () => {
  const ev = (EV.run && EV.run.ev) || EV._starting;
  return ev && typeof evDiff == 'function' ? evDiff(ev) : 2;
};
let _rUsed = null;
const racerSkill = (k, n, hard) => {
  if (k == 0) _rUsed = new Set();
  const d = racerDiff();
  _rTier = EV_DTOP[d];
  const dl = typeof DIFF != 'undefined' ? DIFF.lv : 1,
    pc = racerCarNear(racerMyTop() * (hard ? 1.07 : 1.03) * (1 - 0.032 * k) * (typeof DIFF != 'undefined' ? DIFF.car[dl] : 1), _rUsed);
  _rTier = null;
  return racerSkillFor(
    pc,
    Math.min(1.02, ((hard ? 1 : 0.99) - 0.018 * k - [0, 0.07, 0.025, 0][d]) * (typeof DIFF != 'undefined' ? DIFF.racer[dl] : 1)),
    1
  );
}; /* the difficulty setting */ /* easy racers drive a little below their best too */ /* they drive their cars almost flat out */
/* the field for an event: n racers on the grid behind the start line, two abreast */
function racerGrid(Rt, n, aggr) {
  /* you are on the front row on the right (24 m along the route); the racers: beside you on the left, then two by two behind */ const G = [
    [24, -3.4],
    [15, 3.4],
    [15, -3.4],
    [6, 3.4],
    [6, -3.4],
    [-3, 3.4],
    [-3, -3.4],
    [-12, 3.4],
    [-12, -3.4],
    [-21, 0],
    [-30, 0]
  ];
  const out = [];
  const ev = EV._starting,
    LU = ev && ev.lineup;
  if (LU) n = LU.length;
  const p0 = Rt.pts,
    tx = p0[3] - p0[0],
    tz = p0[5] - p0[2],
    tl = Math.hypot(tx, tz) || 1,
    ux = tx / tl,
    uz = tz / tl,
    placed = [[C.x, C.z]],
    clash = (x, z) =>
      placed.some(q => {
        const dx = x - q[0],
          dz = z - q[1],
          f = dx * ux + dz * uz,
          l = -dx * uz + dz * ux;
        return Math.abs(f) < 9.5 && Math.abs(l) < 2.7;
      });
  let gi = 0;
  for (let k = 0; k < n; k++) {
    /* a story event names its racers and their cars */ const lu = LU && LU[k],
      pc = lu && RACER_POOL.find(p => p.id == lu.car);
    let c = null;
    for (; gi < G.length && !c; gi++) {
      c = racerSpawn(
        Rt,
        G[gi][0],
        G[gi][1],
        k,
        pc
          ? racerSkillFor(
              pc,
              Math.min(1.04, racerStorySk(lu.sk) * (typeof DIFF != 'undefined' ? DIFF.story[DIFF.lv] : 1)),
              lu.nitro != null ? lu.nitro : 1
            )
          : racerSkill(k, n, aggr),
        lu && lu.aggr != null ? lu.aggr : aggr ? 2 : 1
      );
      if (c && clash(c.x, c.z)) {
        c.race = null;
        trKill(c, 0);
        c = null;
      }
    }
    if (c) placed.push([c.x, c.z]);
    if (c && lu) {
      c.race.name = lu.name;
      c.race.who = lu.who;
      if (lu.ally) c.race.ally = 1;
    }
    /* every racer tries to take you down, in every mode */ if (c) out.push(c);
  }
  return out;
}
/* TAKEDOWN: the pack sets off 70-300 m ahead of you, two abreast, a little slower than race racers (top 50-60 m/s), not ramming */
/* TAKEDOWN waves: three racers, each a different playable car a little slower than yours, already rolling S0 metres along the route (ahead of you); when you have wrecked or passed them the next three appear further on */
let _pkUsed = new Set();
function racerPack(Rt, n, S0, wave) {
  const out = [];
  if (!wave) _pkUsed = new Set();
  if (_pkUsed.size > RACER_POOL.length - n) _pkUsed = new Set();
  for (let k = 0; k < n; k++) {
    const S = (S0 || 200) + k * 48;
    if (S > Rt.len - 70) break;
    const d = racerDiff();
    _rTier = EV_DTOP[d];
    const dl = typeof DIFF != 'undefined' ? DIFF.lv : 1,
      pc = racerCarNear(racerMyTop() * (0.98 - 0.03 * k) * (typeof DIFF != 'undefined' ? DIFF.car[dl] : 1), _pkUsed);
    _rTier = null;
    const c = racerSpawn(
      Rt,
      S,
      k & 1 ? -3.4 : 3.4,
      k + (wave || 0) * 3,
      racerSkillFor(pc, Math.min(1.02, (0.97 - 0.02 * k - [0, 0.06, 0.02, 0][d]) * (typeof DIFF != 'undefined' ? DIFF.racer[dl] : 1)), 1),
      1
    );
    /* the pack drives cars about as fast as yours */ if (c) out.push(c);
  }
  return out;
}
/* a racer that has crashed in a plain race is back on the road after 2.2 s (further on, on a clear spot), not out for the rest of the race; takedowns and death races keep their wrecks */
function racerRecover(c, dt) {
  const R = c.race,
    ev = EV.run && EV.run.ev;
  if (!R || !ev || (ev.type != 'race' && ev.type != 'death' && ev.type != 'rage') || R.done >= 0 || !R.go) return false;
  if (ev.type == 'rage' && c.byP) return false;
  /* in a takedown a racer that crashed on its own comes back too; one YOU took down stays down */ c.recT = (c.recT || 0) + dt;
  if (c.recT > (c.byP ? (ev.type == 'death' ? 4.5 : 3.5) : ev.type == 'death' ? 3.5 : 2.2) && racerRespot(c, !!c.byP)) {
    c.recT = 0;
    R.catchT = c.byP ? 8 : 12;
    /* taken down: out 3.5 s and then it chases you back */ c.byP = 0;
    c.state = 3;
    c.kind = 2;
    c.dmg = Math.min(c.dmg || 0, 0.45);
    c.rev = 0;
    c.stk = 0;
    c.hn = 0;
    return true;
  }
  return false;
}
function racerRespot(c, back) {
  const R = c.race,
    Rt = R.Rt,
    p = Rt.pts;
  R.still = 0;
  c.loose = 0;
  c.air = 0;
  c.vy = 0;
  c.rf = null;
  for (const d of back ? [0, -15, -30, -45, -60, -80, -100] : [25, 45, 65, 85, 105, 125, 145])
    for (const lat of [R.off < 0 ? -3.4 : 3.4, 0, R.off < 0 ? 3.4 : -3.4]) {
      const S = Math.max(5, Math.min(Rt.len - 15, R.s + d));
      let j = 0;
      while (j < Rt.n - 2 && Rt.S[j + 1] < S) j++;
      const dx = p[j * 3 + 3] - p[j * 3],
        dz = p[j * 3 + 5] - p[j * 3 + 2],
        l = Math.hypot(dx, dz) || 1,
        ux = dx / l,
        uz = dz / l,
        x = p[j * 3] - uz * lat,
        z = p[j * 3 + 2] + ux * lat;
      if (Math.hypot(x - C.x, z - C.z) < (back ? 30 : 18)) continue;
      {
        const al = (x - C.x) * Math.sin(C.yaw) - (z - C.z) * Math.cos(C.yaw),
          lt = Math.abs((x - C.x) * Math.cos(C.yaw) + (z - C.z) * Math.sin(C.yaw));
        if (al > 0 && al < (back ? 80 : 60) && lt < 12) continue;
      }
      /* never dropped back in just ahead of you, in your path (one came back 30 m in front of you) */ if (
        TR.cars.some(o => o.alive && o !== c && Math.hypot(o.x - x, o.z - z) < 9)
      )
        continue;
      if (trStatic(x, z, c.hw + 0.3, p[j * 3 + 1])) continue;
      c.x = c.px = x;
      c.z = c.pz = z;
      c.y = c.py = groundAt(x, z, p[j * 3 + 1] + 1);
      c.yaw = c.pyaw = Math.atan2(ux, -uz);
      c.v = 10;
      c.vx = ux * 10;
      c.vz = uz * 10;
      c.om = 0;
      c.rev = 0;
      c.stk = 0;
      c.roll = c.pitch = 0;
      R.fi = j;
      R.s = Rt.S[j];
      R.off = R.offT = lat;
      R.pgS = R.s;
      R.pgT = 0;
      return true;
    }
  return false;
}
function racerClear() {
  for (const c of TR.cars)
    if (c.alive && c.kind == 2 && c.race) {
      c.race = null;
      trKill(c, 0);
    }
}
/* ---- street racers ---- */
function racerTick(dt) {
  const s = RACE.sr;
  if (s && (!s.alive || (s.kind !== 2 && !s.sr))) {
    RACE.sr = null;
  }
  if (EV.run || GAME.state || (typeof storyGuided == 'function' && storyGuided())) {
    return;
  }
  if (!RACE.sr) {
    RACE.srT -= dt;
    if (RACE.srT <= 0) {
      RACE.srT = 100;
      if (TR.rng() < 0.35 && C.speed > 14 && !DISTRICT_BOXES.some(B => inBox(C.x, C.z, B, 100))) racerStreetSpawn();
    }
    return;
  }
  /* drive up behind or beside it for 1.5 s and it challenges you */
  const c = RACE.sr,
    d = Math.hypot(c.x - C.x, c.z - C.z);
  if (d > 700) {
    trKill(c, 0);
    RACE.sr = null;
    return;
  }
  if (d < 16 && C.speed > 10 && !EV.card && !(typeof copWanted == 'function' && copWanted())) {
    c.chal = (c.chal || 0) + dt;
    if (c.chal > 1.5) {
      c.chal = 0;
      racerOffer(c);
    }
  } else c.chal = Math.max(0, (c.chal || 0) - dt);
}
function racerStreetSpawn() {
  const ux = C.vx / C.speed,
    uz = C.vz / C.speed;
  if (!copAhead(170 + TR.rng() * 60, ux, uz)) return;
  const r = ROADS[TRP.ri],
    o = LG.ofRoad[TRP.ri];
  if (!o) return;
  const t = _tan(r, TRP.i),
    di = t[0] * ux + t[1] * uz >= 0 ? 0 : 1,
    e = o[di][0];
  if (!e) return;
  const u = e.dir > 0 ? TRP.i : r.n - 1 - TRP.i;
  if (u < 4 || u > e.n - 6) return;
  trPt(e, u);
  if (trSeen(_pt.x, _pt.z) && Math.hypot(_pt.x - C.x, _pt.z - C.z) < 150) return;
  const k = Math.floor(TR.rng() * RACER_TYPES.length),
    pc = racerCarNear(racerMyTop() * (1.0 + TR.rng() * 0.08)),
    c = trPlace(e, u, pc.type, pc.col, Math.min(e.lim, 25), Math.floor(TR.rng() * 1e9));
  if (!c) return;
  c.sr = 1;
  c.v0f = 1.15;
  RACE.sr = c;
}
function racerOffer(c) {
  /* a town 1.2-3.5 km away that you can reach */ let best = null;
  for (const P of PLACES) {
    const B = P.box,
      x = (B.x0 + B.x1) / 2,
      z = (B.z0 + B.z1) / 2,
      d = Math.hypot(x - C.x, z - C.z);
    if (d < 1200 || d > 3500) continue;
    if (!best || Math.abs(d - 2200) < Math.abs(best.d - 2200)) best = {P, x, z, d};
  }
  if (!best) return;
  const pr = ROADS.find(q => q.id == best.P.road);
  if (!pr) return;
  const gi = Math.floor(pr.n / 2),
    gx = pr.X[gi],
    gz = pr.Z[gi];
  const me = {x: C.x, z: C.z, yaw: Math.atan2(C.vx, -C.vz)},
    Rp = evRoute(me, gx, gz),
    Rr = evRoute({x: c.x, z: c.z, yaw: c.yaw}, gx, gz);
  if (!Rp || !Rr || Rp.len < 800) return;
  const prize = Math.round(((Rp.len / 1000) * 1800) / 100) * 100;
  EV.card = {
    offer: 1,
    street: 1,
    title: 'STREET RACE',
    sub: 'Race to ' + best.P.name,
    lines: [
      [fmtLen(Rp.len) + '  ·  first there wins ' + evMoney(prize), '#fff'],
      ['the yellow car is waiting for your answer', '#9cc8ff']
    ],
    btns: [
      {label: 'RACE!', col: '#ff7a1a', act: () => racerStreetStart(c, Rp, Rr, best.P.name, prize)},
      {
        label: 'NO',
        col: '#8a94a6',
        act: () => {
          EV.card = null;
          c.chal = -8;
        }
      }
    ]
  };
}
function racerStreetStart(c, Rp, Rr, name, prize) {
  EV.card = null;
  if (!c.alive) return;
  const ev = {
    id: 'street',
    type: 'race',
    street: 1,
    name: 'Street race to ' + name,
    prize,
    R: Rp,
    cps: [],
    len: Rp.len,
    s: {x: C.x, z: C.z, y: C.y, yaw: C.yaw}
  };
  const n = Math.max(2, Math.round(Rp.len / 300));
  for (let k = 1; k <= n; k++) {
    const S = (Rp.len * k) / n;
    let j = 0;
    while (j < Rp.n - 2 && Rp.S[j + 1] < S) j++;
    if (k < n && typeof evGateIdx == 'function') j = Math.min(Rp.n - 2, evGateIdx(Rp, S, j)); /* (batch 116) on a straight bit of road (the gates are strict now) */
    const x = Rp.pts[j * 3],
      y = Rp.pts[j * 3 + 1],
      z = Rp.pts[j * 3 + 2],
      dx = Rp.pts[j * 3 + 3] - x,
      dz = Rp.pts[j * 3 + 5] - z,
      l = Math.hypot(dx, dz) || 1;
    ev.cps.push({x, y, z, nx: -dz / l, nz: dx / l, S: Rp.S[j]});
  }
  c.state = 3;
  c.kind = 2;
  c.L = null;
  c.sr = 0;
  c.race = {
    Rt: Rr,
    fi: 0,
    s: 0,
    go: true,
    done: -1,
    skill: racerSkillFor(RACER_POOL.find(p => p.type == c.type) || racerCarNear(racerMyTop()), 0.975, 1),
    aggr: 1,
    off: 0,
    offT: 0,
    ramCd: 3,
    name: 'Street racer'
  };
  RACE.sr = null;
  EV.run = {ev, t: 0, cp: 0, ghost: [], gt: 0, copsWas: COP.on, racers: [c], bonus: 0, wrecks: 0, pop: 0, ps: 0, fi: 0, lastBeep: 0};
  COP.on = false;
  navSet(ev.cps[0].x, ev.cps[0].z);
  evBeep(880, 0.25);
  safeToast('GO!', 1.2, 1);
}
/* the yellow light over a street racer, and the racers on the minimap */
function racerFx(sprite) {
  const s = RACE.sr;
  if (s && s.alive) {
    const d = Math.hypot(s.x - C.x, s.z - C.z);
    if (d < 500) {
      const on = Math.sin(EV.t * 8) > 0;
      sprite(s.x, s.y + 2.2, s.z, (on ? 0.7 : 0.35) + d * 0.004, 1, 0.85, 0.1, on ? 0.95 : 0.5);
    }
  }
}
function racerMapIcons(ctx, px, pz, r) {
  const s = RACE.sr;
  if (s && s.alive) {
    ctx.fillStyle = ((EV.t * 4) | 0) & 1 ? '#ffd23a' : '#a08000';
    ctx.beginPath();
    ctx.arc(px(s.x), pz(s.z), r * 0.75, 0, TAU);
    ctx.fill();
  }
  for (const c of TR.cars)
    if (c.alive && c.kind == 2 && c.race) {
      ctx.fillStyle = '#ffd23a';
      ctx.fillRect(px(c.x) - r * 0.5, pz(c.z) - r * 0.5, r, r);
    }
}
