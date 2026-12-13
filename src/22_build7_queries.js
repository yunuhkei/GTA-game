/* ===== road and ground queries (roadAt, groundAt) (split out of 22_build.js; the build joins the files in name order) ===== */
function buildRoadHash() {
  const cs = QH.cs,
    nc = (QH.nc = Math.ceil(W.size / cs));
  let nseg = 0;
  for (const r of ROADS) nseg += r.closed ? r.n : r.n - 1;
  QH.segR = new Uint16Array(nseg); /* (batch 115) more than 256 roads now (the racing bends) */
  QH.segI = new Int32Array(nseg);
  let g = 0;
  ROADS.forEach((r, ri) => {
    const c = r.closed ? r.n : r.n - 1;
    for (let i = 0; i < c; i++) {
      QH.segR[g] = ri;
      QH.segI[g] = i;
      g++;
    }
  });
  const cnt = new Int32Array(nc * nc + 1);
  const each = fn => {
    for (let s = 0; s < nseg; s++) {
      const r = ROADS[QH.segR[s]],
        i = QH.segI[s],
        j = (i + 1) % r.n,
        pad = r.hw + Math.max(RSH, r.sw) + 2,
        x0 = Math.min(r.X[i], r.X[j]) - pad,
        x1 = Math.max(r.X[i], r.X[j]) + pad,
        z0 = Math.min(r.Z[i], r.Z[j]) - pad,
        z1 = Math.max(r.Z[i], r.Z[j]) + pad;
      const c0 = Math.max(0, Math.floor((x0 + W.half) / cs)),
        c1 = Math.min(nc - 1, Math.floor((x1 + W.half) / cs)),
        d0 = Math.max(0, Math.floor((z0 + W.half) / cs)),
        d1 = Math.min(nc - 1, Math.floor((z1 + W.half) / cs));
      for (let b = d0; b <= d1; b++) for (let a = c0; a <= c1; a++) fn(b * nc + a, s);
    }
  };
  each(c => cnt[c + 1]++);
  for (let k = 0; k < nc * nc; k++) cnt[k + 1] += cnt[k];
  QH.st = cnt;
  QH.li = new Int32Array(cnt[nc * nc]);
  const fill = cnt.slice(0, nc * nc);
  each((c, s) => {
    QH.li[fill[c]++] = s;
  });
}
/* is this spot on or right beside any road (any height, bridges included)? used to keep trees and houses off roads and their ramps */
function nearRepair(x, z, m) {
  for (const p of REPAIRS) {
    const dx = x - p.x,
      dz = z - p.z,
      a = dx * p.cs + dz * p.sn,
      b = -dx * p.sn + dz * p.cs;
    if (Math.abs(a) < p.L * 1.7 + m && Math.abs(b) < p.W + m + 4) return true;
    /* (batch 111) and its slip road, round to the road at each end */
    if (dx * dx + dz * dz < (p.L / 2 + RP_TAPER + m + 12) ** 2) {
      repairPath(p);
      const P = p.path,
        r2 = (3.4 + m) * (3.4 + m);
      for (let k = 0; k < p.pn; k++) {
        if (p.sep[k] < 0.3) continue; /* (batch 112) still the lane: the road itself keeps things off */
        const ex = P[k * 2] - x,
          ez = P[k * 2 + 1] - z;
        if (ex * ex + ez * ez < r2) return true;
      }
    }
  }
  for (const p of RSTOPS) {
    const dx = x - p.x,
      dz = z - p.z,
      a = dx * p.cs + dz * p.sn,
      b = -dx * p.sn + dz * p.cs;
    if (Math.abs(a) < p.hl + m + 2 && Math.abs(b) < p.hw + m + 2) return true;
  }
  return false;
}
function nearRoadXZ(x, z, m) {
  if (REPAIRS.length && nearRepair(x, z, m)) return true;
  if (PLAZAS.length && plazaAt(x, z, RSH + m + 1)) return true; /* lots and props keep off the squares at town crossings (batch 101) */
  const cs = QH.cs,
    nc = QH.nc,
    cx = Math.floor((x + W.half) / cs),
    cz = Math.floor((z + W.half) / cs);
  if (!QH.st || cx < 0 || cz < 0 || cx >= nc || cz >= nc) return false;
  const c = cz * nc + cx;
  for (let q = QH.st[c]; q < QH.st[c + 1]; q++) {
    const s = QH.li[q],
      r = ROADS[QH.segR[s]],
      i = QH.segI[s],
      j = i + 1 < r.n ? i + 1 : 0,
      ax = r.X[i],
      az = r.Z[i],
      dx = r.X[j] - ax,
      dz = r.Z[j] - az,
      l2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.hw * Math.min(r.wk[i], r.wk[j]) + RSH + m) return true;
  }
  return false;
}
/* (batch 115) is (x, z) on (or within m of) a racing bend's asphalt: the street trees and palms that were planted at the corners keep off them */
function onBend(x, z, m) {
  if (!RACING_BENDS) return false;
  m = m == null ? 1.5 : m;
  const cs = QH.cs,
    nc = QH.nc,
    cx = Math.floor((x + W.half) / cs),
    cz = Math.floor((z + W.half) / cs);
  if (!QH.st || cx < 0 || cz < 0 || cx >= nc || cz >= nc) return false;
  const c = cz * nc + cx;
  for (let q = QH.st[c]; q < QH.st[c + 1]; q++) {
    const s = QH.li[q],
      r = ROADS[QH.segR[s]];
    if (!r.def.bend) continue;
    const i = QH.segI[s],
      j = i + 1 < r.n ? i + 1 : i,
      ax = r.X[i],
      az = r.Z[i],
      dx = r.X[j] - ax,
      dz = r.Z[j] - az,
      l2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.hw + m) return true;
  }
  return false;
}
function buildQueries() {
  if (!QH.st) buildRoadHash();
  const cs = QH.cs;
  /* colliders */
  const ccs = QH.ccs,
    cn = (QH.cnc = Math.ceil(W.size / ccs)),
    ccnt = new Int32Array(cn * cn + 1),
    nR = COLR.length / 5,
    nC = COLC.length / 5,
    nO = COLO.length / 7;
  const eachC = fn => {
    for (let k = 0; k < nR; k++) {
      const x0 = COLR[k * 5],
        z0 = COLR[k * 5 + 1],
        x1 = COLR[k * 5 + 2],
        z1 = COLR[k * 5 + 3];
      const a0 = Math.max(0, Math.floor((x0 - 2 + W.half) / ccs)),
        a1 = Math.min(cn - 1, Math.floor((x1 + 2 + W.half) / ccs)),
        b0 = Math.max(0, Math.floor((z0 - 2 + W.half) / ccs)),
        b1 = Math.min(cn - 1, Math.floor((z1 + 2 + W.half) / ccs));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) fn(b * cn + a, k);
    }
    for (let k = 0; k < nC; k++) {
      const x = COLC[k * 5],
        z = COLC[k * 5 + 1];
      const a = Math.floor((x + W.half) / ccs),
        b = Math.floor((z + W.half) / ccs);
      if (a >= 0 && b >= 0 && a < cn && b < cn) fn(b * cn + a, nR + k);
    }
    for (let k = 0; k < nO; k++) {
      const cx = COLO[k * 7],
        cz = COLO[k * 7 + 1],
        hx = COLO[k * 7 + 2],
        hz = COLO[k * 7 + 3],
        c = Math.abs(COLO[k * 7 + 4]),
        s = Math.abs(COLO[k * 7 + 5]),
        ex = hx * c + hz * s + 2,
        ez = hx * s + hz * c + 2;
      const a0 = Math.max(0, Math.floor((cx - ex + W.half) / ccs)),
        a1 = Math.min(cn - 1, Math.floor((cx + ex + W.half) / ccs)),
        b0 = Math.max(0, Math.floor((cz - ez + W.half) / ccs)),
        b1 = Math.min(cn - 1, Math.floor((cz + ez + W.half) / ccs));
      for (let bb = b0; bb <= b1; bb++) for (let aa = a0; aa <= a1; aa++) fn(bb * cn + aa, nR + nC + k);
    }
  };
  eachC(c => ccnt[c + 1]++);
  for (let k = 0; k < cn * cn; k++) ccnt[k + 1] += ccnt[k];
  QH.cst = ccnt;
  QH.cli = new Int32Array(ccnt[cn * cn]);
  const f2 = ccnt.slice(0, cn * cn);
  eachC((c, k) => {
    QH.cli[f2[c]++] = k;
  });
  QH.nR = nR;
  QH.nC = nC;
  QH.CR = new Float32Array(COLR);
  QH.CC = new Float32Array(COLC);
  QH.CO = new Float32Array(COLO);
}
/* nearest road surface under a point, filtered by height so overpasses and the road below do not mix */
const RQ = {on: 0, y: 0, lat: 0, hw: 0, tx: 0, tz: 0, nx: 0, nz: 0, rail: 0, ri: 0, br: 0, ds: 0, cb: 0, mm: 0};
function roadAt(x, z, yh) {
  const cs = QH.cs,
    nc = QH.nc,
    cx = Math.floor((x + W.half) / cs),
    cz = Math.floor((z + W.half) / cs);
  if (cx < 0 || cz < 0 || cx >= nc || cz >= nc) return false;
  const c = cz * nc + cx;
  let found = false,
    bestL = 1e9,
    bestF = 1e9,
    fl = false;
  /* two passes of the same rule: nearest road centre-line wins. First only surfaces within 1.3 m of the car's height (its own level); only if there is
     none, anything within 4.5 m. That keeps a hairpin's upper leg or a crossing road from ever stealing the car. */
  for (let pass = 0; pass < 2; pass++) {
    const tol = pass ? 4.5 : 1.3;
    if (pass && found) break;
    for (let q = QH.st[c]; q < QH.st[c + 1]; q++) {
      const s = QH.li[q],
        r = ROADS[QH.segR[s]],
        i = QH.segI[s],
        j = i + 1 < r.n ? i + 1 : 0;
      const ax = r.X[i],
        az = r.Z[i],
        dx = r.X[j] - ax,
        dz = r.Z[j] - az,
        l2 = dx * dx + dz * dz || 1;
      let t = ((x - ax) * dx + (z - az) * dz) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + dx * t,
        pz = az + dz * t,
        ex = x - px,
        ez = z - pz,
        d = Math.sqrt(ex * ex + ez * ez),
        sh = r.sw || RSH,
        hw = r.hw * (r.wk[i] + (r.wk[j] - r.wk[i]) * t) + sh;
      if (d > hw) continue;
      const yy = r.Y[i] + (r.Y[j] - r.Y[i]) * t;
      if (Math.abs(yy - yh) > tol) continue;
      if (d < bestL) {
        bestL = d;
        found = true;
        const l = Math.sqrt(l2),
          tx = dx / l,
          tz = dz / l;
        RQ.tx = tx;
        RQ.tz = tz;
        RQ.nx = -tz;
        RQ.nz = tx;
        RQ.lat = ex * RQ.nx + ez * RQ.nz;
        RQ.y = yy + RQ.lat * (r.cf[i] + (r.cf[j] - r.cf[i]) * t);
        RQ.hw = hw - sh;
        RQ.rail = r.rail[i] & r.rail[j];
        RQ.ri = QH.segR[s];
        RQ.br = r.br[i];
        RQ.ds = r.S[i] + l * t;
        RQ.mm = r.mm ? r.mm[i] + (r.mm[j] - r.mm[i]) * t : 0;
      }
    }
  }
  return found;
}
/* (batch 112) THE SLIP ROADS' SURFACE: a repair shop's slip road is a real road surface at the height of the road beside it (the ground beside a road is half a metre
   lower, so at 300 mph the car dropped off the edge and landed hard). SLIPG: an 8 m grid of the path points; slipAt gives the surface height within 3.2 m of the line, or null. */
const SLIPG = {m: null, P: null};
function slipBuild() {
  const m = new Map(),
    P = [];
  for (const p of REPAIRS) {
    repairPath(p);
    for (let k = 0; k < p.pn; k++) {
      if (p.sep[k] < 0.3) continue;
      const i = P.length / 4;
      P.push(p.path[k * 2], p.path[k * 2 + 1], p.py[k], k + 1 < p.pn && p.sep[k + 1] >= 0.3 ? 1 : 0);
      const key = (Math.floor(p.path[k * 2] / 8) + 4096) * 8192 + Math.floor(p.path[k * 2 + 1] / 8) + 4096;
      let a = m.get(key);
      if (!a) m.set(key, (a = []));
      a.push(i);
    }
  }
  SLIPG.m = m;
  SLIPG.P = new Float32Array(P);
}
function slipAt(x, z) {
  if (!SLIPG.m) slipBuild();
  const gx = Math.floor(x / 8),
    gz = Math.floor(z / 8),
    P = SLIPG.P;
  let best = 1e9,
    bi = -1;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const L = SLIPG.m.get((gx + a + 4096) * 8192 + gz + b + 4096);
      if (L)
        for (const i of L) {
          const d = (P[i * 4] - x) ** 2 + (P[i * 4 + 1] - z) ** 2;
          if (d < best) {
            best = d;
            bi = i;
          }
        }
    }
  if (bi < 0 || best > 3.2 * 3.2 + 4) return null;
  /* the nearest stretch of the line (to the next point or from the one before), the height along it */
  let y = P[bi * 4 + 2],
    dd = 1e9;
  for (const [i, j] of [
    [bi, bi + 1],
    [bi - 1, bi]
  ]) {
    if (i < 0 || j * 4 >= P.length || !P[i * 4 + 3]) continue;
    const ax = P[i * 4],
      az = P[i * 4 + 1],
      dx = P[j * 4] - ax,
      dz = P[j * 4 + 1] - az,
      l2 = dx * dx + dz * dz || 1,
      t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1),
      e = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
    if (e < dd) {
      dd = e;
      y = P[i * 4 + 2] + (P[j * 4 + 2] - P[i * 4 + 2]) * t;
    }
  }
  if (Math.min(dd, best) > 3.2 * 3.2) return null;
  return y;
}
/* ground height under a point (road surface if on a road at that level, else terrain) */
/* RQ.cb = 1 when the spot is up on a sidewalk (behind a curb) */
/* RQ.soft: the car's wheels (gw in 40_car.js) take the curb as a gentle 1 m ramp, and no curb at all on another road's asphalt (a junction), so the car rolls onto a sidewalk with only a rumble */
const RQS = {soft: 0};
function groundAt(x, z, yh) {
  const ty = terrainH(x, z);
  RQ.on = 0;
  RQ.cb = 0;
  /* a square at a town crossing (batch 101): on a street's own asphalt the street's surface, anywhere else in it the square's (no curb, no sidewalk) */
  const PZ = PLAZAS.length ? plazaAt(x, z, 0, yh, 4.5) : null;
  if (PZ) {
    if (roadAt(x, z, yh) && Math.abs(RQ.lat) <= RQ.hw) {
      RQ.on = 1;
      return RQ.y + rampAt(x, z);
    }
    RQ.on = 1;
    return plazaY(PZ, x, z);
  }
  if (roadAt(x, z, yh)) {
    const over = Math.abs(RQ.lat) - RQ.hw;
    let y = RQ.y;
    if (over > 0) {
      const r = ROADS[RQ.ri];
      if (r.sw && swOn(r, RQ.lat > 0 ? 1 : 0, RQ.ds) && !(RQS.soft && otherAsphalt(x, z, r, y, 0.2))) {
        /* the sidewalk ramps down over the last 1.2 m before a square (batch 101): no step where it stops at the square's edge */
        let fz = 1;
        if (PLAZAS.length) {
          const Q = plazaAt(x, z, 1.2);
          if (Q) fz = Math.max(0, Math.min(1, (Math.hypot(x - Q.x, z - Q.z) - Q.r) / 1.2));
        }
        if (RQS.soft) fz = Math.min(fz, swEnd(r, RQ.lat > 0 ? 1 : 0, RQ.ds) / 1.2);
        y += CURB_H * Math.min(1, over / (RQS.soft ? 1 : 0.04)) * fz;
        RQ.cb = fz > 0.5 ? 1 : 0;
      } else if (!(r.sw && PLAZAS.length && plazaAt(x, z, 2.5))) y -= (Math.min(over, RSH) / RSH) * 0.12;
      /* (batch 101: between where a sidewalk stops and the round edge of a square the ground stays flush with the street, no dip) */
    }
    if (RQ.mm > 0.001) {
      const dm = MEDW - Math.abs(RQ.lat);
      if (dm > 0) {
        y += CURB_H * RQ.mm * Math.min(1, dm / (RQS.soft ? 1.25 : 0.05));
        if (RQ.mm > 0.5) RQ.cb = 1;
      }
    } /* the raised median: a gentle 1.25 m ramp for the wheels (RQS.soft; a curb's is 1 m, the median gets more because the car crosses two of them in a row), a rumble like a curb */
    y += rampAt(x, z); /* the ramps in town (58_city.js) */
    if (over > 0 && REPAIRS.length) {
      const sy = slipAt(x, z);
      if (sy != null && Math.abs(sy - y) < 0.6) y = Math.max(y, sy);
    } /* (batch 112) where a slip road leaves the road the shoulder does not dip */
    if (y > ty - 2.2) {
      RQ.on = 1;
      return y;
    }
  }
  if (REPAIRS.length) {
    const sy = slipAt(x, z);
    if (sy != null && sy > ty - 1 && (yh == null || sy < yh + 4.5)) {
      RQ.on = 1;
      return sy;
    }
  }
  return ty + rampAt(x, z);
}
