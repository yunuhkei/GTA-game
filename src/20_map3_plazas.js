'use strict';
/* ===== PLAZAS (batch 101): every crossing in a town or city is a big open paved square you can drift across =====
   A square sits wherever two town streets cross or one ends on another (and where a road comes into town onto a street). Its radius is the widest street there plus 14 m
   (about 44-52 m across). Inside it there is no curb, no sidewalk, no building, lamp, tree or pole: just asphalt. Its surface follows the streets that meet in it (each street's
   own surface where you are on it, blended between them elsewhere), kept in a 2 m height grid. The ground is carved under it like under a road (21_terrain.js), it is drawn with
   the road shader as plain asphalt (buildPlazaMeshes), the car stands on it (groundAt), the sidewalks, medians and rails stop at it (otherAsphalt), lots and props keep off it
   (nearRoadXZ), turns through it are wide arcs (lgTurn) and the racers use all of it (69_racers1_drive.js). */
const PLAZAS = [],
  PLZG = new Map(),
  PLZ_CELL = 64,
  PLZ_ADD = 14,
  PLZ_G = 2;
let PLZ_HILL = 0; /* how many crossings were left without a square because of the hill */
const plzKey = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
/* the square at (x,z) (within m metres of its edge), at a surface within tol of height y if y is given; null if none */
function plazaAt(x, z, m, y, tol) {
  if (!PLAZAS.length) return null;
  m = m || 0;
  const L = m > 20 ? PLAZAS : PLZG.get(plzKey(Math.floor(x / PLZ_CELL), Math.floor(z / PLZ_CELL))); /* the grid holds each square in the cells within 24 m of its edge */
  if (!L) return null;
  for (const P of L) {
    const dx = x - P.x,
      dz = z - P.z,
      rr = P.r + m;
    if (dx * dx + dz * dz > rr * rr) continue;
    if (y != null && Math.abs(plazaY(P, x, z) - y) > (tol || 3)) continue;
    return P;
  }
  return null;
}
/* the square's surface height at (x,z) (bilinear in its 2 m grid, clamped to the grid) */
function plazaY(P, x, z) {
  const n = P.gn,
    u = Math.max(0, Math.min(n - 1.001, (x - P.gx) / PLZ_G)),
    v = Math.max(0, Math.min(n - 1.001, (z - P.gz) / PLZ_G)),
    i = u | 0,
    j = v | 0,
    fu = u - i,
    fv = v - j,
    H = P.H,
    a = H[j * n + i],
    b = H[j * n + i + 1],
    c = H[(j + 1) * n + i],
    d = H[(j + 1) * n + i + 1];
  return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
}
/* a road's surface near (x,z): sets _PRY = [height, distance beyond its asphalt edge], searching samples k0-w..k0+w (no array made per call: it runs ~2 million times at boot) */
const _PRY = [0, 0];
function _plzRoadY(r, x, z, k0, w) {
  let best = 1e18,
    bi = -1,
    bt = 0;
  const c = r.closed ? r.n : r.n - 1,
    X = r.X,
    Z = r.Z;
  for (let q = -w; q <= w; q++) {
    let i = k0 + q;
    if (r.closed) i = ((i % r.n) + r.n) % r.n;
    else if (i < 0 || i >= c) continue;
    const j = i + 1 < r.n ? i + 1 : 0,
      ax = X[i],
      az = Z[i],
      ex = X[j] - ax,
      ez = Z[j] - az,
      l2 = ex * ex + ez * ez || 1;
    let t = ((x - ax) * ex + (z - az) * ez) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - ax - ex * t,
      dz = z - az - ez * t,
      d2 = dx * dx + dz * dz;
    if (d2 < best) {
      best = d2;
      bi = i;
      bt = t;
    }
  }
  if (bi < 0) {
    _PRY[0] = 0;
    _PRY[1] = 1e9;
    return _PRY;
  }
  const i = bi,
    j = i + 1 < r.n ? i + 1 : 0,
    t = bt,
    ex = X[j] - X[i],
    ez = Z[j] - Z[i],
    l = Math.sqrt(ex * ex + ez * ez) || 1,
    px = X[i] + ex * t,
    pz = Z[i] + ez * t,
    lat = (x - px) * (-ez / l) + (z - pz) * (ex / l),
    hw = r.hw * (r.wk[i] + (r.wk[j] - r.wk[i]) * t),
    cf = r.cf[i] + (r.cf[j] - r.cf[i]) * t;
  _PRY[0] = r.Y[i] + (r.Y[j] - r.Y[i]) * t + Math.max(-hw, Math.min(hw, lat)) * cf;
  _PRY[1] = Math.max(0, Math.sqrt(best) - hw);
  return _PRY;
}
function findPlazas() {
  PLAZAS.length = 0;
  PLZG.clear();
  const town = r => r.city && r.style != 2 && r.style != 5 && !r.br.some(b => b) && !r.def.bend; /* (batch 115) a racing bend gets no square */
  const cand = [];
  /* (1) two town streets crossing at one level */
  const sc = 64,
    SG = new Map();
  ROADS.forEach((r, ri) => {
    if (!town(r)) return;
    const c = r.closed ? r.n : r.n - 1;
    for (let i = 0; i < c; i++) {
      const j = (i + 1) % r.n;
      for (let a = Math.floor(Math.min(r.X[i], r.X[j]) / sc); a <= Math.floor(Math.max(r.X[i], r.X[j]) / sc); a++)
        for (let b = Math.floor(Math.min(r.Z[i], r.Z[j]) / sc); b <= Math.floor(Math.max(r.Z[i], r.Z[j]) / sc); b++) {
          const k = a * 100000 + b;
          let L = SG.get(k);
          if (!L) SG.set(k, (L = []));
          L.push(ri, i);
        }
    }
  });
  for (const L of SG.values())
    for (let p = 0; p < L.length; p += 2)
      for (let q = p + 2; q < L.length; q += 2) {
        if (L[p] === L[q]) continue;
        const A = ROADS[L[p]],
          B = ROADS[L[q]],
          ia = L[p + 1],
          ib = L[q + 1],
          ja = (ia + 1) % A.n,
          jb = (ib + 1) % B.n,
          h = segX(A.X[ia], A.Z[ia], A.X[ja], A.Z[ja], B.X[ib], B.Z[ib], B.X[jb], B.Z[jb]);
        if (!h) continue;
        if (Math.abs(A.Y[ia] - B.Y[ib]) > 2) continue;
        cand.push(h[0], h[1], Math.max(A.hw, B.hw));
      }
  /* (2) a street ending on a street, or a road coming into town onto one */
  for (const J of JUNC) {
    if (!J.par || !J.par.city || !town(J.par) || J.r.br.some(b => b) || J.r.style == 2 || J.r.style == 5 || J.r.def.bend) continue;
    cand.push(J.x, J.z, Math.max(J.par.hw, J.r.city ? J.r.hw : J.par.hw));
  }
  /* merge the ones on the same spot */
  const used = new Uint8Array(cand.length / 3);
  for (let a = 0; a < cand.length; a += 3) {
    if (used[a / 3]) continue;
    let sx = 0,
      sz = 0,
      n = 0,
      hw = 0;
    for (let b = a; b < cand.length; b += 3) {
      if (used[b / 3] || Math.hypot(cand[b] - cand[a], cand[b + 1] - cand[a + 1]) > 26) continue;
      used[b / 3] = 1;
      sx += cand[b];
      sz += cand[b + 1];
      hw = Math.max(hw, cand[b + 2]);
      n++;
    }
    const x = sx / n,
      z = sz / n;
    if (PLAZAS.some(P => Math.hypot(P.x - x, P.z - z) < 30)) continue;
    let r = Math.min(26, hw + PLZ_ADD);
    /* a garage beside it: the square stops short of the building (14 m round the garage's middle) */
    for (const g of SAFEHOUSES) r = Math.min(r, Math.max(hw + 3, Math.hypot(g.x - x, g.z - z) - 15));
    PLAZAS.push({x, z, r, id: PLAZAS.length});
  }
  /* each square: the roads in it, its height grid, its centre height (a road's bounding box is checked first: the full search of every road for every square was most of the time this took) */
  const BB = ROADS.map(r => {
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < r.n; i++) {
      if (r.X[i] < x0) x0 = r.X[i];
      if (r.X[i] > x1) x1 = r.X[i];
      if (r.Z[i] < z0) z0 = r.Z[i];
      if (r.Z[i] > z1) z1 = r.Z[i];
    }
    return [x0 - r.hw * 2, x1 + r.hw * 2, z0 - r.hw * 2, z1 + r.hw * 2];
  });
  for (const P of PLAZAS) {
    const parts = [];
    for (let ri = 0; ri < ROADS.length; ri++) {
      const r = ROADS[ri],
        b = BB[ri],
        m = P.r + 6;
      if (r.style == 5 || P.x < b[0] - m || P.x > b[1] + m || P.z < b[2] - m || P.z > b[3] + m) continue;
      const k = roadNear(r, P.x, P.z),
        d = Math.hypot(r.X[k] - P.x, r.Z[k] - P.z);
      if (d > P.r + r.hw + 4) continue;
      parts.push([r, k, Math.ceil((P.r + r.hw + 10) / (r.ds || 4))]);
    }
    let y0 = 0,
      yn = 0;
    for (const [r, k] of parts)
      if (r.city) {
        y0 += r.Y[k];
        yn++;
      }
    y0 = yn ? y0 / yn : terrainH(P.x, P.z);
    /* a road far above or below (a bridge, an overpass) is not part of it */
    const near = parts.filter(([r, k]) => Math.abs(r.Y[k] - y0) < 3);
    P.roads = near.map(p => p[0]);
    const n = (P.gn = Math.ceil((P.r * 2 + 6) / PLZ_G) + 1);
    P.gx = P.x - (n - 1) * PLZ_G * 0.5;
    P.gz = P.z - (n - 1) * PLZ_G * 0.5;
    P.H = new Float32Array(n * n);
    /* the spread of the roads' surfaces where they overlap at each grid point (for the hill check below) */
    const SP = new Float32Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = P.gx + i * PLZ_G,
          z = P.gz + j * PLZ_G;
        let sw = 0,
          sy = 0,
          lo = 1e9,
          hi = -1e9;
        for (const [r, k, w] of near) {
          const R2 = _plzRoadY(r, x, z, k, w),
            yy = R2[0],
            e = R2[1],
            wt = 1 / (e * e + 0.05);
          sw += wt;
          sy += yy * wt;
          if (e <= 0) {
            if (yy < lo) lo = yy;
            if (yy > hi) hi = yy;
          }
        }
        P.H[j * n + i] = sw ? sy / sw : y0;
        SP[j * n + i] = hi - lo;
      }
    P.y = plazaY(P, P.x, P.z);
    /* (batch 101) a crossing on a steep hill is left an ordinary crossing: there the street across the slope is a flat shelf and the one up it is steep, and a square
       blended between them would be tilted badly (more than 18 % between two grid points, or two streets' surfaces 0.35 m apart where they overlap) */
    P.bad = false;
    for (let j = 0; j < n && !P.bad; j++)
      for (let i = 0; i < n; i++) {
        const x = P.gx + i * PLZ_G,
          z = P.gz + j * PLZ_G;
        if (Math.hypot(x - P.x, z - P.z) > P.r + 2) continue;
        const h = P.H[j * n + i];
        if ((i + 1 < n && Math.abs(P.H[j * n + i + 1] - h) > 0.36) || (j + 1 < n && Math.abs(P.H[(j + 1) * n + i] - h) > 0.36)) {
          P.bad = true;
          break;
        }
        if (SP[j * n + i] > 0.35) {
          P.bad = true;
          break;
        }
      }
    if (P.bad) continue;
    const c0x = Math.floor((P.x - P.r - 24) / PLZ_CELL),
      c1x = Math.floor((P.x + P.r + 24) / PLZ_CELL),
      c0z = Math.floor((P.z - P.r - 24) / PLZ_CELL),
      c1z = Math.floor((P.z + P.r + 24) / PLZ_CELL);
    for (let a = c0x; a <= c1x; a++)
      for (let b = c0z; b <= c1z; b++) {
        const k = plzKey(a, b);
        let L = PLZG.get(k);
        if (!L) PLZG.set(k, (L = []));
        L.push(P);
      }
  }
  /* drop the ones left out (they are in no grid cell) and number the rest again */
  const keep = PLAZAS.filter(P => !P.bad);
  PLZ_HILL = PLAZAS.length - keep.length;
  PLAZAS.length = 0;
  keep.forEach((P, k) => {
    P.id = k;
    PLAZAS.push(P);
  });
  return PLAZAS;
}
/* the squares' meshes for the road shader: a disc of plain asphalt (no markings) a few cm under the streets' own asphalt, with a skirt that tucks under the ground at its edge */
function buildPlazaMeshes() {
  const out = [],
    RG = 5,
    SEG = 32; /* 352 triangles a square (7 x 40 was 600 and put Low and Medium over their triangle budgets downtown); its surface is off the true one by 2 mm on average */
  for (const P of PLAZAS) {
    const nv = 1 + RG * SEG + SEG,
      V = new Float32Array(nv * 7),
      I = [];
    let k = 0;
    const put = (x, z, dy, a) => {
      const o = k * 7;
      V[o] = x;
      V[o + 1] = plazaY(P, x, z) + dy;
      V[o + 2] = z;
      V[o + 3] = a;
      V[o + 4] = 11.5;
      V[o + 5] = 200;
      V[o + 6] = 3.1;
      return k++;
    };
    put(P.x, P.z, -0.07, 0);
    for (let g = 1; g <= RG; g++) {
      const rr = (P.r * g) / RG;
      for (let s = 0; s < SEG; s++) {
        const a = (s / SEG) * TAU;
        put(P.x + Math.cos(a) * rr, P.z + Math.sin(a) * rr, -0.07, 0);
      }
    }
    for (let s = 0; s < SEG; s++) {
      const a = (s / SEG) * TAU;
      put(P.x + Math.cos(a) * (P.r + 0.6), P.z + Math.sin(a) * (P.r + 0.6), -0.6, 0);
    }
    for (let s = 0; s < SEG; s++) I.push(0, 1 + ((s + 1) % SEG), 1 + s);
    for (let g = 1; g <= RG; g++) {
      const b0 = 1 + (g - 1) * SEG,
        b1 = 1 + g * SEG;
      for (let s = 0; s < SEG; s++) {
        const s1 = (s + 1) % SEG;
        I.push(b0 + s, b0 + s1, b1 + s, b0 + s1, b1 + s1, b1 + s);
      }
    }
    out.push({V, I, P});
  }
  /* the squares of a 320 m cell are merged into one piece (one draw, not one per square); each piece's far index list repeats the full one */
  const G = new Map();
  for (const q of out) {
    const k = Math.floor(q.P.x / 320) * 1000 + Math.floor(q.P.z / 320);
    let L = G.get(k);
    if (!L) G.set(k, (L = []));
    L.push(q);
  }
  const res = [];
  for (const L of G.values()) {
    let nv = 0;
    for (const q of L) nv += q.V.length / 7;
    const V = new Float32Array(nv * 7),
      I = [];
    let o = 0,
      x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    for (const q of L) {
      V.set(q.V, o * 7);
      for (const i of q.I) I.push(i + o);
      o += q.V.length / 7;
      x0 = Math.min(x0, q.P.x - q.P.r);
      x1 = Math.max(x1, q.P.x + q.P.r);
      z0 = Math.min(z0, q.P.z - q.P.r);
      z1 = Math.max(z1, q.P.z + q.P.r);
      y0 = Math.min(y0, q.P.y);
      y1 = Math.max(y1, q.P.y);
    }
    const n1 = I.length;
    for (let q = 0; q < n1; q++) I.push(I[q]);
    res.push({V, I: new Uint16Array(I), n1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, cz: (z0 + z1) / 2, rad: Math.hypot(x1 - x0, z1 - z0, y1 - y0) / 2 + 4});
  }
  return res;
}
