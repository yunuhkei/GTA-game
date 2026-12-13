/* ===== spawning traffic, density, bus stops (split out of 60_traffic.js; the build joins the files in name order) ===== */
/* ---------------- spawning ---------------- */
const TRP = {ri: -1, i: 0, t: 0, d: 0};
/* nearest road segment to a point (uses the road hash of 22_build.js) */
function trProbe(x, z) {
  TRP.ri = -1;
  const cs = QH.cs,
    nc = QH.nc,
    cx = Math.floor((x + W.half) / cs),
    cz = Math.floor((z + W.half) / cs);
  if (cx < 0 || cz < 0 || cx >= nc || cz >= nc) return false;
  const c = cz * nc + cx;
  let bd = 1e9;
  for (let q = QH.st[c]; q < QH.st[c + 1]; q++) {
    const s = QH.li[q],
      r = ROADS[QH.segR[s]],
      ri = QH.segR[s];
    if (!LG.ofRoad[ri]) continue;
    const i = QH.segI[s],
      j = i + 1 < r.n ? i + 1 : 0,
      ax = r.X[i],
      az = r.Z[i],
      dx = r.X[j] - ax,
      dz = r.Z[j] - az,
      l2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < bd) {
      bd = d;
      TRP.ri = ri;
      TRP.i = i;
      TRP.t = t;
      TRP.d = d;
    }
  }
  return TRP.ri >= 0 && bd < ROADS[TRP.ri].hw * 0.8;
}
/* how busy the roads are at a place (0..1) */
/* light traffic while you race AI racers (they and you get through), a little more on the highways */
function trDens(x, z, cls) {
  const d = trDens0(x, z, cls);
  return EV.run && EV.run.racers && EV.run.racers.length ? d * 0.4 : d;
}
function trDens0(x, z, cls) {
  if (inBox(x, z, CITY, 60)) return 1;
  if (inBox(x, z, VALLEY, 60)) return 0.9;
  if (inBox(x, z, BEACH, 60) || inBox(x, z, RESORT, 60)) return 0.65;
  for (const zn of ZONES) if (inZone(x, z, zn, 60)) return zn.d || 0.6;
  return cls >= 3 ? 0.85 : cls == 2 ? 0.62 : 0.52;
} /* the open road is busy too: highways, main roads, country roads */
function trSeen(x, z) {
  const dx = x - C.x,
    dz = z - C.z,
    d = Math.hypot(dx, dz);
  if (d < TR.visMin) return true;
  if (d > TR.visFar) return false;
  const hx = Math.sin(C.yaw),
    hz = -Math.cos(C.yaw);
  return (dx * hx + dz * hz) / d > 0.4;
}
/* which vehicle: on highways mostly the family cars and the Close Call cars, some vans and pickups; in town also taxis (more downtown and in Las Vegas), buses on the
   lanes that have bus stops, refuse trucks on the streets, delivery vans; pickups in the small towns. r1, r2: two draws of the traffic generator */
function trPickType(r1, r2, e, x, z) {
  const civ = TTYPES.map((T, i) => (T.civ ? i : -1)).filter(i => i >= 0),
    cc = () => civ[Math.floor(r2 * civ.length) % civ.length],
    city = e.road.city,
    cls = e.cls;
  const old = r => (r < 0.4 ? 0 : r < 0.7 ? 1 : r < 0.9 ? 2 : 3);
  if (!city) {
    if (cls >= 3) return r1 < 0.06 ? 7 : r1 < 0.12 ? 9 : r1 < 0.42 ? cc() : r1 < 0.6 ? 3 : r1 < 0.75 ? 2 : r1 < 0.9 ? 0 : 1;
    return r1 < 0.12 ? 9 : r1 < 0.18 ? 7 : r1 < 0.48 ? cc() : old(r2);
  }
  const big = inBox(x, z, CITY, 40) || inBox(x, z, CITY_VEG, 40),
    town = ZONES.some(zn => zn.b !== CITY_VEG && zn.b !== CITY_SAC && zn.b !== CITY_SJ && inZone(x, z, zn, 40));
  if (r1 < 0.05 && trBusStops(e).length) return 5;
  if (r1 < 0.08) return 6;
  if (r1 < 0.14) return 7;
  if (r1 < (big ? 0.32 : 0.2)) return 8;
  if (r1 < (town ? 0.38 : 0.25)) return 9;
  if (r1 < 0.6) return cc();
  return old(r2);
}
/* bus stops: on the kerb lane of city streets and boulevards, about every 220 m, never within 35 m of a junction (u indices on the edge, made once) */
function trBusStops(e) {
  if (e.bstops) return e.bstops;
  const o = [];
  e.bstops = o;
  if (!e.road.city || (e.closed && false) || e.k != e.nl - 1) return o;
  const G = LG.jg[e.ri * 2 + lgDirI(e.dir)] || [];
  for (let s = 70; s < e.len - 60; s += 220) {
    let u = 0;
    while (u < e.n - 1 && e.S[u] < s) u++;
    let ok = true;
    for (const g of G) {
      if (Math.abs(e.S[Math.min(e.n - 1, g.foot)] - e.S[u]) < 35) {
        ok = false;
        break;
      }
    }
    if (ok) o.push(u);
  }
  return o;
}
/* the bus stops you can see: a shelter (roof, glass back, bench) and a pole with a blue sign on the sidewalk next to each stop (props, built once) */
function trStopProps() {
  let n = 0;
  for (const e of LG.edges) {
    const B = trBusStops(e);
    if (!B.length) continue;
    const r = e.road;
    for (const u of B) {
      const i = e.dir > 0 ? u : r.n - 1 - u,
        t = lgTan(e, u),
        nx = -t[1],
        nz = t[0],
        o = r.hw + (r.sw || RSH) * 0.62,
        px = r.X[i] + nx * o,
        pz = r.Z[i] + nz * o,
        y = r.Y[i] + (r.sw ? CURB_H : 0);
      const cs = t[0],
        sn = t[1];
      if (otherAsphalt(px, pz, r, r.Y[i], 0.5) || otherAsphalt(px + cs * 1.9, pz + sn * 1.9, r, r.Y[i], 0.5) || otherAsphalt(px - cs * 1.9, pz - sn * 1.9, r, r.Y[i], 0.5) || otherAsphalt(px - cs * 3.2 - nx * 0.4, pz - sn * 3.2 - nz * 0.4, r, r.Y[i], 0.5)) continue; /* (batch 115) both ends of the shelter and the sign too (a racing bend can pass the corner) */
      pboxR(0, px, pz, 1.9, 0.75, cs, sn, y + 2.35, y + 2.5, 60, 90, 140, false, 1);
      pboxR(0, px + nx * 0.68, pz + nz * 0.68, 1.85, 0.04, cs, sn, y + 0.15, y + 2.35, 150, 190, 210, false, 1);
      for (const q of [-1.8, 1.8]) pboxR(0, px + cs * q, pz + sn * q, 0.05, 0.05, cs, sn, y, y + 2.35, 150, 152, 158, false, 1);
      pboxR(0, px + nx * 0.35, pz + nz * 0.35, 1.4, 0.22, cs, sn, y + 0.45, y + 0.55, 110, 80, 60, false, 1);
      const sx = px - cs * 3.2 - nx * 0.4,
        sz = pz - sn * 3.2 - nz * 0.4;
      pboxR(0, sx, sz, 0.05, 0.05, cs, sn, y, y + 2.9, 150, 152, 158, false, 1);
      pboxR(0, sx, sz, 0.35, 0.03, -sn, cs, y + 2.3, y + 2.9, 40, 90, 200, false, 1);
      COLO.push(px, pz, 1.9, 0.75, cs, sn, y + 2.5);
      COLC.push(sx, sz, 0.2, y - 0.5, y + 2.9);
      n++;
    }
  }
  return n;
}
/* put a car on lane edge e at index u */
function trPlace(e, u, type, col, v, seed) {
  let c = null;
  for (const q of TR.cars)
    if (!q.alive) {
      c = q;
      break;
    }
  if (!c) return null;
  const T = TTYPES[type];
  c.alive = 1;
  c.state = 0;
  c.byP = 0;
  c.spinT = 0;
  c.loose = 0;
  c.air = 0;
  c.vy = 0;
  c.rf = null;
  c.kv = 0;
  c.jr = c.jrv = c.jp = c.jpv = c.jpPrev = 0;
  c.pHitT = -99;
  c.kx = c.kz = c.ks = 0;
  c.kind = 0;
  if (c.dn) c.dn.fill(0);
  c.dmg = 0;
  c.pf = 0;
  c.rec = 0;
  c.type = type;
  c.col = col;
  c.m = T.m;
  c.hl = T.hl;
  c.hw = T.hw;
  c.I = (T.m * (T.hl * T.hl + T.hw * T.hw)) / 3;
  c.e = e;
  c.u = u;
  c.L = null;
  c.lu = 0;
  c.seed = seed | 0;
  trPt(e, u);
  c.x = _pt.x;
  c.z = _pt.z;
  c.y = _pt.y;
  c.yaw = Math.atan2(_pt.tx, -_pt.tz);
  c.px = c.x;
  c.pz = c.z;
  c.py = c.y;
  c.pyaw = c.yaw;
  c.v = v;
  c.vx = Math.sin(c.yaw) * v;
  c.vz = -Math.cos(c.yaw) * v;
  c.om = 0;
  c.pitch = c.roll = 0;
  c.acc = 0;
  c.v0f = (0.86 + trHash(seed, 7) * 0.22) * (T.v0 || 1);
  c.A = (1.9 + trHash(seed, 11) * 0.9) * (T.m > 5000 ? 0.6 : 1);
  c.T = (1.0 + trHash(seed, 13) * 0.7) * (T.beh == 'taxi' ? 0.75 : 1);
  c.beh = T.beh || '';
  c.dwell = 0;
  c.odo = 0;
  c.halt = 40 + trHash(seed, 19) * 30;
  c.lastStop = -1e9;
  c.nh = 0;
  c.off = c.offT = c.offHold = 0;
  c.brake = 0;
  c.wait = 0;
  c.ign = 0;
  c.age = 0;
  c.hitT = 0;
  c.pl = null;
  c.pjid = -1;
  c.lcCool = 1 + trHash(seed, 17) * 2;
  c.hn = 0;
  c.hend = 0;
  c.wt = 0;
  c.flags = 0;
  c.nxt = -1;
  c.stamp = 0;
  c.cm = 0;
  c.siren = 0;
  c.block = 0;
  c.pickJ = -1;
  c.pickL = null;
  c.role = 0;
  c.ramCd = 0;
  c.los = null;
  c.stk = 0;
  TR.nAlive++;
  TR.stat.spawn++;
  return c;
}
/* a red or yellow light too close ahead to stop for */
function trLightAhead(e, u, v) {
  let g = lgNextJ(e, u);
  for (let q = 0; q < 2 && g; q++) {
    if (g.sig && sigState(g.sig) > 0) {
      let su = g.minFu;
      if (e.closed && su < u) su += e.n;
      const d = trSu(e, su) - trSu(e, u);
      if (d > -2 && d < (v * v) / 5 + 12) return true;
    }
    const g2 = lgNextJ(e, g.foot + 1);
    if (!g2 || g2 === g) break;
    g = g2;
  }
  return false;
}
function trSpawn() {
  const rng = TR.rng,
    P = C;
  for (let tries = 0; tries < 10; tries++) {
    const ang = rng() * TAU,
      r = Math.sqrt(TR.visMin * TR.visMin * 0.4 + rng() * (TR.rSpawn * TR.rSpawn - TR.visMin * TR.visMin * 0.4)),
      x = P.x + Math.cos(ang) * r,
      z = P.z + Math.sin(ang) * r;
    if (!trProbe(x, z)) {
      continue;
    }
    const ri = TRP.ri,
      o = LG.ofRoad[ri],
      di = rng() < 0.5 ? 0 : 1,
      k = Math.min(o[di].length - 1, Math.floor(rng() * o[di].length)),
      e = o[di][k];
    if (ROADS[ri].style == 5) continue; /* no traffic on the dirt trails */
    const dens = trDens(x, z, e.cls);
    if (rng() > dens) continue;
    const r0 = ROADS[ri],
      i = TRP.i + (TRP.t > 0.5 ? 1 : 0);
    let u = e.dir > 0 ? i : r0.n - 1 - i;
    if (e.closed) u = ((u % e.n) + e.n) % e.n;
    else if (u < 6 || u > e.n - 8) continue;
    trPt(e, u);
    const sx = _pt.x,
      sz = _pt.z;
    const d = Math.hypot(sx - P.x, sz - P.z);
    if (d < (TR.boot ? 90 : TR.visMin * 0.7)) continue;
    if (!TR.boot && trSeen(sx, sz)) continue;
    /* room: nobody within 18 m (and not under the player) */
    let ok = true;
    for (const c of TR.cars)
      if (c.alive && Math.abs(c.x - sx) < 18 && Math.abs(c.z - sz) < 18 && Math.hypot(c.x - sx, c.z - sz) < 18) {
        ok = false;
        break;
      }
    if (!ok) continue;
    const type = trPickType(rng(), rng(), e, x, z),
      T = TTYPES[type],
      col = T.col != null ? T.col : Math.floor(rng() * TCOL_FREE),
      seed = Math.floor(rng() * 1e9);
    /* start no faster than the car in front */
    let v = Math.min(e.V[Math.min(u | 0, e.n - 1)], e.lim) * 0.85;
    for (const c of TR.cars)
      if (c.alive && c.e === e && !c.L) {
        const dd = (c.u - u) * e.ds;
        if (dd > 0 && dd < 45 && c.v < v) v = c.v;
      }
    /* never put a car where it could not stop for a red (or soon red) light ahead */
    if (trLightAhead(e, u, v)) continue;
    const c = trPlace(e, u, type, col, v, seed);
    return c;
  }
  return null;
}
/* the graphics tier scales how many cars the player sees (a stronger phone gets more) */
function trSetMul(m) {
  TR.max = Math.min(TRN - 4, Math.round(TR.base * m));
}
function trTarget() {
  trProbe(C.x, C.z);
  let cls = 1;
  if (TRP.ri >= 0 && TRP.d < 60) {
    const r = ROADS[TRP.ri];
    cls = lgLimit(r)[1];
  } else TRP.ri = -1;
  const d = trDens(C.x, C.z, cls);
  return Math.round(lerp(14, TR.max, d));
}
/* ---------------- the tick ---------------- */
function trTick(dt) {
  if (!TR.on || !LG.ready || !TR.rng) return;
  const t0 = TR.prof ? performance.now() : 0;
  TR.t += dt;
  const cars = TR.cars;
  trPlayerSync();
  /* spatial hash */
  TR.head.fill(-1);
  for (let i = 0; i < TRN; i++) {
    const c = cars[i];
    if (!c.alive) continue;
    const k = trCell(c.x, c.z);
    c.nxt = TR.head[k];
    TR.head[k] = i;
  }
  /* each car thinks every other tick (30 Hz, half of the cars on each tick); it steers and moves every tick */
  const par = (TR.tk = (TR.tk | 0) + 1) & 1;
  for (let i = 0; i < TRN; i++) {
    const c = cars[i];
    if (!c.alive) continue;
    if (c.state == 0) {
      if ((i & 1) === par || c.hn === 0) {
        c.think = 1;
        trHorizon(c);
        trSamples(c, (c.flags & 8) !== 0 && c.v < 1.5);
      } else c.think = 0;
    } /* a car waiting at a red light is a parked obstacle for the conflict test, not a car about to move into the junction */ else if (
      c.state == 3
    ) {
      copHorizon(c);
      trSamples(c, false);
    } else trSamples(c, true);
  }
  for (let i = 0; i < TRN; i++) {
    const c = cars[i];
    if (!c.alive) continue;
    if (c.state == 0) {
      if (c.think) {
        trThink(c, dt * 2);
        if ((c.flags & 2) == 0 && c.e) trLaneChange(c, dt * 2);
      } else c.v = Math.max(0, c.v + c.acc * dt);
      trMove(c, dt);
      c.vlim = c.hv[0];
    } else if (c.state == 3) aiDrive(c, dt);
    else if (c.kind == 2 && c.race && c.state == 1 && racerRecover(c, dt)) {
    } else trWreck(c, dt);
  }
  trCarCollide();
  /* spawn and despawn */
  TR.target = Math.min(TR.max, trTarget());
  const pyx = Math.sin(C.yaw),
    pyz = -Math.cos(C.yaw);
  for (let i = 0; i < TRN; i++) {
    const c = cars[i];
    if (!c.alive) continue;
    const dx = c.x - C.x,
      dz = c.z - C.z,
      d = Math.hypot(dx, dz);
    if (c.kind == 2 && c.race) continue; /* racers stay until the race ends */
    if (
      d > (c.kind == 1 && c.cm > 0 ? COP_LOCK + 300 : TR.rDespawn) ||
      (d > 300 && c.cm < 1 && (dx * pyx + dz * pyz) / d < 0.2) ||
      (c.state == 0 && (c.wait > 40 || c.stopT > 45))
    )
      trKill(c, 0);
    else if (c.state == 0 && c.stopT > 12 && d > 30 && !trSeen(c.x, c.z)) trKill(c, 2); /* a jam out of sight dissolves */
    else if (c.state == 0 && c.stopT > 22 && d > 60)
      trKill(c, 2); /* and a jam that stays for 22 s dissolves even in view, if it is not right next to the player */
    else if (c.state == 1 && !c.block && c.wt > 14 && d > 35 && !trSeen(c.x, c.z)) trKill(c, 1);
  }
  const nSp = TR.boot ? 10 : 1;
  for (let s = 0; s < nSp && TR.nAlive < TR.target; s++) trSpawn();
  if (TR.boot && (TR.nAlive >= TR.target || TR.t > 1.5)) TR.boot = 0;
  copTick(dt);
  if (TR.prof) {
    const ms = performance.now() - t0;
    TR.ms += (ms - TR.ms) * 0.03;
    TR.stat.msSum += ms;
    TR.stat.ticks++;
    if (ms > TR.stat.msMax) TR.stat.msMax = ms;
  }
}
/* the fixed-step world: the player at 120 Hz (collisions with traffic included), traffic at 60 Hz */
/* (batch 132) THE TRAFFIC'S IN-BETWEEN: the traffic, the cops and the racers move at 60 Hz (every other 120 Hz world step), so between their previous and current
   positions lie TWO world steps. R.alpha is the fraction of one 120 Hz step; used as it was, a car was drawn twice across the same stretch (forward, back,
   forward again), a judder you could see on any car close to you. Their fraction is half a step for the step already gone since their tick, plus half of R.alpha. */
function trAlpha() {
  return R.alpha >= 1 ? 1 : ((TR.sub & 1) + R.alpha) * 0.5;
}
function worldStep(dt) {
  SIG.t += dt;
  lampTick(dt);
  if (GAME.lock) gameLockInputs();
  carStep(dt);
  crashTick(dt);
  boostTick(dt);
  slipTick(dt);
  if (TR.on && TR.nAlive) trPlayerCollide(C.shield > 0); /* (batch 124) during the respawn shield only the racers stay solid */
  if (typeof netCollide == 'function') netCollide(C.shield > 0); /* (batch 132) your friend's car online */
  dmgConsume();
  dmgDents(dt);
  partsStep(dt);
  safeStep(dt);
  gameStep(dt);
  if (!GAME.state && typeof statTick == 'function') statTick(dt, C.speed); /* (batch 137) time played, distance, top speed for the save slot */
  evTick(dt);
  if (typeof storyTick == 'function') storyTick(dt);
  spotTick(dt);
  cityTick(dt);
  racerTick(dt);
  if (!(++TR.sub & 1)) trTick(dt * 2);
}
