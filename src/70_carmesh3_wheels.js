/* ===== wheels, parts, final assembly (split out of 70_carmesh.js; the build joins the files in name order) ===== */
/* ---------------- wheels: tyre, rim with spokes, brake disc, caliper; axis along x, the outer face at +x ---------------- */
/* the player's bought wheel look (53_upg2_style.js), set only while carInstall builds the player's car: a rim design (which also gives a Close Call car the full
   detail wheel) and a sidewall stripe */
let CGW_OVR = null;
function cgWheel(R, w, rimR, spokes, style, rimCol, lo, tread) {
  const O = CGW_OVR;
  if (O && O.style) {
    style = O.style[0];
    spokes = O.style[1];
    lo = 0;
  }
  const mb = new CGB(),
    seg = lo ? (lo == 2 ? 14 : 10) : 32;
  const revolve = (prof, m) => {
    const ni = prof.length,
      P = new Float32Array(ni * seg * 3),
      ctr = new Float32Array(ni * 3);
    for (let i = 0; i < ni; i++) {
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2,
          k = (i * seg + j) * 3;
        P[k] = prof[i][1];
        P[k + 1] = Math.cos(a) * prof[i][0];
        P[k + 2] = Math.sin(a) * prof[i][0];
      }
      ctr[i * 3] = prof[i][1];
    }
    const Nn = cgGridNormals(P, ni, seg, true, ctr),
      ids = [];
    for (let i = 0; i < ni; i++) {
      const row = [];
      for (let j = 0; j < seg; j++) {
        const k = (i * seg + j) * 3;
        row.push(mb.v(P[k], P[k + 1], P[k + 2], Nn[k], Nn[k + 1], Nn[k + 2], m));
      }
      ids.push(row);
    }
    for (let i = 0; i < ni - 1; i++)
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        mb.q(ids[i][j], ids[i][j1], ids[i + 1][j1], ids[i + 1][j]);
      }
  };
  const sw = R - rimR,
    h = w / 2;
  /* the sidewall stripe: a flat ring standing just proud of the outer sidewall */
  const stripe = x => {
    if (!O || !O.stripe) return;
    const r0 = rimR + sw * 0.6,
      r1 = rimR + sw * 0.74,
      n = 40,
      a0 = [],
      a1 = [];
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2,
        ca = Math.cos(a),
        sa = Math.sin(a);
      a0.push(mb.v(x, ca * r0, sa * r0, 1, 0, 0, CGM.tside));
      a1.push(mb.v(x, ca * r1, sa * r1, 1, 0, 0, CGM.tside));
    }
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      mb.q(a0[j], a1[j], a1[k], a0[k]);
      mb.q(a0[k], a1[k], a1[j], a0[j]); /* both windings: it shows whichever way the car's culling is set */
    }
  };
  if (lo) {
    revolve(
      [
        [rimR * 0.97, -h * 0.9],
        [R - 0.012, -h * 0.95],
        [R, -h * 0.45],
        [R, h * 0.45],
        [R - 0.012, h * 0.95],
        [rimR * 0.97, h * 0.9]
      ],
      CGM.rubber
    );
    if (lo == 2) {
      revolve(
        [
          [rimR * 0.97, h * 0.9],
          [rimR * 0.5, h * 0.92],
          [0, h * 0.94]
        ],
        CGM.under
      );
      revolve(
        [
          [rimR * 1.0, h * 0.85],
          [rimR * 0.96, h * 0.97],
          [rimR * 0.9, h * 0.97]
        ],
        CGM.rim
      ); /* a dark dish, a bright rim lip, five spokes */
      const nsp = spokes > 4 && spokes < 9 ? spokes : 5,
        xs = h * 0.975;
      for (let k = 0; k < nsp; k++) {
        const a = (k / nsp) * Math.PI * 2,
          ca = Math.cos(a),
          sa = Math.sin(a),
          r0 = rimR * 0.2,
          r1 = rimR * 0.93,
          w0 = 0.014,
          w1 = 0.026;
        const p = (r, wd) => [
          mb.v(xs, ca * r - sa * wd, sa * r + ca * wd, 1, 0, 0, CGM.rim),
          mb.v(xs, ca * r + sa * wd, sa * r - ca * wd, 1, 0, 0, CGM.rim)
        ];
        const A = p(r0, w0),
          B = p(r1, w1);
        mb.q(A[0], A[1], B[1], B[0]);
      }
      const hc = mb.v(xs, 0, 0, 1, 0, 0, CGM.rim),
        rg = [];
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        rg.push(mb.v(xs, Math.cos(a) * rimR * 0.2, Math.sin(a) * rimR * 0.2, 1, 0, 0, CGM.rim));
      }
      for (let k = 0; k < 8; k++) mb.t(hc, rg[k], rg[(k + 1) % 8]);
    } else
      revolve(
        [
          [rimR * 0.97, h * 0.9],
          [rimR * 0.5, h * 0.92],
          [0, h * 0.94]
        ],
        CGM.rim
      );
    stripe(h * 0.96);
    mb.rim = rimCol;
    return mb;
  }
  /* the tyre: a rounded sidewall with lettering ribs, a crown with three grooves */
  const g = 0.005,
    crown = [];
  for (const x of [-0.72, -0.5, -0.38, -0.26, -0.12, -0.0, 0.12, 0.26, 0.38, 0.5, 0.72])
    crown.push([R - (x == -0.38 || x == -0.0 || x == 0.38 ? g * (tread == 0 ? 0 : 1) : 0) - 0.002 * Math.abs(x), x * h]);
  revolve(
    [
      [rimR * 0.97, -h * 0.9],
      [rimR + sw * 0.28, -h * 0.985],
      [rimR + sw * 0.5, -h * 1.0],
      [rimR + sw * 0.56, -h * 0.985],
      [rimR + sw * 0.8, -h * 0.99],
      [R - 0.014, -h * 0.9]
    ].concat(crown, [
      [R - 0.014, h * 0.9],
      [rimR + sw * 0.8, h * 0.99],
      [rimR + sw * 0.56, h * 0.985],
      [rimR + sw * 0.5, h * 1.0],
      [rimR + sw * 0.28, h * 0.985],
      [rimR * 0.97, h * 0.9]
    ]),
    CGM.rubber
  );
  /* the rim: a deep barrel with a lip, then the face with its spokes */
  revolve(
    [
      [rimR * 0.97, h * 0.9],
      [rimR, h * 0.97],
      [rimR * 0.985, h * 0.82],
      [rimR * 0.9, h * 0.64],
      [rimR * 0.9, -h * 0.5]
    ],
    CGM.rim
  );
  const fx = h * 0.64;
  if (style == 'disc') {
    revolve(
      [
        [rimR * 0.9, fx],
        [rimR * 0.6, fx + 0.008],
        [0.05, fx + 0.02],
        [0, fx + 0.022]
      ],
      CGM.rim
    );
    for (let k = 0; k < spokes * 2; k++) {
      const a = (k / (spokes * 2)) * Math.PI * 2,
        ca = Math.cos(a),
        sa = Math.sin(a),
        r = rimR * 0.74;
      cgDiscW(mb, fx + 0.012, ca * r, sa * r, 0.028, CGM.under);
    }
  } else {
    const plate = (pts, x0, sd) => {
      const ids = [];
      for (const [r, t, a] of pts) {
        const ca = Math.cos(a),
          sa = Math.sin(a);
        ids.push(mb.v(x0, ca * r - sa * t, sa * r + ca * t, sd, 0, 0, CGM.rim));
      }
      mb.q(ids[0], ids[1], ids[2], ids[3]);
      return ids;
    };
    const n = style == 'mesh' ? spokes * 2 : spokes;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2,
        r0 = 0.055,
        r1 = rimR * 0.93;
      if (style == 'mesh') {
        for (const sg of [-1, 1]) {
          const sw2 = sg * 0.5;
          const pts = [
            [r0, -0.01, a],
            [r1, -0.014 + sw2 * 0.0, a + sg * 0.4],
            [r1, 0.014, a + sg * 0.4],
            [r0, 0.01, a]
          ];
          plate(pts, fx + 0.01, 1);
          plate(pts.slice().reverse(), fx - 0.012, -1);
        }
      } else if (style == 'turbine') {
        const pts = [
          [r0, -0.03, a],
          [r1, -0.04, a + 0.32],
          [r1, 0.04, a + 0.32],
          [r0, 0.03, a]
        ];
        plate(pts, fx + 0.012, 1);
        plate(pts.slice().reverse(), fx - 0.012, -1);
      } else if (style == 'split') {
        for (const sg of [-1, 1]) {
          const pts = [
            [r0, sg * 0.01 - 0.012, a + sg * 0.035],
            [r1, sg * 0.062 - 0.017, a],
            [r1, sg * 0.062 + 0.017, a],
            [r0, sg * 0.01 + 0.012, a + sg * 0.035]
          ];
          plate(pts, fx + 0.011, 1);
          plate(pts.slice().reverse(), fx - 0.012, -1);
        }
      } else {
        const wv = (r, t) => {
            const ca = Math.cos(a),
              sa = Math.sin(a);
            return [r, t, ca, sa];
          },
          V = (r, t, x, nx, ny, nz) => mb.v(x, Math.cos(a) * r - Math.sin(a) * t, Math.sin(a) * r + Math.cos(a) * t, nx, ny, nz, CGM.rim);
        /* a spoke with a ridge: two sloped faces, so it has a highlight line and a shadow side */
        const w0 = 0.026,
          w1 = 0.044,
          xr = fx + 0.03,
          xe = fx + 0.008,
          sl0 = Math.hypot(1, 0.5),
          n1 = [0.55, 0, 0.45],
          n2 = [0.55, 0, -0.45];
        const A0 = V(r0, -w0, xe, 0.5, 0, -0.7),
          A1 = V(r0, 0, xr, 1, 0, 0),
          A2 = V(r0, w0, xe, 0.5, 0, 0.7),
          B0 = V(r1, -w1, xe, 0.5, 0, -0.7),
          B1 = V(r1, 0, xr - 0.004, 1, 0, 0),
          B2 = V(r1, w1, xe, 0.5, 0, 0.7);
        mb.q(A0, A1, B1, B0);
        mb.q(A1, A2, B2, B1);
        const C0 = V(r0, -w0, fx - 0.012, -1, 0, 0),
          C2 = V(r0, w0, fx - 0.012, -1, 0, 0),
          D0 = V(r1, -w1, fx - 0.012, -1, 0, 0),
          D2 = V(r1, w1, fx - 0.012, -1, 0, 0);
        mb.q(C0, C2, D2, D0);
        void wv;
        void sl0;
        void n1;
        void n2;
        const pts = [
          [r0, -0.032, a],
          [r1, -0.058, a],
          [r1, 0.058, a],
          [r0, 0.032, a]
        ];
        /* the edge of the spoke, so it has a thickness */ const e = [
          [r0, 0.032, a],
          [r1, 0.058, a]
        ];
        const i0 = mb.v(
            fx + 0.012,
            Math.cos(a) * e[0][0] - Math.sin(a) * e[0][1],
            Math.sin(a) * e[0][0] + Math.cos(a) * e[0][1],
            0,
            0,
            1,
            CGM.rim
          ),
          i1 = mb.v(
            fx + 0.012,
            Math.cos(a) * e[1][0] - Math.sin(a) * e[1][1],
            Math.sin(a) * e[1][0] + Math.cos(a) * e[1][1],
            0,
            0,
            1,
            CGM.rim
          ),
          i2 = mb.v(
            fx - 0.012,
            Math.cos(a) * e[1][0] - Math.sin(a) * e[1][1],
            Math.sin(a) * e[1][0] + Math.cos(a) * e[1][1],
            0,
            0,
            1,
            CGM.rim
          ),
          i3 = mb.v(
            fx - 0.012,
            Math.cos(a) * e[0][0] - Math.sin(a) * e[0][1],
            Math.sin(a) * e[0][0] + Math.cos(a) * e[0][1],
            0,
            0,
            1,
            CGM.rim
          );
        mb.q(i0, i1, i2, i3);
      }
    }
    revolve(
      [
        [0.08, fx + 0.004],
        [0.075, fx + 0.02],
        [0.05, fx + 0.03],
        [0, fx + 0.032]
      ],
      CGM.rim
    ); /* the hub */
    revolve(
      [
        [rimR * 0.9, fx + 0.004],
        [rimR * 0.94, fx + 0.016],
        [rimR * 0.985, fx + 0.012],
        [rimR, fx]
      ],
      CGM.chrome
    ); /* a polished lip round the face */
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      cgDiscW(mb, fx + 0.026, Math.cos(a) * 0.052, Math.sin(a) * 0.052, 0.011, CGM.chrome);
    }
  } /* the lug nuts */
  /* brake disc (drilled) and caliper behind the spokes */
  revolve(
    [
      [rimR * 0.86, fx - 0.07],
      [rimR * 0.86, fx - 0.09],
      [0.07, fx - 0.09],
      [0.07, fx - 0.07]
    ],
    CGM.disc
  );
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2,
      r = rimR * 0.73;
    cgDiscW(mb, fx - 0.0695, Math.cos(a) * r, Math.sin(a) * r, 0.012, CGM.under);
  }
  const ca = 0.9;
  cgBox(mb, fx - 0.05, Math.cos(ca) * rimR * 0.72, Math.sin(ca) * rimR * 0.72, 0.04, 0.095, 0.065, CGM.caliper, 0);
  cgBox(mb, fx - 0.012, Math.cos(ca) * rimR * 0.72, Math.sin(ca) * rimR * 0.72, 0.012, 0.08, 0.05, CGM.caliper, 0);
  stripe(h * 1.004);
  mb.rim = rimCol;
  return mb;
}
/* a small flat disc facing +x on a wheel at (y, z) */
function cgDiscW(mb, x, y, z, r, m) {
  const c = mb.v(x, y, z, 1, 0, 0, m),
    ring = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ring.push(mb.v(x, y + Math.cos(a) * r, z + Math.sin(a) * r, 1, 0, 0, m));
  }
  for (let i = 0; i < 6; i++) mb.t(c, ring[i], ring[(i + 1) % 6]);
}
/* ---------------- the whole car ---------------- */
/* ---------------- the parts that can come off: bonnet, boot lid, two doors, two bumpers, two mirrors ----------------
   Parts are found by where a triangle is on the car (the same rules for every body), copied into vertices of their own (so a part can swing without tearing the body),
   and the opening behind a door, bonnet or boot lid gets a dark liner a few centimetres inside the skin (so an open door shows a dark cabin, not the other side of the paint).
   part ids: 0 the body, 1 bonnet, 2 boot lid, 3 door on the right (x > 0), 4 door on the left, 5 front bumper, 6 rear bumper, 7 right mirror, 8 left mirror */
function cgParts(S, mb, opt) {
  const L = S.L,
    cs = S.curves,
    fo = S.fo,
    wb = S.wb,
    P = mb.P,
    N = mb.N,
    M = mb.M,
    Pt = mb.Pt,
    half = s => cs.half(s);
  const rb = _cl(fo - S.rf - 0.1, 0.2, 0.46),
    rs = Math.min(L - 0.2, Math.max(L - 0.52, fo + wb + S.rr + 0.14)),
    hs0 = rb,
    hs1 = S.cowl - 0.04,
    ts0 = S.rearS + 0.02,
    ts1 = rs,
    dS0 = fo + S.rf + 0.12,
    dS1 = fo + wb - S.rr - 0.14;
  const okH = hs1 - hs0 > 0.3,
    okT = ts1 - ts0 > 0.3,
    okD = dS1 - dS0 > 0.6;
  const map = new Map(),
    dup = (v, p) => {
      const k = v * 16 + p;
      let r = map.get(k);
      if (r === undefined) {
        r = mb.v(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 3], N[v * 3 + 1], N[v * 3 + 2], M[v], mb.S[v]);
        Pt[r] = p;
        map.set(k, r);
      }
      return r;
    };
  const I = mb.I,
    nt = I.length,
    lin = new Map(),
    liner = [],
    nTri = nt / 3;
  /* which part a spot on the car belongs to (centre, average normal, material) */
  const classify = (cx, cy, cz, nx, ny, m) => {
    if (cy < S.sill + 0.03) return 0;
    const sd = cz + L / 2,
      ax = Math.abs(cx);
    if (sd < rb) return 5;
    if (sd > rs) return 6;
    if (
      okH &&
      sd >= hs0 &&
      sd <= hs1 &&
      ny > 0.25 &&
      m != CGM.glass &&
      ax <= half(sd) * (1 - S.tum) * 1.01 &&
      cy >= cgTopAt(S, sd, cx) - 0.06
    )
      return 1;
    if (
      okT &&
      sd >= ts0 &&
      sd <= ts1 &&
      ny > 0.25 &&
      m != CGM.glass &&
      ax <= half(sd) * (1 - S.tum) * 1.01 &&
      cy >= cgTopAt(S, sd, cx) - 0.06
    )
      return 2;
    if (okD && sd >= dS0 && sd <= dS1 && Math.abs(nx) > 0.5 && ax > 0.45 * half(sd) && cy > S.sill + 0.12 && m != CGM.head && m != CGM.tail)
      return cx > 0 ? 3 : 4;
    return 0;
  };
  /* triangles come in pairs (the two halves of a grid cell): a pair is classified as one, so the edge of a door follows the grid lines and is not a row of teeth */
  const cen = t => {
    const a = I[t],
      b = I[t + 1],
      c = I[t + 2];
    return [
      (P[a * 3] + P[b * 3] + P[c * 3]) / 3,
      (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3,
      (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3,
      (N[a * 3] + N[b * 3] + N[c * 3]) / 3,
      (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) / 3
    ];
  };
  const shares = (t, u) => {
    let k = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (I[t + i] == I[u + j]) k++;
    return k >= 2;
  };
  const cls = new Int8Array(nTri);
  for (let q = 0; q < nTri; q++) {
    const t = q * 3;
    if (Pt[I[t]] || Pt[I[t + 1]] || Pt[I[t + 2]] || M[I[t]] == CGM.inter) continue;
    if (q + 1 < nTri && !cls[q + 1] && shares(t, t + 3) && !Pt[I[t + 3]] && M[I[t + 3]] == M[I[t]]) {
      const u = cen(t),
        w = cen(t + 3),
        p = classify((u[0] + w[0]) / 2, (u[1] + w[1]) / 2, (u[2] + w[2]) / 2, (u[3] + w[3]) / 2, (u[4] + w[4]) / 2, M[I[t]]);
      cls[q] = cls[q + 1] = p || 0;
      if (p) {
        cls[q] = cls[q + 1] = p;
      }
      q++;
      continue;
    }
    const u = cen(t);
    cls[q] = classify(u[0], u[1], u[2], u[3], u[4], M[I[t]]);
  }
  for (let q = 0; q < nTri; q++) {
    const p = cls[q];
    if (!p) continue;
    const t = q * 3,
      a = I[t],
      b = I[t + 1],
      c = I[t + 2];
    /* the liner behind the moving panels of the skin (not behind glass, trim lines or bumpers) */
    if (p <= 4 && M[a] == CGM.paint) liner.push(a, b, c);
    I[t] = dup(a, p);
    I[t + 1] = dup(b, p);
    I[t + 2] = dup(c, p);
  }
  const lv = v => {
    let r = lin.get(v);
    if (r === undefined) {
      r = mb.v(
        P[v * 3] - N[v * 3] * 0.085,
        P[v * 3 + 1] - N[v * 3 + 1] * 0.085,
        P[v * 3 + 2] - N[v * 3 + 2] * 0.085,
        N[v * 3],
        N[v * 3 + 1],
        N[v * 3 + 2],
        CGM.under,
        0.8
      );
      lin.set(v, r);
    }
    return r;
  };
  for (let k = 0; k < liner.length; k += 3) I.push(lv(liner[k]), lv(liner[k + 1]), lv(liner[k + 2]));
  /* the box, centre and hinge of every part */
  const bb = {};
  for (let v = 0; v < mb.nv; v++) {
    const p = Pt[v];
    if (!p) continue;
    const q = bb[p] || (bb[p] = {n: 0, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, sx: 0, sy: 0, sz: 0});
    q.n++;
    const x = P[v * 3],
      y = P[v * 3 + 1],
      z = P[v * 3 + 2];
    q.x0 = Math.min(q.x0, x);
    q.x1 = Math.max(q.x1, x);
    q.y0 = Math.min(q.y0, y);
    q.y1 = Math.max(q.y1, y);
    q.z0 = Math.min(q.z0, z);
    q.z1 = Math.max(q.z1, z);
    q.sx += x;
    q.sy += y;
    q.sz += z;
  }
  const def = {};
  for (const k in bb) {
    const q = bb[k],
      p = +k;
    if (q.n < 4) continue;
    const c = [q.sx / q.n, q.sy / q.n, q.sz / q.n];
    let h;
    if (p == 1)
      h = {p: [0, q.y0 + (q.y1 - q.y0) * 0.08, q.z1], a: [1, 0, 0]}; /* the bonnet hinges at its rear edge and lifts at the front */
    else if (p == 2) h = {p: [0, q.y0 + (q.y1 - q.y0) * 0.1, q.z0], a: [1, 0, 0]}; /* the boot lid hinges at its front edge */
    else if (p == 3 || p == 4) {
      h = {p: [p == 3 ? q.x1 : q.x0, (q.y0 + q.y1) / 2, q.z0], a: [0, 1, 0]};
    } /* a door hinges at its front edge */ else if (p == 5)
      h = {p: [0, (q.y0 + q.y1) / 2, q.z1], a: [0, 1, 0]}; /* a bumper pivots about its inner end (the side is chosen when it breaks) */
    else if (p == 6) h = {p: [0, (q.y0 + q.y1) / 2, q.z0], a: [0, 1, 0]};
    else h = {p: [p == 7 ? q.x0 : q.x1, (q.y0 + q.y1) / 2, c[2]], a: [0, 1, 0]}; /* a mirror folds about its stalk */
    def[p] = Object.assign(h, {c, n: q.n, box: [q.x0, q.y0, q.z0, q.x1, q.y1, q.z1]});
  }
  S._parts = def;
}
/* triangles of glass last, so the glass can be drawn on its own, blended, after the sky; within each group the triangles are ordered by part, so every part is one run of the index buffer */
function cgSplitGlass(mb) {
  const B = [[], []];
  for (let g = 0; g < 2; g++) for (let p = 0; p < 9; p++) B[g].push([]);
  for (let t = 0; t < mb.I.length; t += 3) {
    const a = mb.I[t],
      g = mb.M[a] == CGM.glass ? 1 : 0;
    B[g][mb.Pt[a] || 0].push(mb.I[t], mb.I[t + 1], mb.I[t + 2]);
  }
  const I = [],
    pr = [],
    gpr = [];
  for (let g = 0; g < 2; g++)
    for (let p = 0; p < 9; p++) {
      const run = B[g][p];
      (g ? gpr : pr)[p] = {f: I.length, n: run.length};
      for (let k = 0; k < run.length; k++) I.push(run[k]);
      if (!g && p == 8) mb.glassFrom = I.length;
    }
  mb.I = I;
  mb.pr = pr;
  mb.gpr = gpr;
}
function cgBuild(o, opt) {
  opt = opt || {};
  const S = cgSpec(o);
  const body = new CGB();
  cgBody(S, body, opt);
  cgGlasshouse(S, body, opt);
  if (!opt.lo) {
    cgDetails(S, body, opt);
    cgDetails2(S, body, opt);
    cgInterior(S, body);
    cgParts(S, body, opt);
    cgSplitGlass(body);
  } else if (opt.mid) {
    cgDetails(S, body, opt);
    cgDetails2(S, body, opt);
    cgParts(S, body, opt);
  } else {
    cgDetails(Object.assign(S, {mirror: 0, louvres: 0, diff: 0, exh: 0}), body, opt);
    cgParts(S, body, opt);
  }
  const lw = opt.lo ? (opt.mid ? 2 : 1) : 0,
    wf = cgWheel(S.rf, S.wf, S.rimF, S.spoke, S.wheelStyle, null, lw, S.tread),
    wr = cgWheel(S.rr, S.wr, S.rimR, S.spoke, S.wheelStyle, null, lw, S.tread);
  return {S, body, wheelF: wf, wheelR: wr};
}
