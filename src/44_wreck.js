'use strict';
/* ===== DESTRUCTIBLE BUILDINGS: crash into a building hard enough and it breaks apart =====
   Every town and city building with a collider from the city builder (22_build5_city.js: reg with its ground height) can be broken. The car has to hit it hard: a small house
   goes at about 40 mph, a 30 m block about 60 mph, an 80 m tower about 100 mph (nitro).
   History: batch 101 folded it flat in one piece while you drove on through; batch 102 made it a real crash and broke the building into solid blocks (the owner found the heap of
   blocks ugly); batch 103 is a building collapse:
   - it is a CRASH: your car hits the wall as it hits any wall (it bounces off, takes the damage, can tumble into the crash movie); the rubble stays solid;
   - the building is swapped, in the same frame, for its own walls cracked into thin irregular panels (the cracks are a jittered grid, so the panels fit together exactly and the
     swap does not show: same colours, same windows), its floors and roof as slabs (a gable roof as its two slopes and the gable ends). The original mesh is pushed under the ground
     by the building shader (DCOL in 10_gl.js), and its shadow with it;
   - in a terrace only the house you hit and the ones within ~4 m of the hit go; the rest of the row stands;
   - it falls from the hit outwards: the walls peel outwards (some fall in) while the floors and the roof drop through the middle; the ones you hit are knocked in by the car;
     a rubble mound rises where it stood and the pieces land on it and on each other; a few ground floor corners stay standing as ruins; everything that lands gets a coat of dust;
   - a low dust cloud rolls out from the base as it comes down, small chunks fly from the hit, a heavy crash plays, and it pays a little cash (+$150 a building, more for tall ones);
   - buildings touching the broken part break after it, up to 2.
   Up to 12 broken buildings at once; after that the one furthest from the car stands up again (it is out of sight by then). Nothing is saved.
   Batch 111: only a bad crash breaks one (nearly head-on, 72 mph for a house), and each stands up again 40 s later once you are away and not looking.
   Batch 112: at an insane speed (about 180 mph for a house, 265 mph for a tower) the car smashes THROUGH it instead: wreckPunch. */
const WRECK = {
  D: [] /* per COLO index of a destructible building: its ground height */,
  L: [] /* per COLO index: what it looks like, [cx, cz, hx, hz, y0, y1, r, g, b, wall code, roof height, roof r, g, b] per part (a row of houses has one per house) */,
  I: [] /* those COLO indices */,
  S: [] /* the broken ones by slot: {j, t0, gone: [indices standing in its footprint], x, z, pile} */,
  A: new Float32Array(48),
  B: new Float32Array(48),
  q: [] /* chained ones waiting: [j, time, x, z] */,
  n: 0,
  pend: [] /* parts collected by the city builder for the next reg */,
  P: [] /* the pieces */,
  lt: 0,
  dirty: true,
  gl: null
};
function wreckReg(j, gy, parts) {
  if (WRECK.D[j] === undefined) WRECK.I.push(j);
  WRECK.D[j] = gy;
  if (parts && parts.length) WRECK.L[j] = parts;
}
/* the box of collider j: [cx, cz, hx, hz, cs, sn] */
const _wb = j => {
  const o = j * 7;
  return [QH.CO[o], QH.CO[o + 1], QH.CO[o + 2], QH.CO[o + 3], QH.CO[o + 4], QH.CO[o + 5]];
};
/* do two rotated boxes overlap once the first is grown by g metres (separating axes) */
function wreckOverlap(a, b, g) {
  const ax = [
      [a[4], a[5]],
      [-a[5], a[4]]
    ],
    bx = [
      [b[4], b[5]],
      [-b[5], b[4]]
    ],
    dx = b[0] - a[0],
    dz = b[1] - a[1];
  for (const [ux, uz] of ax.concat(bx)) {
    const ra = (a[2] + g) * Math.abs(ux * ax[0][0] + uz * ax[0][1]) + (a[3] + g) * Math.abs(ux * ax[1][0] + uz * ax[1][1]),
      rb = b[2] * Math.abs(ux * bx[0][0] + uz * bx[0][1]) + b[3] * Math.abs(ux * bx[1][0] + uz * bx[1][1]);
    if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
  }
  return true;
}
const wreckDown = j => WRECK.S.some(s => s && (s.j === j || s.gone.includes(j))) || WRECK.q.some(q => q[0] === j);
/* the car has hit destructible collider j with speed sp (m/s), vi of it into the wall: true if it breaks. The car's own crash is the ordinary wall hit that follows (40_car.js). */
function wreckHit(j, vi, sp) {
  const gy = WRECK.D[j],
    top = QH.CO[j * 7 + 6];
  if (gy === undefined || top < gy || wreckDown(j)) return false;
  const h = top - gy,
    thr = 30 + Math.min(h, 80) * 0.3,
    thrP = Math.max(80, thr * 2.2);
  /* (batch 112) at an insane speed, nearly head-on (179 mph for a house, 192 mph for a 30 m block, 266 mph for a tower), the car goes THROUGH: see wreckPunch */
  if (sp >= thrP && vi >= thrP * 0.7) {
    wreckPunch(j, sp);
    return 2;
  }
  if (sp < thr || vi < thr * 0.85) return false; /* (batch 111) only a bad crash: nearly head-on at 72 mph for a house, 87 mph for a 30 m block, 121 mph for a tower (it was 40 / 60 / 100 mph at any angle) */
  wreckFall(j, true, C.x + Math.sin(C.yaw) * 2, C.z - Math.cos(C.yaw) * 2);
  C.shake = 1;
  if (!(typeof sfxCollapse == 'function' && sfxCollapse(1, _wb(j)[0], _wb(j)[1])) && typeof sfxThump == 'function') sfxThump(1);
  return true;
}
/* (batch 112) SMASHING THROUGH: the building crumbles where it stands instead of toppling: what is in the car's way is blasted out ahead of it (when the car gets there),
   the rest drops straight down into its rubble. The building stops being solid (it, and whatever stood inside its box, until it stands up again), so the car carries on
   through, losing speed for the size of what it went through (8-45 %), and (batch 113) it is still a crash: the crash movie and the car rolling, carried on through by its speed. */
function wreckPunch(j, sp) {
  const dx = C.vx / (sp || 1),
    dz = C.vz / (sp || 1),
    ix = C.x + dx * 2,
    iz = C.z + dz * 2;
  wreckFall(j, true, ix, iz, {dx, dz, sp});
  const s = WRECK.S.find(q => q && q.j === j);
  if (s) {
    s.top0 = {};
    for (const k of s.gone) {
      s.top0[k] = QH.CO[k * 7 + 6];
      QH.CO[k * 7 + 6] = WRECK.D[k] - 8;
    }
  }
  const b = _wb(j),
    h = QH.CO[j * 7 + 6] < WRECK.D[j] && s ? s.top0[j] - WRECK.D[j] : 10,
    depth = 2 * (b[2] * Math.abs(dx * b[4] + dz * b[5]) + b[3] * Math.abs(-dx * b[5] + dz * b[4])),
    keep = clamp(1 - 0.06 - 0.003 * Math.min(h, 80) - 0.005 * depth, 0.55, 0.92),
    lost = sp * (1 - keep);
  C.vx *= keep;
  C.vz *= keep;
  C.shake = 1;
  C.hit = Math.max(C.hit || 0, lost);
  /* (batch 113) it is still a crash (the owner: "when u crash u get the crash, the car just can go through the building"): the full impact on the car, the crash movie and the car
     tumbling, but with the speed it kept, so it rolls on THROUGH the building (whose walls in its path are gone) instead of stopping dead at the wall */
  if (typeof impactAdd == 'function') impactAdd(0, Math.max(30, lost), 0, 0, ix, iz, -dx, -dz);
  if (C.shield <= 0 && !GAME.state) {
    if (typeof crashStart == 'function' && !CC.on) {
      crashStart('wall');
      /* the crash camera waits on the far side, on the car's line, looking back as it bursts out (beside the crash it was often inside the next building) */
      if (CC.on) {
        const fx = ix + dx * (depth + 16) - dz * 3.5,
          fz = iz + dz * (depth + 16) + dx * 3.5;
        CC.cam[0] = fx;
        CC.cam[2] = fz;
        CC.cam[1] = Math.max(groundAt(fx, fz, C.y + 3) + 2.2, C.y + 2.6);
      }
    }
    if (typeof tumbleStart == 'function' && !TUM.on)
      tumbleStart((TR.rng() < 0.5 ? -1 : 1) * (1.2 + TR.rng()), (TR.rng() - 0.5) * 3, (TR.rng() < 0.5 ? -1 : 1) * (4 + 3 * TR.rng()), 2.5 + 1.5 * TR.rng(), 'wall');
  }
  WRECK.punched = (WRECK.punched || 0) + 1;
  if (typeof sfxPunch == 'function') sfxPunch(Math.min(1, sp / 120));
  if (typeof sfxCollapse == 'function') sfxCollapse(0.8, _wb(j)[0], _wb(j)[1], 0.5); /* (batch 116) and the building coming down behind you */
  else if (!(typeof sfxCollapse == 'function' && sfxCollapse(1)) && typeof sfxThump == 'function') sfxThump(1);
  /* dust and plaster thrown out of the far side as the car bursts out */
  const ex = ix + dx * depth,
    ez = iz + dz * depth;
  for (let k = 0; k < 18; k++) {
    const sm = smokeNew(),
      a = Math.random() * TAU,
      v = 2 + Math.random() * 5,
      f = 0.15 + Math.random() * 0.35;
    sm.x = ex + (Math.random() - 0.5) * 3;
    sm.z = ez + (Math.random() - 0.5) * 3;
    sm.y = C.y + 0.5 + Math.random() * 2.5;
    sm.vx = Math.cos(a) * v + C.vx * f;
    sm.vz = Math.sin(a) * v + C.vz * f;
    sm.vy = 0.5 + Math.random() * 2;
    sm.age = -Math.random() * 0.1;
    sm.life = 2 + Math.random() * 2;
    sm.k = 0;
    sm.dark = 0;
    sm.fire = 0;
    sm.gv = 0;
    sm.dust = 1;
    sm.sz = 1.8 + Math.random() * 1.6;
    sm.a = 0.3;
  }
}
const _wr = () => Math.random();
/* the wall code a part's walls had (the same byte the city builder wrote: window tile or one of the photo facades) */
const _wcode = w => (w === 2 ? -127 : w === 3 ? 64 : w === 4 ? 120 : w === 5 ? 113 : w === 6 ? 106 : w ? 127 : 0);
const _wss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const _WDUST = [140, 132, 120],
  _WPLA = [168, 160, 148] /* inside of a wall: plaster */,
  _WCON = [112, 107, 100] /* broken edges: concrete */;
/* one piece: a solid with 8 corners (a quad Q of 4 world points and the same quad moved by X), 6 faces as 12 triangles (36 vertices) with colour, wall code and uv taken
   from where each vertex stood. fo / fi / fs: the outer face, the inner face, the 4 sides: {code, col(p) -> [r, g, b], uv(p) -> [u, v]} */
function _wHexa(Q, X, fo, fi, fs) {
  const K = [];
  for (const q of Q) K.push(q);
  for (const q of Q) K.push([q[0] + X[0], q[1] + X[1], q[2] + X[2]]);
  const c = [0, 0, 0];
  for (const k of K) for (let a = 0; a < 3; a++) c[a] += k[a] / 8;
  const F = [
    [[0, 1, 2, 3], fo],
    [[4, 5, 6, 7], fi],
    [[0, 1, 5, 4], fs],
    [[1, 2, 6, 5], fs],
    [[2, 3, 7, 6], fs],
    [[3, 0, 4, 7], fs]
  ];
  const lp = new Float32Array(108),
    ln = new Float32Array(108),
    col = new Uint8Array(108),
    code = new Int8Array(36),
    uv = new Float32Array(72);
  let v = 0;
  for (const [f, P] of F) {
    const [a, b, d, e] = f.map(i => K[i]),
      u1 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
      u2 = [e[0] - b[0], e[1] - b[1], e[2] - b[2]];
    let n = [u1[1] * u2[2] - u1[2] * u2[1], u1[2] * u2[0] - u1[0] * u2[2], u1[0] * u2[1] - u1[1] * u2[0]],
      l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-6) {
      n = [0, 1, 0];
      l = 1;
    }
    const fc = [(a[0] + b[0] + d[0] + e[0]) / 4 - c[0], (a[1] + b[1] + d[1] + e[1]) / 4 - c[1], (a[2] + b[2] + d[2] + e[2]) / 4 - c[2]],
      sg = n[0] * fc[0] + n[1] * fc[1] + n[2] * fc[2] < 0 ? -1 / l : 1 / l;
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = K[f[i]],
        cc = P.col(p),
        t = P.uv(p);
      lp[v * 3] = p[0] - c[0];
      lp[v * 3 + 1] = p[1] - c[1];
      lp[v * 3 + 2] = p[2] - c[2];
      ln[v * 3] = n[0] * sg;
      ln[v * 3 + 1] = n[1] * sg;
      ln[v * 3 + 2] = n[2] * sg;
      col[v * 3] = cc[0];
      col[v * 3 + 1] = cc[1];
      col[v * 3 + 2] = cc[2];
      code[v] = P.code;
      uv[v * 2] = t[0];
      uv[v * 2 + 1] = t[1];
      v++;
    }
  }
  const q = new Float32Array(24);
  K.forEach((k, i) => {
    q[i * 3] = k[0] - c[0];
    q[i * 3 + 1] = k[1] - c[1];
    q[i * 3 + 2] = k[2] - c[2];
  });
  const xl = Math.hypot(X[0], X[1], X[2]) || 1;
  return {n: 36, c, M: [1, 0, 0, 0, 1, 0, 0, 0, 1], q, lp, ln, col, code, uv, v: [0, 0, 0], w: [0, 0, 0], st: 0, t0: 0, b: 0, s: -1, tf: 0, bk: 0, ax: [X[0] / xl, X[1] / xl, X[2] / xl], lean: 0.08 + _wr() * 0.3, dk: 0.62 + _wr() * 0.33};
}
const _wPlain = c => ({code: 0, col: () => c, uv: () => [0.03, 0.03]});
/* the pieces of the chosen parts of collider j (see wreckFall) */
function wreckPieces(si, j, parts, main, ix, iz, punch) {
  const b = _wb(j),
    gyC = WRECK.D[j],
    cs = b[4],
    sn = b[5],
    W = (lx, lz) => [lx * cs - lz * sn, lx * sn + lz * cs],
    out = [];
  let A = 0,
    yLo = 1e9,
    yHi = -1e9;
  for (const p of parts) {
    const y0 = Math.max(p[4], gyC);
    A += 4 * (p[2] + p[3]) * Math.max(1, p[5] - y0);
    yLo = Math.min(yLo, y0);
    yHi = Math.max(yHi, p[5] + (p[10] || 0));
  }
  const s = Math.max(2.6, Math.sqrt(A / (main ? 150 : 80))),
    sy = Math.max(3.1, s),
    con = _wPlain(_WCON);
  for (const p of parts) {
    const [pcx, pcz, hx, hz, py0, y1, r, g, bb, wc] = p,
      y0 = Math.max(py0, gyC),
      code = typeof wc == 'number' && wc > 6 ? wc : _wcode(wc),
      ny = Math.max(1, Math.round((y1 - y0) / sy)),
      syp = (y1 - y0) / ny,
      shade = y => 0.66 + 0.34 * Math.min(1, Math.max(0, (y - py0) / Math.max(1, y1 - py0))),
      Wp = (lx, y, lz) => {
        const [x, z] = W(lx, lz);
        return [pcx + x, y, pcz + z];
      },
      loc = q => {
        const dx = q[0] - pcx,
          dz = q[2] - pcz;
        return [dx * cs + dz * sn, -dx * sn + dz * cs];
      };
    /* the four walls in the order (and with the uv) the city builder gave them: start corner S, direction D, outward O, length L */
    const walls = [
      [[-hx, hz], [1, 0], [0, 1], 2 * hx],
      [[hx, hz], [0, -1], [1, 0], 2 * hz],
      [[hx, -hz], [-1, 0], [0, -1], 2 * hx],
      [[-hx, -hz], [0, 1], [-1, 0], 2 * hz]
    ];
    for (const [S, D, O, L] of walls) {
      const nx = Math.max(1, Math.round(L / s)),
        G = [];
      for (let i = 0; i <= nx; i++) {
        G.push([]);
        for (let l = 0; l <= ny; l++)
          G[i].push([i * (L / nx) + (i > 0 && i < nx ? (_wr() - 0.5) * 0.55 * (L / nx) : 0), y0 + l * syp + (l > 0 && l < ny ? (_wr() - 0.5) * 0.45 * syp : 0)]);
      }
      const at = (a, y) => Wp(S[0] + D[0] * a, y, S[1] + D[1] * a),
        [Ox, Oz] = W(O[0], O[1]),
        [Dx, Dz] = W(D[0], D[1]),
        X = [-Ox * 0.32, 0, -Oz * 0.32],
        fo = {
          code,
          col: q => {
            const k = shade(q[1]);
            return [r * k, g * k, bb * k];
          },
          uv: q => {
            const [lx, lz] = loc(q);
            return [((lx - S[0]) * D[0] + (lz - S[1]) * D[1]) / 3.2, (y1 - q[1]) / 3.4];
          }
        },
        fi = _wPlain(_WPLA);
      /* a corner of the ground floor (sometimes two floors) stays standing at each end of the wall, now and then */
      const keep = [_wr() < 0.5 ? (_wr() < 0.35 ? 2 : 1) : 0, _wr() < 0.5 ? (_wr() < 0.35 ? 2 : 1) : 0];
      for (let i = 0; i < nx; i++)
        for (let l = 0; l < ny; l++) {
          const Q = [at(...G[i][l]), at(...G[i + 1][l]), at(...G[i + 1][l + 1]), at(...G[i][l + 1])],
            P = _wHexa(Q, X, fo, fi, con);
          P.k = 1;
          P.O = [Ox, 0, Oz];
          P.D = [Dx, 0, Dz];
          P.keep = nx > 1 && ((i == 0 && l < keep[0]) || (i == nx - 1 && l < keep[1]));
          out.push(P);
        }
    }
    /* the floors (up to four of them) and a flat roof: slabs across the footprint, cracked the same way */
    const rh = p[10] || 0,
      slab = (y, th, inset, top, nfx, nfz) => {
        const G = [];
        for (let i = 0; i <= nfx; i++) {
          G.push([]);
          for (let k = 0; k <= nfz; k++) {
            const u = -hx + inset + (i * (2 * hx - 2 * inset)) / nfx,
              w = -hz + inset + (k * (2 * hz - 2 * inset)) / nfz;
            G[i].push([u + (i > 0 && i < nfx ? (_wr() - 0.5) * ((hx * 2) / nfx) * 0.5 : 0), w + (k > 0 && k < nfz ? (_wr() - 0.5) * ((hz * 2) / nfz) * 0.5 : 0)]);
          }
        }
        for (let i = 0; i < nfx; i++)
          for (let k = 0; k < nfz; k++) {
            const Q = [G[i][k], G[i + 1][k], G[i + 1][k + 1], G[i][k + 1]].map(([u, w]) => Wp(u, y, w)),
              P = _wHexa(Q, [0, -th, 0], top, _wPlain([96, 92, 86]), con);
            P.k = 2;
            out.push(P);
          }
      };
    const nfx = Math.min(3, Math.max(1, Math.round((2 * hx) / (s * 1.5)))),
      nfz = Math.min(3, Math.max(1, Math.round((2 * hz) / (s * 1.5)))),
      nfl = Math.min(4, ny - 1);
    for (let f = 1; f <= nfl; f++) slab(y0 + Math.round((f * ny) / (nfl + 1)) * syp, 0.25, 0.35, _wPlain([146, 140, 131]), nfx, nfz);
    if (rh < 0.3) slab(y1, 0.35, 0, _wPlain([r * 0.82, g * 0.82, bb * 0.82]), nfx, nfz);
    else {
      /* a gable roof: its two slopes cracked across the ridge, and the two gable ends */
      const rc = [p[11], p[12], p[13]],
        Ls = Math.hypot(hx, rh),
        nzr = Math.max(1, Math.round((2 * hz) / s)),
        Z = [];
      for (let k = 0; k <= nzr; k++) Z.push(-hz + (k * 2 * hz) / nzr + (k > 0 && k < nzr ? (_wr() - 0.5) * ((2 * hz) / nzr) * 0.5 : 0));
      for (const side of [-1, 1]) {
        const [ix0, iz0] = W((-side * rh * 0.22) / Ls, 0),
          X = [ix0, (-hx * 0.22) / Ls, iz0],
          sh = side > 0 ? 1 : 0.86;
        for (let k = 0; k < nzr; k++) {
          const Q = [Wp(side * hx, y1, Z[k]), Wp(side * hx, y1, Z[k + 1]), Wp(0, y1 + rh, Z[k + 1]), Wp(0, y1 + rh, Z[k])],
            P = _wHexa(Q, X, _wPlain([rc[0] * sh, rc[1] * sh, rc[2] * sh]), _wPlain([rc[0] * 0.45, rc[1] * 0.45, rc[2] * 0.45]), con);
          P.k = 3;
          out.push(P);
        }
      }
      for (const zs of [-1, 1]) {
        const [xx, xz] = W(0, -zs * 0.3),
          Q = [Wp(-hx, y1, zs * hz), Wp(hx, y1, zs * hz), Wp(0, y1 + rh, zs * hz), Wp(0, y1 + rh, zs * hz)],
          P = _wHexa(Q, [xx, 0, xz], _wPlain([r, g, bb]), _wPlain(_WPLA), con);
        P.k = 3;
        out.push(P);
      }
    }
  }
  /* small chunks of brick and plaster that skitter out from the base as it lands */
  {
    const nb = main ? 34 : 16,
      bx = parts[0];
    for (let k = 0; k < nb; k++) {
      const p = parts[(k * 7) % parts.length],
        u = (_wr() * 2 - 1) * p[2],
        w = (_wr() * 2 - 1) * p[3],
        [x, z] = W(u, w),
        a = 0.18 + _wr() * 0.35,
        b2 = 0.15 + _wr() * 0.3,
        y = Math.max(p[4], gyC) + 0.4 + _wr() * 1.5,
        X0 = p[0] + x,
        Z0 = p[1] + z,
        sh = 0.55 + _wr() * 0.45,
        cc = _wr() < 0.5 ? [p[6] * sh, p[7] * sh, p[8] * sh] : [_WCON[0] * sh * 1.2, _WCON[1] * sh * 1.2, _WCON[2] * sh * 1.2],
        Q = [
          [X0 - a, y, Z0 - b2],
          [X0 + a * (0.6 + _wr() * 0.6), y, Z0 - b2 * 0.8],
          [X0 + a, y, Z0 + b2],
          [X0 - a * 0.7, y, Z0 + b2 * (0.6 + _wr() * 0.6)]
        ],
        P = _wHexa(Q, [0, -(0.12 + _wr() * 0.25), 0], _wPlain(cc), _wPlain(cc), _wPlain([cc[0] * 0.8, cc[1] * 0.8, cc[2] * 0.8]));
      P.k = 4;
      out.push(P);
    }
    void bx;
  }
  /* when each one lets go, and how */
  const cvx = main ? C.vx : 0,
    cvz = main ? C.vz : 0,
    H = Math.max(3, yHi - yLo);
  for (const P of out) {
    const dx = P.c[0] - ix,
      dz = P.c[2] - iz,
      d = Math.hypot(dx, dz),
      hr = Math.min(1, Math.max(0, (P.c[1] - yLo) / H));
    P.s = si;
    P.t0 = R.time + 0.04 + d / 14 + _wr() * 0.12 + hr * 0.15;
    const om = 0.7 + _wr() * 1.4;
    if (P.k == 1) {
      /* a wall panel: it tips over its bottom edge, mostly outwards, and drifts out a little more the higher it was */
      const sg = _wr() < 0.72 ? 1 : -0.6,
        vo = (0.3 + _wr() * 0.9 + hr * 1.6) * sg;
      P.v = [P.O[0] * vo, 0, P.O[2] * vo];
      P.w = [P.D[0] * om * sg + (_wr() - 0.5) * 0.5, (_wr() - 0.5) * 0.4, P.D[2] * om * sg + (_wr() - 0.5) * 0.5];
      if (P.keep && d > 7) {
        P.st = 2;
        P.tint = 0.3;
      }
    } else if (P.k == 4) {
      /* a chunk: thrown out as the building lands */
      const a = _wr() * TAU,
        v = 2.5 + _wr() * 5;
      P.t0 = R.time + 0.35 + d / 18 + _wr() * 0.6;
      P.v = [Math.cos(a) * v, 2 + _wr() * 4, Math.sin(a) * v];
      P.w = [(_wr() - 0.5) * 12, (_wr() - 0.5) * 12, (_wr() - 0.5) * 12];
      P.lean = 0.5;
    } else {
      /* floors and roof: they drop through the middle, tilting a little */
      P.t0 += 0.08;
      P.v = [(_wr() - 0.5) * 0.6, 0, (_wr() - 0.5) * 0.6];
      P.w = [(_wr() - 0.5) * 0.9, (_wr() - 0.5) * 0.3, (_wr() - 0.5) * 0.9];
    }
    if (punch) {
      /* (batch 112) smashed through: what is in the car's way (3.4 m either side of its line, up to 5 m up) is blasted ahead when the car reaches it; the rest crumbles
         straight down where it stands (walls fall in as often as out, and only a little way), the top going first */
      const al = dx * punch.dx + dz * punch.dz,
        lat = Math.abs(dx * punch.dz - dz * punch.dx);
      if (lat < 3.4 && al > -2 && P.c[1] - yLo < 5) {
        const f = 0.2 + _wr() * 0.4,
          sd = dx * punch.dz - dz * punch.dx > 0 ? 1 : -1,
          vl = 5 + _wr() * 11; /* out to the sides more than ahead: not into the camera behind the car */
        P.t0 = R.time + Math.max(0, al) / punch.sp;
        P.v = [punch.dx * punch.sp * f + punch.dz * sd * vl, 2 + _wr() * 6, punch.dz * punch.sp * f - punch.dx * sd * vl];
        P.w = [(_wr() - 0.5) * 10, (_wr() - 0.5) * 6, (_wr() - 0.5) * 10];
        P.st = 0;
        if (P.keep) P.keep = 0;
      } else if (P.k == 1) {
        const sg = _wr() < 0.5 ? 1 : -1,
          vo = (0.15 + _wr() * 0.45) * sg;
        P.t0 = R.time + 0.12 + (1 - hr) * 0.35 + _wr() * 0.25;
        P.v = [P.O[0] * vo, -1 - hr * 2, P.O[2] * vo];
        P.w = [P.D[0] * om * sg * 0.8, (_wr() - 0.5) * 0.3, P.D[2] * om * sg * 0.8];
      } else if (P.k != 4) {
        P.t0 = R.time + 0.1 + (1 - hr) * 0.3 + _wr() * 0.15;
        P.v = [(_wr() - 0.5) * 0.4, -1 - hr * 2, (_wr() - 0.5) * 0.4];
      }
    } else if (main && d < 6 && P.c[1] - yLo < 4.5) {
      /* what the car hit is knocked in */
      const k = 0.32 * (1 - d / 6);
      P.v[0] += cvx * k;
      P.v[2] += cvz * k;
      P.v[1] = 1 + _wr() * 2;
      P.w = [(_wr() - 0.5) * 5, (_wr() - 0.5) * 3, (_wr() - 0.5) * 5];
      P.t0 = R.time;
      P.st = 0;
    }
  }
  return out;
}
/* the rubble mound where it stood: a height field over the broken box (+2.5 m), rising as the building comes down. Its height at (x, z) is what pieces land on. */
function _wMound(s, box, H, rgb) {
  const N = 16,
    [bx, bz, hx0, hz0, cs, sn] = box,
    hx = hx0 + 2.5,
    hz = hz0 + 2.5,
    n1 = N + 1,
    gx = new Float32Array(n1 * n1),
    gz = new Float32Array(n1 * n1),
    tb = new Float32Array(n1 * n1),
    hh = new Float32Array(n1 * n1),
    nz = new Float32Array(n1 * n1);
  for (let k = 0; k < n1 * n1; k++) nz[k] = _wr();
  for (let i = 0; i <= N; i++)
    for (let k = 0; k <= N; k++) {
      const u = (i / N) * 2 - 1,
        v = (k / N) * 2 - 1,
        lx = u * hx,
        lz = v * hz,
        o = i * n1 + k,
        x = bx + lx * cs - lz * sn,
        z = bz + lx * sn + lz * cs;
      let a = 0,
        m = 0;
      for (let di = -1; di <= 1; di++)
        for (let dk = -1; dk <= 1; dk++) {
          const ii = i + di,
            kk = k + dk;
          if (ii < 0 || kk < 0 || ii > N || kk > N) continue;
          a += nz[ii * n1 + kk];
          m++;
        }
      const q = Math.cbrt(Math.abs(u) ** 3 + Math.abs(v) ** 3),
        f = i == 0 || k == 0 || i == N || k == N ? 0 : _wss(1, 0.3, q);
      gx[o] = x;
      gz[o] = z;
      tb[o] = terrainH(x, z);
      hh[o] = H * f * (0.55 + (a / m) * 0.9);
    }
  /* normals of the finished mound, colours (the building's colour under dust, darker in the hollows) */
  const gn = new Int8Array(n1 * n1 * 3),
    gc = new Uint8Array(n1 * n1 * 3),
    Y = o => tb[o] + hh[o];
  for (let i = 0; i <= N; i++)
    for (let k = 0; k <= N; k++) {
      const o = i * n1 + k,
        i0 = Math.max(0, i - 1) * n1 + k,
        i1 = Math.min(N, i + 1) * n1 + k,
        k0 = i * n1 + Math.max(0, k - 1),
        k1 = i * n1 + Math.min(N, k + 1),
        ax = [gx[i1] - gx[i0], Y(i1) - Y(i0), gz[i1] - gz[i0]],
        az = [gx[k1] - gx[k0], Y(k1) - Y(k0), gz[k1] - gz[k0]];
      let n = [az[1] * ax[2] - az[2] * ax[1], az[2] * ax[0] - az[0] * ax[2], az[0] * ax[1] - az[1] * ax[0]];
      if (n[1] < 0) n = n.map(x => -x);
      const l = Math.hypot(...n) || 1,
        sh = 0.55 + 0.3 * Math.min(1, hh[o] / Math.max(0.5, H)) + (nz[o] - 0.5) * 0.3;
      for (let a = 0; a < 3; a++) {
        gn[o * 3 + a] = Math.round((n[a] / l) * 127);
        gc[o * 3 + a] = Math.max(0, Math.min(255, (rgb[a] * 0.35 + _WDUST[a] * 0.65) * sh));
      }
    }
  const ix = new Uint16Array(N * N * 6);
  let v = 0;
  for (let i = 0; i < N; i++)
    for (let k = 0; k < N; k++) {
      const a = i * n1 + k;
      for (const o of [a, a + n1, a + n1 + 1, a, a + n1 + 1, a + 1]) ix[v++] = o;
    }
  return {mound: 1, n: N * N * 6, ix, gx, gz, tb, hh, gn, gc, N, box: [bx, bz, hx, hz, cs, sn], kk: 0, s: s, st: 0, bk: 0, t0: 0};
}
function _wMoundY(M, x, z) {
  const [bx, bz, hx, hz, cs, sn] = M.box,
    dx = x - bx,
    dz = z - bz,
    u = ((dx * cs + dz * sn) / hx + 1) * 0.5 * M.N,
    v = ((-dx * sn + dz * cs) / hz + 1) * 0.5 * M.N;
  if (u < 0 || v < 0 || u >= M.N || v >= M.N) return -1e9;
  const i = u | 0,
    k = v | 0,
    fu = u - i,
    fv = v - k,
    n1 = M.N + 1,
    Y = o => M.tb[o] - 0.5 + (M.hh[o] + 0.5) * M.kk,
    o = i * n1 + k;
  return (Y(o) * (1 - fu) + Y(o + n1) * fu) * (1 - fv) + (Y(o + 1) * (1 - fu) + Y(o + n1 + 1) * fu) * fv;
}
function wreckFall(j, main, ix, iz, punch) {
  if (WRECK.S.some(s => s && (s.j === j || s.gone.includes(j)))) return;
  const b = _wb(j),
    gy = WRECK.D[j],
    top = QH.CO[j * 7 + 6],
    cs = b[4],
    sn = b[5];
  /* which parts go: in a terrace the houses within ~4 m of the hit (at least the nearest one); otherwise all of it */
  let parts = WRECK.L[j] || [[b[0], b[1], b[2], b[3], gy, top, 150, 146, 140, 127, 0]];
  const pl = p => (p[0] - b[0]) * cs + (p[1] - b[1]) * sn,
    li = (ix - b[0]) * cs + (iz - b[1]) * sn,
    row = parts.length > 1 && parts.some(p => Math.abs(pl(p)) > 1);
  if (row) {
    let near = parts.filter(p => Math.abs(pl(p) - li) < p[2] + 4);
    if (!near.length) near = [parts.reduce((a, p) => (Math.abs(pl(p) - li) < Math.abs(pl(a) - li) ? p : a))];
    parts = near;
  }
  /* the box that is put away and replaced: along the row only the broken houses (to their party walls), across it the whole depth */
  let ua = 1e9,
    ub = -1e9;
  for (const p of parts) {
    ua = Math.min(ua, pl(p) - p[2] - 0.1);
    ub = Math.max(ub, pl(p) + p[2] + 0.1);
  }
  const partial = row && (ua > -b[2] + 0.5 || ub < b[2] - 0.5),
    mid = partial ? (ua + ub) / 2 : 0,
    bxh = partial ? (ub - ua) / 2 : b[2],
    box = [b[0] + mid * cs, b[1] + mid * sn, bxh, b[3], cs, sn];
  /* a free slot, or the broken building furthest from the car stands up again */
  let si = -1;
  for (let k = 0; k < 12; k++)
    if (!WRECK.S[k]) {
      si = k;
      break;
    }
  if (si < 0) {
    let bd = -1;
    WRECK.S.forEach((s, k) => {
      const d = s ? Math.hypot(s.x - C.x, s.z - C.z) : 1e9;
      if (d > bd) {
        bd = d;
        si = k;
      }
    });
    wreckRespawn(si);
  }
  /* what goes with it: what stands inside the broken box; what touches it breaks next */
  const gone = [j];
  for (const k of WRECK.I) {
    if (k === j || wreckDown(k)) continue;
    const o = k * 7;
    if (Math.abs(QH.CO[o] - box[0]) > 200 || Math.abs(QH.CO[o + 1] - box[1]) > 200) continue;
    const c = _wb(k),
      dx = c[0] - box[0],
      dz = c[1] - box[1],
      lx = dx * cs + dz * sn,
      lz = -dx * sn + dz * cs;
    if (Math.abs(lx) < box[2] && Math.abs(lz) < box[3]) gone.push(k);
    else if (main && !punch && WRECK.q.length < 2 && wreckOverlap(box, c, 0.8)) WRECK.q.push([k, R.time + 0.45 + WRECK.q.length * 0.35, box[0], box[1]]);
  }
  /* how far round the box the original mesh is put away: the cornice, signs, bay windows and fire escapes stick out up to ~1.5 m; less if another standing building is that
     close; along a terrace, only to the party walls */
  let m = 1.6;
  for (const k of WRECK.I) {
    if (gone.includes(k) || WRECK.q.some(q => q[0] === k)) continue;
    const o = k * 7;
    if (Math.abs(QH.CO[o] - box[0]) > 150 || Math.abs(QH.CO[o + 1] - box[1]) > 150) continue;
    while (m > 0.1 && wreckOverlap(box, _wb(k), m)) m -= 0.3;
  }
  m = Math.max(0.05, m);
  const h = top - gy,
    rgb = [parts[0][6], parts[0][7], parts[0][8]],
    R0 = Math.max(box[2], box[3]) + 14,
    pn = Math.ceil((R0 * 2) / 1.2),
    yb = terrainH(box[0], box[1]),
    H = Math.min(5, Math.max(1.3, h * 0.13)),
    s = {j, t0: R.time, gone, x: box[0], z: box[1], gy, pile: new Float32Array(pn * pn).fill(-1e9), pn, px: box[0] - R0, pz: box[1] - R0, dust: 0};
  s.mound = _wMound(si, box, H, rgb);
  s.mound.t0 = R.time;
  WRECK.S[si] = s;
  const o = si * 4;
  WRECK.A[o] = box[0];
  WRECK.A[o + 1] = box[1];
  WRECK.A[o + 2] = cs;
  WRECK.A[o + 3] = sn;
  WRECK.B[o] = box[2] + (partial ? 0.02 : m);
  WRECK.B[o + 1] = box[3] + m;
  WRECK.B[o + 2] = gy;
  WRECK.B[o + 3] = R.time;
  WRECK.n = Math.max(WRECK.n, si + 1);
  WRECK.P.push(s.mound);
  for (const P of wreckPieces(si, j, parts, main, ix, iz, punch)) WRECK.P.push(P);
  WRECK.dirty = true;
  /* a low dust cloud rolling out from the base as it comes down (it waits for the walls to fall), a little dust and plaster chunks from the hit */
  const dn = Math.min(22, 8 + Math.round((box[2] + box[3]) * 0.5));
  for (let k = 0; k < dn + (main ? 4 : 0); k++) {
    const sm = smokeNew(),
      hit = k >= dn;
    let x, z, ox, oz;
    if (hit) {
      x = ix + (Math.random() - 0.5) * 3;
      z = iz + (Math.random() - 0.5) * 3;
      const a = Math.random() * TAU;
      ox = Math.cos(a);
      oz = Math.sin(a);
    } else {
      /* a point on the edge of the box, moving out from it */
      const t = Math.random() * 4,
        e = (t % 1) * 2 - 1,
        sd = t | 0,
        lx = sd == 0 ? box[2] : sd == 1 ? -box[2] : e * box[2],
        lz = sd == 2 ? box[3] : sd == 3 ? -box[3] : e * box[3],
        nlx = sd == 0 ? 1 : sd == 1 ? -1 : 0,
        nlz = sd == 2 ? 1 : sd == 3 ? -1 : 0;
      x = box[0] + lx * cs - lz * sn;
      z = box[1] + lx * sn + lz * cs;
      ox = nlx * cs - nlz * sn;
      oz = nlx * sn + nlz * cs;
    }
    const v = hit ? 1.5 + Math.random() * 2 : 2.2 + Math.random() * 2.2;
    sm.x = x;
    sm.z = z;
    sm.y = terrainH(x, z) + 0.8 + Math.random() * 1.5;
    sm.vx = ox * v;
    sm.vz = oz * v;
    sm.vy = 0.3 + Math.random() * 0.6;
    sm.age = hit ? -Math.random() * 0.1 : -(0.35 + Math.random() * 0.5 + Math.min(1, h / 30) * 0.4);
    sm.life = hit ? 2.5 + Math.random() * 1.5 : 4 + Math.random() * 2.5;
    sm.k = 0;
    sm.dark = 0;
    sm.fire = 0;
    sm.gv = 0;
    sm.dust = 1;
    sm.sz = hit ? 1.6 + Math.random() : 2.4 + Math.random() * 1.6;
    sm.a = hit ? 0.25 + Math.random() * 0.1 : 0.2 + Math.random() * 0.1;
  }
  if (main)
    for (let k = 0; k < 12; k++) {
      const sm = smokeNew(),
        a = Math.random() * TAU,
        v = 3 + Math.random() * 6;
      sm.x = ix;
      sm.z = iz;
      sm.y = C.y + 1 + Math.random() * 2;
      sm.vx = Math.cos(a) * v + C.vx * 0.3;
      sm.vz = Math.sin(a) * v + C.vz * 0.3;
      sm.vy = 2 + Math.random() * 5;
      sm.age = 0;
      sm.life = 1.2 + Math.random();
      sm.k = 0;
      sm.dark = 0;
      sm.fire = 0;
      sm.dust = 0;
      sm.gv = 1;
      sm.gy = gy + 1.5;
      sm.sz = 0.15 + Math.random() * 0.3;
      sm.a = 1;
    }
  if (main) {
    const pay = Math.round((150 + Math.min(h, 120) * 6) * (punch ? 1.5 : 1));
    if (typeof ECON != 'undefined') ECON.add(pay, true); /* (batch 114) quietly: no till ding as a building comes down */
    if (typeof safeToast == 'function') safeToast((punch ? 'SMASHED THROUGH  +$' : 'BUILDING DOWN  +$') + pay, 2.2);
    BOOT.wrecked = (BOOT.wrecked || 0) + 1;
  } else if (!(typeof sfxCollapse == 'function' && sfxCollapse(0.6, b[0], b[1])) && typeof sfxThump == 'function') sfxThump(0.8);
}
/* the pile height under (x, z) in slot s, and raising it */
function _wPile(s, x, z) {
  const i = Math.floor((x - s.px) / 1.2),
    k = Math.floor((z - s.pz) / 1.2);
  return i < 0 || k < 0 || i >= s.pn || k >= s.pn ? -1e9 : s.pile[k * s.pn + i];
}
function _wPileUp(s, x, z, r, y) {
  const i0 = Math.floor((x - r - s.px) / 1.2),
    i1 = Math.floor((x + r - s.px) / 1.2),
    k0 = Math.floor((z - r - s.pz) / 1.2),
    k1 = Math.floor((z + r - s.pz) / 1.2);
  for (let k = Math.max(0, k0); k <= Math.min(s.pn - 1, k1); k++)
    for (let i = Math.max(0, i0); i <= Math.min(s.pn - 1, i1); i++) if (s.pile[k * s.pn + i] < y) s.pile[k * s.pn + i] = y;
}
/* turn a resting piece toward lying flat (its thickness axis toward straight up or down), at most 2.2 rad/s; true once it is within its lean */
function _wLie(P, dt) {
  const M = P.M,
    a = P.ax,
    x = M[0] * a[0] + M[3] * a[1] + M[6] * a[2],
    y = M[1] * a[0] + M[4] * a[1] + M[7] * a[2],
    z = M[2] * a[0] + M[5] * a[1] + M[8] * a[2],
    up = y < 0 ? -1 : 1,
    ang = Math.acos(Math.min(1, Math.abs(y)));
  if (ang <= P.lean) return true;
  /* the axis that turns (x, y, z) toward (0, up, 0): (x, y, z) x (0, up, 0), normalised */
  let rx = -z * up,
    rz = x * up;
  const l = Math.hypot(rx, rz) || 1,
    th = Math.min(ang - P.lean, 2.2 * dt);
  rx /= l;
  rz /= l;
  /* rotate the three axes about (rx, 0, rz) by th (Rodrigues) */
  const c = Math.cos(th),
    s = Math.sin(th);
  for (let k = 0; k < 9; k += 3) {
    const vx = M[k],
      vy = M[k + 1],
      vz = M[k + 2],
      d = rx * vx + rz * vz,
      cx = -rz * vy,
      cy = rz * vx - rx * vz,
      cz = rx * vy;
    M[k] = vx * c + cx * s + rx * d * (1 - c);
    M[k + 1] = vy * c + cy * s;
    M[k + 2] = vz * c + cz * s + rz * d * (1 - c);
  }
  return false;
}
/* each frame: the chained ones that are due, the mounds rising and the pieces falling */
/* (batch 111) a broken building stands up again 40 s later, once you are 70 m away and not looking at it (the rubble goes, the building is back as it was) */
function wreckRespawn(si) {
  const s0 = WRECK.S[si];
  if (s0 && s0.top0) for (const k in s0.top0) QH.CO[k * 7 + 6] = s0.top0[k]; /* (batch 112) smashed through: solid again */
  WRECK.S[si] = null;
  WRECK.P = WRECK.P.filter(P => P.s !== si);
  const o = si * 4;
  WRECK.B[o] = WRECK.B[o + 1] = 0;
  WRECK.bt = -1e9;
  WRECK.dirty = true;
}
function wreckUpdate() {
  for (let si = 0; si < WRECK.S.length; si++) {
    const s = WRECK.S[si];
    if (!s || R.time - s.t0 < 40) continue;
    const dx = s.x - C.x,
      dz = s.z - C.z,
      d = Math.hypot(dx, dz);
    if (d > 70 && (dx * Math.sin(C.yaw) - dz * Math.cos(C.yaw)) / d < 0.3) wreckRespawn(si);
  }
  for (let k = WRECK.q.length - 1; k >= 0; k--)
    if (R.time >= WRECK.q[k][1]) {
      const [j, , x, z] = WRECK.q[k];
      WRECK.q.splice(k, 1);
      wreckFall(j, false, x, z);
    }
  const dt = Math.min(0.05, Math.max(0, R.time - WRECK.lt));
  WRECK.lt = R.time;
  if (!dt) return;
  const G = typeof GRAV != 'undefined' ? GRAV : 24;
  for (const P of WRECK.P) {
    if (P.st == 2) continue;
    const s = WRECK.S[P.s];
    if (!s) continue;
    if (P.mound) {
      P.kk = _wss(P.t0 + 0.25, P.t0 + 1.7, R.time);
      if (P.kk >= 1) {
        P.st = 2;
        WRECK.dirty = true;
      }
      continue;
    }
    if (R.time < P.t0) continue;
    if (P.st != 3) P.st = 1;
    P.tf += dt;
    P.v[1] -= G * dt;
    P.c[0] += P.v[0] * dt;
    P.c[1] += P.v[1] * dt;
    P.c[2] += P.v[2] * dt;
    /* turn its axes by w dt, then square them up again */
    const M = P.M,
      w = P.w;
    for (let c = 0; c < 9; c += 3) {
      const x = M[c],
        y = M[c + 1],
        z = M[c + 2];
      M[c] = x + (w[1] * z - w[2] * y) * dt;
      M[c + 1] = y + (w[2] * x - w[0] * z) * dt;
      M[c + 2] = z + (w[0] * y - w[1] * x) * dt;
    }
    let l = Math.hypot(M[0], M[1], M[2]);
    M[0] /= l;
    M[1] /= l;
    M[2] /= l;
    let d = M[0] * M[3] + M[1] * M[4] + M[2] * M[5];
    M[3] -= d * M[0];
    M[4] -= d * M[1];
    M[5] -= d * M[2];
    l = Math.hypot(M[3], M[4], M[5]);
    M[3] /= l;
    M[4] /= l;
    M[5] /= l;
    M[6] = M[1] * M[5] - M[2] * M[4];
    M[7] = M[2] * M[3] - M[0] * M[5];
    M[8] = M[0] * M[4] - M[1] * M[3];
    /* its lowest and highest corner, and what is under it: the ground, the mound, the pile of pieces already down */
    let lo = 1e9,
      hi = -1e9,
      rx = 0;
    for (let k = 0; k < 8; k++) {
      const x = P.q[k * 3],
        y = P.q[k * 3 + 1],
        z = P.q[k * 3 + 2],
        wy = M[1] * x + M[4] * y + M[7] * z;
      lo = Math.min(lo, wy);
      hi = Math.max(hi, wy);
      rx = Math.max(rx, Math.abs(M[0] * x + M[3] * y + M[6] * z), Math.abs(M[2] * x + M[5] * y + M[8] * z));
    }
    /* (the pieces already down add at most ~1 m on top of the mound, so the heap stays low wherever the ground slopes) */
    const gr = Math.max(terrainH(P.c[0], P.c[2]) - 0.05, _wMoundY(s.mound, P.c[0], P.c[2]) - 0.15),
      sup = Math.max(gr, Math.min(gr + 0.9, _wPile(s, P.c[0], P.c[2])));
    if (P.c[1] + lo <= sup && P.v[1] <= 0) {
      P.c[1] = sup - lo;
      if (P.v[1] < -6 && !P.b) {
        P.b = 1;
        if (typeof sfxDebris == 'function') sfxDebris(P.c[0], P.c[1], P.c[2], Math.min(1, (-P.v[1] - 6) / 18)); /* (batch 116) every piece that comes down is heard */
        P.v[1] *= -0.18;
        P.v[0] *= 0.5;
        P.v[2] *= 0.5;
        P.w = [P.w[0] * 0.4, P.w[1] * 0.4, P.w[2] * 0.4];
      } else if (P.st != 3) {
        /* it has come down: now it lies down (its thin side turning to face up or down, short of a little lean), sliding a little, then rests */
        P.st = 3;
        P.v = [P.v[0] * 0.3, 0, P.v[2] * 0.3];
        P.w = [0, 0, 0];
        P.ts = R.time;
      } else if (((P.v[0] *= 0.88), (P.v[2] *= 0.88), _wLie(P, dt)) || R.time - P.ts > 0.8) {
        P.st = 2;
        WRECK.dirty = true;
        _wPileUp(s, P.c[0], P.c[2], Math.min(2.5, rx * 0.5 + 0.3), P.c[1] + lo * 0.5 + hi * 0.3);
        if (s.dust < 8 && Math.random() < 0.2) {
          s.dust++;
          const sm = smokeNew(),
            a = Math.random() * TAU;
          sm.x = P.c[0];
          sm.z = P.c[2];
          sm.y = P.c[1];
          sm.vx = Math.cos(a) * 1.2;
          sm.vz = Math.sin(a) * 1.2;
          sm.vy = 0.5;
          sm.age = 0;
          sm.life = 2.2 + Math.random() * 1.5;
          sm.k = 0;
          sm.dark = 0;
          sm.fire = 0;
          sm.gv = 0;
          sm.dust = 1;
          sm.sz = 1.8 + Math.random() * 1.2;
          sm.a = 0.16 + Math.random() * 0.08;
        }
      }
    } else if (P.tf > 6) {
      P.st = 2;
      WRECK.dirty = true;
    }
  }
}
/* the uniforms of program P (the building shader or its shadow pass) */
function wreckU(P) {
  const gl = G.gl;
  if (!P.u.uDN) return;
  gl.uniform1f(P.u.uDN, WRECK.n);
  if (!WRECK.n) return;
  gl.uniform1f(P.u.uDT, R.time);
  gl.uniform4fv(P.u.uDA, WRECK.A);
  gl.uniform4fv(P.u.uDB, WRECK.B);
}
/* the pieces as triangles in the building vertex layout (28 bytes: position, normal + wall code, colour, uv). Whatever has landed gets a coat of dust (its colour pulled
   toward the dust colour); a wall lying face up loses its windows (the glass would mirror the sky white). */
function _wFill(L) {
  let n = 0;
  for (const P of L) n += P.n;
  const ab = new ArrayBuffer(n * 28),
    f = new Float32Array(ab),
    sb = new Int8Array(ab),
    ub = new Uint8Array(ab);
  let k = 0;
  for (const P of L) {
    if (P.mound) {
      const n1 = P.N + 1;
      for (let v = 0; v < P.n; v++, k++) {
        const o = P.ix[v],
          B = k * 28,
          fo = k * 7;
        f[fo] = P.gx[o];
        f[fo + 1] = P.tb[o] - 0.5 + (P.hh[o] + 0.5) * P.kk;
        f[fo + 2] = P.gz[o];
        sb[B + 12] = P.gn[o * 3];
        sb[B + 13] = P.gn[o * 3 + 1];
        sb[B + 14] = P.gn[o * 3 + 2];
        sb[B + 15] = 0;
        ub[B + 16] = P.gc[o * 3];
        ub[B + 17] = P.gc[o * 3 + 1];
        ub[B + 18] = P.gc[o * 3 + 2];
        ub[B + 19] = 255;
        f[fo + 5] = 0.03;
        f[fo + 6] = 0.03;
      }
      void n1;
      continue;
    }
    const M = P.M,
      c = P.c,
      t = P.st == 2 ? 0.42 : Math.min(0.42, P.tf * 0.35),
      /* and each its own shade once it is down, so the heap reads as many broken pieces */
      t1 = (1 - t) * (1 - (1 - P.dk) * (t / 0.42));
    for (let v = 0; v < 36; v++, k++) {
      const x = P.lp[v * 3],
        y = P.lp[v * 3 + 1],
        z = P.lp[v * 3 + 2],
        nx = P.ln[v * 3],
        ny = P.ln[v * 3 + 1],
        nz = P.ln[v * 3 + 2],
        fo = k * 7,
        B = k * 28,
        wy = M[1] * nx + M[4] * ny + M[7] * nz;
      f[fo] = c[0] + M[0] * x + M[3] * y + M[6] * z;
      f[fo + 1] = c[1] + M[1] * x + M[4] * y + M[7] * z;
      f[fo + 2] = c[2] + M[2] * x + M[5] * y + M[8] * z;
      sb[B + 12] = Math.round((M[0] * nx + M[3] * ny + M[6] * nz) * 127);
      sb[B + 13] = Math.round(wy * 127);
      sb[B + 14] = Math.round((M[2] * nx + M[5] * ny + M[8] * nz) * 127);
      const cd = P.code[v],
        flat = Math.abs(wy) > 0.75,
        /* a photo facade lying face up shows a grey of its glass and concrete instead (its own colour is only a tint for the photo) */
        fc = flat && cd > 100 && cd < 127 ? 0.6 : 0,
        f1 = (1 - fc) * t1;
      sb[B + 15] = flat ? 0 : cd;
      ub[B + 16] = P.col[v * 3] * f1 + 96 * fc * t1 + _WDUST[0] * t;
      ub[B + 17] = P.col[v * 3 + 1] * f1 + 100 * fc * t1 + _WDUST[1] * t;
      ub[B + 18] = P.col[v * 3 + 2] * f1 + 106 * fc * t1 + _WDUST[2] * t;
      ub[B + 19] = 255;
      f[fo + 5] = P.uv[v * 2];
      f[fo + 6] = P.uv[v * 2 + 1];
    }
  }
  return ab;
}
/* upload what changed (once a frame, from the main props pass): what has come to rest is baked into one buffer (at most every 0.3 s), the rest is rebuilt each frame */
function wreckPrep() {
  if (!WRECK.P.length) return null;
  const gl = G.gl;
  let Z = WRECK.gl;
  if (!Z) Z = WRECK.gl = {sv: gl.createBuffer(), dv: gl.createBuffer(), ns: 0, nd: 0};
  if (WRECK.dirty && R.time - (WRECK.bt || -1e9) > 0.3) {
    WRECK.bt = R.time;
    WRECK.dirty = false;
    for (const P of WRECK.P) if (P.st == 2) P.bk = 1;
    const S = WRECK.P.filter(P => P.bk);
    gl.bindBuffer(gl.ARRAY_BUFFER, Z.sv);
    gl.bufferData(gl.ARRAY_BUFFER, _wFill(S), gl.STATIC_DRAW);
    Z.ns = S.reduce((a, P) => a + P.n, 0);
  }
  const D = WRECK.P.filter(P => !P.bk);
  if (D.length) {
    gl.bindBuffer(gl.ARRAY_BUFFER, Z.dv);
    gl.bufferData(gl.ARRAY_BUFFER, _wFill(D), gl.DYNAMIC_DRAW);
  }
  Z.nd = D.reduce((a, P) => a + P.n, 0);
  return Z;
}
/* draw the pieces with the bound building program (main pass: four attributes; shadow pass: position, normal, uv) */
function wreckDraw(P, shadow) {
  const Z = shadow ? WRECK.gl : wreckPrep();
  if (!Z || !(Z.ns + Z.nd)) return;
  const gl = G.gl;
  if (P.u.uDN) gl.uniform1f(P.u.uDN, 0); /* the pieces are not put away by DCOL */
  if (!shadow && P.u.uFd) gl.uniform2f(P.u.uFd, 1e5, 1e5);
  const cull = gl.isEnabled(gl.CULL_FACE);
  gl.disable(gl.CULL_FACE);
  for (const [vb, n] of [
    [Z.sv, Z.ns],
    [Z.dv, Z.nd]
  ]) {
    if (!n) continue;
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(1, 4, gl.BYTE, true, 28, 12);
    if (shadow) gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 28, 20);
    else {
      gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 28, 16);
      gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 28, 20);
    }
    gl.drawArrays(gl.TRIANGLES, 0, n);
    R.draws++;
    R.tris += n / 3;
  }
  if (cull) gl.enable(gl.CULL_FACE);
}
