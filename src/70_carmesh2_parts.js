/* ===== car details: lamps, plates, interior, details (split out of 70_carmesh.js; the build joins the files in name order) ===== */
/* ---------------- small parts ---------------- */
function cgBasis(nx, ny, nz) {
  /* tangent u (mostly sideways) and v from a surface normal */
  let ux = ny * 0 - nz * 1,
    uy = nz * 0 - nx * 0,
    uz = nx * 1 - ny * 0;
  ux = -nz;
  uy = 0;
  uz = nx;
  let l = Math.hypot(ux, uz);
  if (l < 1e-4) {
    ux = 1;
    uz = 0;
  } else {
    ux /= l;
    uz /= l;
  }
  const vx = ny * uz - nz * uy,
    vy = nz * ux - nx * uz,
    vz = nx * uy - ny * ux;
  return [ux, uy, uz, vx, vy, vz];
}
/* a flat ellipse lying on the body at a point, facing along the normal, a hair above the surface */
function cgDisc(mb, p, rx, ry, m, seg, off, rot) {
  const [ux, uy, uz, vx, vy, vz] = cgBasis(p.nx, p.ny, p.nz),
    cx = p.x + p.nx * ((off == null ? 0.006 : off) + 0.003),
    cy = p.y + p.ny * ((off == null ? 0.006 : off) + 0.003),
    cz = p.z + p.nz * ((off == null ? 0.006 : off) + 0.003),
    cr = Math.cos(rot || 0),
    sr = Math.sin(rot || 0);
  const c = mb.v(cx, cy, cz, p.nx, p.ny, p.nz, m),
    ring = [];
  seg = seg || 14;
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2,
      ex = Math.cos(a) * rx,
      ey = Math.sin(a) * ry,
      qx = ex * cr - ey * sr,
      qy = ex * sr + ey * cr;
    ring.push(mb.v(cx + ux * qx + vx * qy, cy + uy * qx + vy * qy, cz + uz * qx + vz * qy, p.nx, p.ny, p.nz, m));
  }
  for (let i = 0; i < seg; i++) mb.t(c, ring[i], ring[(i + 1) % seg]);
}
/* a box (flat shaded, each face its own vertices), optionally turned about the x axis by tilt */
function cgBox(mb, cx, cy, cz, hx, hy, hz, m, tilt) {
  const ct = Math.cos(tilt || 0),
    st = Math.sin(tilt || 0);
  const T = (x, y, z) => [cx + x, cy + y * ct - z * st, cz + y * st + z * ct],
    Nrm = (x, y, z) => [x, y * ct - z * st, y * st + z * ct];
  const faces = [
    [
      [1, 0, 0],
      [
        [hx, -hy, -hz],
        [hx, hy, -hz],
        [hx, hy, hz],
        [hx, -hy, hz]
      ]
    ],
    [
      [-1, 0, 0],
      [
        [-hx, -hy, hz],
        [-hx, hy, hz],
        [-hx, hy, -hz],
        [-hx, -hy, -hz]
      ]
    ],
    [
      [0, 1, 0],
      [
        [-hx, hy, -hz],
        [-hx, hy, hz],
        [hx, hy, hz],
        [hx, hy, -hz]
      ]
    ],
    [
      [0, -1, 0],
      [
        [-hx, -hy, hz],
        [-hx, -hy, -hz],
        [hx, -hy, -hz],
        [hx, -hy, hz]
      ]
    ],
    [
      [0, 0, 1],
      [
        [-hx, -hy, hz],
        [hx, -hy, hz],
        [hx, hy, hz],
        [-hx, hy, hz]
      ]
    ],
    [
      [0, 0, -1],
      [
        [hx, -hy, -hz],
        [-hx, -hy, -hz],
        [-hx, hy, -hz],
        [hx, hy, -hz]
      ]
    ]
  ];
  for (const [n, vs] of faces) {
    const nn = Nrm(n[0], n[1], n[2]),
      ids = vs.map(v => {
        const p = T(v[0], v[1], v[2]);
        return mb.v(p[0], p[1], p[2], nn[0], nn[1], nn[2], m);
      });
    mb.q(ids[0], ids[1], ids[2], ids[3]);
  }
}
/* a cylinder along z (exhaust tips) */
function cgCylZ(mb, x, y, z0, z1, r, m, seg) {
  seg = seg || 10;
  const a = [],
    b = [];
  for (let i = 0; i < seg; i++) {
    const t = (i / seg) * Math.PI * 2,
      c = Math.cos(t),
      s = Math.sin(t);
    a.push(mb.v(x + c * r, y + s * r, z0, c, s, 0, m));
    b.push(mb.v(x + c * r, y + s * r, z1, c, s, 0, m));
  }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    mb.q(a[i], a[j], b[j], b[i]);
  }
  const cdark = mb.v(x, y, z1, 0, 0, 1, CGM.under);
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    mb.t(cdark, b[i], b[j]);
  }
}
/* a thin strip along a polyline lying on the body (a light bar, a louvre, a door line) */
function cgStrip(mb, pts, w, m, off) {
  const n = pts.length,
    L = [],
    R = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i],
      q = pts[Math.min(n - 1, i + 1)],
      o = pts[Math.max(0, i - 1)];
    let tx = q.x - o.x,
      ty = q.y - o.y,
      tz = q.z - o.z;
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    let sx = ty * p.nz - tz * p.ny,
      sy = tz * p.nx - tx * p.nz,
      sz = tx * p.ny - ty * p.nx;
    const sl = Math.hypot(sx, sy, sz) || 1;
    sx /= sl;
    sy /= sl;
    sz /= sl;
    const e = (off == null ? 0.006 : off) + 0.004;
    L.push(mb.v(p.x + p.nx * e - (sx * w) / 2, p.y + p.ny * e - (sy * w) / 2, p.z + p.nz * e - (sz * w) / 2, p.nx, p.ny, p.nz, m));
    R.push(mb.v(p.x + p.nx * e + (sx * w) / 2, p.y + p.ny * e + (sy * w) / 2, p.z + p.nz * e + (sz * w) / 2, p.nx, p.ny, p.nz, m));
  }
  for (let i = 0; i < n - 1; i++) mb.q(L[i], R[i], R[i + 1], L[i + 1]);
}
/* a line of surface points at a given height across the body at distance s from the nose */
function cgRowAt(S, s, y, xMax, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const x = -xMax + (2 * xMax * i) / (n - 1);
    pts.push(S.near(x, y, S.zs(s)));
  }
  /* the nearest vertex jumps from row to row of the grid: smooth the line so a light bar is not a zigzag */
  for (let it = 0; it < 4; it++)
    for (let i = 1; i < n - 1; i++) {
      const a = pts[i - 1],
        b = pts[i],
        c = pts[i + 1];
      b.y = (a.y + 2 * b.y + c.y) / 4;
      b.z = (a.z + 2 * b.z + c.z) / 4;
    }
  return pts;
}
/* a lamp built in layers (bezel, chrome ring, dark reflector, glowing lens, a bright spot) so it reads as a lamp and not as a coloured dot. kind 0 round projector, 1 slim strip, 2 tail lamp (lens, dark inner ring, lens again) */
function cgLamp(mb, p, rx, ry, rot, m, kind) {
  const d = (sx, sy, mat, off, seg) => cgDisc(mb, p, rx * sx, ry * sy, mat, seg || 18, off, rot);
  d(1.2, 1.25, CGM.trim, 0.004);
  if (kind == 1) {
    d(1.04, 1.1, CGM.chrome, 0.0055);
    d(0.94, 0.9, CGM.grille, 0.0066);
    d(0.86, 0.7, m, 0.0078);
    d(0.6, 0.26, CGM.chrome, 0.0095, 12);
  } else if (kind == 2) {
    d(1.0, 1.0, m, 0.0058);
    d(0.64, 0.64, CGM.trim, 0.0072, 14);
    d(0.42, 0.42, m, 0.0086, 14);
    d(0.14, 0.14, CGM.chrome, 0.0102, 8);
  } else {
    d(1.03, 1.03, CGM.chrome, 0.0055);
    d(0.9, 0.9, CGM.grille, 0.0066);
    d(0.74, 0.74, m, 0.0078);
    d(0.42, 0.42, CGM.chrome, 0.0095, 14);
    d(0.2, 0.2, m, 0.0112, 10);
  }
}
/* a flat quad on a plane of constant z (a character on a plate) */
function cgQuadZ(mb, x0, y0, x1, y1, z, dir, m) {
  const a = mb.v(x0, y0, z, 0, 0, dir, m),
    b = mb.v(x1, y0, z, 0, 0, dir, m),
    c = mb.v(x1, y1, z, 0, 0, dir, m),
    d = mb.v(x0, y1, z, 0, 0, dir, m);
  mb.q(a, b, c, d);
}
/* a number plate with six characters (blocky seven-segment letters picked by a seeded generator) and a blue strip; dir -1 faces the front, +1 the rear */
/* a rectangle lying on the surface at p (half sizes hx, hy), turned by rot */
function cgRect(mb, p, hx, hy, m, off, rot) {
  const [ux, uy, uz, vx, vy, vz] = cgBasis(p.nx, p.ny, p.nz),
    e = (off == null ? 0.006 : off) + 0.003,
    cx = p.x + p.nx * e,
    cy = p.y + p.ny * e,
    cz = p.z + p.nz * e,
    cr = Math.cos(rot || 0),
    sr = Math.sin(rot || 0),
    V = [];
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ]) {
    const qx = a * hx * cr - b * hy * sr,
      qy = a * hx * sr + b * hy * cr;
    V.push(mb.v(cx + ux * qx + vx * qy, cy + uy * qx + vy * qy, cz + uz * qx + vz * qy, p.nx, p.ny, p.nz, m));
  }
  mb.q(V[0], V[1], V[2], V[3]);
}
/* NUMBER PLATES you can read: three letters and three digits in a 3 x 5 block font (runs of blocks are merged into one quad), black ink on a white plate with a dark frame.
   The ink has its own material: the shader fades it into the plate at a distance, before the strokes get thinner than a pixel. */
const CGFONT = {
  0: 31599,
  1: 11415,
  2: 25255,
  3: 25230,
  4: 23497,
  5: 31118,
  6: 14831,
  7: 29330,
  8: 31727,
  9: 31694,
  A: 11245,
  B: 27566,
  C: 14627,
  D: 27502,
  E: 31143,
  F: 31140,
  G: 14699,
  H: 23533,
  I: 29847,
  J: 4714,
  K: 23469,
  L: 18727,
  M: 24557,
  N: 27501,
  O: 11114,
  P: 27556,
  Q: 11123,
  R: 27565,
  S: 14478,
  T: 29842,
  U: 23407,
  V: 23402,
  W: 23549,
  X: 23213,
  Y: 23186,
  Z: 29351
};
function cgPlateText(o) {
  if (o.plate) return String(o.plate).toUpperCase();
  const nm = String(o._name || 'RCR')
      .toUpperCase()
      .replace(/[^A-Z]/g, ''),
    cons = nm.replace(/[AEIOU]/g, ''),
    l = (cons.length >= 3 ? cons : nm + 'XXX').slice(0, 3),
    h = (Math.round((o.L || 4.5) * 1000 + (o.W || 1.9) * 777 + (o.H || 1.2) * 313) % 900) + 100;
  return l + ' ' + h;
}
function cgPlate(mb, cx, cy, cz, dir, txt) {
  cgBox(mb, cx, cy, cz, 0.265, 0.076, 0.006, CGM.trim, 0);
  cgBox(mb, cx, cy, cz + dir * 0.0012, 0.255, 0.066, 0.006, CGM.plate, 0);
  const z = cz + dir * 0.0078,
    sx = dir > 0 ? 1 : -1,
    pw = 0.0185,
    ph = 0.021,
    adv = 0.071,
    n = txt.length,
    x0 = -(n * adv - 0.0155) / 2;
  for (let g = 0; g < n; g++) {
    const bits = CGFONT[txt[g]];
    if (!bits) continue;
    const gx = x0 + g * adv;
    for (let r = 0; r < 5; r++) {
      let c = 0;
      while (c < 3) {
        if (!((bits >> (14 - (r * 3 + c))) & 1)) {
          c++;
          continue;
        }
        let c1 = c;
        while (c1 < 2 && (bits >> (14 - (r * 3 + c1 + 1))) & 1) c1++;
        const xa = gx + c * pw,
          xb = gx + (c1 + 1) * pw,
          ya = cy + (2.5 - r) * ph,
          yb = ya - ph;
        cgQuadZ(mb, cx + sx * xa, yb, cx + sx * xb, ya, z, dir, CGM.ink);
        c = c1 + 1;
      }
    }
  }
}
function cgDetails(S, mb, opt) {
  const L = S.L,
    hw = S.W / 2,
    lights = {};
  /* ---- front lights ---- */
  const hy = S.nose + 0.03,
    hx = S.hw0 * 0.66;
  for (const sg of [-1, 1]) {
    if (S.head == 'round') {
      const p = S.near(sg * hx, hy + 0.02, S.zs(0.2));
      cgLamp(mb, p, 0.105, 0.105, 0, CGM.head, 0);
    } else if (S.head == 'oval') {
      const p = S.near(sg * hx * 0.95, hy + 0.01, S.zs(0.2));
      cgLamp(mb, p, 0.15, 0.075, sg * 0.25, CGM.head, 0);
    } else if (S.head == 'slit') {
      const p = S.near(sg * hx * 0.95, hy + 0.03, S.zs(0.22));
      cgLamp(mb, p, 0.24, 0.05, sg * 0.32, CGM.head, 1);
    } else if (S.head == 'led') {
      const p = S.near(sg * hx * 0.9, hy + 0.04, S.zs(0.22));
      cgLamp(mb, p, 0.2, 0.06, sg * 0.28, CGM.head, 1);
      const p2 = S.near(sg * hx * 0.9, hy - 0.02, S.zs(0.22));
      cgDisc(mb, p2, 0.12, 0.015, CGM.head, 12, 0.009, sg * 0.28);
    } else if (S.head == 'twin') {
      for (const dx of [-0.085, 0.115]) {
        const p = S.near(sg * (hx * 0.95 + dx), hy + 0.02, S.zs(0.2));
        cgLamp(mb, p, 0.07, 0.07, 0, CGM.head, 0);
      }
    } /* two round lamps a side */ else if (S.head == 'blade') {
      const pts = [];
      for (let k = 0; k < 6; k++) pts.push(S.near(sg * (hx - 0.22 + 0.085 * k), hy + 0.012 + 0.016 * k, S.zs(0.2 + 0.035 * k)));
      cgStrip(mb, pts, 0.04, CGM.trim, 0.005);
      cgStrip(mb, pts, 0.02, CGM.head, 0.0075);
      cgLamp(mb, S.near(sg * hx * 0.78, hy - 0.055, S.zs(0.15)), 0.045, 0.045, 0, CGM.head, 0);
    } /* a thin light blade sweeping up and back, a small projector under it */ else if (S.head == 'tri') {
      for (let k = 0; k < 3; k++) {
        const p = S.near(sg * (hx - 0.14 + 0.135 * k), hy + 0.012 + 0.012 * k, S.zs(0.2 + 0.03 * k));
        cgRect(mb, p, 0.058, 0.04, CGM.trim, 0.004, sg * 0.2);
        cgRect(mb, p, 0.046, 0.028, CGM.head, 0.0065, sg * 0.2);
      }
    } /* three square lamps in a row */ else if (S.head == 'box') {
      const p = S.near(sg * hx * 0.95, hy + 0.02, S.zs(0.18));
      cgRect(mb, p, 0.18, 0.075, CGM.chrome, 0.004, 0);
      cgRect(mb, p, 0.165, 0.062, CGM.grille, 0.0055, 0);
      for (const dx of [-0.08, 0.08]) cgLamp(mb, S.near(sg * (hx * 0.95 + dx), hy + 0.02, S.zs(0.18)), 0.052, 0.052, 0, CGM.head, 0);
    } /* a rectangular housing with two lamps */ else if (S.head == 'pop') {
      const p = S.near(sg * hx * 0.8, S.hood * 0.88, S.zs(S.cowl * 0.34));
      cgLamp(mb, p, 0.12, 0.06, 0, CGM.head, 0);
    }
    /* an amber indicator at the outer corner */
    {
      const p3 = S.head != 'pop' ? S.near(sg * (hx + 0.16), hy - 0.012, S.zs(0.17)) : S.near(sg * (hx + 0.12), S.nose * 0.55, S.zs(0.1));
      cgDisc(mb, p3, 0.05, 0.013, CGM.amber, 10, 0.0085, sg * 0.45);
    }
  }
  lights.hx = hx;
  lights.hy = hy;
  lights.hz = -L / 2 + 0.1;
  /* ---- front intake and side intakes ---- */
  if (S.intake != 'none') {
    const p = S.near(0, S.sill + 0.13, S.zs(0.1));
    const wI = S.intake == 'wide' ? 0.62 : S.intake == 'mid' ? 0.42 : 0.3;
    cgDisc(mb, p, hw * wI, 0.1, CGM.grille, 18, 0.005);
    for (const sg of [-1, 1]) {
      const q = S.near(sg * hw * 0.82, S.sill + 0.1, S.zs(0.14));
      cgDisc(mb, q, 0.09, 0.06, CGM.grille, 10, 0.005, sg * 0.3);
    }
  }
  if (S.duct) {
    const p = S.near(0, S.hood, S.zs(S.cowl * 0.55));
    cgDisc(mb, p, 0.12, 0.2, CGM.grille, 12, 0.004);
  } /* a bonnet vent */
  /* ---- side intakes behind the doors (mid-engine cars) ---- */
  if (S.sideIntake) {
    for (const sg of [-1, 1]) {
      const s = S.roofR + 0.1,
        y = cgTopAt(S, s, hw * 0.85) - 0.18,
        p = S.near(sg * hw * 0.97, y, S.zs(s));
      cgDisc(mb, p, S.sideIntake * 0.55, 0.045, CGM.grille, 12, 0.005, -0.3 * sg);
    }
  }
  /* ---- door lines ---- */
  if (opt.lo)
    for (const sg of [-1, 1]) {
      const x0 = S.near(sg * hw * 0.96, S.sill + 0.4, S.zs(S.cowl + 0.05)),
        pts = [];
      for (let k = 0; k <= 18; k++) {
        const y = S.sill + 0.2 + k * 0.03,
          s = S.cowl + 0.05 + k * 0.0033;
        pts.push(cgSide(S, s, y, sg));
      }
      cgStrip(mb, pts, 0.011, CGM.trim, 0.007);
      void x0;
    }
  /* ---- rear lights ---- */
  const tz = S.zs(L - 0.08),
    ty = S.deck - 0.06;
  const chips = (pts, r) => {
    for (const q of pts) cgDisc(mb, q, r, r, CGM.chrome, 8, 0.0095);
  }; /* the LED chips of a light bar */
  if (S.tail_ == 'bar') {
    const pts = cgRowAt(S, L - 0.1, ty, S.hwTail * 0.82, 9);
    cgStrip(mb, pts, 0.07, CGM.trim, 0.004);
    cgStrip(mb, pts, 0.05, CGM.tail, 0.0062);
    chips(pts, 0.0085);
    const pts2 = cgRowAt(S, L - 0.1, ty - 0.075, S.hwTail * 0.8, 9);
    cgStrip(mb, pts2, 0.018, CGM.tail, 0.005);
    const pts3 = cgRowAt(S, L - 0.1, ty - 0.11, S.hwTail * 0.78, 9);
    cgStrip(mb, pts3, 0.012, CGM.trim, 0.004);
  } else if (S.tail_ == 'round') {
    for (const sg of [-1, 1]) {
      const p = S.near(sg * S.hwTail * 0.64, ty, tz);
      cgLamp(mb, p, 0.08, 0.08, 0, CGM.tail, 2);
      cgDisc(mb, S.near(sg * S.hwTail * 0.64, ty - 0.09, tz), 0.02, 0.02, CGM.amber, 8, 0.008);
    }
  } else if (S.tail_ == 'quad') {
    for (const sg of [-1, 1])
      for (const dx of [0.5, 0.78]) {
        const p = S.near(sg * S.hwTail * dx, ty - 0.02, tz);
        cgLamp(mb, p, 0.062, 0.062, 0, CGM.tail, 2);
      }
  } else if (S.tail_ == 'slit') {
    for (const sg of [-1, 1]) {
      const p = S.near(sg * S.hwTail * 0.62, ty, tz);
      cgLamp(mb, p, 0.22, 0.035, sg * -0.12, CGM.tail, 1);
      const pp = [-0.6, -0.2, 0.2, 0.6].map(f => S.near(sg * S.hwTail * 0.62 + f * 0.2 * sg * -1, ty, tz));
      chips(pp, 0.008);
    }
  } else if (S.tail_ == 'wide') {
    const pts = cgRowAt(S, L - 0.1, ty + 0.02, S.hwTail * 0.9, 11);
    cgStrip(mb, pts, 0.09, CGM.trim, 0.004);
    cgStrip(mb, pts, 0.07, CGM.tail, 0.0062);
    chips(pts, 0.01);
    cgStrip(mb, cgRowAt(S, L - 0.1, ty - 0.07, S.hwTail * 0.88, 11), 0.016, CGM.tail, 0.005);
  } else if (S.tail_ == 'ring') {
    for (const sg of [-1, 1])
      for (const dx of [0.42, 0.74]) {
        const p = S.near(sg * S.hwTail * dx, ty - 0.01, tz);
        cgDisc(mb, p, 0.082, 0.082, CGM.trim, 16, 0.004);
        cgDisc(mb, p, 0.072, 0.072, CGM.tail, 16, 0.0058);
        cgDisc(mb, p, 0.048, 0.048, CGM.trim, 14, 0.0072);
        cgDisc(mb, p, 0.02, 0.02, CGM.tail, 8, 0.0086);
      }
  } /* afterburner rings: two hollow circles a side */ else if (S.tail_ == 'vert') {
    for (const sg of [-1, 1]) {
      const pts = [];
      for (let k = 0; k < 5; k++) pts.push(S.near(sg * S.hwTail * 0.86, ty + 0.05 - 0.055 * k, tz));
      cgStrip(mb, pts, 0.07, CGM.trim, 0.004);
      cgStrip(mb, pts, 0.045, CGM.tail, 0.0062);
      chips(pts, 0.008);
    }
  } /* upright blades at the corners */ else if (S.tail_ == 'dots') {
    for (const sg of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const p = S.near(sg * S.hwTail * (0.3 + 0.18 * k), ty, tz);
        cgDisc(mb, p, 0.047, 0.047, CGM.trim, 12, 0.004);
        cgDisc(mb, p, 0.037, 0.037, CGM.tail, 12, 0.006);
        cgDisc(mb, p, 0.012, 0.012, CGM.chrome, 6, 0.008);
      }
  } /* a row of four small round lamps a side */ else if (S.tail_ == 'slim') {
    const pts = cgRowAt(S, L - 0.1, ty + 0.03, S.hwTail * 0.93, 13);
    cgStrip(mb, pts, 0.034, CGM.trim, 0.004);
    cgStrip(mb, pts, 0.018, CGM.tail, 0.0062);
    for (const sg of [-1, 1]) cgRect(mb, S.near(sg * S.hwTail * 0.8, ty - 0.06, tz), 0.07, 0.022, CGM.tail, 0.006, 0);
  } /* one hair-thin blade right across, a small block under each end */ else if (S.tail_ == 'slash') {
    for (const sg of [-1, 1])
      for (let k = 0; k < 3; k++) {
        const p = S.near(sg * S.hwTail * (0.4 + 0.2 * k), ty - 0.005, tz);
        cgRect(mb, p, 0.03, 0.075, CGM.trim, 0.004, sg * -0.5);
        cgRect(mb, p, 0.019, 0.062, CGM.tail, 0.0062, sg * -0.5);
      }
  } /* three slanted slashes a side */ else if (S.tail_ == 'block') {
    for (const sg of [-1, 1]) {
      const p = S.near(sg * S.hwTail * 0.66, ty - 0.01, tz);
      cgRect(mb, p, 0.17, 0.07, CGM.trim, 0.004, 0);
      cgRect(mb, p, 0.155, 0.056, CGM.tail, 0.0062, 0);
      cgRect(mb, p, 0.155, 0.006, CGM.trim, 0.0075, 0);
      cgRect(mb, S.near(sg * S.hwTail * 0.4, ty - 0.01, tz), 0.04, 0.056, CGM.amber, 0.0064, 0);
    }
  } /* big rectangular clusters, split by a bar, an amber block inboard */
  lights.tx = S.hwTail * 0.64;
  lights.ty = ty;
  lights.tz = L / 2 - 0.08;
  /* ---- engine cover louvres ---- */
  if (S.louvres) {
    for (let k = 0; k < S.louvres; k++) {
      const s = S.roofR + 0.08 + k * 0.13,
        pts = [];
      for (let q = 0; q < 7; q++) {
        const x = -hw * 0.4 + (hw * 0.8 * q) / 6;
        pts.push(S.near(x, cgTopAt(S, s, x), S.zs(s)));
      }
      cgStrip(mb, pts, 0.028, CGM.grille, 0.004);
    }
  }
  /* ---- mirrors ---- */
  if (S.mirror) {
    for (const sg of [-1, 1]) {
      const s = S.cowl + 0.28,
        x = hw * S.gw + 0.1,
        y = cgTopAt(S, s, hw * S.gw) + 0.12;
      mb.cur = sg > 0 ? 7 : 8;
      cgBox(mb, sg * x, y, S.zs(s), 0.055, 0.04, 0.07, CGM.paint, 0);
      cgBox(mb, sg * (x - 0.05), y - 0.075, S.zs(s) + 0.02, 0.03, 0.03, 0.02, CGM.trim, 0);
      cgBox(mb, sg * x, y, S.zs(s) + 0.0715, 0.048, 0.033, 0.003, CGM.carbon, 0);
      cgBox(mb, sg * (x - 0.07), y - 0.045, S.zs(s) + 0.02, 0.045, 0.012, 0.014, CGM.trim, 0);
      mb.cur = 0;
    }
  }
  /* ---- roof rails (SUVs) ---- */
  if (S.roofRails) {
    const sm = (S.roofF + S.roofR) / 2,
      x = S.curves.half(sm) * S.gw * S.gt * 0.66,
      z0 = S.zs(S.roofF + 0.15),
      z1 = S.zs(S.roofR - 0.1);
    for (const sg of [-1, 1]) {
      cgBox(mb, sg * x, S.H + 0.008, (z0 + z1) / 2, 0.02, 0.018, Math.abs(z1 - z0) / 2, CGM.chrome, 0);
      for (const f of [0, 1]) cgBox(mb, sg * x, S.H - 0.01, z0 + (z1 - z0) * f, 0.024, 0.03, 0.02, CGM.trim, 0);
    }
  }
  /* ---- spoiler / wing ---- */
  const dz = S.zs(L - 0.2);
  if (S.wing == 'duck') {
    cgBox(mb, 0, S.deck + 0.04, S.zs(L - 0.16), S.hwTail * 0.78, 0.035, 0.1, CGM.paint, 0.15);
  } else if (S.wing == 'lip') {
    cgBox(mb, 0, S.deck + 0.015, S.zs(L - 0.08), S.hwTail * 0.8, 0.018, 0.05, CGM.carbon, 0.0);
    cgBox(mb, 0, S.deck + 0.04, S.zs(L - 0.05), S.hwTail * 0.8, 0.01, 0.025, CGM.carbon, -0.5);
  } /* a lip with a kick */ else if (S.wing == 'gt' || S.wing == 'big') {
    const big = S.wing == 'big',
      hy2 = S.deck + (big ? 0.36 : 0.24),
      ww = S.hwTail * (big ? 0.98 : 0.9),
      ch = big ? 0.17 : 0.13;
    cgBox(mb, 0, hy2, S.zs(L - (big ? 0.28 : 0.22)), ww, 0.012, ch, CGM.carbon, -0.1);
    cgBox(
      mb,
      0,
      hy2 + 0.045,
      S.zs(L - (big ? 0.3 : 0.24)) - 0.02,
      ww * 0.97,
      0.008,
      ch * 0.55,
      CGM.carbon,
      -0.36
    ); /* two elements: the main plane and a flap above it */
    for (const sg of [-1, 1]) {
      cgBox(mb, sg * ww, hy2 + 0.02, S.zs(L - (big ? 0.28 : 0.22)), 0.012, big ? 0.14 : 0.1, ch + 0.04, CGM.carbon, -0.05);
      cgBox(
        mb,
        sg * S.hwTail * 0.5,
        S.deck + (hy2 - S.deck) / 2,
        S.zs(L - (big ? 0.3 : 0.24)),
        0.028,
        (hy2 - S.deck) / 2 + 0.01,
        0.05,
        CGM.carbon,
        0
      );
    }
  }
  /* ---- aero: a splitter that sticks out in front, blades along the sills, canards, a tall-finned diffuser ---- */
  if (S.splitter) {
    const zf = S.zs(0.0),
      sw = S.hw0 * 0.96;
    cgBox(mb, 0, S.sill + 0.012, zf + 0.045, sw, 0.014, 0.1, CGM.carbon, 0.03); /* the splitter plate */
    for (const sg of [-1, 1]) {
      cgBox(mb, sg * (sw - 0.01), S.sill + 0.04, zf + 0.06, 0.016, 0.045, 0.1, CGM.carbon, 0); /* its end fences */
      const zm = S.zs(S.fo + S.wb * 0.5),
        hl = Math.max(0.3, S.wb * 0.5 - S.rf - S.rr * 0.5 - 0.2),
        xs = S.curves.half(S.fo + S.wb * 0.5) * (1 - 0.0) - 0.02;
      cgBox(mb, sg * xs, S.sill + 0.02, zm, 0.034, 0.014, hl, CGM.carbon, 0);
      cgBox(mb, sg * (xs + 0.012), S.sill + 0.045, zm, 0.012, 0.035, hl * 0.95, CGM.carbon, 0);
    }
  } /* side blades */
  /* ---- diffuser and exhaust ---- */
  if (S.diff) {
    cgBox(mb, 0, S.sill + 0.07, S.zs(L - 0.27), S.hwTail * 0.66, 0.012, 0.15, CGM.carbon, -0.15);
    for (let k = -3; k <= 3; k++) cgBox(mb, k * S.hwTail * 0.2, S.sill + 0.1, S.zs(L - 0.28), 0.009, 0.06, 0.14, CGM.carbon, -0.15);
    cgBox(mb, 0, S.sill + 0.2, S.zs(L - 0.05), S.hwTail * 0.7, 0.012, 0.03, CGM.carbon, 0);
  }
  if (S.rearVent !== 0 && !opt.lo)
    cgDisc(
      mb,
      S.near(0, S.sill + 0.69, S.zs(L - 0.05)),
      S.hwTail * 0.46,
      0.055,
      CGM.grille,
      18,
      0.004
    ); /* a vent panel between the lights and the diffuser */
  const ex = S.exh || 0;
  for (let k = 0; k < ex; k++) {
    const px =
        ex == 1 ? S.exhOff || 0 : S.exhS == 'center' ? (k - (ex - 1) / 2) * 0.15 : (k % 2 ? 1 : -1) * (S.hwTail * (0.52 + 0.12 * (k >> 1))),
      py = S.sill + 0.13 + (S.exhS == 'high' ? 0.28 : 0);
    cgCylZ(mb, px, py, S.zs(L - 0.09), S.zs(L + 0.03), 0.042, CGM.exh, 12);
    cgCylZ(mb, px, py, S.zs(L + 0.012), S.zs(L + 0.036), 0.049, CGM.chrome, 14);
  }
  S._lights = lights;
}
/* a torus (the steering wheel) */
function cgTorus(mb, cx, cy, cz, R, r, tilt, m) {
  const n = 14,
    k = 6,
    ct = Math.cos(tilt),
    st = Math.sin(tilt),
    rows = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      ca = Math.cos(a),
      sa = Math.sin(a),
      row = [];
    for (let j = 0; j < k; j++) {
      const b = (j / k) * Math.PI * 2,
        cb = Math.cos(b),
        sb = Math.sin(b),
        rx = ca * (R + r * cb),
        ry = sa * (R + r * cb),
        rz = r * sb,
        ny = sa * cb;
      row.push(mb.v(cx + rx, cy + ry * ct - rz * st, cz + ry * st + rz * ct, ca * cb, ny * ct - sb * st, ny * st + sb * ct, m));
    }
    rows.push(row);
  }
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n;
    for (let j = 0; j < k; j++) {
      const j2 = (j + 1) % k;
      mb.q(rows[i][j], rows[i2][j], rows[i2][j2], rows[i][j2]);
    }
  }
}
/* the inside: dashboard, steering wheel, seats (seen through the tinted glass) */
function cgInterior(S, mb) {
  const M = CGM.inter,
    hw = S.curves.half(S.cowl) * S.gw,
    sCab = (S.cowl + S.roofR) / 2 + 0.18,
    belt = cgTopAt(S, sCab, hw * 0.5) - 0.03,
    sx = Math.min(0.42, hw * 0.55),
    drv = S.lhd ? -1 : 1,
    room = Math.max(0.2, S.H - belt - 0.1);
  /* the seats sit low (their lower half is under the body line); only the backrest and the headrest show through the windows */
  /* the seats must fit under the roof: on a low car the backrest and headrest are scaled down to stay 6 cm below the glass */
  const seat = (x, sz) => {
    const y0 = belt - 0.3,
      k = Math.min(1, Math.max(0.35, (S.H - 0.06 - y0) / (0.64 + 0.075)));
    cgBox(mb, x, y0 + 0.05, S.zs(sz), 0.23, 0.05, 0.25, M, 0);
    cgBox(mb, x, y0 + 0.3 * k, S.zs(sz + 0.26), 0.22, 0.27 * k, 0.06, M, -0.28);
    cgBox(mb, x, y0 + 0.64 * k, S.zs(sz + 0.33), 0.085, 0.075 * k, 0.045, M, -0.28);
  };
  if (S.seat == 'centre') seat(0, sCab);
  else {
    seat(-sx, sCab);
    seat(sx, sCab);
  }
  const sD = S.cowl + 0.2,
    yD = cgTopAt(S, sD, 0);
  cgBox(mb, 0, yD - 0.07, S.zs(sD), hw * 0.82, 0.05, 0.2, M, 0.08);
  cgBox(mb, drv * sx, yD - 0.03, S.zs(sD + 0.05), 0.26, 0.04, 0.1, M, 0); /* dash and instrument hood */
  cgBox(mb, 0, belt - 0.05, S.zs(sCab + 0.02), 0.06, 0.07, 0.34, M, 0); /* the centre console */
  cgTorus(mb, S.seat == 'centre' ? 0 : drv * sx, yD + Math.min(0.16, room * 0.45), S.zs(sD + 0.34), 0.14, 0.014, 0.55, M);
  cgBox(mb, 0, belt - 0.04, S.zs(S.rearS - 0.1), hw * 0.8, 0.04, 0.1, M, 0);
} /* the wheel, the rear shelf */
/* panel gaps, window trim, door handles, fuel cap, badges, plates, grille, daytime lights, vents, scoops, buttresses, fins */
function cgDetails2(S, mb, opt) {
  const hw = S.W / 2,
    L = S.L,
    cs = S.curves;
  /* bonnet and engine-lid shut lines */
  {
    const hx = s => cs.half(s) * 0.72,
      s0 = S.cowl - 0.04,
      s1 = 0.4,
      sl0 = S.rearS + 0.2;
    S._seam = [0, 0, 0, 0, S.zs(s1), S.zs(s0), hx(s1), hx(s0), S.zs(sl0), cs.half(sl0) * 0.7, 0, 0];
  }
  if (opt.lo) {
    const hx = s => cs.half(s) * 0.72,
      s0 = S.cowl - 0.04,
      s1 = 0.4,
      left = [],
      right = [],
      front = [];
    for (let k = 0; k <= 8; k++) {
      const s = s0 - ((s0 - s1) * k) / 8;
      left.push(cgSurf(S, s, -hx(s)));
      right.push(cgSurf(S, s, hx(s)));
    }
    for (let k = 0; k <= 6; k++) front.push(cgSurf(S, s1, -hx(s1) + (2 * hx(s1) * k) / 6));
    cgStrip(mb, left, 0.012, CGM.trim, 0.008);
    cgStrip(mb, right, 0.012, CGM.trim, 0.008);
    cgStrip(mb, front, 0.012, CGM.trim, 0.008);
    const sl = S.rearS + 0.2,
      h2 = s => cs.half(s) * 0.7,
      lid = [];
    for (let k = 0; k <= 6; k++) lid.push(cgSurf(S, sl, -h2(sl) + (2 * h2(sl) * k) / 6));
    cgStrip(mb, lid, 0.012, CGM.trim, 0.008);
  }
  /* doors: the cut lines, the handle */
  const sCab = (S.cowl + S.roofR) / 2,
    yB = cgTopAt(S, sCab, cs.half(sCab) * S.gw) - 0.03,
    doorF = S.cowl + 0.16,
    doorR = S.roofR + 0.12,
    y0 = S.sill + 0.2;
  S._seam[0] = S.zs(doorF);
  S._seam[1] = S.zs(doorR);
  S._seam[2] = y0;
  S._seam[3] = yB;
  for (const sg of [-1, 1]) {
    const line = pts => {
      if (opt.lo) cgStrip(mb, pts, 0.019, CGM.trim, 0.017);
    };
    const NL = Array.from(
      {length: 25},
      (_, k) => k / 24
    ); /* dense samples: a few points straight across the shoulder crease would sink into it and the line would be dashed */
    line(NL.map(k => cgSide(S, doorF, y0 + (yB - y0) * k, sg)));
    line(NL.map(k => cgSide(S, doorR, y0 + (yB - y0) * k, sg)));
    line(NL.map(k => cgSide(S, doorF + (doorR - doorF) * k, y0, sg)));
    cgStrip(
      mb,
      [cgSide(S, doorR - 0.3, yB - 0.09, sg), cgSide(S, doorR - 0.12, yB - 0.09, sg)],
      0.028,
      S.chromeTrim ? CGM.chrome : CGM.trim,
      0.004
    );
    /* window trim along the bottom edge of the side glass */
    const G = S._gh,
      tp = [];
    if (G)
      for (let i = 0; i < G.ni; i++) {
        const s = G.ss[i];
        if (s < doorF + 0.1 || s > S.rearS - 0.3) continue;
        const j = sg < 0 ? 0 : G.nj - 1,
          k = (i * G.nj + j) * 3;
        tp.push({x: G.P[k], y: G.P[k + 1], z: G.P[k + 2], nx: sg, ny: 0.2, nz: 0});
      }
    if (tp.length > 1) cgStrip(mb, tp, 0.03, S.chromeTrim ? CGM.chrome : CGM.trim, 0.004);
    /* the roof rail: a dark strip along the top of the side glass, so the glasshouse has a frame */
    const tr = [];
    if (G)
      for (let i = 0; i < G.ni; i++) {
        const s = G.ss[i];
        if (s < doorF + 0.05 || s > S.rearS - 0.25) continue;
        const j = sg < 0 ? G.K2 : G.nj - 1 - G.K2,
          k = (i * G.nj + j) * 3;
        tr.push({x: G.P[k], y: G.P[k + 1], z: G.P[k + 2], nx: sg * 0.75, ny: 0.66, nz: 0});
      }
    if (tr.length > 1) cgStrip(mb, tr, 0.034, CGM.trim, 0.005);
    cgDisc(mb, cgSide(S, L - 0.95, yB - 0.12, sg), 0.065, 0.065, CGM.trim, 10, 0.004); /* the fuel flap */
  }
  /* badges and plates */
  cgDisc(mb, S.near(0, S.nose + 0.02, S.zs(0.14)), 0.035, 0.035, CGM.chrome, 10, 0.006);
  cgDisc(mb, S.near(0, S.deck - 0.1, S.zs(L - 0.1)), 0.035, 0.035, CGM.chrome, 10, 0.006);
  if (S.plates) {
    /* the front plate stands on the nose tip; the rear one on the tail face */ const pn = S.near(0, S.sill + 0.2, S.zs(0.02)),
      pf = {x: 0, y: Math.max(S.sill + 0.1, Math.min(pn.y, S.sill + 0.2)), z: Math.min(pn.z, S.zs(0.03)) - 0.012},
      pr = S.near(0, S.sill + 0.43, S.zs(L - 0.08));
    const txt = cgPlateText(S);
    S._plate = txt;
    cgPlate(mb, pf.x, pf.y, pf.z - 0.01, -1, txt);
    cgPlate(mb, pr.x, pr.y, pr.z + 0.01, 1, txt);
  }
  /* the grille */
  const ny = S.nose - 0.2;
  if (S.grille == 'wide') {
    const p = S.near(0, S.sill + 0.2, S.zs(0.12));
    cgDisc(mb, p, hw * 0.46, 0.1, CGM.grille, 18, 0.005);
    for (const k of [-1, 0, 1])
      cgStrip(
        mb,
        [-3, -2, -1, 0, 1, 2, 3].map(q => S.near(q * hw * 0.13, S.sill + 0.2 + k * 0.04, S.zs(0.12))),
        0.012,
        CGM.chrome,
        0.007
      );
  } else if (S.grille == 'twin') {
    for (const sg of [-1, 1]) {
      const p = S.near(sg * 0.2, ny + 0.1, S.zs(0.1));
      cgDisc(mb, p, 0.2, 0.09, CGM.chrome, 14, 0.004);
      cgDisc(mb, p, 0.18, 0.075, CGM.grille, 14, 0.007);
    }
  } else if (S.grille == 'horseshoe') {
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const a = (Math.PI * k) / 10,
        x = Math.cos(a) * 0.26,
        y = ny + 0.1 + Math.sin(a) * 0.2 - 0.07;
      pts.push(S.near(x, y, S.zs(0.1)));
    }
    cgStrip(mb, pts, 0.02, CGM.chrome, 0.006);
    cgDisc(mb, S.near(0, ny + 0.09, S.zs(0.1)), 0.22, 0.14, CGM.grille, 16, 0.004);
  } else if (S.grille == 'kidney') {
    /* two upright kidneys with a chrome rim, a little tilted in at the top (BMW) */
    for (const sg of [-1, 1]) {
      const cx = sg * 0.145,
        cy = ny + 0.12;
      cgDisc(mb, S.near(cx, cy, S.zs(0.1)), 0.115, 0.088, CGM.chrome, 16, 0.004, sg * 0.12);
      cgDisc(mb, S.near(cx, cy, S.zs(0.1)), 0.097, 0.071, CGM.grille, 16, 0.007, sg * 0.12);
    }
  } else if (S.grille == 'slit') {
    cgDisc(mb, S.near(0, S.sill + 0.2, S.zs(0.1)), hw * 0.36, 0.032, CGM.grille, 14, 0.005);
  }
  /* daytime running lights over the headlights */
  if (S.drl) {
    for (const sg of [-1, 1]) {
      const hx = S.hw0 * 0.66,
        pts = [];
      for (let k = 0; k < 5; k++) pts.push(S.near(sg * (hx - 0.12 + 0.06 * k), S.nose + 0.095, S.zs(0.2)));
      cgStrip(mb, pts, 0.014, CGM.head, 0.008);
    }
  }
  /* the Bugatti C: a bright line that starts on the roof behind the door, swings round the back of the cabin and runs forward along the sill */
  if (S.cline) {
    for (const sg of [-1, 1]) {
      const s0 = S.roofR - 0.8,
        y0 = (S.H * 0.9 + S.sill + 0.16) / 2,
        ry = (S.H * 0.9 - S.sill - 0.16) / 2,
        rx = 0.7,
        pts = [];
      for (let k = 0; k <= 18; k++) {
        const t = (-Math.PI / 2) * 1.12 + (k / 18) * Math.PI * 1.2,
          ss = s0 + rx * Math.cos(t) - (t > 1.2 ? (t - 1.2) * 2.2 : 0),
          y = y0 - ry * Math.sin(t);
        pts.push(S.near(sg * (S.W / 2 + 0.4), y, S.zs(ss)));
      }
      cgStrip(mb, pts, 0.04, CGM.chrome, 0.012);
    }
  }
  /* fender gills, scoop, canards, shark fin, buttresses */
  if (S.gills) {
    for (const sg of [-1, 1])
      for (let k = 0; k < S.gills; k++)
        cgStrip(
          mb,
          [cgSide(S, S.fo + 0.45 + k * 0.06, S.sill + 0.5, sg), cgSide(S, S.fo + 0.7 + k * 0.06, S.sill + 0.44, sg)],
          0.02,
          CGM.under,
          0.004
        );
  }
  if (S.scoop) {
    const sT = S.cowl * 0.55,
      p = cgSurf(S, sT, 0);
    cgBox(mb, 0, p.y + 0.04, p.z, 0.14, 0.045, 0.2, CGM.paint, 0);
    cgDisc(mb, {x: 0, y: p.y + 0.05, z: p.z - 0.2, nx: 0, ny: 0, nz: -1}, 0.1, 0.03, CGM.under, 10, 0.003);
  }
  if (S.canards) {
    for (const sg of [-1, 1]) cgBox(mb, sg * hw * 0.8, S.sill + 0.12, S.zs(0.34), 0.09, 0.007, 0.06, CGM.carbon, 0.25 * sg);
  }
  if (S.shark) cgBox(mb, 0, S.H + 0.035, S.zs(S.roofR - 0.05), 0.007, 0.045, 0.3, CGM.paint, -0.05);
  if (S.buttress) {
    for (const sg of [-1, 1]) {
      const x = sg * (cs.half(S.rearS) * S.gw * 0.55 + hw * 0.3),
        y1 = S.H - 0.1,
        z1 = S.zs(S.roofR + 0.1),
        y2 = S.deck + 0.01,
        z2 = S.zs(S.rearS + 0.2),
        dy = y2 - y1,
        dz = z2 - z1,
        len = Math.hypot(dy, dz);
      cgBox(mb, x, (y1 + y2) / 2, (z1 + z2) / 2, 0.035, 0.02, len / 2, CGM.paint, -Math.atan2(dy, dz));
    }
  }
}
