'use strict';
/* ===== procedural car bodies: smooth lofted bodywork, wheel wells, real wheels, lights, intakes, wings, exhausts, mirrors =====
   Nothing here is a real car: every body is made from numbers (a spec) by the same code, in the style of the cars it takes its inspiration from.
   Model axes: x to the right, y up, z BACKWARDS (the nose is at -L/2), metres, origin on the ground under the middle of the wheelbase's centre of the body (z = 0 half way along). */
const CGM = {
  paint: 0,
  glass: 1,
  trim: 2,
  carbon: 3,
  chrome: 4,
  head: 5,
  tail: 6,
  rubber: 7,
  rim: 8,
  caliper: 9,
  exh: 10,
  plate: 11,
  stripe: 12,
  under: 13,
  disc: 14,
  inter: 15,
  steel: 16,
  amber: 17,
  grille: 18,
  gloss: 19,
  ink: 20,
  tside: 21 /* a coloured stripe on the tyre sidewall (bought in the garage: STYLE, 53_upg2_style.js) */
};
/* per material: colour (sRGB bytes) and [metal, roughness, emissive, clear coat] / 255 for the car shader */
const CGCOL = [
  [255, 255, 255],
  [8, 10, 14],
  [20, 20, 22],
  [34, 35, 40],
  [205, 210, 216],
  [255, 244, 190],
  [255, 34, 24],
  [14, 14, 15],
  [226, 229, 235],
  [205, 28, 28],
  [178, 182, 188],
  [230, 230, 224],
  [240, 240, 240],
  [18, 18, 20],
  [150, 152, 158],
  [34, 34, 38],
  [160, 164, 170],
  [255, 150, 24],
  [30, 30, 32],
  [12, 12, 14],
  [10, 10, 12],
  [240, 240, 240]
];
const CGMAT = [
  [140, 66, 0, 255],
  [215, 22, 0, 0],
  [0, 170, 0, 0],
  [70, 80, 0, 160],
  [235, 60, 0, 0],
  [0, 40, 255, 60],
  [0, 40, 255, 60],
  [0, 205, 0, 0],
  [150, 60, 0, 60],
  [70, 90, 0, 140],
  [240, 70, 0, 0],
  [0, 150, 0, 0],
  [120, 70, 0, 230],
  [0, 200, 0, 0],
  [200, 110, 0, 0],
  [0, 150, 0, 40],
  [225, 90, 0, 0],
  [0, 60, 150, 0],
  [110, 255, 0, 0],
  [40, 26, 0, 230],
  [0, 184, 0, 0],
  [0, 150, 0, 0]
];
class CGB {
  constructor() {
    this.P = [];
    this.N = [];
    this.M = [];
    this.I = [];
    this.S = [];
    this.Pt = [];
    this.cur = 0;
  }
  v(x, y, z, nx, ny, nz, m, sh) {
    this.P.push(x, y, z);
    this.N.push(nx, ny, nz);
    this.M.push(m);
    this.S.push(sh == null ? 1 : sh);
    this.Pt.push(this.cur);
    return this.M.length - 1;
  }
  t(a, b, c) {
    this.I.push(a, b, c);
  }
  q(a, b, c, d) {
    this.t(a, b, c);
    this.t(a, c, d);
  }
  get nv() {
    return this.M.length;
  }
}
const _cl = (x, a, b) => (x < a ? a : x > b ? b : x);
/* a smooth curve through points [x, y] (monotone cubic, so no overshoot between the points) */
function cgCurve(pts) {
  const n = pts.length,
    x = pts.map(p => p[0]),
    y = pts.map(p => p[1]),
    d = [],
    m = new Array(n);
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / Math.max(1e-6, x[i + 1] - x[i]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] == 0) {
      m[i] = m[i + 1] = 0;
    } else {
      const a = m[i] / d[i],
        b = m[i + 1] / d[i],
        s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * d[i];
        m[i + 1] = t * b * d[i];
      }
    }
  }
  return t => {
    if (t <= x[0]) return y[0] + (t - x[0]) * m[0] * 0;
    if (t >= x[n - 1]) return y[n - 1];
    let k = 0;
    while (k < n - 2 && t > x[k + 1]) k++;
    const h = Math.max(1e-6, x[k + 1] - x[k]),
      u = (t - x[k]) / h,
      u2 = u * u,
      u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * y[k] + (u3 - 2 * u2 + u) * h * m[k] + (-2 * u3 + 3 * u2) * y[k + 1] + (u3 - u2) * h * m[k + 1];
  };
}
/* normals of a grid of points (rows i along the car, columns j round the ring) from central differences, pointing away from the row's centre */
function cgGridNormals(P, ni, nj, wrap, ctr) {
  const N = new Float32Array(ni * nj * 3);
  for (let i = 0; i < ni; i++)
    for (let j = 0; j < nj; j++) {
      const i0 = Math.max(0, i - 1),
        i1 = Math.min(ni - 1, i + 1);
      let j0 = j - 1,
        j1 = j + 1;
      if (wrap) {
        j0 = (j0 + nj) % nj;
        j1 = (j1 + nj) % nj;
      } else {
        j0 = Math.max(0, j0);
        j1 = Math.min(nj - 1, j1);
      }
      const a = (i1 * nj + j) * 3,
        b = (i0 * nj + j) * 3,
        c = (i * nj + j1) * 3,
        d = (i * nj + j0) * 3,
        ux = P[a] - P[b],
        uy = P[a + 1] - P[b + 1],
        uz = P[a + 2] - P[b + 2],
        vx = P[c] - P[d],
        vy = P[c + 1] - P[d + 1],
        vz = P[c + 2] - P[d + 2];
      let nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      const k = (i * nj + j) * 3,
        ox = P[k] - ctr[i * 3],
        oy = P[k + 1] - ctr[i * 3 + 1],
        oz = P[k + 2] - ctr[i * 3 + 2];
      let l = Math.hypot(nx, ny, nz);
      if (l < 1e-10) {
        nx = ox;
        ny = oy;
        nz = oz;
        l = Math.hypot(nx, ny, nz) || 1;
      }
      if (nx * ox + ny * oy + nz * oz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      N[k] = nx / l;
      N[k + 1] = ny / l;
      N[k + 2] = nz / l;
    }
  return N;
}
/* ---------------- the spec: defaults and the curves derived from the few numbers a car is described by ---------------- */
function cgSpec(o) {
  const S = Object.assign(
    {
      L: 4.5,
      W: 1.86,
      H: 1.28,
      wb: 2.45,
      fo: 0.92,
      nose: 0.56,
      hood: 0.8,
      cowl: 1.62,
      roofF: 2.12,
      roofR: 3.0,
      rearS: 3.5,
      deck: 0.97,
      tail: 0.8,
      hw0: 0.8,
      hwMax: 0.93,
      hwMaxS: 3.0,
      hwTail: 0.82,
      crown: 0.09,
      tum: 0.09,
      dip: 0.012,
      flare: 0.035,
      flareR: 0.075,
      crest: 0.032,
      crestR: 0.05,
      tuck: 0.03,
      rf: 0.335,
      rr: 0.345,
      wf: 0.255,
      wr: 0.305,
      rimF: 0.235,
      rimR: 0.245,
      tf: 0.775,
      tr: 0.8,
      sill: 0.095,
      gw: 0.72,
      gt: 0.6,
      glassRoof: 0,
      rearGlass: 1,
      bpillar: 0,
      spoke: 5,
      wheelStyle: 'spoke',
      head: 'round',
      tail_: 'bar',
      intake: 'mid',
      wing: 'none',
      duct: 0,
      exh: 2,
      exhS: 'twin',
      louvres: 0,
      stripe: 0,
      mirror: 1,
      diff: 1,
      splitter: 1,
      sideIntake: 0,
      quad: 1,
      grille: 'none',
      drl: 0,
      gills: 0,
      buttress: 0,
      scoop: 0,
      canards: 0,
      shark: 0,
      plates: 1,
      seat: 'two',
      chromeTrim: 0,
      tread: 1,
      lhd: 1,
      sq: 5.2,
      hard: 0.8,
      noseP: 3.2,
      tailP: 3.4,
      noseDrop: 0.3,
      tailDrop: 0.3,
      spine: 0
    },
    o || {}
  );
  S.fz = -S.L / 2 + S.fo;
  S.rz = S.fz + S.wb; /* axle positions along z (front is negative) */
  S.zs = s => s - S.L / 2; /* s measured from the nose -> z */
  S.hwF = S.W / 2;
  return S;
}
/* ---------------- the body ---------------- */
function cgTubRing(S, s, K) {
  K = K || S.K || 16;
  const gF = Math.exp(-Math.pow((s - S.fo) / 0.5, 2)),
    gR = Math.exp(-Math.pow((s - (S.fo + S.wb)) / 0.55, 2));
  const f = S.curves,
    hw = f.half(s) + S.fF * gF + S.fR * gR,
    yb = f.bot(s),
    yt = f.top(s),
    crown = S.crown * (s > S.gs0 && s < S.gs1 ? 0.35 : 1),
    ys = yt - crown,
    tum = S.tum,
    rb = Math.min(0.06, (ys - yb) * 0.35);
  /* fender and haunch crests: the shoulder rises over each wheel and the middle of the bonnet and deck sits lower between them (not under the cabin) */
  const cab = 1 - 0.85 * sstep(S.gs0 - 0.1, S.gs0 + 0.35, s) * (1 - sstep(S.gs1 - 0.35, S.gs1 + 0.1, s)),
    cr =
      K > 8
        ? cab *
          (S.crest * Math.exp(-Math.pow((s - S.fo) / 0.6, 2)) +
            (S.crestR == null ? S.crest : S.crestR) * Math.exp(-Math.pow((s - (S.fo + S.wb)) / 0.62, 2)))
        : 0;
  /* the side air intake, carved into the flank behind the door (mid-engine cars) */
  const scD = K > 8 && S.sideIntake ? (0.04 + 0.1 * S.sideIntake) * Math.exp(-Math.pow((s - (S.roofR + 0.12)) / 0.34, 2)) : 0;
  const pts = [];
  pts.push([0, yb]);
  pts.push([hw * 0.78, yb]);
  for (let k = 1; k <= 2; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 6;
    pts.push([hw - rb + rb * Math.cos(a), yb + rb + rb * Math.sin(a)]);
  }
  const y0 = yb + rb,
    hs = ys - y0,
    cf = (S.crease == null ? 1 : S.crease) * sstep(0.9, 1.7, s) * (1 - sstep(S.L - 1.3, S.L - 0.45, s)) * (K > 8 ? 1 : 0);
  const tw = 0.4;
  for (let k = 0; k <= K; k++) {
    const t = k / K,
      rid = cf * (0.012 * Math.exp(-Math.pow((t - 0.68) / 0.07, 2)) - 0.008 * Math.exp(-Math.pow((t - 0.37) / 0.06, 2))),
      bar = 1 - S.tuck * Math.pow(Math.max(0, 1 - t / tw), 2) - tum * Math.pow(Math.max(0, (t - tw) / (1 - tw)), 2),
      sc = scD * Math.exp(-Math.pow((t - 0.5) / 0.19, 2));
    pts.push([hw * bar + rid - sc, y0 + hs * t + cr * t * t * t]);
  } /* a barrel section (widest at the hip line), a shoulder crease and a groove above the sill, the crest rising over the wheels, the intake scoop */
  const xs = pts[pts.length - 1][0],
    n = K > 8 ? S.sq || 5.2 : 3.15,
    spn = K > 8 && S.spine ? S.spine * sstep(0.25, 0.7, s) * (1 - sstep(S.cowl - 0.35, S.cowl - 0.05, s)) : 0;
  /* a tighter shoulder radius on the detailed bodies: a flatter top and a crisper edge, like pressed metal */ for (
    let k = 1;
    k <= 5;
    k++
  ) {
    const a = ((k / 5) * Math.PI) / 2,
      c = Math.cos(a),
      sn = Math.sin(a),
      tt = k / 5;
    pts.push([
      xs * Math.pow(c, 2 / n),
      ys +
        (yt - ys) * Math.pow(sn, 2 / n) +
        cr * (1 - tt) * (1 - tt) -
        S.dip * cab * tt * tt * (gF + gR > 0.05 ? 1 : 0) +
        (k == 5 ? spn : 0)
    ]);
  }
  return pts;
}
function cgBodyCurves(S) {
  const L = S.L,
    top = [
      [0, S.nose * 0.8],
      [0.18, S.nose * 0.97],
      [0.5, S.nose + 0.025],
      [S.cowl * 0.5, (S.nose + S.hood) / 2 + 0.01],
      [S.cowl, S.hood],
      [(S.cowl + S.rearS) / 2, (S.hood + S.deck) / 2 + 0.02],
      [S.rearS, S.deck],
      [L - 0.4, S.deck - 0.025],
      [L, S.tail]
    ];
  const half = [
    [0, S.hw0 * 0.9],
    [0.35, S.hw0],
    [S.fo, S.hw0 + (S.hwMax - S.hw0) * 0.35],
    [S.fo + S.wb * 0.45, S.hw0 + (S.hwMax - S.hw0) * 0.55],
    [S.hwMaxS, S.hwMax],
    [L - 0.5, S.hwTail],
    [L, S.hwTail * 0.94]
  ];
  const bot = [
    [0, S.sill + 0.03],
    [0.4, S.sill],
    [L - 0.7, S.sill + 0.01],
    [L - 0.25, S.sill + 0.07],
    [L, S.sill + 0.12]
  ];
  S.curves = {top: cgCurve(top), half: cgCurve(half), bot: cgCurve(bot)};
  /* wheels sit inside the fenders: at each axle the body is at least as wide as the outside of the tyre, plus a couple of centimetres */
  S.fF = Math.max(S.flare, S.tf + S.wf / 2 + 0.024 - S.curves.half(S.fo));
  S.fR = Math.max(S.flareR == null ? S.flare : S.flareR, S.tr + S.wr / 2 + 0.024 - S.curves.half(S.fo + S.wb));
  return S.curves;
}
function cgBody(S, mb, opt) {
  const L = S.L,
    K = (S.K = opt.lo ? (opt.mid ? 14 : 5) : 26);
  /* 26 rings: smoother shoulders and arches; a car body is about 17k vertices, the mesh limit is 65k */ S.gs0 = S.cowl;
  S.gs1 = S.rearS;
  cgBodyCurves(S);
  const zc = S.curves;
  /* stations along the car: even, with more near the wheels (for the arches) and at the two ends */
  const set = [];
  const stp = opt.lo ? (opt.mid ? 0.13 : 0.3) : 0.07;
  for (let s = 0.01; s < L; s += stp) set.push(s);
  for (const e of opt.lo
    ? [0.01, 0.08, 0.18, L - 0.01, L - 0.08, L - 0.18]
    : [0.006, 0.02, 0.045, 0.09, 0.16, L - 0.006, L - 0.02, L - 0.045, L - 0.09, L - 0.16])
    set.push(e);
  for (const ax of [S.fo, S.fo + S.wb]) {
    const r = (ax == S.fo ? S.rf : S.rr) + 0.12;
    for (let s = ax - r; s <= ax + r + 1e-6; s += opt.lo ? (opt.mid ? 0.05 : 0.13) : 0.022) set.push(s);
  }
  set.sort((a, b) => a - b);
  const ss = [];
  for (const s of set) {
    if (s <= 0 || s >= L) continue;
    if (!ss.length || s - ss[ss.length - 1] > 0.018) ss.push(s);
  }
  const ni = ss.length,
    rings = [],
    scA = [],
    capF = (S.capF || 0.34) * 0.88,
    capR = (S.capR || 0.5) * 0.62;
  for (const s of ss) {
    const r = cgTubRing(S, s, K);
    let sc = 1;
    const d0 = s,
      d1 = L - s;
    let dr = S.noseDrop;
    if (d0 < capF) sc = Math.pow(1 - Math.pow((capF - d0) / capF, S.noseP), 1 / S.noseP);
    else if (d1 < capR) {
      sc = Math.pow(1 - Math.pow((capR - d1) / capR, S.tailP), 1 / S.tailP);
      dr = S.tailDrop;
    }
    const yb = r[0][1],
      yt = r[r.length - 1][1];
    const cy = (yb + yt) / 2;
    if (sc < 1) {
      const hs = dr + (1 - dr) * sc;
      for (const p of r) {
        p[0] *= sc;
        p[1] = cy + (p[1] - cy) * hs;
      }
    }
    rings.push(r);
    scA.push(sc);
  }
  const M = rings[0].length,
    nj = 2 * M - 2;
  const P = new Float32Array(ni * nj * 3),
    ctr = new Float32Array(ni * 3),
    flag = new Uint8Array(ni * nj),
    dark = new Float32Array(ni * nj);
  for (let i = 0; i < ni; i++) {
    const r = rings[i],
      z = S.zs(ss[i]);
    let cy = 0;
    for (let j = 0; j < nj; j++) {
      let p,
        sgn = 1;
      if (j < M) p = r[j];
      else {
        p = r[2 * M - 2 - j];
        sgn = -1;
      }
      const k = (i * nj + j) * 3;
      P[k] = p[0] * sgn;
      P[k + 1] = p[1];
      P[k + 2] = z;
      cy += p[1];
    }
    ctr[i * 3] = 0;
    ctr[i * 3 + 1] = cy / nj;
    ctr[i * 3 + 2] = z;
  }
  /* wheel wells: the side of the body is pushed in where a wheel is (the wheel sits in the opening), and those cells are painted dark */
  const wheels = [
    [S.fz, S.rf, S.wf, S.tf],
    [S.rz, S.rr, S.wr, S.tr]
  ];
  for (let i = 0; i < ni; i++)
    for (let j = 0; j < nj; j++) {
      const k = (i * nj + j) * 3,
        x = P[k],
        y = P[k + 1],
        z = P[k + 2];
      for (const [wz, R, w, tx] of wheels) {
        const ra = R + 0.062,
          dz = z - wz,
          dy = y - R,
          dd = Math.sqrt(dz * dz + dy * dy) - ra;
        if (dd < -0.012 && Math.abs(x) > tx - w / 2 - 0.01) {
          const xin = tx - w / 2 - 0.035,
            t = _cl(-(dd + 0.012) / 0.08, 0, 1),
            e = t * t * (3 - 2 * t);
          P[k] = Math.sign(x) * (Math.abs(x) * (1 - e) + Math.min(Math.abs(x), xin) * e);
          flag[i * nj + j] = 1;
        } /* a smooth slope into the arch, not a step */
        /* the arch edge is shaded dark with a smooth ramp (a gradient of the vertex colour, not a ring of dark squares) */
        if (Math.abs(x) > tx - w / 2 - 0.06) {
          const t = _cl(0.5 - dd / 0.04, 0, 1);
          dark[i * nj + j] = Math.max(dark[i * nj + j], t * t * (3 - 2 * t));
        }
      }
      /* a livery with a dark lower body (police cars) */
      if (S.lowerDark && Math.abs(P[k]) > 0.3) {
        const t = _cl((S.lowerDark - y) / 0.05, 0, 1);
        dark[i * nj + j] = Math.max(dark[i * nj + j], t * t * (3 - 2 * t) * 0.96);
      }
      /* dark lower valances at the nose and the tail */
      if (!S.noSkirt) {
        const sN = z + L / 2,
          t = Math.max(
            _cl((S.sill + Math.min(0.3, (S.nose - S.sill) * 0.55) - y) / 0.02, 0, 1) * _cl((0.75 - sN) / 0.12, 0, 1),
            _cl((S.sill + 0.44 - y) / 0.022, 0, 1) * _cl((sN - (L - 0.7)) / 0.12, 0, 1)
          );
        if (t > 0) dark[i * nj + j] = Math.max(dark[i * nj + j], t * t * (3 - 2 * t) * 0.92);
      }
      if (S.rearDark) {
        const t = _cl((z + L / 2 - S.rearDark) / 0.1, 0, 1);
        dark[i * nj + j] = Math.max(dark[i * nj + j], t * t * (3 - 2 * t) * 0.94);
      } /* two-tone: everything behind this station is dark (the Bugatti's carbon rear half) */
      if (S.cladding) {
        const t = _cl((S.sill + S.cladding - y) / 0.05, 0, 1);
        dark[i * nj + j] = Math.max(dark[i * nj + j], t * t * (3 - 2 * t) * 0.93);
      }
      /* black side skirts: a ramp up the lower side */
      if (!S.noSkirt && Math.abs(P[k]) > 0.35) {
        const t = _cl((S.sill + 0.2 - y) / 0.035, 0, 1);
        dark[i * nj + j] = Math.max(dark[i * nj + j], t * t * (3 - 2 * t) * 0.92);
      }
    }
  const Nn = cgGridNormals(P, ni, nj, true, ctr);
  /* vertices per (grid point, material) so that materials can change across a cell without breaking the smooth shading */
  /* HARD CREASES: along a few rows of the grid (the top edge of the wings, the character line on the flank, a spine down the bonnet) the two sides of the row do not share a normal:
     each is shaded from its own side only, so the row reads as a pressed edge instead of a soft roll. S.hard (0-1) is how much of the one-sided normal is used. */
  const hard = opt.lo ? 0 : S.hard,
    isCr = new Uint8Array(nj),
    FN = new Float32Array(Math.max(1, (ni - 1) * nj * 3));
  if (hard > 0) {
    const rows = [6 + K, 4 + Math.round(K * 0.68)];
    if (S.spine) rows.push(M - 1);
    for (const r of rows) {
      isCr[r] = 1;
      isCr[(2 * M - 2 - r) % nj] = 1;
    }
    for (let i = 0; i < ni - 1; i++)
      for (let j = 0; j < nj; j++) {
        const j1 = (j + 1) % nj,
          a = (i * nj + j) * 3,
          b = (i * nj + j1) * 3,
          c = ((i + 1) * nj + j1) * 3,
          d = ((i + 1) * nj + j) * 3,
          e1x = P[c] - P[a],
          e1y = P[c + 1] - P[a + 1],
          e1z = P[c + 2] - P[a + 2],
          e2x = P[d] - P[b],
          e2y = P[d + 1] - P[b + 1],
          e2z = P[d + 2] - P[b + 2];
        let nx = e1y * e2z - e1z * e2y,
          ny = e1z * e2x - e1x * e2z,
          nz = e1x * e2y - e1y * e2x;
        const l = Math.hypot(nx, ny, nz) || 1,
          mx = (P[a] + P[c]) / 2 - ctr[i * 3],
          my = (P[a + 1] + P[c + 1]) / 2 - ctr[i * 3 + 1],
          sg = nx * mx + ny * my < 0 ? -1 : 1,
          o = (i * nj + j) * 3;
        FN[o] = (nx / l) * sg;
        FN[o + 1] = (ny / l) * sg;
        FN[o + 2] = (nz / l) * sg;
      }
  }
  const map = new Map();
  const vtx = (i, j, m, c) => {
    const cr = isCr[j],
      key = ((i * nj + j) * 32 + m) * 2 + (cr && c == j ? 1 : 0);
    let v = map.get(key);
    if (v === undefined) {
      const k = (i * nj + j) * 3;
      let nx = Nn[k],
        ny = Nn[k + 1],
        nz = Nn[k + 2];
      if (cr) {
        let fx = 0,
          fy = 0,
          fz = 0;
        for (const ii of [i - 1, i]) {
          if (ii < 0 || ii > ni - 2) continue;
          const o = (ii * nj + c) * 3;
          fx += FN[o];
          fy += FN[o + 1];
          fz += FN[o + 2];
        }
        const fl = Math.hypot(fx, fy, fz);
        if (fl > 1e-6) {
          nx = nx * (1 - hard) + (fx / fl) * hard;
          ny = ny * (1 - hard) + (fy / fl) * hard;
          nz = nz * (1 - hard) + (fz / fl) * hard;
          const l = Math.hypot(nx, ny, nz) || 1;
          nx /= l;
          ny /= l;
          nz /= l;
        }
      }
      v = mb.v(P[k], P[k + 1], P[k + 2], nx, ny, nz, m, 1 - 0.93 * dark[i * nj + j]);
      map.set(key, v);
    }
    return v;
  };
  const sw = S.stripe ? S.stripe : 0;
  for (let i = 0; i < ni - 1; i++) {
    for (let j = 0; j < nj; j++) {
      const j1 = (j + 1) % nj,
        k0 = (i * nj + j) * 3,
        k1 = (i * nj + j1) * 3,
        k2 = ((i + 1) * nj + j1) * 3,
        k3 = ((i + 1) * nj + j) * 3;
      const cx = (P[k0] + P[k1] + P[k2] + P[k3]) / 4,
        cy = (P[k0 + 1] + P[k1 + 1] + P[k2 + 1] + P[k3 + 1]) / 4,
        cz = (P[k0 + 2] + P[k1 + 2] + P[k2 + 2] + P[k3 + 2]) / 4;
      let m = CGM.paint;
      const jj = j < M ? j : 2 * M - 2 - j,
        sd = Math.abs(cx),
        carved = flag[i * nj + j] || flag[i * nj + j1] || flag[(i + 1) * nj + j] || flag[(i + 1) * nj + j1];
      if (jj <= 1) m = CGM.under; /* the floor */
      else if (jj <= 3 && cy < S.sill + 0.1) m = CGM.under;
      else if (S.splitter && cz < -L / 2 + 0.55 && cy < S.sill + 0.075) m = CGM.carbon; /* front splitter lip */
      else if (sw && jj >= M - 4 && sd < sw && cz > -L / 2 + 0.5 && cz < L / 2 - 0.25) m = CGM.stripe;
      const a = vtx(i, j, m, j),
        b = vtx(i, j1, m, j),
        c = vtx(i + 1, j1, m, j),
        d = vtx(i + 1, j, m, j);
      mb.q(a, b, c, d);
    }
  }
  /* end caps: a fan to a point in front of / behind the first and last ring */
  for (const [i, dir] of [
    [0, -1],
    [ni - 1, 1]
  ]) {
    const cx = ctr[i * 3],
      cy = ctr[i * 3 + 1],
      cz = ctr[i * 3 + 2] + dir * 0.004;
    const cm = mb.v(cx, cy, cz, 0, 0, dir, CGM.paint);
    /* a blunt end (a cut-off tail, a brick nose) is a flat face: its fan is shaded flat, not rounded over like a pillow */ const fl =
        opt.lo ? 0 : _cl(scA[i] * 1.6 - 0.5, 0, 1),
      cn = k => {
        const x = Nn[k] * (1 - fl),
          y = Nn[k + 1] * (1 - fl),
          z = Nn[k + 2] * (1 - fl) + dir * fl,
          l = Math.hypot(x, y, z) || 1;
        return [x / l, y / l, z / l];
      };
    for (let j = 0; j < nj; j++) {
      const j1 = (j + 1) % nj;
      const k = (i * nj + j) * 3,
        na = cn(k);
      const a = mb.v(P[k], P[k + 1], P[k + 2], na[0], na[1], na[2], CGM.paint, 1 - 0.93 * dark[i * nj + j]),
        k1 = (i * nj + j1) * 3,
        nb = cn(k1),
        b = mb.v(P[k1], P[k1 + 1], P[k1 + 2], nb[0], nb[1], nb[2], CGM.paint, 1 - 0.93 * dark[i * nj + j1]);
      mb.t(a, b, cm);
    }
  }
  S._tub = {P, Nn, ni, nj, M, ss, ctr};
  S.near = (x, y, z) => {
    let b = -1,
      bd = 1e9;
    for (let i = 0; i < ni; i++) {
      const dz = P[i * nj * 3 + 2] - z;
      if (dz * dz > bd) continue;
      for (let j = 0; j < nj; j++) {
        const k = (i * nj + j) * 3,
          dx = P[k] - x,
          dy = P[k + 1] - y,
          d = dx * dx + dy * dy + dz * dz;
        if (d < bd) {
          bd = d;
          b = k;
        }
      }
    }
    return {x: P[b], y: P[b + 1], z: P[b + 2], nx: Nn[b], ny: Nn[b + 1], nz: Nn[b + 2]};
  };
}
/* a point on the top of the body at distance s from the nose and sideways x, with its normal; and a point on the side at height y */
function cgSurf(S, s, x) {
  const y = cgTopAt(S, s, x),
    e = 0.05,
    dx = (cgTopAt(S, s, x + e) - cgTopAt(S, s, x - e)) / (2 * e),
    dz = (cgTopAt(S, s + e, x) - cgTopAt(S, Math.max(0, s - e), x)) / (2 * e),
    l = Math.hypot(dx, 1, dz);
  return {x, y, z: S.zs(s), nx: -dx / l, ny: 1 / l, nz: -dz / l};
}
function cgSide(S, s, y, sg) {
  const r = cgTubRing(S, s, S.K);
  let x = r[Math.min(r.length - 1, 4)][0];
  for (let k = 3; k < r.length; k++) {
    if (r[k][1] >= y) {
      const a = r[k - 1],
        b = r[k],
        t = _cl((y - a[1]) / Math.max(1e-6, b[1] - a[1]), 0, 1);
      x = a[0] + (b[0] - a[0]) * t;
      break;
    }
  }
  return {x: sg * x, y, z: S.zs(s), nx: sg, ny: 0, nz: 0};
}
/* height of the top of the body at distance s from the nose, at sideways position x (from the ring) */
function cgTopAt(S, s, x) {
  const r = cgTubRing(S, s, S.K);
  let y = r[r.length - 1][1];
  for (let k = r.length - 1; k > 0; k--) {
    if (r[k - 1][0] >= Math.abs(x)) {
      const a = r[k - 1],
        b = r[k],
        t = _cl((a[0] - Math.abs(x)) / Math.max(1e-6, a[0] - b[0]), 0, 1);
      y = a[1] + (b[1] - a[1]) * t;
      break;
    }
  }
  return y;
}
/* the greenhouse: glass, pillars and roof */
function cgGlasshouse(S, mb, opt) {
  const s0 = S.gs0,
    s1 = S.gs1,
    K2 = opt.lo ? (opt.mid ? 4 : 3) : 5,
    stp = opt.lo ? (opt.mid ? 0.14 : 0.25) : 0.09,
    ss = [];
  for (let s = s0; s < s1 - 1e-6; s += stp) ss.push(s);
  ss.push(s1);
  const roof = cgCurve([
    [s0, 0],
    [S.cowl + (S.roofF - S.cowl) * 0.3, 0.3],
    [S.cowl + (S.roofF - S.cowl) * 0.7, 0.8],
    [S.roofF, 1],
    [S.roofR, 1],
    [S.roofR + (s1 - S.roofR) * 0.4, 0.8],
    [S.roofR + (s1 - S.roofR) * 0.75, 0.3],
    [s1, 0]
  ]);
  const ni = ss.length,
    rings = [];
  for (const s of ss) {
    const hw = S.curves.half(s),
      wb = hw * S.gw,
      wt = wb * S.gt,
      yb0 = cgTopAt(S, s, wb) - 0.025,
      u = roof(s),
      yr = yb0 + (S.H - yb0) * u;
    const pts = [];
    for (let k = 0; k <= K2; k++) {
      const t = k / K2;
      pts.push([wb + (wt - wb) * t * 0.85, yb0 + (yr - yb0) * Math.pow(t, 1.15) * 0.88]);
    } /* the slanted side */
    const cx = wb + (wt - wb) * 0.85,
      cy = yb0 + (yr - yb0) * 0.88;
    for (let k = 1; k <= 3; k++) {
      const a = ((k / 3) * Math.PI) / 2;
      pts.push([cx * Math.cos(a), cy + (yr - cy) * Math.sin(a)]);
    } /* the corner and the roof, ending on the centre line */
    rings.push(pts);
  }
  const M = rings[0].length,
    nj = 2 * M - 1;
  const P = new Float32Array(ni * nj * 3),
    ctr = new Float32Array(ni * 3),
    idxOf = j => (j < M ? j : 2 * M - 2 - j);
  for (let i = 0; i < ni; i++) {
    const z = S.zs(ss[i]),
      r = rings[i];
    let cy = 0;
    for (let j = 0; j < nj; j++) {
      const p = r[idxOf(j)],
        k = (i * nj + j) * 3;
      P[k] = (j < M ? -1 : 1) * p[0];
      P[k + 1] = p[1];
      P[k + 2] = z;
      cy += p[1];
    }
    ctr[i * 3] = 0;
    ctr[i * 3 + 1] = cy / nj - 0.25;
    ctr[i * 3 + 2] = z;
  }
  const Nn = cgGridNormals(P, ni, nj, false, ctr);
  const map = new Map();
  const vtx = (i, j, m) => {
    const key = (i * nj + j) * 16 + m;
    let v = map.get(key);
    if (v === undefined) {
      const k = (i * nj + j) * 3;
      v = mb.v(P[k], P[k + 1], P[k + 2], Nn[k], Nn[k + 1], Nn[k + 2], m);
      map.set(key, v);
    }
    return v;
  };
  for (let i = 0; i < ni - 1; i++) {
    const s = (ss[i] + ss[i + 1]) / 2;
    for (let j = 0; j < nj - 1; j++) {
      const isSide = Math.max(idxOf(j), idxOf(j + 1)) <= K2;
      let m = CGM.paint;
      if (isSide) {
        /* the side window: its front edge follows the A pillar (up and back), its rear edge the C pillar (up and forward); everything else on the side is pillar */
        const k0 = (i * nj + j) * 3,
          yb0 = P[(i * nj + (j < M ? 0 : nj - 1)) * 3 + 1],
          ym = (P[k0 + 1] + P[(i * nj + j + 1) * 3 + 1]) / 2,
          t = _cl((ym - yb0) / Math.max(0.05, S.H - yb0), 0, 1),
          sF = S.cowl + 0.12 + (S.roofF - S.cowl) * t * 0.95,
          sR = S.rearS - 0.3 - (S.rearS - S.roofR - 0.3) * Math.pow(t, 1.3);
        m = s > sF && s < sR && !(S.bpillar && Math.abs(s - (sF + sR) / 2) < 0.045) ? CGM.glass : opt.lo ? CGM.paint : CGM.gloss;
      } else if (s < S.roofF - 0.02) {
        m = CGM.glass;
      } /* windshield */ else if (s <= S.roofR) {
        m = S.glassRoof ? CGM.glass : CGM.paint;
      } else m = S.rearGlass && s < S.roofR + (S.rearS - S.roofR) * 0.58 ? CGM.glass : CGM.paint;
      const a = vtx(i, j, m),
        b = vtx(i, j + 1, m),
        c = vtx(i + 1, j + 1, m),
        d = vtx(i + 1, j, m);
      mb.q(a, b, c, d);
    }
  }
  /* the headliner: the roof and the rear window get a dark lining 8 cm below them (the front of the windscreen stays clear so the dash and seats show) */
  if (!opt.lo) {
    const hv = new Map(),
      hl = (i, j) => {
        const key = i * nj + j;
        let v = hv.get(key);
        if (v === undefined) {
          const k = key * 3;
          v = mb.v(
            P[k] - Nn[k] * 0.08,
            P[k + 1] - Nn[k + 1] * 0.08,
            P[k + 2] - Nn[k + 2] * 0.08,
            Nn[k],
            Nn[k + 1],
            Nn[k + 2],
            CGM.under,
            0.9
          );
          hv.set(key, v);
        }
        return v;
      },
      sH = S.cowl + (S.roofF - S.cowl) * 0.6;
    for (let i = 0; i < ni - 1; i++) {
      if ((ss[i] + ss[i + 1]) / 2 < sH) continue;
      for (let j = 0; j < nj - 1; j++) {
        if (Math.min(idxOf(j), idxOf(j + 1)) < K2) continue;
        mb.q(hl(i, j), hl(i, j + 1), hl(i + 1, j + 1), hl(i + 1, j));
      }
    }
  }
  S._gh = {P, ni, nj, ss, K2, M};
}
