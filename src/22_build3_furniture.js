/* ===== street furniture: lamp posts, knock-down poles, street props, rotated shapes, palms (split out of 22_build.js; the build joins the files in name order) ===== */
let PROP_TAG = 0;
/* EVERY STREET POLE CAN BE KNOCKED DOWN, not only the lamp posts: traffic light poles, telegraph poles (with their wires), sign poles. They use the lamp posts' machinery
   (tagged vertices the shader swings down about the foot, the collider switched off, stood up again once far behind you), with ids from 20000 so they never clash with a lamp's light. */
let KPOLE_N = 0;
const KPOLE0 = 20000;
function kpoleBegin() {
  const id = KPOLE0 + KPOLE_N++;
  PROP_TAG = 10000 + id;
  return id;
}
function kpoleEnd(id, px, pz, gy, r, top) {
  PROP_TAG = 0;
  LPOST[id] = [px, pz, gy, COLC.length / 5];
  LPOSTC[COLC.length / 5] = id;
  COLC.push(px, pz, r, gy - 0.5, top);
} /* street lamp posts that can be knocked down: LPOST[lamp] = [x, z, base y, circle], LPOSTC[circle] = lamp; the post's vertices carry 10000 + lamp in u (PROP_TAG while it is built) */
/* colliders: circles [x,z,r], rects [x0,z0,x1,z1,top], rotated rects [cx,z,hx,hz,cos,sin,top] */
function buildFurniture() {
  if (typeof cityInit == 'function') {
    cityInit();
    cityBuild();
  } /* ramps and tokens in town */
  if (typeof sigProps === 'function') BOOT.sigHeads = sigProps();
  if (typeof trStopProps === 'function') BOOT.busStops = trStopProps();
  const cc = [170, 166, 158];
  railClearRoads();
  for (const r of ROADS) {
    const n = r.n,
      cnt = r.closed ? n : n - 1;
    for (let i = 0; i < cnt; i++) {
      const j = (i + 1) % n;
      const a = r.rail[i] & r.rail[j];
      if (!a && !(r.br[i] && r.br[j])) continue;
      const dx = r.X[j] - r.X[i],
        dz = r.Z[j] - r.Z[i],
        l = Math.hypot(dx, dz) || 1,
        tx = dx / l,
        tz = dz / l,
        nx = -tz,
        nz = tx,
        hwi = r.hw * r.wk[i],
        hwj = r.hw * r.wk[j],
        mx = (r.X[i] + r.X[j]) / 2,
        mz = (r.Z[i] + r.Z[j]) / 2;
      for (const sd of [-1, 1]) {
        if (!((a >> (sd < 0 ? 0 : 1)) & 1)) continue;
        const m = pmb(mx, mz, 0, 20),
          oi = hwi + RAIL_IN + 0.1,
          oj = hwj + RAIL_IN + 0.1,
          w = 0.1,
          H = 0.78,
          yi = r.Y[i] + 0.42,
          yj = r.Y[j] + 0.42,
          cc = [196, 200, 206]; /* the beam: 0.36 m tall, its top 0.78 m above the road, on posts every sample (4 m) */
        const P = (o, y, t) => [(t ? r.X[j] : r.X[i]) + nx * sd * o, y + (t ? yj : yi), (t ? r.Z[j] : r.Z[i]) + nz * sd * o];
        const face = (p0, p1, p2, p3, n3, sh) => {
          const k0 = m.v(p0[0], p0[1], p0[2], n3[0], n3[1], n3[2], cc[0] * sh, cc[1] * sh, cc[2] * sh, 0.03, 0.03, 0),
            k1 = m.v(p1[0], p1[1], p1[2], n3[0], n3[1], n3[2], cc[0] * sh, cc[1] * sh, cc[2] * sh, 0.03, 0.03, 0),
            k2 = m.v(p2[0], p2[1], p2[2], n3[0], n3[1], n3[2], cc[0] * sh, cc[1] * sh, cc[2] * sh, 0.03, 0.03, 0),
            k3 = m.v(p3[0], p3[1], p3[2], n3[0], n3[1], n3[2], cc[0] * sh, cc[1] * sh, cc[2] * sh, 0.03, 0.03, 0);
          m.q(k0, k1, k2, k3);
        };
        /* inner face (towards the road), top, outer face */
        const hb = H - 0.42;
        railBegin(r.X[i] + nx * sd * oi, r.Z[i] + nz * sd * oi, r.Y[i], r.X[j] + nx * sd * oj, r.Z[j] + nz * sd * oj, r.Y[j], sd, r, i);
        const _rn0 = m.n;
        face(P(oi - w, 0, 0), P(oj - w, 0, 1), P(oj - w, hb * 0.5, 1), P(oi - w, hb * 0.5, 0), [-nx * sd, -0.3, -nz * sd], 0.95);
        face(
          P(oi - w, hb * 0.5, 0),
          P(oj - w, hb * 0.5, 1),
          P(oj - w, hb, 1),
          P(oi - w, hb, 0),
          [-nx * sd, 0.35, -nz * sd],
          1.12
        ); /* the W profile: two faces that catch the light differently */
        face(P(oi - w, hb, 0), P(oj - w, hb, 1), P(oj + w, hb, 1), P(oi + w, hb, 0), [0, 1, 0], 0.9);
        face(P(oi + w, hb, 0), P(oj + w, hb, 1), P(oj + w, 0, 1), P(oi + w, 0, 0), [nx * sd, 0, nz * sd], 0.6);
        railPiece(m, _rn0, m.n);
        {
          const px = r.X[i] + nx * sd * (oi + w + 0.08),
            pz = r.Z[i] + nz * sd * (oi + w + 0.08),
            pm = pmb(px, pz, 0, 24),
            _p0 = pm.n;
          pbox(0, px, r.Y[i] - 0.4, pz, 0.07, r.Y[i] + 0.72, 0.07, 120, 122, 126, false, 0.8);
          railPiece(pm, _p0, pm.n);
        }
        railEnd();
      }
    }
    /* bridge deck underside and piers */
    let lastPier = -99;
    for (let i = 0; i < cnt; i++) {
      const j = (i + 1) % n;
      if (!(r.br[i] && r.br[j])) continue;
      const dx = r.X[j] - r.X[i],
        dz = r.Z[j] - r.Z[i],
        l = Math.hypot(dx, dz) || 1,
        tx = dx / l,
        tz = dz / l,
        nx = -tz,
        nz = tx,
        hwi = r.hw * r.wk[i] + RSH,
        hwj = r.hw * r.wk[j] + RSH,
        mx = (r.X[i] + r.X[j]) / 2,
        mz = (r.Z[i] + r.Z[j]) / 2,
        m = pmb(mx, mz, 0, 12);
      const P = (o, y, t) => [(t ? r.X[j] : r.X[i]) + nx * o, y + (t ? r.Y[j] : r.Y[i]), (t ? r.Z[j] : r.Z[i]) + nz * o];
      const g = 118;
      const f4 = (p0, p1, p2, p3, n3, sh) => {
        const ks = [p0, p1, p2, p3].map(p => m.v(p[0], p[1], p[2], n3[0], n3[1], n3[2], g * sh, g * sh, g * sh * 0.97, 0.03, 0.03, 0));
        m.q(ks[0], ks[1], ks[2], ks[3]);
      };
      f4(P(-hwi, -0.5, 0), P(-hwi, -0.5, 1), P(hwi, -0.5, 1), P(hwi, -0.5, 0), [0, -0.6, 0], 1.0);
      f4(P(-hwi, -1.6, 0), P(-hwi, -0.5, 0), P(-hwi, -0.5, 1), P(-hwi, -1.6, 1), [-nx, 0, -nz], 0.8);
      f4(P(hwi, -0.5, 0), P(hwi, -1.6, 0), P(hwi, -1.6, 1), P(hwi, -0.5, 1), [nx, 0, nz], 0.8);
      f4(P(-hwi, -1.6, 0), P(-hwi, -1.6, 1), P(hwi, -1.6, 1), P(hwi, -1.6, 0), [0, -0.6, 0], 0.9);
      if (i - lastPier >= 7) {
        lastPier = i;
        const gy = terrainH(r.X[i], r.Z[i]);
        if (r.Y[i] - gy > 3) {
          for (const o of [-hwi * 0.55, hwi * 0.55]) {
            const px = r.X[i] + nx * o,
              pz = r.Z[i] + nz * o;
            if (pierOnRoad(r, px, pz, r.Y[i] - 2)) continue; /* never a pier standing in the lanes of a road under the bridge (the coast road's stood in the ring highway) */
            pbox(0, px, terrainH(px, pz) - 0.5, pz, 1.1, r.Y[i] - 1.6, 1.1, 128, 126, 120, 0, 0.8);
            COLC.push(px, pz, 1.3, terrainH(px, pz) - 0.5, r.Y[i] - 1.6);
          }
        }
      }
    }
    /* lamp posts */
    const step = r.city ? 15 : r.style == 1 ? 16 : 12,
      off = r.hw + (r.sw ? 0.75 : RSH + (r.city ? 0.8 : 1.4));
    let cnt2 = 0;
    for (let i = 2; i < n - 2 && r.style != 5; i += step) {
      if (r.br[i] || r.mk[i] < 0.5 || r.wk[i] < 0.9) continue;
      const j = Math.min(n - 1, i + 1),
        dx = r.X[j] - r.X[i - 1],
        dz = r.Z[j] - r.Z[i - 1],
        l = Math.hypot(dx, dz) || 1,
        nx = -dz / l,
        nz = dx / l,
        sd = cnt2++ & 1 ? 1 : -1;
      if (r.style == 1 && !r.city && cnt2 & 1) continue;
      const px = r.X[i] + nx * sd * off,
        pz = r.Z[i] + nz * sd * off,
        gy = r.Y[i] - (r.city ? 0.1 : 0.35);
      if (nearRepair(px, pz, 6)) continue;
      if (roadAt(px, pz, gy + 0.6) && Math.abs(RQ.lat) < RQ.hw + 0.25)
        continue; /* never a lamp post on asphalt: on a hairpin street the post of one leg stood in the lane of the next (the road bot got stuck on Lombard) */
      if (PLAZAS.length && plazaAt(px, pz, 1.5)) continue; /* nor in a square at a town crossing (batch 101) */
      if (otherAsphalt(px, pz, r, gy + 0.1, 0.7)) continue; /* (batch 115) nor on another road's asphalt (a racing bend cuts across the corner where a lamp used to stand) */
      const lid = LAMPS.length / 3;
      PROP_TAG = 10000 + lid;
      pbox(0, px, gy, pz, 0.13, gy + 7.2, 0.13, 92, 94, 98, 0, 0.7);
      pbox(
        0,
        px - nx * sd * 1.1,
        gy + 7.1,
        pz - nz * sd * 1.1,
        0.9 * Math.abs(nx) + 0.1,
        gy + 7.3,
        0.9 * Math.abs(nz) + 0.1,
        92,
        94,
        98,
        0,
        1
      );
      pbox(
        0,
        px - nx * sd * 1.9,
        gy + 6.95,
        pz - nz * sd * 1.9,
        0.35 * Math.abs(nx) + 0.25,
        gy + 7.12,
        0.35 * Math.abs(nz) + 0.25,
        255,
        236,
        180,
        2,
        1
      );
      PROP_TAG = 0;
      LPOST[lid] = [px, pz, gy, COLC.length / 5];
      LPOSTC[COLC.length / 5] = lid;
      COLC.push(px, pz, 0.45, gy - 0.5, gy + 7.2);
      LAMPS.push(px - nx * sd * 1.9, gy + 6.9, pz - nz * sd * 1.9);
    }
    if (r.city && r.sw) streetProps(r);
  }
}
/* street props on the city sidewalks, fine detail on High only (category 4, a few metres each): hydrants, bins, parking meters, benches, newspaper boxes. Placed by a hash of the place, not the world stream; no colliders (they stand beyond the curb) */
function streetProps(r) {
  const n = r.n,
    off = r.hw + 1.35;
  for (let i = 3; i < n - 3; i += 2) {
    if (r.br[i] || r.mk[i] < 0.5 || r.wk[i] < 0.9) continue;
    const dx = r.X[i + 1] - r.X[i - 1],
      dz = r.Z[i + 1] - r.Z[i - 1],
      l = Math.hypot(dx, dz) || 1,
      tx = dx / l,
      tz = dz / l,
      nx = -tz,
      nz = tx;
    for (const sd of [-1, 1]) {
      const hh = Math.abs(Math.sin(r.X[i] * 12.9898 + r.Z[i] * 78.233 + sd * 3.7) * 43758.5453) % 1;
      if (hh > 0.4) continue;
      const px = r.X[i] + nx * sd * off,
        pz = r.Z[i] + nz * sd * off,
        gy = r.Y[i] - 0.1;
      if (nearRepair(px, pz, 4)) continue;
      if (PLAZAS.length && plazaAt(px, pz, 1.5)) continue;
      if (roadAt(px, pz, gy + 0.6) && Math.abs(RQ.lat) < RQ.hw + 0.25) continue;
      const t = (hh * 1000) % 1;
      BOOT.sprops = (BOOT.sprops || 0) + 1;
      if (t < 0.28) {
        ptrunk(4, px, gy, pz, 0.14, 0.58, 190, 42, 38);
        ptrunk(4, px, gy + 0.5, pz, 0.19, 0.12, 176, 38, 34);
        pbox(4, px + tx * 0.2, gy + 0.36, pz + tz * 0.2, 0.07, gy + 0.46, 0.07, 176, 38, 34, false, 1);
        pbox(4, px - tx * 0.2, gy + 0.36, pz - tz * 0.2, 0.07, gy + 0.46, 0.07, 176, 38, 34, false, 1);
      } else if (t < 0.52) {
        ptrunk(4, px, gy, pz, 0.27, 0.86, 52, 66, 58);
        ptrunk(4, px, gy + 0.84, pz, 0.31, 0.08, 36, 40, 42);
      } else if (t < 0.7) {
        for (const q of [-1, 1]) {
          const x = px + tx * q * 1.4,
            z = pz + tz * q * 1.4;
          ptrunk(4, x, gy, z, 0.035, 1.15, 96, 98, 104);
          pbox(4, x, gy + 1.1, z, 0.09, gy + 1.34, 0.07, 70, 74, 80, false, 1);
        }
      } else if (t < 0.88) {
        const bx = px,
          bz = pz;
        pboxR(4, bx, bz, 0.85, 0.24, tx, tz, gy + 0.38, gy + 0.46, 150, 104, 68, false, 0.9);
        pboxR(4, bx + nx * sd * 0.22, bz + nz * sd * 0.22, 0.85, 0.04, tx, tz, gy + 0.5, gy + 0.95, 150, 104, 68, false, 0.9);
        for (const q of [-1, 1]) pboxR(4, bx + tx * q * 0.7, bz + tz * q * 0.7, 0.05, 0.2, tx, tz, gy, gy + 0.38, 50, 52, 58, false, 0.9);
      } else {
        const c = t < 0.94 ? [200, 52, 40] : [40, 92, 170];
        pboxR(4, px, pz, 0.22, 0.26, tx, tz, gy, gy + 0.95, c[0], c[1], c[2], false, 0.9);
        pboxR(4, px, pz, 0.2, 0.24, tx, tz, gy + 0.95, gy + 1.05, 60, 62, 68, false, 0.9);
      }
    }
  }
}
/* NO RAIL IN ANOTHER ROAD (batch 101): a rail is taken away wherever it would stand on another road's asphalt or within 4 m of it, and for a sample either side. The Santa Cruz pier's
   rails started in the middle of the beach road (a bridge always got rails, from its first sample), so a metal rail stood across the street just past the finish of the first story race. */
function railClearRoads() {
  if (typeof QH == 'undefined' || !QH.st) return;
  let cut = 0;
  for (const r of ROADS) {
    const n = r.n,
      kill = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (!r.rail[i]) continue;
      const a = i + 1 < n ? i + 1 : i,
        b = i > 0 ? i - 1 : i,
        tx = r.X[a] - r.X[b],
        tz = r.Z[a] - r.Z[b],
        l = Math.hypot(tx, tz) || 1,
        nx = -tz / l,
        nz = tx / l,
        o = r.hw * r.wk[i] + RAIL_IN + 0.1;
      for (const sd of [-1, 1]) {
        const bit = sd < 0 ? 1 : 2;
        if (r.rail[i] & bit && otherAsphalt(r.X[i] + nx * sd * o, r.Z[i] + nz * sd * o, r, r.Y[i], 4)) kill[i] |= bit;
      }
    }
    for (let i = 0; i < n; i++) {
      const k = kill[i] | (i > 0 ? kill[i - 1] : 0) | (i + 1 < n ? kill[i + 1] : 0);
      if (k & r.rail[i]) {
        r.rail[i] &= ~k;
        cut++;
      }
    }
  }
  BOOT.railCut = cut;
}
/* ---------- districts: San Francisco style downtown + hills, Golden Gate Park, the LA style Valley, countryside ---------- */
/* rotated box (walls with window tiling + roof); collider registered by the caller */
function pboxR(cat, cx, cz, hx, hz, cs, sn, y0, y1, r, g, b, win, ao) {
  if (cat >= 3 && !DET.now && detRec(5, arguments)) return;
  PB_LAST = [cx, cz, r, g, b];
  const m = pmb(cx, cz, cat, 24),
    h = y1 - y0,
    a0 = ao == null ? 0.62 : ao,
    Wd = (lx, lz) => [cx + lx * cs - lz * sn, cz + lx * sn + lz * cs];
  const wall = (l0x, l0z, l1x, l1z, nlx, nlz, len) => {
    const p0 = Wd(l0x, l0z),
      p1 = Wd(l1x, l1z),
      nx = nlx * cs - nlz * sn,
      nz = nlx * sn + nlz * cs,
      u1 = len / 3.2,
      v1 = h / 3.4;
    const i0 = m.v(p0[0], y0, p0[1], nx, 0, nz, r * a0, g * a0, b * a0, 0, v1, win),
      i1 = m.v(p1[0], y0, p1[1], nx, 0, nz, r * a0, g * a0, b * a0, u1, v1, win),
      i2 = m.v(p1[0], y1, p1[1], nx, 0, nz, r, g, b, u1, 0, win),
      i3 = m.v(p0[0], y1, p0[1], nx, 0, nz, r, g, b, 0, 0, win);
    m.q(i0, i1, i2, i3);
  };
  wall(-hx, hz, hx, hz, 0, 1, hx * 2);
  wall(hx, hz, hx, -hz, 1, 0, hz * 2);
  wall(hx, -hz, -hx, -hz, 0, -1, hx * 2);
  wall(-hx, -hz, -hx, hz, -1, 0, hz * 2);
  const rf = 0.82,
    P = (lx, lz) => {
      const w = Wd(lx, lz);
      return m.v(w[0], y1, w[1], 0, 1, 0, r * rf, g * rf, b * rf, 0.03, 0.03, 0);
    },
    i0 = P(-hx, -hz),
    i1 = P(hx, -hz),
    i2 = P(hx, hz),
    i3 = P(-hx, hz);
  m.q(i0, i3, i2, i1);
}
/* gable roof over a rotated footprint (ridge along the local x axis, or along z).
   Batch 101: a roof with its ridge along z was wound inside out, so both slopes were culled from above (the roof vanished from the chase camera and the air); and no roof had
   gable ends (the triangles under the ridge), so it looked like a paper fold you could see through from the side. Both slopes now face out and the two gable ends are closed,
   in the wall colour of the box just built under it (pboxR keeps it), or a pale render colour. */
let PB_LAST = null;
function proofR(cat, cx, cz, hx, hz, cs, sn, y, rh, r, g, b, alongX) {
  const m = pmb(cx, cz, cat, 16),
    Wd = (lx, lz) => [cx + lx * cs - lz * sn, cz + lx * sn + lz * cs],
    Q = (lx, ly, lz) => {
      const w = Wd(lx, lz);
      return [w[0], ly, w[1]];
    };
  const face = (p0, p1, p2, p3, nlx, ny, nlz, sh) => {
    const nx = nlx * cs - nlz * sn,
      nz = nlx * sn + nlz * cs,
      k = [p0, p1, p2, p3].map(p => m.v(p[0], p[1], p[2], nx, ny, nz, r * sh, g * sh, b * sh, 0.03, 0.03, 0));
    m.q(k[0], k[1], k[2], k[3]);
  };
  const L = PB_LAST && Math.abs(PB_LAST[0] - cx) < 0.6 && Math.abs(PB_LAST[1] - cz) < 0.6 ? PB_LAST : null,
    wc = L ? [L[2], L[3], L[4]] : [r * 0.3 + 160, g * 0.3 + 152, b * 0.3 + 140];
  const gable = (p0, p1, p2, nlx, nlz) => {
    const nx = nlx * cs - nlz * sn,
      nz = nlx * sn + nlz * cs,
      k = [p0, p1, p2].map((p, q) => {
        const sh = q == 2 ? 0.9 : 0.8;
        return m.v(p[0], p[1], p[2], nx, 0, nz, wc[0] * sh, wc[1] * sh, wc[2] * sh, 0.03, 0.03, 0);
      });
    m.t(k[0], k[1], k[2]);
  };
  if (alongX) {
    face(Q(-hx, y, hz), Q(hx, y, hz), Q(hx, y + rh, 0), Q(-hx, y + rh, 0), 0, 0.7, 0.7, 1);
    face(Q(hx, y, -hz), Q(-hx, y, -hz), Q(-hx, y + rh, 0), Q(hx, y + rh, 0), 0, 0.7, -0.7, 0.85);
    gable(Q(hx, y, hz), Q(hx, y, -hz), Q(hx, y + rh, 0), 1, 0);
    gable(Q(-hx, y, -hz), Q(-hx, y, hz), Q(-hx, y + rh, 0), -1, 0);
  } else {
    face(Q(hx, y, hz), Q(hx, y, -hz), Q(0, y + rh, -hz), Q(0, y + rh, hz), 0.7, 0.7, 0, 1);
    face(Q(-hx, y, -hz), Q(-hx, y, hz), Q(0, y + rh, hz), Q(0, y + rh, -hz), -0.7, 0.7, 0, 0.85);
    gable(Q(-hx, y, hz), Q(hx, y, hz), Q(0, y + rh, hz), 0, 1);
    gable(Q(hx, y, -hz), Q(-hx, y, -hz), Q(0, y + rh, -hz), 0, -1);
  }
}
/* pyramid tower (a nod to the Transamerica Pyramid) */
function ppyramid(cat, cx, cz, hb, y0, h, cs, sn, col) {
  const pc = col || [222, 224, 226];
  const m = pmb(cx, cz, cat, 16),
    Wd = (lx, lz) => {
      const w = [cx + lx * cs - lz * sn, cz + lx * sn + lz * cs];
      return w;
    },
    cn = [
      [-hb, hb],
      [hb, hb],
      [hb, -hb],
      [-hb, -hb]
    ],
    sl = hb / h;
  for (let k = 0; k < 4; k++) {
    const c0 = cn[k],
      c1 = cn[(k + 1) % 4],
      mx = (c0[0] + c1[0]) / 2,
      mz = (c0[1] + c1[1]) / 2,
      l = Math.hypot(mx, mz),
      nlx = mx / l,
      nlz = mz / l,
      ny = sl * 1.15,
      nn = Math.hypot(1, ny),
      nx = (nlx * cs - nlz * sn) / nn,
      nz = (nlx * sn + nlz * cs) / nn,
      sh = 0.75 + 0.25 * (k & 1);
    const p0 = Wd(c0[0], c0[1]),
      p1 = Wd(c1[0], c1[1]),
      i0 = m.v(p0[0], y0, p0[1], nx, ny / nn, nz, pc[0] * sh, pc[1] * sh, pc[2] * sh, 0.03, 0.03, 0),
      i1 = m.v(p1[0], y0, p1[1], nx, ny / nn, nz, pc[0] * sh, pc[1] * sh, pc[2] * sh, 0.03, 0.03, 0),
      i2 = m.v(
        cx,
        y0 + h,
        cz,
        nx,
        ny / nn,
        nz,
        Math.min(255, pc[0] * 1.08) * sh,
        Math.min(255, pc[1] * 1.08) * sh,
        Math.min(255, pc[2] * 1.08) * sh,
        0.03,
        0.03,
        0
      );
    m.t(i0, i1, i2);
  }
}
/* flat ground patch (parking lots, lawns) */
function pflat(cat, cx, cz, hx, hz, cs, sn, y, r, g, b) {
  const m = pmb(cx, cz, cat, 4),
    Wd = (lx, lz) => [cx + lx * cs - lz * sn, cz + lx * sn + lz * cs];
  const k = [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz]
  ].map(c => {
    const w = Wd(c[0], c[1]);
    return m.v(w[0], y, w[1], 0, 1, 0, r, g, b, 0.03, 0.03, 0);
  });
  m.q(k[0], k[3], k[2], k[1]);
}
/* palm tree: a tall trunk and fronds that arch over and droop, each a cut-out strip of the grass-blade tile (the blades run along the frond like leaflets), drawn from both sides */
function ppalm(x, z, rng, y) {
  const h = 8.5 + rng() * 5,
    top = y + h,
    m = pmb(x, z, 2, 60);
  ptrunk(2, x, y - 0.2, z, 0.24, h, 128, 100, 72);
  const n = 7,
    rot = rng() * 6;
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * TAU,
      ca = Math.cos(a),
      sa = Math.sin(a),
      L = 3.6 + rng() * 0.8,
      pa = -sa,
      pb = ca;
    const P = [
        [0, 0, 0.12],
        [0.55, 0.45, 1.0],
        [0.5 * L, 0.75, 1.55],
        [0.82 * L, -0.2, 1.1],
        [L, -1.7, 0.18]
      ],
      ids = [];
    for (let i = 0; i < P.length; i++) {
      const d = P[i][0],
        yy = top + P[i][1],
        hw = P[i][2] * 0.5 * (k % 2 ? 1 : 1.1),
        nx = ca * 0.35,
        nz = sa * 0.35,
        nl = Math.hypot(nx, 0.9, nz),
        sh = 0.62 + (0.38 * i) / (P.length - 1),
        u0 = FTILE(3, 0, i / (P.length - 1)),
        u1 = FTILE(3, 1, i / (P.length - 1));
      ids.push([
        m.v(x + ca * d + pa * hw, yy, z + sa * d + pb * hw, nx / nl, 0.9 / nl, nz / nl, 92 * sh, 150 * sh, 66 * sh, u0[0], u0[1], 3, 230),
        m.v(x + ca * d - pa * hw, yy, z + sa * d - pb * hw, nx / nl, 0.9 / nl, nz / nl, 92 * sh, 150 * sh, 66 * sh, u1[0], u1[1], 3, 230)
      ]);
    }
    for (let i = 0; i < P.length - 1; i++) {
      const A = ids[i],
        B = ids[i + 1];
      m.q(A[0], A[1], B[1], B[0]);
      m.q(A[0], B[0], B[1], A[1]);
    }
  }
}
const gmin = (cx, cz, hx, hz, cs, sn) => {
  let m = terrainH(cx, cz);
  for (const c of [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz]
  ])
    m = Math.min(m, terrainH(cx + c[0] * cs - c[1] * sn, cz + c[0] * sn + c[1] * cs));
  return m;
};
const PASTEL = [
  [236, 190, 170],
  [170, 200, 222],
  [232, 218, 160],
  [204, 170, 204],
  [182, 214, 182],
  [226, 150, 142],
  [240, 226, 196],
  [160, 190, 204]
];
const BRICK = [
  [168, 112, 92],
  [190, 150, 120],
  [150, 120, 104],
  [120, 126, 140]
];
