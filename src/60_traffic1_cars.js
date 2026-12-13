'use strict';
/* ===== traffic: cars that follow the lane graph (23_lanes.js) ===== */
/* A car drives on a path: a lane EDGE (index u) or a turn LINK (index lu). Every tick it builds a HORIZON (12 points, 6 to 10 m apart, 66 to 110 m ahead, following the turn it has chosen at the next junction),
   then thinks: IDM car following (a 'leader' is anything inside its corridor), a speed profile from the lane speed limits (curves, turns, hills), and a yield test against the horizons of the cars around it
   (priority: road class and turn type, then who is nearer the crossing). It steers by pure pursuit and drives a kinematic bicycle. A car that is hit becomes a WRECK (a free body, mass, restitution, friction).
   Impact energy goes to IMP (40_car.js) for the damage system. Everything runs at a fixed 60 Hz from the same fixed-step loop as the player and uses one seeded generator, so a run is repeatable. */
const TRN = 100,
  HN = 12,
  NSM = 21,
  DTS = 0.2; /* the horizon has HN points; their spacing c.hs grows with speed (6 m in town, 10 m on the highway: 66 to 110 m) */
const TTYPES = [
  {n: 'sedan', hl: 2.25, hw: 0.9, m: 1300},
  {n: 'hatch', hl: 2.0, hw: 0.88, m: 1100},
  {n: 'suv', hl: 2.4, hw: 0.95, m: 1900},
  {n: 'van', hl: 2.7, hw: 1.0, m: 2300},
  {n: 'cop', hl: 2.25, hw: 0.9, m: 1600},
  /* working vehicles with their own behaviour (beh), a taxi and a pickup; col forces a livery colour; far: whose far body they share (saves draw calls) */
  {n: 'bus', cc: 't_bus', hl: 5.3, hw: 1.16, m: 12000, beh: 'bus', col: 15, v0: 0.8, far: -1},
  {n: 'garbage', box: 'garbage', hl: 4.0, hw: 1.25, m: 14000, beh: 'garbage', col: 14, v0: 0.6, far: -1},
  {n: 'delivery', box: 'boxvan', hl: 3.1, hw: 1.08, m: 3500, beh: 'delivery', col: 16, v0: 0.97, far: 3},
  {n: 'taxi', cc: 'n_cruiser', hl: 2.33, hw: 0.96, m: 1600, beh: 'taxi', col: 13, v0: 1.1, far: 0, sign: 1},
  {n: 'pickup', box: 'pickup', hl: 2.7, hw: 1.0, m: 2200, v0: 0.95, far: 2}
];
/* (TTYPES 10-19: the Close Call civilians, then 20-22 the police vehicles of batch 3, added by 73_ccars.js once the car generator is loaded) */
/* (the civilian cars ported from Close Call are added to TTYPES by 73_ccars.js, which loads after the car generator) */
/* paint albedos like real paint: white about .6, silver .42, black .04, a deep red, dark blue; nothing near 1 so the sun does not clip it */
const TCOLS = [
  [0.6, 0.6, 0.62],
  [0.045, 0.045, 0.05],
  [0.42, 0.43, 0.46],
  [0.4, 0.045, 0.05],
  [0.04, 0.08, 0.2],
  [0.64, 0.64, 0.62],
  [0.05, 0.13, 0.08],
  [0.4, 0.34, 0.24],
  [0.52, 0.38, 0.05],
  [0.2, 0.07, 0.18],
  [0.12, 0.2, 0.3],
  [0.28, 0.28, 0.26],
  [0.58, 0.58, 0.6],
  [0.6, 0.42, 0.03],
  [0.07, 0.2, 0.08],
  [0.6, 0.6, 0.62],
  [0.62, 0.62, 0.6]
]; /* 13 taxi yellow, 14 refuse-truck green, 15 bus white, 16 delivery white */
const TCOL_FREE = 13; /* the colours a private car picks from */
const TR = {
  cars: [],
  on: true,
  prof: true,
  ms: 0,
  max: 76,
  base: 76,
  t: 0,
  sub: 0,
  rng: null,
  boot: 1,
  nAlive: 0,
  target: 0,
  head: new Int32Array(4096),
  stamp: 0,
  P: null,
  seedBase: 20240601,
  acc: 0,
  visMin: 140,
  visFar: 380,
  rSpawn: 430,
  rDespawn: 540,
  stat: {spawn: 0, despawn: 0, hits: 0, wrecks: 0, aiCrash: 0, msSum: 0, ticks: 0, msMax: 0, stuck: 0, turns: 0, lc: 0, ign: 0, forced: 0}
};
function trNewCar(i) {
  return {
    i,
    alive: 0,
    state: 0,
    kind: 0,
    type: 0,
    col: 0,
    m: 1300,
    I: 1,
    hl: 2.25,
    hw: 0.9,
    e: null,
    u: 0,
    L: null,
    lu: 0,
    x: 0,
    z: 0,
    y: 0,
    yaw: 0,
    v: 0,
    vx: 0,
    vz: 0,
    om: 0,
    px: 0,
    pz: 0,
    py: 0,
    pyaw: 0,
    pitch: 0,
    roll: 0,
    seed: 0,
    v0f: 1,
    A: 2.2,
    T: 1.3,
    off: 0,
    offT: 0,
    offHold: 0,
    brake: 0,
    wait: 0,
    ign: 0,
    age: 0,
    hitT: 0,
    stamp: 0,
    nxt: -1,
    acc: 0,
    think: 0,
    crT: -9,
    hold: 0,
    yHold: 0,
    yGap: 0,
    yWho: -9,
    yAt: 0,
    stopT: 0,
    yPrev: -1,
    pl: null,
    pjid: -1,
    lcCool: 0,
    prio: 0,
    hn: 0,
    hend: 0,
    hnTrue: 0,
    hs: 6,
    bg: 99,
    yTo: -1,
    ns: 0,
    vS: 2.5,
    sx: new Float32Array(NSM),
    sz: new Float32Array(NSM),
    sdx: new Float32Array(NSM),
    sdz: new Float32Array(NSM),
    hx: new Float32Array(HN + 2),
    hz: new Float32Array(HN + 2),
    hv: new Float32Array(HN + 2),
    vlim: 0,
    flags: 0,
    wt: 0,
    cm: 0,
    siren: 0,
    block: 0,
    life: 0,
    pickJ: -1,
    pickL: null,
    role: 0,
    ramCd: 0,
    los: null,
    stk: 0
  };
}
for (let i = 0; i < TRN; i++) TR.cars.push(trNewCar(i));
/* the player as a pseudo car (for the AI's corridor and conflict tests) and as a body for collisions */
TR.P = {
  i: -1,
  state: 2,
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  v: 0,
  yaw: 0,
  om: 0,
  hl: 2.2,
  hw: 0.95,
  m: 1400,
  I: (1400 * (2.2 * 2.2 + 0.95 * 0.95)) / 3,
  hn: HN,
  hs: 8,
  hx: new Float32Array(HN),
  hz: new Float32Array(HN),
  prio: 1000,
  e: null,
  ns: 0,
  vS: 0,
  sx: new Float32Array(NSM),
  sz: new Float32Array(NSM),
  sdx: new Float32Array(NSM),
  sdz: new Float32Array(NSM)
};
function trInit() {
  TR.rng = mulberry(TR.seedBase);
  TR.t = 0;
  TR.sub = 0;
  TR.boot = 1;
  for (const c of TR.cars) c.alive = 0;
  TR.nAlive = 0;
  for (const k in TR.stat) TR.stat[k] = 0;
}
/* ---------------- small helpers ---------------- */
function trHash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const trCell = (x, z) => (Math.imul(Math.floor(x / 48) + 4096, 73856093) ^ Math.imul(Math.floor(z / 48) + 4096, 19349663)) & 4095;
/* S (arc length) at a possibly unwrapped index of an edge or link */
function trSu(o, x) {
  const n = o.n;
  if (!o.closed) {
    const j = x | 0;
    if (j >= n - 1) return o.S[n - 1];
    return o.S[j] + (o.S[j + 1] - o.S[j]) * (x - j);
  }
  const k = Math.floor(x / n),
    xm = x - k * n,
    j = xm | 0,
    s0 = o.S[j],
    s1 = j < n - 1 ? o.S[j + 1] : o.len;
  return k * o.len + s0 + (s1 - s0) * (xm - j);
}
/* advance an index by a distance along an edge/link; sets _a.i (new index, unwrapped for closed edges) and _a.rest (distance not used because the end was reached) */
const _a = {i: 0, rest: 0};
function trAdv(o, i, dist, closed) {
  const n = o.n,
    S = o.S;
  if (!closed) {
    let j = i | 0;
    if (j >= n - 1) {
      _a.i = n - 1;
      _a.rest = dist;
      return;
    }
    for (let g = 0; g < 64 && dist > 0; g++) {
      const seg = S[j + 1] - S[j];
      if (seg < 1e-6) {
        j++;
        i = j;
        if (j >= n - 1) {
          _a.i = n - 1;
          _a.rest = dist;
          return;
        }
        continue;
      }
      const avail = seg * (j + 1 - i);
      if (avail >= dist) {
        i += dist / seg;
        dist = 0;
      } else {
        dist -= avail;
        j++;
        i = j;
        if (j >= n - 1) {
          _a.i = n - 1;
          _a.rest = dist;
          return;
        }
      }
    }
    _a.i = i;
    _a.rest = dist > 0 ? dist : 0;
    return;
  }
  for (let g = 0; g < 64 && dist > 0; g++) {
    const j = Math.floor(i),
      jm = ((j % n) + n) % n,
      seg = (jm < n - 1 ? S[jm + 1] - S[jm] : o.len - S[n - 1]) || 1e-6,
      avail = seg * (j + 1 - i);
    if (avail >= dist) {
      i += dist / seg;
      dist = 0;
    } else {
      dist -= avail;
      i = j + 1;
    }
  }
  _a.i = i;
  _a.rest = 0;
}
const _pt = {x: 0, z: 0, y: 0, v: 0, tx: 0, tz: 0};
/* point, speed limit and tangent at an index of an edge/link */
function trPt(o, i) {
  const n = o.n;
  let j = Math.floor(i),
    f = i - j;
  if (o.closed) {
    j = ((j % n) + n) % n;
  } else {
    if (j >= n - 1) {
      j = n - 2;
      f = 1;
    }
    if (j < 0) {
      j = 0;
      f = 0;
    }
  }
  const k = j + 1 < n ? j + 1 : o.closed ? 0 : j,
    X = o.X,
    Z = o.Z,
    Y = o.Y;
  _pt.x = X[j] + (X[k] - X[j]) * f;
  _pt.z = Z[j] + (Z[k] - Z[j]) * f;
  _pt.y = Y[j] + (Y[k] - Y[j]) * f;
  _pt.v = Math.min(o.V[j], o.V[k]);
  const dx = X[k] - X[j],
    dz = Z[k] - Z[j],
    l = Math.hypot(dx, dz) || 1;
  _pt.tx = dx / l;
  _pt.tz = dz / l;
  if (RAMPS.length) _pt.y += rampAt(_pt.x, _pt.z);
} /* traffic rides over the ramps in town */
/* link weights for the turn a car picks at a junction (the pick is a stateless hash of the car's seed and the junction, so it never changes while the car is deciding) */
function trLW(l, g) {
  const k = l.kind;
  if (l.to.road && l.to.road.style == 5) return 0;
  /* traffic never turns onto a dirt trail */ if (k == 3) return g.through ? 0.07 : 2;
  return (k == 1 ? 1.5 : k == 2 ? 1.2 : 1.2) * (l.to.cls >= l.from.cls ? 1.15 : 0.8);
}
function trPick(c, g, e) {
  if (c.cm === 1) return copPick(c, g, e);
  const L = g.links;
  let own = false;
  if (!g.through)
    for (let q = 0; q < L.length; q++)
      if (L[q].from === e) {
        own = true;
        break;
      } /* at the end of a road a car takes a turn from the lane it is in, if there is one */
  let wS = g.through ? 5 : 0,
    tot = wS;
  for (let q = 0; q < L.length; q++) if (!own || L[q].from === e) tot += trLW(L[q], g);
  let r = trHash(c.seed, g.id) * tot;
  if (r < wS) return null;
  r -= wS;
  let last = null;
  for (let q = 0; q < L.length; q++) {
    if (own && L[q].from !== e) continue;
    const w = trLW(L[q], g);
    last = L[q];
    if (r < w) return L[q];
    r -= w;
  }
  return last;
}
/* plan at index i of edge o: _pl = {l: the link to take (from THIS lane) or null, fu/foot: where it starts / the junction is (unwrapped like i)} */
const _pl = {l: null, fu: 1e9, foot: 1e9, g: null, want: null};
function trPlan(c, o, i) {
  const n = o.n,
    iw = o.closed ? i - Math.floor(i / n) * n : i,
    g = lgNextJ(o, iw);
  _pl.l = null;
  _pl.fu = _pl.foot = 1e9;
  _pl.g = g;
  _pl.want = null;
  if (!g) return;
  const base = i - iw,
    foot = base + g.foot + (o.closed && g.foot < iw ? n : 0);
  _pl.foot = foot;
  const pk = trPick(c, g, o);
  if (!pk) return;
  _pl.want = pk;
  if (pk.from !== o) return; /* the pick leaves from another lane: this lane carries on straight until the car has changed lane */
  const fu = base + pk.fu + (o.closed && pk.fu < iw - 4 ? n : 0);
  if (fu < i - 4) return;
  _pl.l = pk;
  _pl.fu = fu;
} /* a car that has just overshot the start of its turn (progress is a projection and can jump) still takes it */
/* the horizon: where the car's path goes over the next 72 m */
function trHorizon(c) {
  const hx = c.hx,
    hz = c.hz,
    hv = c.hv,
    hs = (c.hs = Math.min(10, Math.max(6, 2 + c.v * 0.33)));
  let isL = c.L !== null,
    o = isL ? c.L : c.e,
    i = isL ? c.lu : c.u,
    hn = 0,
    end = 0;
  _pl.l = null;
  _pl.fu = _pl.foot = 1e9;
  if (!isL) trPlan(c, o, i);
  for (;;) {
    trPt(o, i);
    hx[hn] = _pt.x;
    hz[hn] = _pt.z;
    hv[hn] = _pt.v;
    hn++;
    if (hn >= HN) break;
    let rest = hs,
      guard = 0;
    while (rest > 0.001 && guard++ < 8) {
      if (isL) {
        trAdv(o, i, rest, false);
        i = _a.i;
        rest = _a.rest;
        if (rest > 0.001) {
          const tu = o.tu;
          o = o.to;
          i = tu;
          isL = false;
          trPlan(c, o, i);
        }
      } else {
        if (_pl.l !== null) {
          const dfu = trSu(o, _pl.fu) - trSu(o, i);
          if (dfu <= rest) {
            rest -= Math.max(0, dfu);
            o = _pl.l;
            isL = true;
            i = 0;
            continue;
          }
        }
        trAdv(o, i, rest, o.closed);
        i = _a.i;
        rest = _a.rest;
        if (rest > 0.001) {
          end = 1;
          break;
        }
        if (i > _pl.foot) trPlan(c, o, i);
      }
    }
    if (end) break;
  }
  c.hn = hn;
  c.hend = end;
  c.hnTrue = hn;
  if (end && hn >= 2) {
    /* the path ends: pretend it goes straight on for two more points, so cars queueing behind see a car stopped at the end */ const ex =
        hx[hn - 1] - hx[hn - 2],
      ez = hz[hn - 1] - hz[hn - 2],
      l = Math.hypot(ex, ez) || 1;
    for (let q = 0; q < 2; q++) {
      hx[hn] = hx[hn - 1] + (ex / l) * hs;
      hz[hn] = hz[hn - 1] + (ez / l) * hs;
      hv[hn] = hv[hn - 1];
      hn++;
    }
    c.hn = hn;
  }
}
/* where will this car be 0.15, 0.30 ... s from now if it keeps its speed (min 2.5 m/s, so a car waiting at a line counts as about to move)? positions and headings, computed once per tick per car */
function trSamples(c, stat) {
  const hx = c.hx,
    hz = c.hz,
    hn = c.hn,
    hs = c.hs,
    vS = stat ? 0 : c.v < 2.5 ? 2.5 : c.v;
  c.vS = vS;
  if (stat || hn < 2) {
    c.ns = NSM;
    const dx = Math.sin(c.yaw),
      dz = -Math.cos(c.yaw);
    for (let k = 0; k < NSM; k++) {
      c.sx[k] = c.x;
      c.sz[k] = c.z;
      c.sdx[k] = dx;
      c.sdz[k] = dz;
    }
    return;
  }
  const reach = (hn - 1) * hs - 3;
  let ns = Math.min(NSM, Math.floor(reach / vS / DTS));
  if (ns < 1) ns = 1;
  c.ns = ns;
  let seg = 0,
    sA = 0; /* walk along the horizon once */
  for (let k = 0; k < ns; k++) {
    const d = vS * DTS * (k + 1),
      f = d / hs;
    let ki = f | 0,
      w = f - ki;
    if (ki >= hn - 1) {
      ki = hn - 2;
      w = 1;
    }
    const ex = hx[ki + 1] - hx[ki],
      ez = hz[ki + 1] - hz[ki],
      l = Math.hypot(ex, ez) || 1;
    c.sx[k] = hx[ki] + ex * w;
    c.sz[k] = hz[ki] + ez * w;
    c.sdx[k] = ex / l;
    c.sdz[k] = ez / l;
  }
}
/* ---------------- the player as a body / pseudo car ---------------- */
function trPlayerSync() {
  const P = TR.P;
  {
    const d = typeof CAR_ROSTER != 'undefined' && CAR_ROSTER[CARSEL.cur];
    if (d && P.mk !== d.id) {
      P.mk = d.id;
      P.m = d.real.kg || 1400;
      P.I = (P.m * (P.hl * P.hl + P.hw * P.hw)) / 3;
    }
  }
  /* your car weighs what it really weighs */ P.x = C.x;
  P.z = C.z;
  P.vx = C.vx;
  P.vz = C.vz;
  P.v = C.speed;
  P.yaw = C.yaw;
  P.om = C.wyaw;
  let ux = C.vx,
    uz = C.vz,
    l = Math.hypot(ux, uz);
  if (l < 1.5) {
    ux = Math.sin(C.yaw);
    uz = -Math.cos(C.yaw);
  } else {
    ux /= l;
    uz /= l;
  }
  P.hs = Math.min(12, Math.max(6, 2 + C.speed * 0.33));
  for (let k = 0; k < HN; k++) {
    P.hx[k] = C.x + ux * k * P.hs;
    P.hz[k] = C.z + uz * k * P.hs;
  }
  trSamples(P, C.speed < 1);
}
/* ---------------- thinking: speed, interaction, steering ---------------- */
let _term = 0,
  _emerg = 0,
  _swerve = 0,
  _swSide = 0,
  _minPd = 1e9,
  _yGap = 1e9;
const SQAB = 2 * Math.sqrt(2.4 * 3.2);
function trTerm(c, v, gap, vl) {
  const ss = 2 + Math.max(0, v * c.T + (v * (v - vl)) / SQAB),
    g = gap < 0.15 ? 0.15 : gap,
    t = ss / g;
  if (t * t > _term) _term = t * t;
  if (gap < 0.5 && v > vl + 0.3) _emerg = 1;
}
/* how a neighbour j (a car, a wreck, or the player) affects car c: corridor blockers (leaders) and crossing conflicts that c has to give way to */
function trInteract(c, j, v, fx, fz) {
  const hn = c.hn,
    hx = c.hx,
    hz = c.hz,
    dx = j.x - c.x,
    dz = j.z - c.z,
    d2 = dx * dx + dz * dz,
    lim = (hn - 1) * c.hs + 8 + (j === TR.P ? Math.min(70, j.v * 2.5) : 0);
  if (d2 > lim * lim) return; /* (the player is seen from further away: a fast player comes from beyond a slow car's path) */
  const jw = j.state == 1 || j.state == 2;
  /* corridor: is j's centre inside my path ahead? */
  let cum = 0,
    found = false;
  const CW = c.hw * 0.8 + j.hw * 0.8 + 0.1;
  for (let k = 0; k < hn - 1; k++) {
    const sx = hx[k + 1] - hx[k],
      sz = hz[k + 1] - hz[k],
      sl = Math.hypot(sx, sz);
    if (sl < 1e-3) continue;
    const rx = j.x - hx[k],
      rz = j.z - hz[k],
      t = (rx * sx + rz * sz) / (sl * sl);
    if (t >= (k == 0 ? -0.3 : 0) && t <= 1) {
      const lat = Math.abs(rx * sz - rz * sx) / sl;
      if (lat < CW) {
        const along = cum + t * sl,
          gap = along - (c.hl + j.hl),
          vl = (j.vx * sx + j.vz * sz) / sl;
        found = true;
        if (along > -0.5) {
          trTerm(c, v, gap, vl > -60 ? vl : -60);
          if (!jw && gap < 34 && vl < c.hv[0] * (c.cm > 0 && c.kind === 1 ? c.v0f : 1) * 0.65) {
            c.flags |= 4;
            c.bg = gap;
          }
        }
        break;
      }
    }
    cum += sl;
  }
  if (found) return;
  /* crossing conflicts: where will j be when I get to each point of my path? */
  const ux = j.vx,
    uz = j.vz,
    ul = Math.hypot(ux, uz);
  if (ul > 0.5) {
    const lon = dx * fx + dz * fz;
    if (lon < -1 && ux * fx + uz * fz > 0) return;
  } /* behind me and heading the same way: it is its job to keep clear of me */
  /* conflicts, sampled in TIME (0.15 s): my rectangle against its rectangle at the same moment, both heading the way their paths go then */
  const jS = j.state == 1 || (j.state == 2 && j.v < 1),
    ns = c.ns < j.ns || jS ? c.ns : j.ns,
    mhw = c.hw + 0.35,
    mhl = c.hl + 0.7,
    vE = c.vS;
  for (let k = 0; k < ns; k++) {
    const mdx = c.sdx[k],
      mdz = c.sdz[k],
      ex = j.sx[k] - c.sx[k],
      ez = j.sz[k] - c.sz[k],
      lz = ex * mdx + ez * mdz,
      lx = ex * -mdz + ez * mdx,
      cd = j.sdx[k] * mdx + j.sdz[k] * mdz,
      sd = j.sdx[k] * -mdz + j.sdz[k] * mdx,
      ac = cd < 0 ? -cd : cd,
      as = sd < 0 ? -sd : sd,
      extx = j.hw * ac + j.hl * as,
      extz = j.hw * as + j.hl * ac;
    if ((lx < 0 ? -lx : lx) < mhw + extx && (lz < 0 ? -lz : lz) < mhl + extz) {
      const t = (k + 1) * DTS,
        dI = vE * t,
        sj = j.vS * t;
      let yield_ = false;
      if (jw) yield_ = true;
      else if (j === TR.P && c.L && c.L.kind != 0) yield_ = true; /* a car turning out of a junction gives way to the player */
      else if (t < 0.95 && v > 3.5)
        yield_ = true; /* about to touch while still moving: whatever the priorities, brake (a car that is already slow follows the priorities) */
      else if (c.ign > 0) yield_ = false;
      else if (j.yTo === c.i) yield_ = false; /* it is already giving way to me */
      else if (c.yPrev === j.i) yield_ = true; /* I was giving way to it: keep doing so (no flip-flopping at a crossing) */
      else if (c.prio < j.prio) yield_ = true;
      else if (c.prio > j.prio) yield_ = false;
      else yield_ = dI > sj + 1.5 || (dI > sj - 1.5 && c.i > j.i);
      if (yield_) {
        const gap = dI - c.hl - 0.8;
        if (!jw && c.L !== null && t >= 0.95 && (v * v) / (2 * Math.max(gap, 0.05)) > 9)
          return; /* already in the junction and cannot stop any more: go on, the other car sees me and gives way */
        trTerm(c, v, gap, 0);
        _swerve |= jw ? 1 : 0;
        if (jw) c.flags |= 1;
        c.flags |= 2;
        c.yWho = j.i;
        c.yAt = dI;
        if (gap < _yGap) _yGap = gap;
        if (!jw) c.yTo = j.i;
      }
      return;
    }
  }
}
function trThink(c, dt) {
  const hn = c.hn,
    v = c.v,
    sy = Math.sin(c.yaw),
    cy = Math.cos(c.yaw),
    fx = sy,
    fz = -cy;
  /* priority: class of the road, then the kind of manoeuvre; a car already in a junction goes first */
  {
    let cls = c.L ? c.L.from.cls : c.e.cls,
      mv = 3;
    if (c.L) {
      mv = [3, 2, 1, 0][c.L.kind] + 15;
    } else if (c.pl && c.pl.from === c.e) {
      const dd = (c.pl.fu - c.u) * c.e.ds;
      if (dd > -5 && dd < 50) mv = [3, 2, 1, 0][c.pl.kind];
    }
    c.prio = cls * 4 + mv + (c.kind === 1 && c.cm > 0 ? 8 : 0);
  }
  let vd = 1e9;
  for (let k = 0; k < hn; k++) {
    const d = k * c.hs,
      s = c.hv[k],
      vk = Math.sqrt(s * s + 5 * d);
    if (vk < vd) vd = vk;
  } /* braking to the speed limits ahead at about 2.5 m/s^2 */
  vd = Math.max(2, vd * c.v0f);
  if (c.cm > 0 && c.kind === 1) {
    const tp = copTop(c);
    if (vd > tp) vd = tp;
  }
  _term = 0;
  _emerg = 0;
  _swerve = 0;
  _yGap = 1e9;
  c.flags = 0;
  c.yPrev = c.yTo;
  c.yTo = -1;
  if (c.hend) {
    /* the path ends (the lane has to be changed first): stop at its end */ const gap = (c.hnTrue - 1) * c.hs - c.hl - 0.8;
    trTerm(c, v, gap, 0);
  }
  /* TRAFFIC LIGHTS: on red stop at the line (unless it is too late to stop: then it is a late yellow and the car goes), on yellow stop only if it can do so comfortably. A chasing cop ignores them.
     Every car within 160 m of a red line is flagged (8) as waiting at a light, so a queue is not taken for a jam (stopT) and does not try to pass the car in front. */
  if (!c.L && c.e && !(c.kind === 1 && c.cm > 0)) {
    const e = c.e,
      g = lgNextJ(e, c.u);
    if (g && g.sig) {
      let su = g.minFu;
      if (e.closed && su < c.u - 1e-6) su += e.n;
      const d = trSu(e, su) - trSu(e, c.u);
      if (d > -0.5 && d < 160) {
        const st = sigState(g.sig);
        if (st > 0) {
          c.flags |= 8;
          const gap = d - c.hl - 0.3,
            need = (v * v) / (2 * Math.max(gap, 0.1));
          if (gap > -0.3 && (st == 2 ? need < 7.5 : need < 3.2)) trTerm(c, v, gap < 0.15 ? 0.15 : gap, 0);
        }
      }
    }
  } else if (c.L && !(c.kind === 1 && c.cm > 0)) {
    /* on a turn: a light just after it (a street that crosses another a few metres after leaving the edge street) is seen from the turn already */
    const L = c.L,
      e = L.to,
      g = lgNextJ(e, L.tu);
    if (g && g.sig) {
      let su = g.minFu;
      if (e.closed && su < L.tu - 1e-6) su += e.n;
      const d = L.len - trSu(L, c.lu || 0) + trSu(e, su) - trSu(e, L.tu);
      if (d > -0.5 && d < 60) {
        const st = sigState(g.sig);
        if (st > 0) {
          c.flags |= 8;
          const gap = d - c.hl - 0.3,
            need = (v * v) / (2 * Math.max(gap, 0.1));
          if (gap > -0.3 && (st == 2 ? need < 7.5 : need < 3.2)) trTerm(c, v, gap < 0.15 ? 0.15 : gap, 0);
        }
      }
    }
  }
  /* neighbours */
  const st = ++TR.stamp,
    cx = Math.floor(c.x / 48),
    cz = Math.floor(c.z / 48),
    cars = TR.cars;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const k = (Math.imul(cx + a + 4096, 73856093) ^ Math.imul(cz + b + 4096, 19349663)) & 4095;
      for (let q = TR.head[k]; q >= 0; q = cars[q].nxt) {
        const j = cars[q];
        if (j === c || j.stamp === st) continue;
        j.stamp = st;
        trInteract(c, j, v, fx, fz);
      }
    }
  if (!TR.noPlayer) {
    trInteract(c, TR.P, v, fx, fz);
  }
  /* swerve away from the player when it is going to hit us */
  {
    const P = TR.P,
      dx = P.x - c.x,
      dz = P.z - c.z,
      d = Math.hypot(dx, dz);
    if (d < 45 && d > 1) {
      const rvx = P.vx - c.vx,
        rvz = P.vz - c.vz,
        cl = -(dx * rvx + dz * rvz) / d; /* closing speed */
      if (cl > 6) {
        const tca = d / cl,
          mx = dx + rvx * tca,
          mz = dz + rvz * tca;
        if (tca < 2 && Math.hypot(mx, mz) < 3.4 && dx * fx + dz * fz > -2) {
          const side = dx * cy + dz * sy;
          c.offT = side > 0 ? -1.1 : 1.1;
          c.offHold = 1.2;
        }
      }
    }
  }
  /* giving way has a memory: for a second after the conflict was last seen the car keeps braking for the same stop point (no brake/gas flicker at a junction) */
  if (c.flags & 2) {
    c.yHold = 1;
    c.yGap = _yGap;
  } else if (c.yHold > 0) {
    c.yHold -= dt;
    c.yGap -= v * dt;
    trTerm(c, v, c.yGap, 0);
    c.flags |= 2;
    if (c.yPrev >= 0) c.yTo = c.yPrev;
  }
  /* BUSES stop at the bus stops of their lane (7-11 s); REFUSE TRUCKS on city streets stop every 30-70 m for 4 s to empty the bins. Both count as waiting (flag 8) while they stand. */
  if (c.beh && c.state == 0 && !c.L && c.e) {
    const e = c.e;
    if (c.dwell > 0) {
      c.dwell -= dt;
      trTerm(c, v, 0.15, 0);
      c.flags |= 8;
      if (c.dwell <= 0) c.dwell = -1;
    } else if (c.beh == 'bus') {
      const B = trBusStops(e);
      for (const us of B) {
        if (us <= c.u - 0.5 || us == c.lastStop) continue;
        const d = e.S[us] - trSu(e, c.u);
        if (d > 90) break;
        trTerm(c, v, Math.max(0.15, d - 0.4), 0);
        if (d < 2.5 && v < 0.6) {
          c.dwell = 7 + trHash(c.seed, us) * 4;
          c.lastStop = us;
        }
        break;
      }
    } else if (c.beh == 'garbage' && e.road.city) {
      c.odo += v * dt;
      if (c.odo > c.halt) {
        const g = lgNextJ(e, c.u),
          dj = g ? e.S[Math.min(e.n - 1, g.minFu)] - trSu(e, c.u) : 1e9;
        if (dj > 25 && !c.hend) {
          trTerm(c, v, 0.15, 0);
          if (v < 0.4) {
            c.dwell = 4;
            c.nh++;
            c.odo = 0;
            c.halt = 30 + trHash(c.seed, c.nh * 7 + 3) * 40;
          }
        } else c.odo = c.halt - 12;
      }
    }
  }
  if (c.v < 0.3 && !(c.flags & 8)) c.stopT += dt;
  else c.stopT = 0;
  if (c.offHold > 0) {
    c.offHold -= dt;
  } else c.offT = 0;
  const rate = c.offHold > 0 ? 3 : 1.1;
  c.off += (c.offT - c.off) * Math.min(1, dt * rate);
  /* IDM */
  const r = v / vd,
    r2 = r * r;
  let a = c.A * (1 - r2 * r2 - _term);
  if (a < -9) a = -9;
  if (_emerg && a > -6) a = -6;
  c.acc = a;
  c.v = Math.max(0, v + a * dt);
  c.brake = a < -1.1 || (c.v < 0.6 && _term > 0.3) ? 1 : 0;
  if (c.v < 0.5 && c.flags & 2) c.wait += dt;
  else c.wait = 0;
  if (c.wait > (c.L ? 1.2 : 2.5) && c.ign <= 0) {
    c.ign = 3;
    c.wait = 0;
    TR.stat.ign++;
  } /* stuck giving way: after a few seconds (sooner in the middle of a junction) go anyway */
  if (c.ign > 0) c.ign -= dt;
}
/* steer by pure pursuit towards the horizon, move, and keep track of where we are on the path */
function trMove(c, dt) {
  c.px = c.x;
  c.pz = c.z;
  c.py = c.y;
  c.pyaw = c.yaw;
  const v = c.v,
    hn = c.hn,
    Ld = Math.min(Math.max(2.8 + v * 0.32, 4), c.hs * (hn - 1) || 4),
    f = Ld / c.hs,
    fi = Math.min(f | 0, hn - 2),
    w = Math.min(1, f - fi);
  if (hn >= 2) {
    const hx = c.hx,
      hz = c.hz;
    let tx = hx[fi] + (hx[fi + 1] - hx[fi]) * w,
      tz = hz[fi] + (hz[fi + 1] - hz[fi]) * w;
    if (c.off !== 0) {
      const sx = hx[fi + 1] - hx[fi],
        sz = hz[fi + 1] - hz[fi],
        l = Math.hypot(sx, sz) || 1;
      tx += (-sz / l) * c.off;
      tz += (sx / l) * c.off;
    }
    const dx = tx - c.x,
      dz = tz - c.z,
      dist = Math.max(2, Math.hypot(dx, dz)),
      err = angd(Math.atan2(dx, -dz), c.yaw);
    let del = Math.atan((2 * 2.7 * Math.sin(err)) / dist);
    del = del > 0.6 ? 0.6 : del < -0.6 ? -0.6 : del;
    const yr = (v / 2.7) * Math.tan(del);
    c.om = yr;
    c.yaw += yr * dt;
  }
  c.vx = Math.sin(c.yaw) * v;
  c.vz = -Math.cos(c.yaw) * v;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  /* progress along the path */
  let o = c.L || c.e,
    i = c.L ? c.lu : c.u;
  for (let g = 0; g < 6; g++) {
    const n = o.n,
      j0 = Math.floor(i),
      jm = o.closed ? ((j0 % n) + n) % n : Math.min(j0, n - 2),
      jn = o.closed ? (jm + 1) % n : jm + 1,
      ax = o.X[jm],
      az = o.Z[jm],
      sx = o.X[jn] - ax,
      sz = o.Z[jn] - az,
      sl = sx * sx + sz * sz || 1e-6,
      t = ((c.x - ax) * sx + (c.z - az) * sz) / sl;
    if (t >= 1 && (o.closed || jm + 1 < n - 1)) {
      i = j0 + 1;
      continue;
    }
    const ni = j0 + (t < 0 ? 0 : t > 1 ? 1 : t);
    if (ni > i) i = ni;
    break;
  }
  if (c.L) {
    c.lu = i;
    if (i >= c.L.n - 1 - 0.001) {
      const L = c.L;
      c.e = L.to;
      c.u = L.tu;
      c.L = null;
      c.pjid = -1;
    }
  } else {
    if (c.e.closed) {
      const n = c.e.n;
      if (i >= n) i -= n;
      c.u = i;
    } else c.u = i;
    /* time to take the turn we planned? */
    const e = c.e;
    trPlan(c, e, c.u);
    c.pl = _pl.want;
    if (
      _pl.l !== null &&
      _pl.l.from === e &&
      (c.u >= _pl.fu - 0.001 || ((c.x - _pl.l.X[0]) ** 2 + (c.z - _pl.l.Z[0]) ** 2 < 20 && c.u > _pl.fu - 3))
    ) {
      const L = (c.L = _pl.l);
      c.lu = 0;
      c.pjid = _pl.g ? _pl.g.id : -1;
      TR.stat.turns++;
      if (c.u > _pl.fu + 0.5) {
        /* we are already past the start of the curve: join it at the point nearest to us */ let bd = 1e9,
          bi = 0;
        for (let k = 0; k < L.n - 1; k++) {
          const d = (c.x - L.X[k]) ** 2 + (c.z - L.Z[k]) ** 2;
          if (d < bd) {
            bd = d;
            bi = k;
          }
        }
        c.lu = bi;
      }
    } /* at the start of the turn, or already next to it (a car that cuts the corner early still takes it) */ else if (
      !e.closed &&
      c.u >= e.n - 1.2
    ) {
      /* the lane ran out with no way on from this lane: change to a lane that has one, or give up */
      if (trForceLane(c)) TR.stat.forced++;
      else trKill(c, 2);
    }
  }
  /* height, pitch and roll from the path */
  const op = c.L || c.e,
    ii = c.L ? c.lu : c.u;
  trPt(op, ii);
  const dyaw = c.om;
  c.y += (_pt.y - c.y) * Math.min(1, dt * 30);
  {
    const p0 = _pt.y;
    trPt(op, ii + 0.8);
    const dy = _pt.y - p0,
      ds = 2.6;
    c.pitch += (Math.atan2(dy, ds) - c.pitch) * Math.min(1, dt * 10);
  }
  c.roll += (clamp(-dyaw * v * 0.0035, -0.06, 0.06) - c.roll) * Math.min(1, dt * 8);
  c.age += dt;
}
/* the car reached the end of a lane with no turn from it: use a neighbouring lane that has one */
function trForceLane(c) {
  const e = c.e,
    o = LG.ofRoad[e.ri][lgDirI(e.dir)];
  if (c.pl && c.pl.from !== e && c.pl.from.ri === e.ri && c.pl.from.dir === e.dir) {
    trSwitchLane(c, c.pl.from);
    return true;
  }
  for (const e2 of o) {
    if (e2 === e) continue;
    for (const l of e2.out)
      if (l.foot >= e2.n - 4) {
        trSwitchLane(c, e2);
        return true;
      }
  }
  return false;
}
function trSwitchLane(c, e2) {
  const i = Math.min(Math.floor(c.u), e2.n - 2),
    t = lgTan(e2, i),
    dx = c.x - e2.X[i],
    dz = c.z - e2.Z[i];
  c.off = clamp(dx * -t[1] + dz * t[0], -8, 8);
  c.e = e2;
  TR.stat.lc++;
}
/* lane changes: to get into the lane that has the turn we want, and to pass a slow car */
function trLaneChange(c, dt) {
  if (c.L || c.lcCool > 0 || c.hold > 0) {
    c.lcCool -= dt;
    return;
  }
  const e = c.e,
    o = LG.ofRoad[e.ri][lgDirI(e.dir)];
  if (o.length < 2) return;
  let want = -1;
  _pl.want = null;
  const iw = c.u;
  const g = lgNextJ(e, iw);
  if (g) {
    const pk = trPick(c, g, e);
    if (pk && pk.from !== e) {
      const dist = (e.closed ? (pk.fu - iw + e.n) % e.n : pk.fu - iw) * e.ds;
      if ((dist > 32 && dist < 190) || c.hend) want = pk.from.k;
    }
  }
  if (want < 0) {
    /* a dead-end lane (no turn from it, no straight) */ if (g && !g.through) {
      let has = false;
      for (const l of e.out) if (l.jg === g) has = true;
      if (!has) {
        for (const l of g.links) {
          want = l.from.k;
          break;
        }
      }
    }
  }
  if (want < 0) {
    /* pass a slow car: only on multi-lane roads, only if we are blocked */
    if (c.flags & 4 && !(c.flags & 8) && c.bg >= 10 && c.v < c.vlim * (c.cm > 0 && c.kind === 1 ? c.v0f : 1) * 0.72 && c.offHold <= 0) {
      want = e.k > 0 ? e.k - 1 : e.k + 1;
      if (want >= o.length) want = -1;
    }
  }
  if (want < 0 || want === e.k) return;
  if (c.hend && c.stopT > 2.5) {
    trSwitchLane(c, o[want]);
    c.lcCool = 2;
    c.stopT = 0;
    TR.stat.forced++;
    return;
  } /* stuck at the end of a lane: just take the lane */
  const k2 = e.k + (want > e.k ? 1 : -1),
    e2 = o[k2],
    st = ++TR.stamp,
    cars = TR.cars,
    cx = Math.floor(c.x / 48),
    cz = Math.floor(c.z / 48);
  let ok = true;
  for (let a = -1; a <= 1 && ok; a++)
    for (let b = -1; b <= 1 && ok; b++) {
      const k = (Math.imul(cx + a + 4096, 73856093) ^ Math.imul(cz + b + 4096, 19349663)) & 4095;
      for (let q = TR.head[k]; q >= 0; q = cars[q].nxt) {
        const j = cars[q];
        if (j === c || j.stamp === st) continue;
        j.stamp = st;
        if (j.state == 0 && (j.e === e2 || (j.L && j.L.to === e2))) {
          const jd = (j.L ? j.L.tu - c.u : j.u - c.u) * e.ds,
            bold = c.cm > 0 && c.kind === 1,
            beh = (bold ? 6 : 10) + Math.max(0, j.v - c.v) * (bold ? 1 : 1.8);
          if (jd > -beh && jd < (bold ? 8 : 12) + Math.max(0, c.v - j.v) * (bold ? 0.7 : 1.2)) {
            ok = false;
            break;
          }
        } else if (j.state == 1 && Math.hypot(j.x - c.x, j.z - c.z) < 14) {
          ok = false;
          break;
        }
      }
    }
  if (!ok) {
    c.lcCool = 0.5;
    return;
  }
  trSwitchLane(c, e2);
  c.lcCool = want !== k2 ? 0.8 : c.cm > 0 && c.kind === 1 ? 1 : 2.5;
}
/* ---------------- wrecks and collisions ---------------- */
let _sx = 0,
  _sz = 0;
