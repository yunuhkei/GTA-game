/* ===== events: building and running them (split out of 68_events.js; the build joins the files in name order) ===== */
function evLoad() {
  try {
    EV.rec = JSON.parse(localStorage.getItem(EV.key) || '{}') || {};
  } catch (e) {
    EV.rec = {};
  }
}
function evSave() {
  try {
    localStorage.setItem(EV.key, JSON.stringify(EV.rec));
  } catch (e) {}
}
const evFmt = t => {
  t = Math.max(0, t);
  const m = Math.floor(t / 60),
    s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
};
const evMoney = n => '$' + Math.round(n).toLocaleString('en-US');
/* a point on a road (fraction f along it), the heading along it, a little to the right of the centre (the lane you drive in) */
function evAt(id, f) {
  const r = ROADS.find(q => q.id == id);
  if (!r) return null;
  const i = Math.max(2, Math.min(r.n - 3, Math.round(f * (r.closed ? r.n : r.n - 1)))),
    t = _tan(r, i),
    yaw = Math.atan2(t[0], -t[1]),
    o = r.style == 1 || r.style == 4 ? r.hw * 0.55 : r.hw * 0.4;
  return {x: r.X[i] + Math.cos(yaw) * o, z: r.Z[i] + Math.sin(yaw) * o, y: r.Y[i], yaw, ri: ROADS.indexOf(r), i};
}
/* a route along the roads from a start (position and heading) to a point */
function evRoute(s, gx, gz, plain) {
  const sn = navSnap(s.x, s.z, 40);
  if (!sn) return null;
  const la = navLane(sn, s.x, s.z, Math.sin(s.yaw), -Math.cos(s.yaw));
  if (!la) return null;
  const g = navSnap(gx, gz, 80);
  if (!g) return null;
  const e = la.e,
    u0 = e.closed ? (la.u + 2) % e.n : Math.min(e.n - 1, la.u + 2),
    ch = plain ? navAStar(e, u0, {ri: g.ri, i: g.i, x: g.x, z: g.z}, 60000, 260) : navAStar(e, u0, {ri: g.ri, i: g.i, x: g.x, z: g.z}, 60000, 500, evCostMap(), 90);
  /* (batch 120) event routes keep to the big roads and take few turns: a town street costs three times as much (batch 121; double in 120), a boulevard or a plain road 15% more than the highway,
     every junction turn costs 90 m more and a 90-degree one ~430 m on top (before, the routes wound through town streets and zigzagged) */ return ch ? navPolyline(ch) : null;
}
let EV_CM = null;
function evCostMap() {
  if (EV_CM && EV_CM.length == ROADS.length) return EV_CM;
  EV_CM = new Float32Array(ROADS.length);
  ROADS.forEach((r, i) => (EV_CM[i] = r.city || r.cityField ? 3 : r.style == 1 ? 1 : 1.15));
  return EV_CM;
}
/* (batch 120) how much sense a route makes: its turns (heading change over 30 degrees within 60 m), a sharp one counting double, per km, plus turns too close together */
function evSense(R) {
  const p = R.pts,
    n = R.n,
    S = R.S;
  let j = 0;
  const at = q => {
    while (j < n - 1 && S[j] < q) j++;
    while (j > 0 && S[j - 1] >= q) j--;
    return j;
  };
  const hd = (a, b) => Math.atan2(p[b * 3] - p[a * 3], -(p[b * 3 + 2] - p[a * 3 + 2]));
  let sc = 0,
    last = -999,
    lastS = 0;
  for (let q = 30; q < R.len - 30; q += 10) {
    const a = at(q - 30),
      b = at(q),
      c = at(q + 30);
    if (a == b || b == c) continue;
    const th = Math.abs(angd(hd(b, c), hd(a, b)));
    if (th < 0.5 || q - last < 60) continue;
    sc += th > 1.2 ? 2 : 1;
    if (q - lastS < 150) sc += 1.5;
    last = lastS = q;
  }
  return (sc * 1000) / Math.max(500, R.len);
}
/* the medal times come from the route itself: the time of a good driver who takes every bend at 9.5 m/s2 of grip, never goes over 72 m/s, pulls away at 6 m/s2 and brakes at 11 */
function evRefTime(R, cap) {
  cap = cap || 72;
  const n = R.n,
    p = R.pts,
    v = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 4),
      b = Math.min(n - 1, i + 4),
      c = Math.min(n - 1, i + 8);
    const h1 = Math.atan2(p[b * 3] - p[a * 3], p[b * 3 + 2] - p[a * 3 + 2]),
      h2 = Math.atan2(p[c * 3] - p[b * 3], p[c * 3 + 2] - p[b * 3 + 2]),
      ds = Math.max(1, R.S[c] - R.S[a]),
      k = Math.abs(angd(h2, h1)) / ds;
    v[i] = Math.min(cap, k > 1e-4 ? Math.sqrt(9.5 / k) : cap);
  }
  v[0] = 0;
  for (let i = 1; i < n; i++) {
    const ds = R.S[i] - R.S[i - 1];
    v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * 6 * ds));
  }
  for (let i = n - 2; i >= 0; i--) {
    const ds = R.S[i + 1] - R.S[i];
    v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * 11 * ds));
  }
  let t = 0;
  for (let i = 1; i < n; i++) {
    const ds = R.S[i] - R.S[i - 1];
    t += ds / Math.max(2, (v[i] + v[i - 1]) / 2);
  }
  return t;
}
/* LONGER RACES. A lap race goes round a town's boulevard (a closed road) d.laps times, in the right-hand lane. A point-to-point race or death race shorter than 5.5 km
   carries on through another town further along (one or two more legs, each a new route from where the last ended), so a race lasts 2.5-4 minutes, long enough to fight the racers. */
function evLapRoute(d, s) {
  const r = ROADS.find(q => q.id == d.from[0]);
  if (!r || !r.closed) return null;
  let i0 = 0,
    bd = 1e18;
  for (let i = 0; i < r.n; i++) {
    const q = (r.X[i] - s.x) ** 2 + (r.Z[i] - s.z) ** 2;
    if (q < bd) {
      bd = q;
      i0 = i;
    }
  }
  const t0 = _tan(r, i0),
    dir = t0[0] * Math.sin(s.yaw) - t0[1] * Math.cos(s.yaw) >= 0 ? 1 : -1,
    off = r.hw * 0.45,
    P = [];
  for (let l = 0; l < d.laps; l++)
    for (let k = 0; k < r.n; k++) {
      const i = (((i0 + dir * k) % r.n) + r.n) % r.n,
        t = _tan(r, i),
        tx = t[0] * dir,
        tz = t[1] * dir;
      P.push(r.X[i] + -tz * off, r.Y[i], r.Z[i] + tx * off);
    }
  {
    const t = _tan(r, i0);
    P.push(r.X[i0] + -t[1] * dir * off, r.Y[i0], r.Z[i0] + t[0] * dir * off);
  }
  const n = P.length / 3,
    pts = new Float32Array(P),
    S = new Float32Array(n);
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(pts[i * 3] - pts[i * 3 - 3], pts[i * 3 + 2] - pts[i * 3 - 1]);
  if (typeof groundAt == 'function' && !NAV_NOY) navFixY(pts, n); /* (batch 125: inside evBuild, once on the final route) */
  s.x = pts[0];
  s.z = pts[2];
  s.yaw = Math.atan2(pts[3] - pts[0], -(pts[5] - pts[2]));
  return {pts, n, S, len: S[n - 1], laps: d.laps, lapLen: S[n - 1] / d.laps};
}
/* LAPS OF A CIRCUIT (EV_LOOPS): start -> A -> B -> start along the roads, repeated. Races and death races: 2-5 laps (about 7.5 km in all); time trials: 2-3;
   takedowns: as many laps as the clock could ever need, so the circuit never runs out before the time does */
function evLoopRoute(d, s, L) {
  const s0 = {x: s.x, z: s.z, yaw: s.yaw + (L[4] ? Math.PI : 0)},
    end = R => {
      const k = Math.max(0, R.n - 6),
        x = R.pts[R.n * 3 - 3],
        z = R.pts[R.n * 3 - 1];
      return {x, z, yaw: Math.atan2(x - R.pts[k * 3], -(z - R.pts[k * 3 + 2]))};
    };
  const lap = (st, pl) => {
    const R1 = evRoute(st, L[0], L[1], pl);
    if (!R1 || R1.len < 150) return null;
    const R2 = evRoute(end(R1), L[2], L[3], pl);
    if (!R2 || R2.len < 150) return null;
    const R3 = evRoute(end(R2), s.x, s.z, pl);
    if (!R3 || R3.len < 150) return null;
    const J = evJoin(evJoin(R1, R2), R3),
      n = J.n,
      p = J.pts,
      hA = Math.atan2(p[15] - p[0], -(p[17] - p[2])),
      hB = Math.atan2(p[n * 3 - 3] - p[n * 3 - 18], -(p[n * 3 - 1] - p[n * 3 - 16]));
    /* a lap has to run straight on into the next one: a circuit that comes back down the road it left by would U-turn on the start line */
    return Math.abs(angd(hA, hB)) < 1.2 ? J : null;
  };
  /* the start can face either way along the road: the circuit is the one that comes out at the length the search found */
  let Lp = null;
  /* (batch 121) the circuits were found with the plain routing: when the big-road routing makes a different circuit, the plain one is used */
  for (const pl of [0, 1]) {
    if (Lp && (!L[5] || Math.abs(Lp.len - L[5]) <= 250)) break;
    for (const st of [s0, {x: s.x, z: s.z, yaw: s0.yaw + Math.PI}]) {
      const B = lap(st, pl);
      if (B && (!Lp || !L[5] || Math.abs(B.len - L[5]) < Math.abs(Lp.len - L[5]))) Lp = B;
    }
  }
  if (!Lp || (L[5] && Math.abs(Lp.len - L[5]) > L[5] * 0.3)) return null; /* not the circuit that was found: the event keeps its old route */
  const len = Lp.len;
  const laps =
    d.type == 'rage'
      ? Math.max(Math.ceil((((d.secs || 150) + 150) * 95) / len) + 1, Math.ceil(((EV_LEN0[d.id] || 0) * 1609.34) / len)) /* (batch 124: never fewer miles of circuit than in batch 123) */
      : d.type == 'trial'
        ? Math.max(2, Math.min(3, Math.round(5000 / len)))
        : Math.max(2, Math.min(5, Math.max(Math.round(7500 / len), Math.ceil(9000 / len)))); /* (batch 121) never under ~9 km (5.6 mi) in all */
  const P = [];
  for (let l = 0; l < laps; l++) for (let i = l ? 1 : 0; i < Lp.n; i++) P.push(Lp.pts[i * 3], Lp.pts[i * 3 + 1], Lp.pts[i * 3 + 2]);
  const n = P.length / 3,
    pts = new Float32Array(P),
    S = new Float32Array(n);
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(pts[i * 3] - pts[i * 3 - 3], pts[i * 3 + 2] - pts[i * 3 - 1]);
  s.x = pts[0];
  s.z = pts[2];
  s.yaw = Math.atan2(pts[3] - pts[0], -(pts[5] - pts[2]));
  return {pts, n, S, len: S[n - 1], laps, lapLen: S[n - 1] / laps, loop: 1};
}
function evJoin(A, B) {
  const n = A.n + B.n - 1,
    pts = new Float32Array(n * 3),
    S = new Float32Array(n);
  pts.set(A.pts, 0);
  pts.set(B.pts.subarray(3), A.n * 3);
  S.set(A.S, 0);
  for (let i = 1; i < B.n; i++) S[A.n - 1 + i] = A.len + B.S[i];
  return {pts, n, S, len: S[n - 1]};
}
/* (batch 120) a longer race: up to two more legs, each to the edge of a town further on (the nearest point of its boulevard, never into its streets),
   the candidate legs tried and the one that makes most sense kept: few turns, no going back the way you came */
function evExtend(d, s, R, maxLegs, cap, lim) {
  let legs = 0;
  cap = cap || 9000;
  const used = new Set([d.from && d.from[0], d.to && d.to[0]]);
  while (R && R.len < (maxLegs == 1 ? cap : 5500) && legs < (maxLegs || 2)) {
    const p = R.pts,
      n = R.n,
      ex = p[n * 3 - 3],
      ez = p[n * 3 - 1],
      k = Math.max(0, n - 8),
      hx = ex - p[k * 3],
      hz = ez - p[k * 3 + 2],
      hl = Math.hypot(hx, hz) || 1;
    const cands = [];
    for (const pl of PLACES) {
      const rd = ROADS.find(q => q.id == pl.road);
      if (!rd || used.has(rd.id)) continue;
      let bi = 0,
        bd = 1e18;
      for (let i = 0; i < rd.n; i += 2) {
        const q = (rd.X[i] - ex) ** 2 + (rd.Z[i] - ez) ** 2;
        if (q < bd) {
          bd = q;
          bi = i;
        }
      }
      const mx = rd.X[bi],
        mz = rd.Z[bi],
        dx = mx - ex,
        dz = mz - ez,
        dl = Math.hypot(dx, dz);
      if (dl < 1200 || dl > 4500 || R.len + dl * 1.25 > cap) continue;
      /* never past about 9 km (5.6 mi) in all */ const dot = (dx * hx + dz * hz) / (dl * hl);
      if (dot < (lim >= 7 ? -0.25 : 0.1)) continue; /* (batch 124) the last tries also take a road off to the side */
      cands.push({rd, x: mx, z: mz, dl, sc: dot * 2000 - Math.abs(dl - 2600)});
    }
    /* (batch 121) or out along a highway (when no town lies ahead the right distance away: the races to Palm Springs were cut to 1.5 mi) */
    ROADS.forEach(rd => {
      if (rd.style != 1 || rd.city || rd.closed || used.has(rd.id)) return;
      for (let i = 4; i < rd.n - 4; i += 25) {
        const dx = rd.X[i] - ex,
          dz = rd.Z[i] - ez,
          dl = Math.hypot(dx, dz);
        if (dl < 1500 || dl > 3500 || R.len + dl * 1.25 > cap) continue;
        const dot = (dx * hx + dz * hz) / (dl * hl);
        if (dot < (lim >= 7 ? -0.1 : 0.3)) continue;
        cands.push({rd, x: rd.X[i], z: rd.Z[i], dl, sc: dot * 2000 - Math.abs(dl - 2600) - 900});
      }
    });
    cands.sort((a, b) => b.sc - a.sc);
    {
      /* one candidate per road (the best one), so the tries are different ways out */ const one = new Set();
      const keep = [];
      for (const c of cands)
        if (!one.has(c.rd.id)) {
          one.add(c.rd.id);
          keep.push(c);
        }
      cands.length = 0;
      cands.push(...keep);
    }
    let best = null,
      bs = 1e9;
    const s2 = {x: ex, z: ez, yaw: Math.atan2(hx, -hz)};
    /* (batch 121) the road already driven (but its last 150 m): a leg that runs back over it is no extra race, it is the same road twice */
    const seen = evCells(R, 0, R.len - 150);
    for (const c of cands.slice(0, 6)) {
      const R2 = evRoute(s2, c.x, c.z);
      if (!R2 || R2.len < 500 || R2.len > c.dl * 1.7 || !evLegOK(R2, seen, lim)) continue;
      /* winding the long way round: no */ const sc = evSense(R2) - c.sc / 1500;
      if (sc < bs) {
        bs = sc;
        best = {c, R2};
      }
    }
    legs++;
    if (!best) break;
    used.add(best.c.rd.id);
    R = evJoin(R, best.R2);
  }
  return R;
}
/* (batch 121) is an added leg a clean piece of road: no zigzag (evSense), not crossing itself, and over none of the road in seen (cells from evCells) */
const evCk = (x, z) => Math.floor(x / 15) * 100003 + Math.floor(z / 15);
function evCells(R, from, to) {
  const seen = new Set();
  for (let i = 0; i < R.n; i++) if (R.S[i] >= from && R.S[i] <= to) seen.add(evCk(R.pts[i * 3], R.pts[i * 3 + 2]));
  return seen;
}
function evLegOK(L, seen, lim) {
  lim = lim || 3;
  const q = L.pts,
    m = L.n,
    own = new Set();
  let ov = 0,
    self = 0;
  for (let i = 0, j = 0; i < m; i++) {
    const a = q[i * 3],
      b = q[i * 3 + 2];
    if (seen.has(evCk(a, b)) || seen.has(evCk(a + 15, b)) || seen.has(evCk(a - 15, b)) || seen.has(evCk(a, b + 15)) || seen.has(evCk(a, b - 15))) ov++;
    while (j < i && L.S[j] < L.S[i] - 150) own.add(evCk(q[j * 3], q[j * 3 + 2])), j++;
    if (own.has(evCk(a, b))) self++;
  }
  return ov / m <= (lim >= 7 ? 0.13 : 0.08) && self <= (lim > 3 ? 10 : 3) && evSense(L) <= lim; /* (batch 124) lim 7: the last tries for a race still short of its old length */
}
/* (batch 121) a race still short after its extra legs (it ends somewhere boxed in, like Palm Springs, where every road on goes back over the race) starts further
   out instead: a lead-in leg from a town edge or a highway 1.5-3.5 km behind the start, joining the race the way it sets off (no U-turn at the join),
   over none of the race's own road. Returns the longer route and its new start, or null */
function evLeadIn(R, s, lim) {
  const p = R.pts,
    k = Math.min(R.n - 1, 8),
    hx = p[k * 3] - p[0],
    hz = p[k * 3 + 2] - p[2],
    hl = Math.hypot(hx, hz) || 1;
  const cands = [],
    add = (rd, i, bonus) => {
      const dx = rd.X[i] - s.x,
        dz = rd.Z[i] - s.z,
        dl = Math.hypot(dx, dz);
      if (dl < 1500 || dl > 4000) return;
      const dot = -(dx * hx + dz * hz) / (dl * hl);
      if (dot < -0.35) return; /* behind, or off to one side (a town at the map's edge has nothing straight behind it) */
      cands.push({rd, i, dl, sc: dot * 2000 - Math.abs(dl - 2600) + bonus});
    };
  for (const pl of PLACES) {
    const rd = ROADS.find(q => q.id == pl.road);
    if (rd) for (let i = 0; i < rd.n; i += 12) add(rd, i, -1500); /* a town's boulevard only when no highway will do (starting on one winds round the town) */
  }
  ROADS.forEach(rd => {
    if (rd.style == 1 && !rd.city && !rd.closed) for (let i = 4; i < rd.n - 4; i += 25) add(rd, i, 0);
  });
  cands.sort((a, b) => b.sc - a.sc);
  const one = new Set(),
    tries = [];
  for (const c of cands)
    if (!one.has(c.rd.id) && tries.length < 8) {
      one.add(c.rd.id);
      tries.push(c);
    }
  const seen = evCells(R, 150, 1e9);
  let best = null,
    bs = 1e9;
  for (const c of tries) {
    const x = c.rd.X[c.i],
      z = c.rd.Z[c.i],
      i2 = Math.min(c.rd.n - 1, c.i + 2),
      ry = Math.atan2(c.rd.X[i2] - x, -(c.rd.Z[i2] - z));
    for (const yaw of [ry, ry + Math.PI]) {
      const L = evRoute({x, z, yaw}, s.x, s.z);
      if (!L || L.len < 1000 || L.len > c.dl * 1.7) continue;
      const q = L.pts,
        m = L.n,
        j = Math.max(0, m - 8),
        lh = Math.atan2(q[m * 3 - 3] - q[j * 3], -(q[m * 3 - 1] - q[j * 3 + 2]));
      if (Math.abs(angd(lh, Math.atan2(hx, -hz))) > 1) continue;
      if (!evLegOK(L, seen, lim)) continue;
      const sc = evSense(L) - c.sc / 1500;
      if (sc < bs) {
        bs = sc;
        const j2 = Math.min(m - 1, 3);
        const sn = navSnap(q[0], q[2], 40);
        best = {R: evJoin(L, R), s: {x: q[0], z: q[2], y: q[1], yRt: 1, yaw: Math.atan2(q[j2 * 3] - q[0], -(q[j2 * 3 + 2] - q[2])), ri: sn ? sn.ri : c.rd && ROADS.indexOf(c.rd), i: sn ? sn.i : c.i}};
      }
    }
  }
  return best;
}
/* (batch 120) the route from a start to a destination, setting off whichever way along the road is shorter; when the destination is on a town's boulevard
   (a ring) the race ends where the route first reaches that ring, not after driving half way round it */
function evRouteBoth(s, t, d) {
  let R = evRoute(s, t.x, t.z),
    S0 = s;
  const s2 = Object.assign({}, s, {yaw: s.yaw + Math.PI}),
    R2 = evRoute(s2, t.x, t.z);
  /* one event set off the wrong way and made a U-turn after 280 m */ if (R2 && (!R || R2.len < R.len - 30)) {
    R = R2;
    S0 = s2;
  }
  const to = d.to && ROADS.find(q => q.id == d.to[0]);
  if (R && to && to.closed && !d.laps && !(d.from && d.from[0] == to.id)) {
    const p = R.pts,
      w2 = (to.hw + 1.5) ** 2;
    let cut = -1;
    for (let i = 0; i < R.n && cut < 0; i += 2) {
      if (R.S[i] < 400) continue;
      for (let k = 0; k < to.n; k++)
        if ((to.X[k] - p[i * 3]) ** 2 + (to.Z[k] - p[i * 3 + 2]) ** 2 < w2) {
          cut = i;
          break;
        }
    }
    if (cut > 0) {
      let e = cut;
      while (e < R.n - 1 && R.S[e] < R.S[cut] + 40) e++;
      if (R.len - R.S[e] > 60) R = {pts: R.pts.slice(0, (e + 1) * 3), n: e + 1, S: R.S.slice(0, e + 1), len: R.S[e]};
    }
  }
  return {R, s: S0};
}
/* one event built from its definition (the map events, and the story's own events) */
/* (batch 124) owner: races never get shorter. The windier roads of batch 124 moved some routes, so each race keeps at least the length it had in
   batch 123 (miles, as tests/rroutes.js prints them): circuits get more laps, the others another lead-in or leg */
const EV_LEN0 = {t_ring: 9.2, t_desert: 7.7, t_canyon: 5.5, t_north: 6.4, t_coast: 1.9, t_pass: 6.4, t_vegas: 7, t_south: 7, x_coast: 6.1, x_desert: 7.4, x_north: 7, d_ring: 7.2, d_south: 8.3, x_vegas: 4.3, x_mojave: 7, x_hesp: 8.3, x_bishop: 5.9, x_down: 5.9, x_harbor: 3.9, x_fresno: 4.4, x_pacif: 6.5, x_sacra: 5.9, x_palm: 4, d_vegas: 8, d_barst: 6.4, d_down: 7.2, d_indio: 7.6, d_sanj: 4.7, t_strip: 5.5, t_valley: 4.5, t_scruz: 0.8, t_bishop: 3.5, t_indio: 10.6, t_hesp: 5.7, t_harbor: 9.2, story_c1_fennec: 5.3, story_c1_test: 1.7, story_c1_deacon: 6.4, story_c2_kings: 8.2, story_c2_mulholland: 0.6, story_c2_jules: 4.7, story_c2_ray: 6.6, story_c3_pass: 1.2, story_c3_ridge: 5.5, story_c3_jules: 5.9, story_c3_crane: 6.6, story_c4_dunes: 5.3, story_c4_canyon: 1.2, story_c4_ambush: 6.4, story_c4_saint: 5.1, story_c5_road: 6.5, story_c5_strip: 0.8, story_c5_house: 5.4, story_c5_house2: 5.4, k_coast: 21.2, k_sanj: 24.9};
const evLen0 = d => (EV_LEN0[d.id] || 0) * 1609.34 * 0.985;
function evRunOut(R, extra) {
  const P = Array.from(R.pts);
  for (let i = 1; i < R.n && R.S[i] <= extra + 4; i++) P.push(R.pts[i * 3], R.pts[i * 3 + 1], R.pts[i * 3 + 2]);
  const n = P.length / 3,
    S = new Float32Array(n);
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 2] - P[i * 3 - 1]);
  return Object.assign({}, R, {pts: new Float32Array(P), n, S, len: S[n - 1], lapLen: R.lapLen, runOut: S[n - 1] - R.len});
}
function evMoreLaps(R, laps) {
  let i1 = 1;
  while (i1 < R.n - 1 && R.S[i1] < R.lapLen - 0.5) i1++;
  const P = [];
  for (let l = 0; l < laps; l++) for (let i = l ? 1 : 0; i <= i1; i++) P.push(R.pts[i * 3], R.pts[i * 3 + 1], R.pts[i * 3 + 2]);
  const n = P.length / 3,
    pts = new Float32Array(P),
    S = new Float32Array(n);
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(pts[i * 3] - pts[i * 3 - 3], pts[i * 3 + 2] - pts[i * 3 - 1]);
  return Object.assign({}, R, {pts, n, S, len: S[n - 1], laps, lapLen: S[n - 1] / laps});
}
/* (batch 125, speed) building the events at start-up took 3 s, 1.9 s of it finding the road height under every point of every candidate leg: the heights are now found once, on the final route */
function evBuild(d) {
  NAV_NOY = 1;
  try {
    return evBuild0(d);
  } finally {
    NAV_NOY = 0;
  }
}
function evBuild0(d) {
  let s = d.at ? Object.assign({}, d.at) : evAt(d.from[0], d.from[1]);
  if (!d.at) {
    /* never on top of a garage pad or a repair shop: slide along the street */ const busy = q =>
      q &&
      ((SAFE.pads || []).some(p => Math.hypot(p.pad.x - q.x, p.pad.z - q.z) < 70) ||
        (typeof REPAIRS != 'undefined' && REPAIRS.some(p => Math.hypot(p.x - q.x, p.z - q.z) < 70)) ||
        (!d.story && EV.list.some(e => Math.hypot(e.s.x - q.x, e.s.z - q.z) < 40)));
    for (let k = 1; k < 12 && busy(s); k++) {
      const f = d.from[1] + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.07;
      if (f < 0.03 || f > 0.97) continue;
      const s2 = evAt(d.from[0], f);
      if (s2) s = s2;
    }
  }
  if (!s) return null;
  const ev = Object.assign({}, d, {s});
  if (d.type == 'trial' || d.type == 'race' || d.type == 'death' || d.type == 'rage') {
    let R = null;
    if (d.laps && !d.at) {
      R = evLapRoute(d, s);
      ev.s = s;
    }
    if (!R && !d.at && !d.story && typeof EV_LOOPS != 'undefined' && EV_LOOPS[d.id]) {
      R = evLoopRoute(d, s, EV_LOOPS[d.id]);
      ev.s = s;
    }
    if (R) {
    } else {
      const t = evAt(d.to[0], d.to[1]);
      if (!t) return null;
      const B = evRouteBoth(s, t, d);
      R = B.R;
      if (B.R) Object.assign(s, B.s, {yRt: ((B.s).yRt) || 0});
      ev.s = s;
      if (R && d.story && R.len < 2500 && (d.type == 'race' || d.type == 'death') && !d.short) {
        /* (batch 120) a short story race starts further back along its road, or finishes further along the road it ends on, instead of a detour
           (it still runs between the places the story says) */ const fr = ROADS.find(q => q.id == d.from[0]),
          tr = ROADS.find(q => q.id == d.to[0]),
          D = [0.15, -0.15, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6, 0.75, -0.75],
          tries = [];
        if (fr && !fr.closed) for (const df of D) tries.push([d.from[1] + df, d.to[1]]);
        if (tr && !tr.closed) for (const df of D) tries.push([d.from[1], d.to[1] + df]);
        let bs = 1e9,
          bb = null;
        for (const [f, g] of tries) {
          if (f < 0.04 || f > 0.96 || g < 0.04 || g > 0.96) continue;
          const s2 = evAt(d.from[0], f),
            t2 = evAt(d.to[0], g),
            B2 = s2 && t2 && evRouteBoth(s2, t2, d);
          if (!B2 || !B2.R || B2.R.len < Math.max(2000, R.len + 300) || B2.R.len > 6500) continue;
          const sc = evSense(B2.R) + Math.abs(B2.R.len - 4000) / 2000;
          if (sc < bs) {
            bs = sc;
            bb = B2;
          }
        }
        if (bb) {
          R = bb.R;
          Object.assign(s, bb.s, {yRt: ((bb.s).yRt) || 0});
        }
      }
      if (R && (d.type == 'race' || d.type == 'death') && !d.short) R = evExtend(d, s, R);
      /* (batch 121) owner: races must not get shorter. Under 8.5 km (story) / 9 km: a lead-in before the start, then one more clean leg at the end, twice at most */
      const TG = Math.max(d.story ? 8500 : 9000, evLen0(d)),
        CAP = Math.max(12500, TG + 2000);
      for (let k = 0; R && k < 4 && R.len < TG && (d.type == 'race' || d.type == 'death') && !d.short; k++) {
        /* the first try takes only clean legs; the next, if the race is still short, takes legs with a few more turns */ const LI = evLeadIn(R, s, [3, 5, 7, 7][k]);
        if (LI && LI.R.len < CAP) {
          R = LI.R;
          Object.assign(s, LI.s);
          ev.s = s;
        }
        if (R.len < TG) {
          const R2 = evExtend(d, s, R, 1, CAP, [3, 5, 7, 7][k]);
          if (R2 && R2.len <= TG * 1.3) R = R2; /* (batch 124) not twice as long either */
        }
      }
      if (R && evLen0(d) && R.len < evLen0(d) * 0.97 && (d.type == 'race' || d.type == 'death') && !d.short && !d.at) {
        /* (batch 124) still shorter than it was (boxed in, every way on runs back over the race): start further back along the road it starts on, or end further on */
        const F = evLen0(d),
          fr = ROADS.find(q => q.id == d.from[0]),
          tr = ROADS.find(q => q.id == d.to[0]),
          tries = [];
        for (const df of [0.2, -0.2, 0.4, -0.4, 0.6, -0.6]) {
          if (fr) tries.push([fr.closed ? (d.from[1] + df + 1) % 1 : d.from[1] + df, d.to[1]]); /* round a town's loop, or along a road */
          if (tr) tries.push([d.from[1], tr.closed ? (d.to[1] + df + 1) % 1 : d.to[1] + df]);
        }
        let bb = null,
          bs = 1e9;
        for (const [f, g] of tries) {
          if (f < 0.04 || f > 0.96 || g < 0.04 || g > 0.96) continue;
          const s2 = evAt(d.from[0], f),
            t2 = evAt(d.to[0], g),
            B2 = s2 && t2 && evRouteBoth(s2, t2, d);
          if (!B2 || !B2.R) continue;
          Object.assign(s2, B2.s);
          let R2 = evExtend(d, s2, B2.R);
          for (let k = 0; R2 && R2.len < F && k < 2; k++) {
            const R3 = evExtend(d, s2, R2, 1, Math.max(12500, F + 2000), 7);
            if (R3 && R3.len <= F * 1.3) R2 = R3;
          }
          if (!R2 || R2.len < R.len + 200 || R2.len > F * 1.3) continue;
          const sc = evSense(R2) / 3 + Math.max(0, F - R2.len) / 400 + Math.max(0, R2.len - F) / 1200;
          if (sc < bs) {
            bs = sc;
            bb = {R: R2, s: s2};
          }
        }
        if (bb) {
          R = bb.R;
          Object.assign(s, bb.s, {yRt: ((bb.s).yRt) || 0});
          ev.s = s;
        }
      }
      /* (batch 121) story races get their full length back too (batch 120 cut them to ~1.7 mi): the extra legs are clean now, to the edge of the next town on the big roads */
      /* (batch 120) a story race ends where the story says it does (Road to Vegas went on past Vegas, into another town and back) */
      if (R && R.len < 4000 && (d.type == 'race' || d.type == 'death') && !d.story && !d.at) {
        /* nowhere further to go: laps of its own town instead */ const rd = ROADS.find(q => q.id == d.from[0]);
        if (rd && rd.closed) {
          const s3 = Object.assign({}, s),
            R3 = evLapRoute(Object.assign({}, d, {laps: Math.min(5, Math.max(3, Math.ceil(5500 / rd.len)))}), s3);
          if (R3) {
            R = R3;
            Object.assign(s, s3, {yRt: ((s3).yRt) || 0});
            ev.s = s;
          }
        }
      }
    }
    if (R && R.laps && d.type != 'rage' && R.len < evLen0(d) * 0.96) R = evMoreLaps(R, Math.min(9, Math.ceil((evLen0(d) * 0.96) / R.lapLen)));
    /* (batch 124) a circuit whose lap came out a little shorter on the windier roads: the finish line moves on round the circuit past the last lap's line, so the
       race is never shorter than in batch 123 (one more whole lap would make it half as long again) */
    if (R && R.laps && d.type != 'rage' && EV_LEN0[d.id] && R.len < EV_LEN0[d.id] * 1609.34 + 10) R = evRunOut(R, EV_LEN0[d.id] * 1609.34 + 10 - R.len);
    if (!R || R.len < (d.minLen || 500)) return null;
    if (R.laps) {
      ev.laps = R.laps;
      ev.lapLen = R.lapLen;
    }
    if (R.pts) {
      navFixY(R.pts, R.n);
      if (s.yRt) s.y = R.pts[1]; /* (a start at the head of a lead-in stands at that point's height) */
    }
    ev.len = R.len;
    ev.cps = [];
    const n = Math.max(2, Math.round(R.len / 300));
    for (let k = 1; k <= n; k++) {
      const S = (R.len * k) / n;
      let j = 0;
      while (j < R.n - 2 && R.S[j + 1] < S) j++;
      if (k < n) j = evGateIdx(R, S, j);
      const a = Math.min(R.n - 2, j),
        x = R.pts[a * 3],
        y = R.pts[a * 3 + 1],
        z = R.pts[a * 3 + 2],
        dx = R.pts[a * 3 + 3] - x,
        dz = R.pts[a * 3 + 5] - z,
        l = Math.hypot(dx, dz) || 1;
      ev.cps.push({x, y, z, nx: -dz / l, nz: dx / l, S: R.S[a]});
    }
    ev.ref = evRefTime(R, d.type == 'trial' ? EV_DCAP[evDiff(d)] : 72);
    ev.gold = ev.ref * 1.06 + 2;
    ev.silver = ev.ref * 1.2 + 3;
    ev.bronze = ev.ref * 1.4 + 4;
    ev.R = R;
    if (d.type == 'trial') ev.prize = Math.max(1500, Math.round(((ev.len / 1000) * 2600) / 100) * 100);
    ev.prize = Math.round((ev.prize * [1, 0.7, 1, 1.4][evDiff(d)]) / 100) * 100;
  } else if (d.type == 'escape') ev.prize = EV_ESC_PAY[d.stars];
  return ev;
}
function evInit() {
  EV.list.length = 0;
  evLoad();
  for (const d of EV_DEF) {
    const ev = evBuild(d);
    if (ev) EV.list.push(ev);
  }
}
const evMK = () => (typeof DIFF != 'undefined' ? DIFF.trial[DIFF.lv] : 1); /* the difficulty scales the medal times */
const evMedal = (ev, t) => {
  const k = evMK();
  return t <= ev.gold * k ? 3 : t <= ev.silver * k ? 2 : t <= ev.bronze * k ? 1 : 0;
};
/* ---- start, run, finish ---- */
function evStart(ev) {
  if (typeof railReset == 'function') railReset();
  IN.nitro = 0;
  C.boostK = 0;
  EV._starting = ev;
  EV.card = null;
  EV.res = null;
  navClear();
  GAME.state = 0;
  GAME.lock = 0;
  racerClear();
  const s = ev.s;
  for (const c of TR.cars) if (c.alive && Math.hypot(c.x - s.x, c.z - s.z) < 40 && c.kind !== 1) trKill(c, 0);
  copClear(true);
  for (const c of TR.cars) if (c.alive && c.kind == 1) trKill(c, 0);
  let sx = s.x,
    sz = s.z,
    sy = s.y,
    syaw = s.yaw;
  const racing = ev.type == 'race' || ev.type == 'death';
  if (racing) {
    /* the grid: you on the front row, on the right, 24 m along the route */ const R = ev.R;
    let j = 0;
    while (j < R.n - 2 && R.S[j + 1] < 24) j++;
    const dx = R.pts[j * 3 + 3] - R.pts[j * 3],
      dz = R.pts[j * 3 + 5] - R.pts[j * 3 + 2],
      l = Math.hypot(dx, dz) || 1;
    syaw = Math.atan2(dx / l, -dz / l);
    sx = R.pts[j * 3] + (-dz / l) * 3.4;
    sz = R.pts[j * 3 + 2] + (dx / l) * 3.4;
    sy = R.pts[j * 3 + 1];
    for (const c of TR.cars) if (c.alive && Math.hypot(c.x - sx, c.z - sz) < 80) trKill(c, 0);
  }
  carPlace(sx, sz, syaw, sy + 0.5);
  C.camYaw = syaw;
  camStep(0, true);
  dmgReset();
  C.nos = 1;
  EV.run = {
    ev,
    t: -3, /* takedowns get the same countdown as races */
    cp: 0,
    ghost: [],
    gt: 0,
    copsWas: COP.on,
    best: (EV.rec[ev.id] || {}).t,
    lastBeep: 4,
    racers: racing ? racerGrid(ev.R, ev.n, ev.type == 'death') : ev.type == 'rage' ? racerPack(ev.R, 3, 45, 0) /* the pack starts just ahead of you (it was 190 m) and waits for the countdown */ : [],
    ps: 0,
    fi: 0
  };
  if (ev.type != 'escape') {
    COP.on = false;
    if (ev.cps) navSetPt(ev.type == 'rage' ? ev.cps[ev.cps.length - 1] : ev.cps[0]);
  } else {
    COP.on = true;
  }
  EV.run.bonus = 0;
  EV.run.wrecks = 0;
  EV.run.pop = 0;
  if (typeof copRacePlan == 'function') copRacePlan(EV.run); /* (batch 138) will the police turn up in this race, and where */
  evBeep(440, 0.12);
}
function navSetPt(p) {
  navSet(p.x, p.z);
}
function evRejoin(r) {
  const R = r.ev.R,
    p = R.pts,
    S = Math.max(5, (r.ps || 0) - 15);
  let j = 0;
  while (j < R.n - 2 && R.S[j + 1] < S) j++;
  const dx = p[j * 3 + 3] - p[j * 3],
    dz = p[j * 3 + 5] - p[j * 3 + 2],
    l = Math.hypot(dx, dz) || 1,
    yaw = Math.atan2(dx / l, -dz / l);
  for (const c of TR.cars) if (c.alive && c.kind == 0 && Math.hypot(c.x - p[j * 3], c.z - p[j * 3 + 2]) < 40) trKill(c, 0);
  if (typeof CC != 'undefined') {
    CC.on = 0;
    CC.scale = 1;
    CC.fade = 0;
    CC.fadeIn = 1;
  }
  carPlace(p[j * 3], p[j * 3 + 2], yaw, p[j * 3 + 1] + 0.5);
  C.camYaw = yaw;
  const v = 14;
  C.vx = Math.sin(yaw) * v;
  C.vz = -Math.cos(yaw) * v;
  camStep(0, true);
  IN.thr = IN.brk = IN.hand = IN.nitro = 0;
  dmgReset();
  GAME.state = 0;
  GAME.lock = 0;
  GAME.t = 0;
  C.shield = 2.5;
  C.flash = 1;
  r.fi = j;
  r.ps = R.S[j];
  evPullRacers(r);
  safeToast('BACK IN THE RACE', 1.6, 1);
}
/* after you crash in an event with racers, the ones that got away are brought back to within 60 m ahead of you; crash again before you have caught up and the gap doubles (120 m, 240 m ... at most 480 m) */
/* put the car on the event route at distance S, facing along it, at speed v */
function evPlaceAt(r, S, v) {
  const R = r.ev.R,
    p = R.pts;
  S = Math.max(5, S);
  let j = 0;
  while (j < R.n - 2 && R.S[j + 1] < S) j++;
  const dx = p[j * 3 + 3] - p[j * 3],
    dz = p[j * 3 + 5] - p[j * 3 + 2],
    l = Math.hypot(dx, dz) || 1,
    yaw = Math.atan2(dx / l, -dz / l);
  for (const c of TR.cars) if (c.alive && c.kind == 0 && Math.hypot(c.x - p[j * 3], c.z - p[j * 3 + 2]) < 40) trKill(c, 0);
  const t0 = C.t,
    n0 = C.nos;
  carPlace(p[j * 3], p[j * 3 + 2], yaw, p[j * 3 + 1] + 0.5);
  C.t = t0;
  C.nos = n0;
  C.camYaw = yaw;
  C.vx = Math.sin(yaw) * v;
  C.vz = -Math.cos(yaw) * v;
  C.speed = v;
  r.fi = j;
  r.ps = R.S[j];
} /* (the clock and the nitro carry on) */
/* when you crash in an event: where you were along the route and where every racer was, relative to you (from crashStart) */
function evCrashMark(r) {
  if (!r || !r.ev.R) return;
  r.crashPs = r.ps;
  r.crashGaps = new Map();
  r.crashV = new Map();
  r.crashT = r.t;
  for (const c of r.racers || []) if (c.alive && c.race && c.state == 3) {
    r.crashGaps.set(c, c.race.s - r.ps);
    r.crashV.set(c, c.v);
  }
}
/* after a crash the racers are put back round you IN THE ORDER THEY HAD when you crashed: the ones that were ahead are 30-80 m ahead (spread out, at least 22 m apart),
   the ones that were behind are 30-80 m behind; crash again before you have caught up and the 80 m doubles (160, 320, at most 480) */
function evPullRacers(r) {
  if (!r || !r.racers || !r.racers.length || !r.ev.R) return;
  const R = r.ev.R,
    p = R.pts;
  if (r.crashPs == null) {
    let bi = 0,
      bd = 1e18;
    const k0 = R.laps ? Math.max(0, (r.fi || 0) - 150) : 0,
      k1 = R.laps ? Math.min(R.n, (r.fi || 0) + 400) : R.n;
    for (let k = k0; k < k1; k++) {
      /* on a lap route only near where you are (the same spot is on every lap) */ const d =
        (p[k * 3] - C.x) ** 2 + (p[k * 3 + 2] - C.z) ** 2;
      if (d < bd) {
        bd = d;
        bi = k;
      }
    }
    r.fi = bi;
    r.ps = R.S[bi];
  }
  r.crashN = (r.crashN || 0) + 1;
  const D = Math.min(480, 80 * Math.pow(2, r.crashN - 1)),
    G = r.crashGaps || new Map();
  /* in a race the field does not wait for you: every racer carries on at its own speed for as long as you were wrecked (2-8 s by the event clock) and comes back that far on; one that was behind you can be past you now.
     In a takedown the pack is still put back round you (30-80 m, doubling if you crash again) so there is something left to take down. */
  const race = r.ev.type == 'race' || r.ev.type == 'death',
    lost = Math.max(2, Math.min(8, r.t - (r.crashT ?? r.t))),
    V = r.crashV || new Map();
  const list = r.racers
    .filter(c => c.alive && c.race && c.state == 3 && c.race.done < 0)
    .map(c => {
      const g0 = G.has(c) ? G.get(c) : c.race.s - r.ps;
      if (race) {
        const g = Math.max(g0 + Math.max(20, V.get(c) ?? c.v) * lost, c.race.s - r.ps);
        return {c, g: g >= 0 ? Math.max(30, g) : Math.min(-30, g)};
      }
      return {c, g: g0 >= -45 ? Math.max(30, Math.min(D, Math.max(g0, 30))) : Math.min(-30, Math.max(-D, g0))};
    }); /* a racer that was close behind or beside you when you crashed (the one that took you down) got past while you were wrecked: it comes back ahead of you */
  const ah = list.filter(q => q.g >= 0).sort((a, b) => a.g - b.g),
    bh = list.filter(q => q.g < 0).sort((a, b) => b.g - a.g);
  for (let k = 1; k < ah.length; k++) ah[k].g = Math.max(ah[k].g, ah[k - 1].g + 22);
  for (let k = 1; k < bh.length; k++) bh[k].g = Math.min(bh[k].g, bh[k - 1].g - 22);
  let k = 0;
  for (const q of ah.concat(bh)) {
    const c = q.c,
      S = Math.max(10, Math.min(R.len - 40, r.ps + q.g)),
      lat = k & 1 ? -3.2 : 3.2;
    k++;
    let j = 0;
    while (j < R.n - 2 && R.S[j + 1] < S) j++;
    const dx = p[j * 3 + 3] - p[j * 3],
      dz = p[j * 3 + 5] - p[j * 3 + 2],
      l = Math.hypot(dx, dz) || 1,
      ux = dx / l,
      uz = dz / l,
      x = p[j * 3] - uz * lat,
      z = p[j * 3 + 2] + ux * lat;
    c.x = c.px = x;
    c.z = c.pz = z;
    c.y = c.py = groundAt(x, z, p[j * 3 + 1] + 1);
    c.yaw = c.pyaw = Math.atan2(ux, -uz);
    c.v = Math.max(15, C.speed, (r.crashV && r.crashV.get(c)) || 0); /* its own speed, not yours */
    c.vx = ux * c.v;
    c.vz = uz * c.v;
    c.om = 0;
    c.rev = 0;
    c.stk = 0;
    c.kx = c.kz = c.ks = 0;
    c.loose = 0;
    c.air = 0;
    c.vy = 0;
    c.rf = null;
    c.spinT = 0;
    c.race.fi = j;
    c.race.s = R.S[j];
    c.race.off = c.race.offT = lat;
    c.race.still = 0;
  }
  r.crashPs = null;
  r.crashGaps = null;
  r.crashV = null;
}
function evQuit() {
  const r = EV.run;
  if (!r) return;
  if (typeof netEvEnd == 'function') netEvEnd(r.ev, r.t, false);
  COP.on = r.copsWas;
  navClear();
  EV.run = null;
  racerClear();
  safeToast('EVENT ABANDONED', 2);
  if (r.ev.story && typeof storyEvDone == 'function') storyEvDone(r.ev, false, {why: 'QUIT'});
}
/* RESTART from the pause console: the same event from its start line again (a story mission stays the story's current job: STORY.curEv is kept, so a win
   still moves the story on); nothing is recorded for the try you threw away */
function evRestart() {
  const r = EV.run;
  if (!r || r.ev.street) return;
  COP.on = r.copsWas;
  navClear();
  EV.run = null;
  racerClear();
  GAME.state = 0;
  evStart(r.ev);
  safeToast('RESTART', 1.4);
}
function evTick(dt) {
  EV.t += dt;
  const r = EV.run;
  if (!r) {
    if (EV.pending && !GAME.state) {
      EV.card = EV.pending;
      EV.pending = null;
    }
    evMarkers();
    return;
  }
  /* WRECKED in an event (not busted, not an escape): after the wreck screen you are put back on the route where you crashed, repaired, and the event goes on */
  /* wrecked completely (no health left): the event is over, you do not carry on */
  if (GAME.state) {
    /* busted or wrecked: the event is lost */ COP.on = r.copsWas;
    navClear();
    EV.run = null;
    racerClear();
    EV.pending = evResultCard(r.ev, false, GAME.state == 2 ? 'BUSTED' : GAME.msg || 'WRECKED');
    if (r.ev.story && typeof storyEvDone == 'function') storyEvDone(r.ev, false, {why: GAME.state == 2 ? 'BUSTED' : 'WRECKED'});
    return;
  }
  if (typeof copRaceTick == 'function') copRaceTick(r);
  const ev = r.ev;
  if (r.t < 0) {
    if (!r.hold) r.t += dt;
    C.vx = C.vz = 0;
    C.x = C.px = ev.s.x;
    C.z = C.pz = ev.s.z;
    C.yaw = C.pyaw = ev.s.yaw;
    C.wyaw = 0;
    const k = Math.ceil(-r.t);
    if (k < r.lastBeep && k > 0) {
      r.lastBeep = k;
      evBeep(440, 0.12);
    }
    if (r.t >= 0) {
      evBeep(880, 0.25);
      for (const c of r.racers) if (c.race) c.race.go = true;
      if (ev.type == 'escape') {
        const t = COP.D.thr,
          L = ev.stars;
        COP.w = t[L] + (L < 5 ? (t[L + 1] - t[L]) * 0.3 : 20);
        COP.heat = L;
        COP.heatT = 0;
        COP.sightT = 0;
        copCall();
        (COP.crimes || (COP.crimes = [])).push({t: +C.t.toFixed(1), why: 'event', level: L});
      }
    }
    return;
  }
  r.t += dt;
  if (r.crashN && r.racers && r.racers.some(c => c.alive && c.race && c.state == 3 && Math.abs(c.race.s - (r.ps || 0)) < 25))
    r.crashN = 0; /* caught up with a racer: the next crash starts from 60 m again */
  /* the GPS never drops out in an event: if the route to the next checkpoint (or the end) could not be found, or got lost, it is looked for again every half second */
  if (ev.cps && ev.type != 'escape') {
    r.navT = (r.navT || 0) - dt;
    if ((!NAV.wp || !NAV.route) && r.navT <= 0) {
      r.navT = 0.5;
      const q = ev.type == 'rage' ? ev.cps[ev.cps.length - 1] : ev.cps[Math.min(r.cp, ev.cps.length - 1)];
      if (q) navSetPt(q);
    }
  }
  if (ev.R) {
    /* your progress along the route (for the order, and for the guide painted on the road: (batch 54) every route event, time trials too, which never moved it, so their guide vanished behind you after the first checkpoint) */ const R =
        ev.R,
      p = R.pts;
    let bi = r.fi,
      bd = 1e18;
    for (let k = Math.max(0, bi - 4); k < Math.min(R.n, bi + 60); k++) {
      const d = (p[k * 3] - C.x) ** 2 + (p[k * 3 + 2] - C.z) ** 2;
      if (d < bd) {
        bd = d;
        bi = k;
      }
    }
    if (bd > 35 * 35) {
      /* lost (a respawn, a shortcut, a long slide): look along the whole route, preferring the stretch at or after the next checkpoint */ for (
        let k = R.laps ? Math.max(0, bi - 150) : 0;
        k < (R.laps ? Math.min(R.n, bi + Math.round((R.n / R.laps) * 0.6)) : R.n);
        k++
      ) {
        const d = (p[k * 3] - C.x) ** 2 + (p[k * 3 + 2] - C.z) ** 2 + (k < bi - 40 ? 2500 : 0);
        if (d < bd) {
          bd = d;
          bi = k;
        }
      }
    }
    r.fi = bi;
    r.ps = R.S[bi];
    r.rd = Math.sqrt(bd);
  }
  if (ev.R && (ev.type == 'race' || ev.type == 'death' || ev.type == 'trial')) evWrongWay(r, dt);
  if (ev.type == 'race' || ev.type == 'death') {
    const p = ev.cps[r.cp];
    /* (batch 116) THROUGH the gate: the owner could skip a whole race by cutting across to the end. Now the car has to pass within the road's width plus 2 m of the
       checkpoint (the road and about 10 feet either side of it); it is checked along the line the car moved this frame, so no speed is too fast to register */
    if (evThroughGate(r, p)) {
      r.cp++;
      if (r.cp >= ev.cps.length) {
        evFinish(true);
        return;
      }
      evBeep(660, 0.08);
      navSetPt(ev.cps[r.cp]);
    }
    evMissCheck(r, ev.cps[r.cp]);
    if (r.t > Math.max(ev.bronze * 2.4, ev.bronze + 150)) evFinishFail('TOO SLOW');
  } else if (ev.type == 'trial') {
    r.gt += dt;
    if (r.gt >= 0.1) {
      r.gt -= 0.1;
      r.ghost.push(+C.x.toFixed(1), +C.y.toFixed(2), +C.z.toFixed(1), +C.yaw.toFixed(3));
    }
    const p = ev.cps[r.cp];
    /* (batch 116) THROUGH the gate: the owner could skip a whole race by cutting across to the end. Now the car has to pass within the road's width plus 2 m of the
       checkpoint (the road and about 10 feet either side of it); it is checked along the line the car moved this frame, so no speed is too fast to register */
    if (evThroughGate(r, p)) {
      r.cp++;
      if (r.cp >= ev.cps.length) {
        evFinish(true);
        return;
      }
      evBeep(660, 0.08);
      navSetPt(ev.cps[r.cp]);
    }
    evMissCheck(r, ev.cps[r.cp]);
    if (r.t > Math.max(ev.bronze * 2.2, ev.bronze + 120)) evFinishFail('TOO SLOW');
  } else if (ev.type == 'rage') {
    /* waves of three: over when the clock runs out, you reach the end of the route, or you have the gold number of takedowns; when none of the wave is left ahead of you (wrecked or passed) the next three appear 190 m further on */
    if (r.t >= ev.secs + r.bonus || r.ps >= ev.R.len - 45 || r.wrecks >= ev.goals[2]) {
      evFinish(true);
      return;
    }
    if (!r.racers.some(c => c.alive && c.race && c.state == 3 && c.race.done < 0 && c.race.s > r.ps - 40)) {
      r.waveT = (r.waveT || 0) + dt;
      if (r.waveT > 0.8) {
        r.waveT = 0;
        for (const c of r.racers)
          if (c.alive && c.race && c.state == 3) {
            c.race = null;
            trKill(c, 0);
          }
        r.wave = (r.wave || 0) + 1;
        const nw = racerPack(ev.R, 3, r.ps + 120, r.wave);
        for (const c of nw) {
          c.race.go = true;
          c.v = Math.max(20, C.speed * 0.8);
        }
        r.racers = r.racers.filter(c => c.alive).concat(nw);
        if (!nw.length) {
          evFinish(true);
          return;
        }
      }
    }
  } else {
    if (COP.heat == 0 && r.t > 1) {
      evFinish(true);
      return;
    }
    if (r.t >= ev.secs) evFinishFail('OUT OF TIME');
  }
}
/* a car you wrecked (from trPlayerCollide): in road rage it counts and adds 4 s */
function evTakedown(c) {
  const r = EV.run;
  if (!r || r.t < 0 || c.kind !== 2) return;
  if (typeof statAdd == 'function') statAdd('tds');
  if (typeof sfxTakedown == 'function' && AU.ready && (r.ev.type == 'death' || r.ev.type == 'rage')) sfxTakedown(c);
  if (r.ev.type == 'death') {
    r.wrecks++;
    r.pop = 1.2;
    evBeep(900, 0.15);
    safeToast('RACER WRECKED  +500', 1.5, 1);
    return;
  }
  if (r.ev.type != 'rage') return;
  r.wrecks++;
  r.bonus += 5;
  r.pop = 1.2;
  evBeep(700 + r.wrecks * 20, 0.1);
} /* only racers count: a takedown adds 5 s */
function evFinishFail(why) {
  const r = EV.run;
  if (typeof netEvEnd == 'function') netEvEnd(r.ev, r.t, false);
  COP.on = r.copsWas;
  navClear();
  EV.run = null;
  racerClear();
  copClear(true);
  EV.card = evResultCard(r.ev, false, why);
  if (typeof sfxJingle == 'function' && AU.ready) sfxJingle(false);
  if (r.ev.story && typeof storyEvDone == 'function') storyEvDone(r.ev, false, {why});
}
function evPlace(r) {
  return 1 + r.racers.filter(c => c.race && c.race.done >= 0 && !c.race.ally).length;
} /* a racer on your side (Jules in the finale) does not beat you */
/* (batch 116) the gates are strict (you have to drive through them), so each one stands on a straight bit of road, not in the middle of a turn at a junction: the route
   point nearest distance S (j is the plain one) within 100 m where the route has run straight for 40 m and goes on straight for 20 m, on a road */
function evGateIdx(R, S, j) {
  const ok = q => {
    if (q < 2 || q > R.n - 3) return false;
    let b = q,
      c = q;
    while (b > 0 && R.S[q] - R.S[b] < 40) b--; /* (40 m straight before it: out of a corner and lined up) */
    while (c < R.n - 1 && R.S[c] - R.S[q] < 20) c++;
    const h1 = Math.atan2(R.pts[q * 3] - R.pts[b * 3], R.pts[q * 3 + 2] - R.pts[b * 3 + 2]),
      h2 = Math.atan2(R.pts[c * 3] - R.pts[q * 3], R.pts[c * 3 + 2] - R.pts[q * 3 + 2]);
    if (Math.abs(angd(h2, h1)) > 0.12) return false;
    const sn = navSnap(R.pts[q * 3], R.pts[q * 3 + 2], 14);
    return !!sn && sn.d < ROADS[sn.ri].hw + 1;
  };
  for (let dq = 0; dq < 60; dq++) for (const q of [j + dq, j - dq]) if (q >= 0 && q < R.n && Math.abs(R.S[q] - S) < 100 && ok(q)) return q;
  return j;
}
/* (batch 116) has the car passed through checkpoint p since the last frame: the checkpoint is within the road's half width + 3.5 m of the line from where the car was to where it is */
/* (batch 118) A MISSED CHECKPOINT IS SAID: the gates are strict, and a car that went past one (round it, or cutting across) raced on with nothing counting and no word of
   why. Now, once you are 35 m along the route past the gate you need, the race says so (MISSED CHECKPOINT, TURN BACK, how far), the guide on the road turns round and
   leads you back to it, and the gate is lit; driving through it clears it */
function evMissCheck(r, p) {
  const was = !!r.miss;
  r.miss = !!(p && p.S != null && r.ps > p.S + 35);
  if (r.miss && !was) evBeep(330, 0.25);
}
/* (batch 118) WRONG WAY: driving against the route (your motion more than ~120 degrees from the route's direction where you are) for over a second */
function evWrongWay(r, dt) {
  const R = r.ev.R;
  if (!R || r.miss || C.speed < 4) {
    r.wwT = 0;
    return;
  }
  const i = Math.min(R.n - 2, r.fi | 0),
    p = R.pts,
    dx = p[i * 3 + 3] - p[i * 3],
    dz = p[i * 3 + 5] - p[i * 3 + 2],
    l = Math.hypot(dx, dz) || 1,
    d = (C.vx * dx + C.vz * dz) / (l * (C.speed || 1));
  r.wwT = d < -0.5 && r.rd < 30 ? (r.wwT || 0) + dt : 0;
}
function evThroughGate(r, p) {
  if (p.R == null) {
    /* (batch 124) the gate covers the whole road: a gate off the road's centre line (the route keeps to its lane) reaches that much further, so the far side counts too */
    const sn = navSnap(p.x, p.z, 40),
      hw = (ROADS[sn?.ri] || {hw: 7}).hw;
    p.R = Math.max(9, hw + 3.5 + (sn ? Math.min(sn.d, hw) : 0));
  }
  const x0 = r.gx == null ? C.x : r.gx,
    z0 = r.gz == null ? C.z : r.gz,
    ex = C.x - x0,
    ez = C.z - z0,
    l2 = ex * ex + ez * ez;
  r.gx = C.x;
  r.gz = C.z;
  let t = l2 > 1e-6 && l2 < 3600 ? ((p.x - x0) * ex + (p.z - z0) * ez) / l2 : 1; /* (a respawn jumps: only where it lands counts) */
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  /* (batch 124) flying over the gate off a jump counts too (a car on a bridge above it is on the ground, so it still does not) */
  const dy = C.y - p.y,
    yOK = Math.abs(dy) < 6 || (!C.grounded && dy > 0 && dy < 60);
  if (Math.hypot(x0 + ex * t - p.x, z0 + ez * t - p.z) < p.R && yOK) return true;
  /* (batch 124) round it off the road (through a gas station, a lot, the verge): crossing the gate's line within 45 m of it, going the race's way, counts too
     (the way back of a route that doubles back runs the other way, so it never counts) */
  const ux = p.nz,
    uz = -p.nx,
    a0 = (x0 - p.x) * ux + (z0 - p.z) * uz,
    a1 = (C.x - p.x) * ux + (C.z - p.z) * uz;
  if (a0 < 0 && a1 >= 0 && l2 < 3600 && yOK) {
    const k = a0 / (a0 - a1),
      lat = (x0 + ex * k - p.x) * p.nx + (z0 + ez * k - p.z) * p.nz;
    if (Math.abs(lat) < 45) return true;
  }
  return false;
}
function evFinish(ok) {
  const r = EV.run,
    ev = r.ev;
  if (typeof netEvEnd == 'function') netEvEnd(ev, r.t, true);
  COP.on = r.copsWas;
  navClear();
  EV.run = null;
  const place = r.racers && r.racers.length ? evPlace(r) : 0;
  if (typeof statAdd == 'function' && place <= 1) statAdd('wins'); /* (batch 137) the save slot's statistics */
  racerClear();
  const rec = EV.rec[ev.id] || (EV.rec[ev.id] = {});
  let pay = 0,
    medal = 0,
    best = false;
  if (ev.type == 'trial') {
    medal = evMedal(ev, r.t);
    const was = rec.m | 0,
      val = m => (m == 3 ? ev.prize : m == 2 ? ev.prize * 0.6 : m == 1 ? ev.prize * 0.35 : 0);
    pay = Math.round(Math.max(val(medal) - val(was), medal ? val(medal) * 0.1 : 0) / 50) * 50;
    if (!rec.t || r.t < rec.t) {
      best = !!rec.t;
      rec.t = r.t;
      rec.ghost = {car: CARM.def.id, s: r.ghost};
    }
    if (medal > was) rec.m = medal;
  } else if (ev.type == 'race') {
    medal = place == 1 ? 3 : place == 2 ? 2 : place == 3 ? 1 : 0;
    const was = rec.m | 0,
      val = m => (m == 3 ? ev.prize : m == 2 ? ev.prize * 0.5 : m == 1 ? ev.prize * 0.25 : 0);
    pay = ev.street ? (place == 1 ? ev.prize : 0) : Math.round(Math.max(val(medal) - val(was), medal ? val(medal) * 0.1 : 0) / 50) * 50;
    if (!ev.street) {
      if (!rec.t || r.t < rec.t) {
        best = !!rec.t;
        rec.t = r.t;
      }
      if (medal > was) rec.m = medal;
    }
  } else if (ev.type == 'death') {
    const sc = r.wrecks * 500 + ([0, 1500, 1000, 500][place] || 0),
      g = ev.goals;
    r.score = sc;
    medal = sc >= g[2] ? 3 : sc >= g[1] ? 2 : sc >= g[0] ? 1 : 0;
    const was = rec.m | 0,
      val = m => (m == 3 ? ev.prize : m == 2 ? ev.prize * 0.6 : m == 1 ? ev.prize * 0.35 : 0);
    pay = Math.round(Math.max(val(medal) - val(was), medal ? val(medal) * 0.1 : 0) / 50) * 50;
    if (!rec.w || sc > rec.w) {
      best = !!rec.w;
      rec.w = sc;
    }
    if (medal > was) rec.m = medal;
  } else if (ev.type == 'rage') {
    const w = r.wrecks,
      g = ev.goals;
    medal = w >= g[2] ? 3 : w >= g[1] ? 2 : w >= g[0] ? 1 : 0;
    const was = rec.m | 0,
      val = m => (m == 3 ? ev.prize : m == 2 ? ev.prize * 0.6 : m == 1 ? ev.prize * 0.35 : 0);
    pay = Math.round(Math.max(val(medal) - val(was), medal ? val(medal) * 0.1 : 0) / 50) * 50;
    if (!rec.w || w > rec.w) {
      best = !!rec.w;
      rec.w = w;
    }
    if (medal > was) rec.m = medal;
  } else {
    medal = 3;
    pay = rec.done ? Math.round((ev.prize * 0.25) / 50) * 50 : ev.prize;
    rec.done = (rec.done | 0) + 1;
    if (!rec.t || r.t < rec.t) {
      best = !!rec.t;
      rec.t = r.t;
    }
    copClear(true);
  }
  rec.n = (rec.n | 0) + 1;
  evSave();
  if (pay > 0) ECON.add(pay);
  if (typeof sfxJingle == 'function' && AU.ready) sfxJingle(medal > 0 || (ok && ev.type == 'escape')); /* (batch 112) a jingle: up for a medal, down without one */
  else evBeep(990, 0.3);
  if (ev.street) {
    delete EV.rec.street;
    evSave();
  }
  EV.card = evResultCard(ev, true, null, {t: r.t, medal, pay, best, w: r.wrecks, place, n: (r.racers || []).length + 1, score: r.score});
  if (ev.story && typeof storyEvDone == 'function') storyEvDone(ev, true, {t: r.t, medal, place});
}
function evResultCard(ev, ok, why, o) {
  const lines = [];
  o = o || {};
  if (ok && ev.type == 'trial') {
    lines.push(['TIME ' + evFmt(o.t) + (o.best ? '   NEW BEST' : ''), '#fff']);
    lines.push([o.medal ? EV_MEDAL[o.medal] + ' MEDAL' : 'NO MEDAL  (bronze ' + evFmt(ev.bronze * evMK()) + ')', EV_MCOL[o.medal]]);
  } else if (ok && (ev.type == 'race' || ev.type == 'death')) {
    const ord = ['', '1ST', '2ND', '3RD', '4TH', '5TH', '6TH'];
    lines.push([ord[o.place] + ' OF ' + o.n + '   ·   ' + evFmt(o.t), o.place == 1 ? '#ffd23a' : '#fff']);
    if (ev.type == 'death')
      lines.push([o.w + ' RACERS WRECKED  ·  ' + o.score + ' POINTS  ·  ' + (o.medal ? EV_MEDAL[o.medal] : 'NO MEDAL'), EV_MCOL[o.medal]]);
  } else if (ok && ev.type == 'rage') {
    lines.push([o.w + ' OF ' + ev.n + ' RACERS TAKEN DOWN' + (o.best ? '   NEW BEST' : ''), '#fff']);
    lines.push([o.medal ? EV_MEDAL[o.medal] + ' MEDAL' : 'NO MEDAL  (bronze ' + ev.goals[0] + ')', EV_MCOL[o.medal]]);
  } else if (ok) {
    lines.push(['LOST THEM IN ' + evFmt(o.t), '#fff']);
  } else lines.push([why, '#ff7a5a']);
  if (ok) lines.push([o.pay > 0 ? '+' + evMoney(o.pay) : 'no prize this time', '#7dffb0']);
  const ok_ = [
    {
      label: 'OK',
      col: '#8a94a6',
      act: () => {
        EV.card = null;
      }
    }
  ];
  return {
    title: ok
      ? ev.type == 'trial' || ev.type == 'race' || ev.type == 'death'
        ? 'FINISHED'
        : ev.type == 'rage'
          ? 'TAKEDOWN OVER'
          : 'ESCAPED'
      : 'FAILED',
    sub: ev.name,
    lines,
    btns: ev.street ? ok_ : [{label: 'RETRY', col: '#ff7a1a', act: () => evStart(ev)}].concat(ok_)
  };
}
