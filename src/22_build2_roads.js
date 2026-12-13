/* ===== road and sidewalk meshes, city junctions (split out of 22_build.js; the build joins the files in name order) ===== */
let _cj = null;
/* where city streets cross or end on each other: no lane markings there */
function cityJunctions() {
  if (_cj) return _cj;
  const cr = ROADS.filter(r => r.city),
    cell = 24,
    H = new Map(),
    cl = [];
  cr.forEach((r, ri) => {
    for (let i = 0; i < r.n; i += 2) {
      const k = Math.floor(r.X[i] / cell) + ',' + Math.floor(r.Z[i] / cell);
      let L = H.get(k);
      if (!L) H.set(k, (L = []));
      L.push(ri, i);
    }
  });
  /* wherever the centre-lines of two streets meet (a crossing, or a street ending on another), gather the meeting samples into one junction point */
  cr.forEach((A, ai) => {
    for (let i = 0; i < A.n; i += 2) {
      const cx = Math.floor(A.X[i] / cell),
        cz = Math.floor(A.Z[i] / cell);
      let hit = false;
      for (let a = -1; a <= 1 && !hit; a++)
        for (let b = -1; b <= 1 && !hit; b++) {
          const L = H.get(cx + a + ',' + (cz + b));
          if (!L) continue;
          for (let q = 0; q < L.length; q += 2) {
            const bi = L[q];
            if (bi === ai) continue;
            const B = cr[bi],
              j = L[q + 1];
            if (Math.hypot(A.X[i] - B.X[j], A.Z[i] - B.Z[j]) < (A.hw + B.hw) * 0.7) {
              hit = true;
              break;
            }
          }
        }
      if (!hit) continue;
      let c = null;
      for (const k of cl)
        if (Math.hypot(k.x - A.X[i], k.z - A.Z[i]) < 26) {
          c = k;
          break;
        }
      if (c) {
        c.x = (c.x * c.n + A.X[i]) / (c.n + 1);
        c.z = (c.z * c.n + A.Z[i]) / (c.n + 1);
        c.n++;
      } else cl.push({x: A.X[i], z: A.Z[i], n: 1});
    }
  });
  const out = [];
  for (const k of cl) out.push(k.x, k.z);
  return (_cj = out);
}
/* is this spot on ANOTHER road's asphalt (at about the same height)? m widens that road */
function otherAsphalt(x, z, self, y, m) {
  if (PLAZAS.length && plazaAt(x, z, m, y, 3)) return true; /* a square at a town crossing (batch 101) counts as asphalt */
  const cs = QH.cs,
    nc = QH.nc,
    cx = Math.floor((x + W.half) / cs),
    cz = Math.floor((z + W.half) / cs);
  if (!QH.st || cx < 0 || cz < 0 || cx >= nc || cz >= nc) return false;
  const c = cz * nc + cx;
  for (let q = QH.st[c]; q < QH.st[c + 1]; q++) {
    const s = QH.li[q],
      r = ROADS[QH.segR[s]];
    if (r === self) continue;
    const i = QH.segI[s],
      j = i + 1 < r.n ? i + 1 : 0,
      ax = r.X[i],
      az = r.Z[i],
      dx = r.X[j] - ax,
      dz = r.Z[j] - az,
      l2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    if (
      Math.hypot(x - ax - dx * t, z - az - dz * t) < r.hw * (r.wk[i] + (r.wk[j] - r.wk[i]) * t) + m &&
      Math.abs(r.Y[i] + (r.Y[j] - r.Y[i]) * t - y) < 3
    )
      return true;
  }
  return false;
}
/* SIDEWALKS: a city street has a raised sidewalk behind a curb on each side, except where another road's asphalt crosses it (a junction mouth). For each side the stations where it starts and stops
   are found exactly (bisection between samples) and kept in r.swB[side] (sorted); r.sw0[side] says whether it is there at station 0. side 0 = the -n side, 1 = the +n side (n = (-tz,tx)). */
function buildSidewalks() {
  for (const r of ROADS) {
    r.swB = null;
    if (!r.sw) continue;
    const n = r.n,
      cnt = r.closed ? n : n - 1;
    r.swB = [[], []];
    r.sw0 = [1, 1];
    for (let si = 0; si < 2; si++) {
      const sd = si ? 1 : -1;
      const cut = (i, t) => {
        const j = (i + 1) % n,
          dx = r.X[j] - r.X[i],
          dz = r.Z[j] - r.Z[i],
          l = Math.hypot(dx, dz) || 1,
          x = r.X[i] + dx * t,
          z = r.Z[i] + dz * t,
          y = r.Y[i] + (r.Y[j] - r.Y[i]) * t,
          nx = (-dz / l) * sd,
          nz = (dx / l) * sd;
        for (const o of [r.hw + 0.35, r.hw + r.sw * 0.5, r.hw + r.sw - 0.3]) if (otherAsphalt(x + nx * o, z + nz * o, r, y, 0.3)) return 1;
        return 0;
      };
      const c = new Uint8Array(n + 1);
      for (let i = 0; i < n; i++) c[i] = i < cnt ? cut(i, 0) : cut(n - 2, 1);
      c[n] = r.closed ? c[0] : c[n - 1];
      r.sw0[si] = c[0] ? 0 : 1;
      for (let i = 0; i < cnt; i++) {
        const j = r.closed ? (i + 1) % n : i + 1;
        if (c[i] == c[j]) continue;
        let lo = 0,
          hi = 1;
        for (let k = 0; k < 7; k++) {
          const m = (lo + hi) / 2;
          if (cut(i, m) == c[i]) lo = m;
          else hi = m;
        }
        r.swB[si].push(r.S[i] + ((lo + hi) / 2) * Math.hypot(r.X[j] - r.X[i], r.Z[j] - r.Z[i]));
      }
    }
  }
}
/* is there a sidewalk on that side of the road at station s? */
function swOn(r, si, s) {
  const B = r.swB[si];
  let k = r.sw0[si];
  for (let q = 0; q < B.length && B[q] < s; q++) k ^= 1;
  return k;
}
/* how far (m) station s is from the nearest place a sidewalk starts or stops on that side (batch 101: the wheels ramp over the last 1.2 m instead of a step) */
function swEnd(r, si, s) {
  let d = 1e9;
  for (const b of r.swB[si]) d = Math.min(d, Math.abs(b - s));
  return d;
}
function buildRoadMeshes() {
  _cj = null;
  const out = [];
  buildSidewalks();
  for (const r of ROADS) {
    const n = r.n,
      rows = r.closed ? n + 1 : n,
      S = r.S,
      sw = r.sw,
      med = r.style == 1 || r.style == 4,
      NR = (sw ? 8 : 6) + (med ? 4 : 0);
    if (r.city) {
      const ix0 = cityJunctions();
      /* (batch 125, speed) only the crossings near this street (inside its box grown by its width + 10 m); every one further off leaves the mark at 1 */
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let i = 0; i < n; i++) {
        x0 = Math.min(x0, r.X[i]);
        x1 = Math.max(x1, r.X[i]);
        z0 = Math.min(z0, r.Z[i]);
        z1 = Math.max(z1, r.Z[i]);
      }
      const gm = r.hw + 11,
        ix = [];
      for (let q = 0; q < ix0.length; q += 2)
        if (ix0[q] > x0 - gm && ix0[q] < x1 + gm && ix0[q + 1] > z0 - gm && ix0[q + 1] < z1 + gm) ix.push(ix0[q], ix0[q + 1]);
      for (let i = 0; i < n; i++) {
        let m = 1;
        for (let q = 0; q < ix.length; q += 2) {
          const d = Math.hypot(r.X[i] - ix[q], r.Z[i] - ix[q + 1]);
          if (d < r.hw + 10) {
            const v = sstep(r.hw + 1, r.hw + 9, d);
            if (v < m) m = v;
          }
        }
        r.mk[i] = m;
      }
    }
    /* the junction box of every road end that sits on another road: no lane lines, no median, on the branch and on the road it joins */
    for (const J of JUNC) {
      if (J.city || (J.r !== r && J.par !== r)) continue;
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(r.X[i] - J.x, r.Z[i] - J.z);
        if (d < J.rad + 9) {
          const v = sstep(J.rad, J.rad + 8, d);
          if (v < r.mk[i]) r.mk[i] = v;
        }
      }
    }
    /* the raised median of a divided road: r.mm[i] is how much of the full CURB_H it has at sample i (0 in a junction box, across another road's asphalt, and at a U-turn gap, a short ramp each side) */
    if (med) {
      r.mm = new Float32Array(n);
      const fo = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        r.mm[i] = sstep(0.25, 0.9, r.mk[i]);
        fo[i] = otherAsphalt(r.X[i], r.Z[i], r, r.Y[i], 0.6) ? 1 : 0;
      }
      for (let i = 0; i < n; i++) {
        let d = 9;
        for (let k = -2; k <= 2; k++) {
          const q = i + k;
          if (q >= 0 && q < n && fo[q]) d = Math.min(d, Math.abs(k));
        }
        if (d <= 1) r.mm[i] = 0;
        else if (d == 2) r.mm[i] *= 0.5;
      }
      if (r.xov)
        for (const p of r.xov)
          for (let i = Math.max(0, p - 6); i <= Math.min(n - 1, p + 6); i++)
            r.mm[i] = Math.min(r.mm[i], Math.min(1, Math.max(0, (Math.abs(i - p) - 4) / 2)));
    }
    /* the rows of the ribbon: one per sample, and two more (before / after) wherever a sidewalk starts or stops, so its end is a clean vertical face at the edge of the crossing road */
    const RW = [];
    let sL = sw ? r.sw0[0] : 0,
      sR = sw ? r.sw0[1] : 0;
    for (let gi = 0; gi < rows; gi++) {
      RW.push(gi, 0, sL, sR);
      if (!sw || gi == rows - 1) continue;
      const i = gi % n,
        j = (i + 1) % n,
        s0 = S[i],
        sl = Math.hypot(r.X[j] - r.X[i], r.Z[j] - r.Z[i]) || 1,
        ev = [];
      for (let si = 0; si < 2; si++) for (const b of r.swB[si]) if (b >= s0 && b < s0 + sl) ev.push([(b - s0) / sl, si]);
      ev.sort((a, b) => a[0] - b[0]);
      for (const [t, si] of ev) {
        const tt = Math.min(0.999, Math.max(0.001, t));
        RW.push(gi, tt, sL, sR);
        if (si) sR ^= 1;
        else sL ^= 1;
        RW.push(gi, tt, sL, sR);
      }
    }
    const nrw = RW.length / 4;
    /* pieces of ROAD_PIECE samples (not rows: the extra rows of the sidewalk ends must not add draw calls) */
    for (let p0 = 0; p0 < nrw - 1; ) {
      let p1 = p0 + 1;
      const g0 = RW[p0 * 4];
      while (p1 < nrw - 1 && !(RW[p1 * 4] >= g0 + ROAD_PIECE && RW[p1 * 4 + 1] == 0)) p1++;
      const cnt = p1 - p0 + 1,
        V = new Float32Array(cnt * NR * 7),
        I = [];
      let bx0 = 1e9,
        bx1 = -1e9,
        by0 = 1e9,
        by1 = -1e9,
        bz0 = 1e9,
        bz1 = -1e9;
      for (let k = 0; k < cnt; k++) {
        const gi = RW[(p0 + k) * 4],
          ft = RW[(p0 + k) * 4 + 1],
          oL = RW[(p0 + k) * 4 + 2],
          oR = RW[(p0 + k) * 4 + 3],
          i = gi % n,
          i2 = (i + 1) % n;
        const tan = q => {
          const a = r.closed ? (q + 1) % n : Math.min(n - 1, q + 1),
            b = r.closed ? (q + n - 1) % n : Math.max(0, q - 1);
          let tx = r.X[a] - r.X[b],
            tz = r.Z[a] - r.Z[b];
          const tl = Math.hypot(tx, tz) || 1;
          return [tx / tl, tz / tl];
        };
        let [tx, tz] = tan(i),
          cx = r.X[i],
          cz = r.Z[i],
          y = r.Y[i],
          hw = r.hw * r.wk[i],
          mk = r.mk[i],
          cf = r.cf[i],
          sv = gi == n ? r.len : S[i],
          mm = med ? r.mm[i] : 0;
        if (ft > 0) {
          const t2 = tan(i2);
          tx += (t2[0] - tx) * ft;
          tz += (t2[1] - tz) * ft;
          const tl = Math.hypot(tx, tz) || 1;
          tx /= tl;
          tz /= tl;
          cx += (r.X[i2] - cx) * ft;
          cz += (r.Z[i2] - cz) * ft;
          y += (r.Y[i2] - y) * ft;
          hw += (r.hw * r.wk[i2] - hw) * ft;
          mk += (r.mk[i2] - mk) * ft;
          if (med) mm += (r.mm[i2] - mm) * ft;
          cf += (r.cf[i2] - cf) * ft;
          sv += Math.hypot(r.X[i2] - r.X[i], r.Z[i2] - r.Z[i]) * ft;
        }
        const nx = -tz,
          nz = tx,
          fl = r.lanes * 16 + r.style + 0.1 + 0.8 * (med ? Math.min(mk, mm) : mk);
        let L, DY, A;
        if (sw) {
          const hL = oL ? CURB_H : -0.03,
            hR = oR ? CURB_H : -0.03,
            eL = oL ? CURB_H : -0.14,
            eR = oR ? CURB_H : -0.14;
          L = [-(hw + sw + 0.4), -(hw + sw), -(hw + 0.04), -hw, hw, hw + 0.04, hw + sw, hw + sw + 0.4];
          DY = [-0.5, eL, hL, 0, 0, hR, eR, -0.5];
          A = [-(hw + sw), -(hw + sw), -(hw + 0.2), -hw, hw, hw + 0.2, hw + sw, hw + sw];
        } else {
          L = [-(hw + RSH + 0.5), -(hw + RSH), -hw, hw, hw + RSH, hw + RSH + 0.5];
          DY = [-0.5, -0.12, 0, 0, -0.12, -0.5];
          A = [-(hw + RSH), -(hw + RSH), -hw, hw, hw + RSH, hw + RSH];
        }
        if (med) {
          const k0 = sw ? 4 : 3,
            mh = CURB_H * mm;
          L.splice(k0, 0, -(MEDW + 0.07), -MEDW, MEDW, MEDW + 0.07);
          DY.splice(k0, 0, 0, mh, mh, 0);
          A.splice(k0, 0, -(MEDW + 0.07), -MEDW, MEDW, MEDW + 0.07);
        } /* a 15 cm concrete top with a near-vertical curb face on each side (the road shader paints it) */
        for (let c = 0; c < NR; c++) {
          const o = (k * NR + c) * 7,
            lt = L[c],
            x = cx + nx * lt,
            z = cz + nz * lt,
            yy = y + DY[c] + lt * cf;
          V[o] = x;
          V[o + 1] = yy;
          V[o + 2] = z;
          V[o + 3] = A[c];
          V[o + 4] = sv;
          V[o + 5] = hw;
          V[o + 6] = fl;
          if (x < bx0) bx0 = x;
          if (x > bx1) bx1 = x;
          if (yy < by0) by0 = yy;
          if (yy > by1) by1 = yy;
          if (z < bz0) bz0 = z;
          if (z > bz1) bz1 = z;
        }
      }
      for (let k = 0; k < cnt - 1; k++)
        for (let c = 0; c < NR - 1; c++) {
          const a = k * NR + c,
            b = a + 1,
            cc = a + NR,
            d = cc + 1;
          I.push(a, cc, b, b, cc, d);
        }
      /* the far version of the piece (used beyond R.roadLod): every second sample, no sidewalk-end rows, and three strips across (the sidewalk a ramp, the shoulder a slope): about a third of the triangles */
      const n1 = I.length,
        COL = (sw ? [1, 3, 4, 6] : [0, 2, 3, 5]).map((c, q) => (med && q >= 2 ? c + 4 : c));
      let kp = 0;
      for (let k = 1; k < cnt; k++) {
        const g = RW[(p0 + k) * 4],
          ft = RW[(p0 + k) * 4 + 1];
        if (k < cnt - 1 && (ft > 0 || (g - g0) & 1)) continue;
        for (let c = 0; c < 3; c++) {
          const a = kp * NR + COL[c],
            b = kp * NR + COL[c + 1],
            cc = k * NR + COL[c],
            d = k * NR + COL[c + 1];
          I.push(a, cc, b, b, cc, d);
        }
        kp = k;
      }
      out.push({
        V,
        I: new Uint16Array(I),
        n1,
        bend: !!(r.def && r.def.bend),
        cx: (bx0 + bx1) / 2,
        cy: (by0 + by1) / 2,
        cz: (bz0 + bz1) / 2,
        rad: Math.hypot(bx1 - bx0, by1 - by0, bz1 - bz0) / 2 + 2
      });
      p0 = p1;
    }
  }
  /* (batch 115) the racing bends are short pieces of road each: merged into one mesh per 400 m square so they cost a draw call there, not one each */
  {
    const B = new Map(),
      keep = [];
    for (const p of out) {
      if (!p.bend) {
        keep.push(p);
        continue;
      }
      const k = Math.floor(p.cx / 400) * 1000 + Math.floor(p.cz / 400);
      if (!B.has(k)) B.set(k, []);
      B.get(k).push(p);
    }
    for (const L of B.values()) {
      let grp = [],
        nv = 0;
      const flush = () => {
        if (!grp.length) return;
        if (grp.length == 1) keep.push(grp[0]);
        else {
          const V = new Float32Array(nv * 7),
            I1 = [],
            I2 = [];
          let o = 0,
            x0 = 1e9,
            x1 = -1e9,
            y0 = 1e9,
            y1 = -1e9,
            z0 = 1e9,
            z1 = -1e9;
          for (const p of grp) {
            V.set(p.V, o * 7);
            for (let i = 0; i < p.I.length; i++) (i < p.n1 ? I1 : I2).push(p.I[i] + o);
            o += p.V.length / 7;
            x0 = Math.min(x0, p.cx - p.rad);
            x1 = Math.max(x1, p.cx + p.rad);
            y0 = Math.min(y0, p.cy - p.rad);
            y1 = Math.max(y1, p.cy + p.rad);
            z0 = Math.min(z0, p.cz - p.rad);
            z1 = Math.max(z1, p.cz + p.rad);
          }
          keep.push({V, I: new Uint16Array(I1.concat(I2)), n1: I1.length, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, cz: (z0 + z1) / 2, rad: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2});
        }
        grp = [];
        nv = 0;
      };
      for (const p of L) {
        const v = p.V.length / 7;
        if (nv + v > 60000) flush();
        grp.push(p);
        nv += v;
      }
      flush();
    }
    out.length = 0;
    for (const p of keep) out.push(p);
  }
  if (typeof buildPlazaMeshes == 'function') for (const q of buildPlazaMeshes()) out.push(q);
  return out;
}
/* is (x,z) on another road's asphalt (plus 2 m) below height yTop? (for bridge piers) */
function pierOnRoad(self, x, z, yTop) {
  if (REPAIRS.length && nearRepair(x, z, 1.5)) return true; /* (batch 112) nor on a repair shop's slip road */
  for (const q of ROADS) {
    if (q === self) continue;
    if (!q._bb) {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let i = 0; i < q.n; i++) {
        x0 = Math.min(x0, q.X[i]);
        x1 = Math.max(x1, q.X[i]);
        z0 = Math.min(z0, q.Z[i]);
        z1 = Math.max(z1, q.Z[i]);
      }
      const m = q.hw * 1.6 + 6;
      q._bb = [x0 - m, x1 + m, z0 - m, z1 + m];
    }
    const b = q._bb;
    if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue;
    const c = q.closed ? q.n : q.n - 1;
    for (let k = 0; k < c; k++) {
      const j = (k + 1) % q.n,
        ax = q.X[k],
        az = q.Z[k],
        ex = q.X[j] - ax,
        ez = q.Z[j] - az,
        l2 = ex * ex + ez * ez || 1;
      let t = ((x - ax) * ex + (z - az) * ez) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      if (Math.hypot(x - ax - ex * t, z - az - ez * t) < q.hw * (q.wk[k] + (q.wk[j] - q.wk[k]) * t) + 2 && q.Y[k] + (q.Y[j] - q.Y[k]) * t < yTop) return true;
    }
  }
  return false;
}
/* ---------- barriers, bridge decks + piers, lamp posts ---------- */
const COLC = [],
  COLR = [],
  COLO = [];
/* lights that glow: street lamp heads (x,y,z) and neon signs (x,y,z,r,g,b,size); the renderer draws a glow for the ones near the car and lights the wet road with them */
const LAMPS = [],
  NEONS = [],
  LPOST = [],
  LPOSTC = [];
