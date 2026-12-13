'use strict';
/* ===== static geometry builders: road ribbons, barriers, bridges, lamps, buildings, trees. Pure data (no GL). ===== */
/* prop mesh: 28-byte vertices = pos f32x3 | normal i8x3 + window flag i8 | colour u8x4 | uv f32x2 */
class MB {
  constructor() {
    this.cap = 512;
    this.f = new Float32Array(this.cap * 7);
    this.u = new Uint8Array(this.f.buffer);
    this.s = new Int8Array(this.f.buffer);
    this.n = 0;
    this.ix = new Uint16Array(this.cap * 4);
    this.ni = 0;
    this.x0 = 1e9;
    this.x1 = -1e9;
    this.y0 = 1e9;
    this.y1 = -1e9;
    this.z0 = 1e9;
    this.z1 = -1e9;
  }
  grow() {
    const c = this.cap * 2,
      f = new Float32Array(c * 7);
    f.set(this.f);
    this.f = f;
    this.u = new Uint8Array(f.buffer);
    this.s = new Int8Array(f.buffer);
    this.cap = c;
    const ix = new Uint16Array(c * 4);
    ix.set(this.ix);
    this.ix = ix;
  }
  v(x, y, z, nx, ny, nz, r, g, b, u, v, w, al) {
    if (this.n >= this.cap) this.grow();
    if (PROP_TAG) {
      u = PROP_TAG;
      v = 0;
    }
    const o = this.n * 7,
      B = this.n * 28;
    this.f[o] = x;
    this.f[o + 1] = y;
    this.f[o + 2] = z;
    this.s[B + 12] = Math.round(nx * 127);
    this.s[B + 13] = Math.round(ny * 127);
    this.s[B + 14] = Math.round(nz * 127);
    this.s[B + 15] = w === 2 ? -127 : w === 3 ? 64 : w === 4 ? 120 : w === 5 ? 113 : w === 6 ? 106 : w ? 127 : 0;
    this.u[B + 16] = r;
    this.u[B + 17] = g;
    this.u[B + 18] = b;
    this.u[B + 19] = al == null ? 255 : al;
    this.f[o + 5] = u;
    this.f[o + 6] = v;
    if (x < this.x0) this.x0 = x;
    if (x > this.x1) this.x1 = x;
    if (y < this.y0) this.y0 = y;
    if (y > this.y1) this.y1 = y;
    if (z < this.z0) this.z0 = z;
    if (z > this.z1) this.z1 = z;
    return this.n++;
  }
  t(a, b, c) {
    if (this.ni + 3 > this.ix.length) {
      const ix = new Uint16Array(this.ix.length * 2);
      ix.set(this.ix);
      this.ix = ix;
    }
    this.ix[this.ni++] = a;
    this.ix[this.ni++] = b;
    this.ix[this.ni++] = c;
  }
  q(a, b, c, d) {
    this.t(a, b, c);
    this.t(a, c, d);
  }
}
/* a set of meshes keyed by 128 m cell + category; splits automatically before the 16-bit index limit */
/* the High-only detail (categories 3 and 4) is not built at load: the calls of the six primitives are recorded as numbers (about 4 MB) and replayed the first time the High tier is used, so Low and Medium phones never hold the ~55 MB of extra buffers */
const DET = {a: new Float32Array(1 << 16), n: 0, pos: 0, now: false, want: false};
function detRec(op, args) {
  const d = DET,
    k = args.length + 2;
  if (d.n + k > d.a.length) {
    const a = new Float32Array(d.a.length * 2);
    a.set(d.a);
    d.a = a;
  }
  d.a[d.n++] = op;
  d.a[d.n++] = args.length;
  for (let i = 0; i < args.length; i++) {
    const v = args[i];
    d.a[d.n++] = v === undefined ? NaN : +v;
  }
  return true;
}
/* replay the recorded calls for at most ms milliseconds; when all are done, upload the meshes (once) and report true. Fixed tiers (tests, ?tier=) do it in one go, Auto spreads it over a few frames (about 90 at 6 ms) */
function detStep(ms) {
  const d = DET,
    fns = [pstar, pcrown, pbar, ptrunk, pbox, pboxR],
    t0 = performance.now();
  let c = 0;
  d.now = true;
  while (d.pos < d.n) {
    const op = d.a[d.pos++],
      k = d.a[d.pos++],
      args = new Array(k);
    for (let j = 0; j < k; j++) {
      const v = d.a[d.pos++];
      args[j] = v !== v ? undefined : v;
    }
    fns[op].apply(null, args);
    if ((++c & 31) == 0 && performance.now() - t0 > ms) break;
  }
  d.now = false;
  if (d.pos < d.n) return false;
  for (const p of finishProps())
    R.props.push({
      cat: p.cat,
      vb: mkBuf(G.gl.ARRAY_BUFFER, p.V),
      ib: mkBuf(G.gl.ELEMENT_ARRAY_BUFFER, p.I),
      n: p.I.length,
      cx: p.cx,
      cy: p.cy,
      cz: p.cz,
      rad: p.rad
    });
  PSET.clear();
  d.a = new Float32Array(16);
  d.n = d.pos = 0;
  BOOT.detMs = Math.round(performance.now() - BOOT.detT0);
  return true;
}
/* called when the High tier is used: build the detail now (fixed tiers) or over the next frames (Auto) */
function buildDetailProps() {
  if (BOOT.detMs != null || !R.props || !R.props.length || DET.want) return;
  DET.want = true;
  BOOT.detT0 = performance.now();
  if (GFX.fixed) while (!detStep(1e9));
}
const PCELL = 128,
  PCATS = 6; /* 0 street furniture, 1 buildings, 2 trees, 3 detail (piers, bands, crowns, extra leaf cards; High only, no triangle cap), 4 fine detail (window fins, doors, fire escapes: High only, near), 5 near-road trees (High only, 520 m) */
const PSET = new Map();
/* buildings are merged per 256 m cell (a quarter of the draw calls of 128 m cells: draw calls, not triangles, are what the new cities cost), furniture and trees per 128 m */
const PCELLS = [PCELL, PCELL * 2, PCELL, PCELL, PCELL, PCELL];
/* REMOVED BUILDINGS (batch 101): a building whose footprint reaches into a square at a town crossing is left out, and so is every piece of geometry built at that spot
   afterwards (its roof cap, awnings, signs): pmb hands those a scratch mesh that is thrown away */
const DEADZ = {L: [], G: new Map(), mb: null};
function deadAdd(cx, cz, hx, hz, cs, sn) {
  const k = DEADZ.L.length;
  DEADZ.L.push([cx, cz, hx, hz, cs, sn]);
  const r = Math.hypot(hx, hz);
  for (let a = Math.floor((cx - r) / 64); a <= Math.floor((cx + r) / 64); a++)
    for (let b = Math.floor((cz - r) / 64); b <= Math.floor((cz + r) / 64); b++) {
      const key = (a + 512) * 4096 + b + 512;
      let L = DEADZ.G.get(key);
      if (!L) DEADZ.G.set(key, (L = []));
      L.push(k);
    }
}
function inDead(x, z) {
  const L = DEADZ.G.get((Math.floor(x / 64) + 512) * 4096 + Math.floor(z / 64) + 512);
  if (!L) return false;
  for (const k of L) {
    const [cx, cz, hx, hz, cs, sn] = DEADZ.L[k],
      dx = x - cx,
      dz = z - cz;
    if (Math.abs(dx * cs + dz * sn) <= hx && Math.abs(-dx * sn + dz * cs) <= hz) return true;
  }
  return false;
}
function pmb(x, z, cat, need) {
  if (DEADZ.L.length && inDead(x, z)) {
    if (!DEADZ.mb) DEADZ.mb = new MB();
    DEADZ.mb.n = 0;
    DEADZ.mb.ni = 0;
    return DEADZ.mb;
  }
  const pc = PCELLS[cat],
    k = (Math.floor((x + W.half) / pc) * 128 + Math.floor((z + W.half) / pc)) * 8 + cat;
  let L = PSET.get(k);
  if (!L) {
    L = [new MB()];
    PSET.set(k, L);
  }
  let m = L[L.length - 1];
  if (m.n + need > 60000) {
    m = new MB();
    L.push(m);
  }
  return m;
}
/* box with flat-shaded faces, ambient-occlusion gradient on the walls, optional window tiling */
function pbox(cat, cx, y0, cz, hx, y1, hz, r, g, b, win, ao) {
  if (cat >= 3 && !DET.now && detRec(4, arguments)) return;
  const m = pmb(cx, cz, cat, 24),
    h = y1 - y0,
    a0 = ao == null ? 0.62 : ao;
  const sc = k => Math.round(k);
  const wall = (ax, az, bx, bz, nx, nz, len) => {
    const u1 = len / 3.2,
      v1 = h / 3.4;
    const i0 = m.v(ax, y0, az, nx, 0, nz, r * a0, g * a0, b * a0, 0, v1, win),
      i1 = m.v(bx, y0, bz, nx, 0, nz, r * a0, g * a0, b * a0, u1, v1, win),
      i2 = m.v(bx, y1, bz, nx, 0, nz, r, g, b, u1, 0, win),
      i3 = m.v(ax, y1, az, nx, 0, nz, r, g, b, 0, 0, win);
    m.q(i0, i1, i2, i3);
  };
  wall(cx - hx, cz + hz, cx + hx, cz + hz, 0, 1, hx * 2);
  wall(cx + hx, cz + hz, cx + hx, cz - hz, 1, 0, hz * 2);
  wall(cx + hx, cz - hz, cx - hx, cz - hz, 0, -1, hx * 2);
  wall(cx - hx, cz - hz, cx - hx, cz + hz, -1, 0, hz * 2);
  const rf = 0.82,
    i0 = m.v(cx - hx, y1, cz - hz, 0, 1, 0, r * rf, g * rf, b * rf, 0.03, 0.03, 0),
    i1 = m.v(cx + hx, y1, cz - hz, 0, 1, 0, r * rf, g * rf, b * rf, 0.03, 0.03, 0),
    i2 = m.v(cx + hx, y1, cz + hz, 0, 1, 0, r * rf, g * rf, b * rf, 0.03, 0.03, 0),
    i3 = m.v(cx - hx, y1, cz + hz, 0, 1, 0, r * rf, g * rf, b * rf, 0.03, 0.03, 0);
  m.q(i0, i3, i2, i1);
}
/* gable roof prism over a box footprint (houses, barns): the rotated one with no turn (both slopes facing out, gable ends closed: batch 101) */
function proof(cat, cx, y, cz, hx, hz, rh, r, g, b, alongX) {
  proofR(cat, cx, cz, hx, hz, 1, 0, y, rh, r, g, b, alongX);
}
/* cone (smooth-shaded) */
function pcone(cat, cx, y0, cz, rad, h, r, g, b, seg, rot) {
  const m = pmb(cx, cz, cat, seg * 2 + 2);
  const ring = [],
    ap = [];
  for (let i = 0; i < seg; i++) {
    const a = rot + (i / seg) * TAU,
      c = Math.cos(a),
      s = Math.sin(a),
      sl = rad / h,
      nl = 1 / Math.hypot(1, sl);
    ring.push(m.v(cx + c * rad, y0, cz + s * rad, c * nl, sl * nl, s * nl, r * 0.7, g * 0.7, b * 0.7, 0.03, 0.03, 0));
    ap.push(m.v(cx, y0 + h, cz, c * nl, sl * nl, s * nl, r, g, b, 0.03, 0.03, 0));
  }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    m.t(ring[i], ap[i], ring[j]);
  }
}
function ptrunk(cat, cx, y0, cz, rad, h, r, g, b) {
  if (cat >= 3 && !DET.now && detRec(3, arguments)) return;
  const m = pmb(cx, cz, cat, 8),
    a = [];
  for (let i = 0; i < 4; i++) {
    const an = i * 1.5708 + 0.78,
      c = Math.cos(an),
      s = Math.sin(an);
    a.push(
      m.v(cx + c * rad, y0, cz + s * rad, c, 0, s, r * 0.6, g * 0.6, b * 0.6, 0.03, 0.03, 0),
      m.v(cx + c * rad, y0 + h, cz + s * rad, c, 0, s, r, g, b, 0.03, 0.03, 0)
    );
  }
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.t(a[i * 2], a[j * 2], a[j * 2 + 1]);
    m.t(a[i * 2], a[j * 2 + 1], a[i * 2 + 1]);
  }
}
function pblob(cat, cx, y0, cz, rx, ry, r, g, b, rot) {
  const m = pmb(cx, cz, cat, 26),
    seg = 7,
    rows = [
      [-0.25, 0.78],
      [0.35, 1],
      [0.95, 0.55]
    ];
  const rings = [];
  rows.forEach(rw => {
    const rr = [];
    for (let i = 0; i < seg; i++) {
      const a = rot + (i / seg) * TAU + rw[0],
        c = Math.cos(a),
        s = Math.sin(a),
        nl = 1 / Math.hypot(c, rw[0] * 0.7 + 0.3, s);
      rr.push(
        m.v(
          cx + c * rx * rw[1],
          y0 + ry * (0.5 + rw[0] * 0.55),
          cz + s * rx * rw[1],
          c * nl,
          (0.3 + rw[0] * 0.7) * nl,
          s * nl,
          r * (0.75 + rw[0] * 0.3),
          g * (0.75 + rw[0] * 0.3),
          b * (0.75 + rw[0] * 0.3),
          0.03,
          0.03,
          0
        )
      );
    }
    rings.push(rr);
  });
  const top = m.v(cx, y0 + ry * 1.2, cz, 0, 1, 0, r, g, b, 0.03, 0.03, 0);
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      m.q(rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]);
    }
  for (let i = 0; i < seg; i++) m.t(rings[2][i], rings[2][(i + 1) % seg], top);
}
/* ---- foliage: leaf cards and needle cones that sample the leaf atlas (makeFoliageTex in 30_render.js; tile 0 broadleaf cluster, 1 fir needles, 2 bush, 3 grass tuft) ---- */
const FTILE = (t, lu, lv) => [((t & 1) + 0.04 + lu * 0.92) * 0.5, ((t >> 1) + 0.04 + lv * 0.92) * 0.5];
/* a card (a quad, drawn from both sides) in a crown: its normal is the direction away from the crown's middle, so a crown shades like a ball and not like a pile of flat cards. ctr/rad: the crown; sway: how much it moves in the wind */
function pcard(cat, x, y, z, yaw, tilt, w, h, tile, r, g, b, ctr, rad, sway) {
  const m = pmb(x, z, cat, 4),
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    ct = Math.cos(tilt),
    st = Math.sin(tilt),
    ids = [];
  for (const [sx, sv] of [
    [-1, 0],
    [1, 0],
    [1, 1],
    [-1, 1]
  ]) {
    const lx = (sx * w) / 2,
      ly = (sv - 0.5) * h;
    const px = lx * cy,
      pz = lx * sy,
      py = ly * ct,
      qx = -st * ly * sy * 0 + 0;
    /* tilt about the card's own horizontal axis: moves the top towards or away from the middle */ const dxz = -ly * st;
    const wx = x + px + dxz * sy,
      wy = y + py,
      wz = z + pz - dxz * cy;
    let nx = wx - ctr[0],
      ny = (wy - ctr[1]) * 0.8 + rad * 0.25,
      nz = wz - ctr[2];
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    const k = 0.5 + 0.5 * Math.max(0, Math.min(1, ((wy - ctr[1]) / rad + 0.8) / 1.6)),
      uv = FTILE(tile, sx < 0 ? 0 : 1, sv);
    ids.push(m.v(wx, wy, wz, nx, ny, nz, Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k), uv[0], uv[1], 3, sway));
    void qx;
  }
  m.q(ids[0], ids[1], ids[2], ids[3]);
  m.q(ids[0], ids[3], ids[2], ids[1]);
}
/* a crown of n cards in an ellipsoid (rx, ry, rz) centred at (cx, cy, cz); cw the card width; positions come from a small hash generator of the place, so the stream of the world generator is untouched */
function pcrown(cat, cx, cy, cz, rx, ry, rz, n, cw, seed, r, g, b, tile, sway) {
  if (cat >= 3 && !DET.now && detRec(1, arguments)) return;
  const rg = mulberry(((seed * 977) | 0) ^ 0x5bd1e995),
    ctr = [cx, cy, cz],
    rad = Math.max(rx, ry, rz);
  for (let i = 0; i < n; i++) {
    const u = rg(),
      v = rg() * 2 - 1,
      a = rg() * TAU,
      rr = Math.pow(rg(), 0.45) * (0.55 + 0.45 * u) + 0.25,
      sq = Math.sqrt(Math.max(0, 1 - v * v));
    const px = cx + Math.cos(a) * sq * rx * rr,
      py = cy + v * ry * rr * 0.95,
      pz = cz + Math.sin(a) * sq * rz * rr,
      j = 0.88 + rg() * 0.28,
      sz = cw * (0.8 + rg() * 0.5);
    pcard(
      cat,
      px,
      py,
      pz,
      rg() * Math.PI,
      (rg() - 0.5) * 1.1,
      sz,
      sz * (0.85 + rg() * 0.3),
      tile,
      r * j,
      g * j * (0.94 + rg() * 0.12),
      b * j,
      ctr,
      rad,
      sway == null ? 200 : sway
    );
  }
}
/* a fir tier: a star-shaped cone (points alternate long and short, so the edge is ragged like drooping branches) with the needle texture; apex vertices per facet so the pattern stays whole */
function pstar(cat, cx, y0, cz, rad, h, r, g, b, n, rot) {
  if (cat >= 3 && !DET.now && detRec(0, arguments)) return;
  const m = pmb(cx, cz, cat, n * 2 + 2),
    ring = [],
    ap = [];
  for (let i = 0; i <= n; i++) {
    const a = rot + ((i % n) / n) * TAU,
      c = Math.cos(a),
      s = Math.sin(a),
      rr = ((i % n) % 2 ? 0.72 : 1) * rad,
      sl = rr / h,
      nl = 1 / Math.hypot(1, sl),
      uv = FTILE(1, i / n, 0);
    ring.push(m.v(cx + c * rr, y0, cz + s * rr, c * nl, sl * nl, s * nl, r * 0.6, g * 0.6, b * 0.6, uv[0], uv[1], 3, 60));
  }
  for (let i = 0; i < n; i++) {
    const a = rot + ((i + 0.5) / n) * TAU,
      c = Math.cos(a),
      s = Math.sin(a),
      sl = rad / h,
      nl = 1 / Math.hypot(1, sl),
      uv = FTILE(1, (i + 0.5) / n, 1);
    ap.push(m.v(cx, y0 + h, cz, c * nl, sl * nl, s * nl, r, g, b, uv[0], uv[1], 3, 0));
  }
  for (let i = 0; i < n; i++) {
    m.t(ring[i], ap[i], ring[i + 1]);
    m.t(ring[i], ring[i + 1], ap[i]);
  }
}
/* the greens of the broadleaf trees: a few desaturated shades and the odd autumn one, so no two stands look the same */
const TGREEN = [
    [52, 100, 46],
    [62, 112, 50],
    [44, 88, 52],
    [78, 116, 48],
    [66, 98, 42],
    [40, 82, 58],
    [86, 112, 56],
    [96, 126, 52],
    [36, 78, 62],
    [58, 106, 38]
  ],
  TFALL = [
    [176, 128, 44],
    [190, 100, 46],
    [156, 90, 52]
  ];
let TC = 2; /* the category ptree builds its base meshes in: 2, or 5 for the High-only near-road trees */
function ptree(x, z, rng, y, hero) {
  if (inGarageLot(x, z)) return;
  const t = rng(),
    sc = 0.8 + rng() * 0.7,
    rot = rng() * 6,
    hh = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453,
    cl = hh - Math.floor(hh),
    h2 = Math.sin(x * 39.346 + z * 11.135) * 24634.6345,
    pk = h2 - Math.floor(h2),
    seed = (x * 13.7 + z * 7.1) | 0;
  if (y > 110 || t < 0.55) {
    if (hero) {
      const h = 11 * sc,
        g = [26 + cl * 16, 66 + cl * 24, 38 + cl * 14];
      ptrunk(TC, x, y - 0.2, z, 0.3, 2.8 * sc, 70, 52, 36); /* a fir: three ragged tiers */
      pstar(TC, x, y + 1.5 * sc, z, 3 * sc, h * 0.5, g[0] * 0.9, g[1] * 0.9, g[2] * 0.9, 12, rot);
      pstar(TC, x, y + h * 0.32, z, 2.35 * sc, h * 0.46, g[0], g[1], g[2], 12, rot + 0.3);
      pstar(TC, x, y + h * 0.56, z, 1.6 * sc, h * 0.46, g[0] * 1.12, g[1] * 1.12, g[2] * 1.1, 10, rot + 0.6);
      /* (High only) two more tiers between the three, a fuller skirt, a leader at the top */
      pstar(3, x, y + h * 0.2, z, 2.7 * sc, h * 0.34, g[0] * 0.95, g[1] * 0.95, g[2] * 0.95, 12, rot + 0.8);
      pstar(3, x, y + h * 0.45, z, 2 * sc, h * 0.34, g[0] * 1.05, g[1] * 1.05, g[2] * 1.05, 10, rot + 1.1);
      pstar(3, x, y + h * 0.74, z, 1 * sc, h * 0.3, g[0] * 1.18, g[1] * 1.18, g[2] * 1.12, 8, rot + 0.2);
      pstar(3, x, y + 1.2 * sc, z, 3.3 * sc, h * 0.3, g[0] * 0.8, g[1] * 0.8, g[2] * 0.8, 14, rot + 0.5);
      pbar(3, x, y + h * 0.9, z, x, y + h * 1.04, z, 0.05, 70, 52, 36);
    } else {
      const h = 9 * sc,
        rd = 2.6 * sc;
      ptrunk(TC, x, y - 0.2, z, 0.28, 2.2 * sc, 70, 52, 36);
      pstar(TC, x, y + 1.4 * sc, z, rd, h * 0.62, 26, 70, 38, 8, rot);
      pstar(TC, x, y + h * 0.45, z, rd * 0.68, h * 0.55, 32, 82, 44, 8, rot + 0.4);
      pstar(3, x, y + h * 0.26, z, rd * 0.9, h * 0.4, 28, 74, 40, 10, rot + 0.9);
      pstar(3, x, y + h * 0.62, z, rd * 0.4, h * 0.4, 38, 92, 50, 6, rot + 0.2);
    }
  } else {
    const q1 = rng(),
      q2 = rng(),
      c = pk < 0.07 ? TFALL[(cl * 3) | 0] : TGREEN[(cl * 10) | 0];
    if (hero && pk > 0.8) {
      ptrunk(TC, x, y - 0.2, z, 0.2, 3 * sc, 72, 60, 46);
      pcrown(TC, x, y + 1.4 * sc + 3.4 * sc, z, 1.5 * sc, 3.9 * sc, 1.5 * sc, 9, 2.2 * sc, seed, c[0] * 0.9, c[1] * 0.95, c[2] * 0.9, 0);
      pcrown(3, x, y + 1.4 * sc + 3.6 * sc, z, 1.7 * sc, 4.2 * sc, 1.7 * sc, 8, 1.6 * sc, seed + 5, c[0] * 0.95, c[1], c[2] * 0.9, 0);
    } /* a poplar: a tall narrow column */ else if (hero && pk > 0.56 && pk < 0.68) {
      ptrunk(TC, x, y - 0.2, z, 0.17, 4.8 * sc, 208, 204, 192);
      pcrown(
        TC,
        x,
        y + 5.6 * sc,
        z,
        2.4 * sc,
        3 * sc,
        2.4 * sc,
        12,
        2.2 * sc,
        seed,
        Math.min(255, c[0] * 1.22 + 16),
        Math.min(255, c[1] * 1.18 + 12),
        c[2] * 1.05,
        0
      );
      {
        const a = rot * 2.3;
        pbar(3, x, y + 3.4 * sc, z, x + Math.cos(a) * 1.3 * sc, y + 5 * sc, z + Math.sin(a) * 1.3 * sc, 0.06, 214, 210, 198);
        pbar(3, x, y + 4 * sc, z, x - Math.cos(a + 0.8) * 1.1 * sc, y + 5.4 * sc, z - Math.sin(a + 0.8) * 1.1 * sc, 0.05, 214, 210, 198);
        pcrown(
          3,
          x,
          y + 5.8 * sc,
          z,
          2.8 * sc,
          3.4 * sc,
          2.8 * sc,
          14,
          1.7 * sc,
          seed + 7,
          Math.min(255, c[0] * 1.25 + 14),
          Math.min(255, c[1] * 1.2 + 10),
          c[2] * 1.05,
          0
        );
      }
    } /* a birch */ else if (hero) {
      ptrunk(TC, x, y - 0.2, z, 0.27, 4.4 * sc, 72, 54, 38);
      const a = rot * 1.7; /* an oak: trunk, two boughs, a crown of leaf cards */
      pbar(TC, x, y + 2.6 * sc, z, x + Math.cos(a) * 1.8 * sc, y + 4.6 * sc, z + Math.sin(a) * 1.8 * sc, 0.16, 66, 50, 36);
      pbar(TC, x, y + 3 * sc, z, x - Math.cos(a) * 1.4 * sc, y + 4.8 * sc, z - Math.sin(a) * 1.4 * sc, 0.14, 66, 50, 36);
      pcrown(TC, x, y + 5.2 * sc, z, 3.6 * sc, 2.9 * sc, 3.6 * sc, 12, 3.1 * sc, seed, c[0], c[1], c[2], 0);
      /* (High only) root flare, two more boughs, finer leaf clumps all round and a lower skirt: a real silhouette close up */
      ptrunk(3, x, y - 0.3, z, 0.42, 1.1 * sc, 66, 50, 36);
      pbar(3, x, y + 3.4 * sc, z, x + Math.cos(a + 2.1) * 1.6 * sc, y + 5 * sc, z + Math.sin(a + 2.1) * 1.6 * sc, 0.13, 66, 50, 36);
      pbar(
        3,
        x + Math.cos(a) * 1.8 * sc,
        y + 4.6 * sc,
        z + Math.sin(a) * 1.8 * sc,
        x + Math.cos(a) * 2.9 * sc,
        y + 5.6 * sc,
        z + Math.sin(a) * 2.9 * sc,
        0.09,
        66,
        50,
        36
      );
      pcrown(3, x, y + 5.5 * sc, z, 4.2 * sc, 3.3 * sc, 4.2 * sc, 20, 2.3 * sc, seed + 17, c[0] * 1.04, c[1] * 1.04, c[2], 0);
      pcrown(3, x, y + 3.9 * sc, z, 3.4 * sc, 1.4 * sc, 3.4 * sc, 9, 2.6 * sc, seed + 29, c[0] * 0.88, c[1] * 0.88, c[2] * 0.9, 0);
    } else {
      ptrunk(TC, x, y - 0.2, z, 0.3, 3 * sc, 72, 54, 38);
      pcrown(TC, x, y + 4.6 * sc, z, 3.3 * sc, 2.7 * sc, 3.3 * sc, 5, 3.7 * sc, seed, 48 + q2 * 26, 86 + q1 * 44, 40, 0);
      pcrown(3, x, y + 4.8 * sc, z, 3.6 * sc, 2.9 * sc, 3.6 * sc, 9, 2.5 * sc, seed + 11, 50 + q2 * 26, 90 + q1 * 44, 40, 0);
    }
  }
}
/* a tuft of tall grass: two crossed cards of the blade tile, darker at the root, swaying in the wind */
/* no grass, bush or tree inside or against a garage building */
const inGarageLot = (x, z) => SAFEHOUSES.some(s => (s.x - x) ** 2 + (s.z - z) ** 2 < 17 * 17);
function ptuft(x, y, z, yaw, w, h, r, g, b) {
  if (inGarageLot(x, z)) return;
  const m = pmb(x, z, 2, 8);
  for (let k = 0; k < 2; k++) {
    const a = yaw + k * 1.5708,
      ca = Math.cos(a),
      sa = Math.sin(a),
      ids = [];
    for (const [sx, sv] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1]
    ]) {
      const uv = FTILE(3, sx < 0 ? 0 : 1, sv),
        sh = sv ? 1 : 0.5;
      ids.push(
        m.v(
          x + (ca * sx * w) / 2,
          y + sv * h,
          z + (sa * sx * w) / 2,
          -sa * 0.45,
          0.89,
          ca * 0.45,
          Math.min(255, r * sh),
          Math.min(255, g * sh),
          Math.min(255, b * sh),
          uv[0],
          uv[1],
          3,
          sv ? 255 : 0
        )
      );
    }
    m.q(ids[0], ids[1], ids[2], ids[3]);
    m.q(ids[0], ids[3], ids[2], ids[1]);
  }
}
/* a bush: five leaf cards in a heap; a rock or boulder: a low squashed blob that sits on the ground */
function pbush(x, z, y, rx, ry, r, g, b, rot) {
  if (inGarageLot(x, z)) return;
  pcrown(2, x, y + ry * 0.55, z, rx * 1.05, ry * 0.7, rx * 1.05, 5, rx * 1.5, (x * 7.3 + z * 3.1) | 0, r, g, b, 2, 150);
}
function prock(x, z, y, rx, ry, r, g, b, rot) {
  pblob(2, x, y - 0.4 * ry, z, rx, ry, r, g, b, rot);
}
/* a bar of square section between two points (wires, rails, cactus arms, turbine parts); drawn from both sides so it never disappears */
function pbar(cat, x0, y0, z0, x1, y1, z1, w, r, g, b) {
  if (cat >= 3 && !DET.now && detRec(2, arguments)) return;
  const m = pmb((x0 + x1) / 2, (z0 + z1) / 2, cat, 8);
  let dx = x1 - x0,
    dy = y1 - y0,
    dz = z1 - z0;
  const l = Math.hypot(dx, dy, dz) || 1;
  dx /= l;
  dy /= l;
  dz /= l;
  let ux = -dz,
    uz = dx;
  const ul = Math.hypot(ux, uz);
  if (ul < 1e-4) {
    ux = 1;
    uz = 0;
  } else {
    ux /= ul;
    uz /= ul;
  }
  const vx = dy * uz,
    vy = dz * ux - dx * uz,
    vz = -dy * ux,
    k = [];
  for (const p of [
    [x0, y0, z0],
    [x1, y1, z1]
  ])
    for (const q of [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1]
    ]) {
      const nx = ux * q[0] + vx * q[1],
        ny = vy * q[1],
        nz = uz * q[0] + vz * q[1],
        nl = Math.hypot(nx, ny, nz) || 1;
      k.push(m.v(p[0] + (nx * w) / 2, p[1] + (ny * w) / 2, p[2] + (nz * w) / 2, nx / nl, ny / nl, nz / nl, r, g, b, 0.03, 0.03, 0));
    }
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) & 3;
    m.q(k[i], k[j], k[4 + j], k[4 + i]);
    m.q(k[i], k[4 + i], k[4 + j], k[j]);
  }
}
/* a smooth tapered column (turbine towers, silos) */
function pfrus(cat, cx, y0, cz, r0, r1, h, r, g, b, seg) {
  const m = pmb(cx, cz, cat, seg * 2 + 2),
    a = [],
    sl = (r0 - r1) / h,
    nl = 1 / Math.hypot(1, sl);
  for (let i = 0; i < seg; i++) {
    const an = (i / seg) * TAU,
      c = Math.cos(an),
      s = Math.sin(an);
    a.push(
      m.v(cx + c * r0, y0, cz + s * r0, c * nl, sl * nl, s * nl, r * 0.75, g * 0.75, b * 0.75, 0.03, 0.03, 0),
      m.v(cx + c * r1, y0 + h, cz + s * r1, c * nl, sl * nl, s * nl, r, g, b, 0.03, 0.03, 0)
    );
  }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    m.t(a[i * 2], a[j * 2], a[j * 2 + 1]);
    m.t(a[i * 2], a[j * 2 + 1], a[i * 2 + 1]);
  }
}
/* ---------- road ribbons ---------- */
const ROAD_PIECE = 64;
