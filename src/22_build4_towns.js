/* ===== the organic towns (split out of 22_build.js; the build joins the files in name order) ===== */
/* every block of a rotated street grid: calls fn with its local extents */
/* a natural town: the cells between its bent streets; each gets its own turn (B.cs,B.sn: the frame bends with the streets), B.rr (0 in the centre, 1 at the edge)
   and B.ok(u,v,hx,hz): a lot fits there (inside the edge street, off every street) */
/* B.full: the whole block lies inside (a city builder fills only those); B.rank: the whole blocks in order from the centre (the landmarks take the first ones) */
function forOrganic(g, fn) {
  const m = g.hw + 3.8,
    pm = g.phw + 4.5,
    rmax = Math.max(...g.us.map(Math.abs), ...g.vs.map(Math.abs)) + 90,
    us = [-rmax].concat(g.us, [rmax]),
    vs = [-rmax].concat(g.vs, [rmax]),
    cells = [];
  for (let i = 0; i < us.length - 1; i++)
    for (let j = 0; j < vs.length - 1; j++) {
      const u0 = us[i] + m,
        u1 = us[i + 1] - m,
        v0 = vs[j] + m,
        v1 = vs[j + 1] - m;
      if (u1 - u0 < 14 || v1 - v0 < 14) continue;
      const cu = (u0 + u1) / 2,
        cv = (v0 + v1) / 2;
      const c = g.toW(cu, cv),
        a = g.toW(cu + 1, cv),
        cs = a[0] - c[0],
        sn = a[1] - c[1],
        l = Math.hypot(cs, sn) || 1,
        rr = g.rrL ? g.rrL(cu, cv) : Math.hypot(cu, cv) / g.R(Math.atan2(cv, cu));
      const ok = (u, v, hx, hz) => {
        for (const [a, b] of [
          [u - hx, v - hz],
          [u + hx, v - hz],
          [u + hx, v + hz],
          [u - hx, v + hz],
          [u, v]
        ]) {
          if (!g.insL(a, b, pm)) return false;
          const w = g.toW(a, b);
          if (nearRoadXZ(w[0], w[1], 1.2)) return false;
        }
        return true;
      };
      const full = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
        [cu, v0],
        [cu, v1],
        [u0, cv],
        [u1, cv]
      ].every(([a, b]) => g.insL(a, b, pm));
      if (!full && !g.insL(Math.max(u0, Math.min(u1, 0)), Math.max(v0, Math.min(v1, 0)), pm) && !g.insL(cu, cv, pm)) continue;
      /* (batch 101) a big whole block is cut into lots of the old size with 8 m alleys, like the grid cities (forBlocks) */
      const nu = full ? Math.max(1, Math.ceil((u1 - u0 + 8) / 98)) : 1,
        nv = full ? Math.max(1, Math.ceil((v1 - v0 + 8) / 98)) : 1,
        su = (u1 - u0 - 8 * (nu - 1)) / nu,
        sv = (v1 - v0 - 8 * (nv - 1)) / nv;
      for (let a = 0; a < nu; a++)
        for (let b = 0; b < nv; b++) {
          const a0 = u0 + a * (su + 8),
            b0 = v0 + b * (sv + 8),
            r2 = nu * nv > 1 ? (g.rrL ? g.rrL(a0 + su / 2, b0 + sv / 2) : Math.hypot(a0 + su / 2, b0 + sv / 2) / g.R(Math.atan2(b0 + sv / 2, a0 + su / 2))) : rr;
          cells.push({i, j, u0: a0, u1: a0 + su, v0: b0, v1: b0 + sv, W: g.toW, g, cs: cs / l, sn: sn / l, rr: r2, ok, full, sub: nu * nv > 1});
        }
    }
  cells
    .filter(c => c.full)
    .sort((a, b) => a.rr - b.rr)
    .forEach((c, k) => (c.rank = k));
  if (!g.fullSet) {
    g.fullSet = new Set(cells.filter(c => c.full).map(c => c.i + ',' + c.j));
    g.fu = us;
    g.fv = vs;
  }
  for (const c of cells) fn(c);
}
/* is a point inside one of the whole blocks of a city's neighbourhoods (filled by the city builder)? */
function inFullBlock(city, x, z) {
  for (const h of city.hoods) {
    if (!h.fullSet) continue;
    const [u, v] = h.toL(x, z);
    let i = -1,
      j = -1;
    for (let k = 0; k < h.fu.length - 1; k++)
      if (u >= h.fu[k] && u < h.fu[k + 1]) {
        i = k;
        break;
      }
    for (let k = 0; k < h.fv.length - 1; k++)
      if (v >= h.fv[k] && v < h.fv[k + 1]) {
        j = k;
        break;
      }
    if (i >= 0 && j >= 0 && h.fullSet.has(i + ',' + j)) return true;
  }
  return false;
}
function forBlocks(g, fn) {
  if (g.organic) return forOrganic(g, fn);
  const hw = g.hw + 3.8,
    pl = g.planes,
    Wd = (u, v) => [g.ox + u * g.cs - v * g.sn, g.oz + u * g.sn + v * g.cs],
    sf = g.kind != 'la';
  /* a town (g.box) also has blocks between its outer streets and the boulevard round it */
  const bx = g.box,
    ph = (g.phw || 7) + 3.8,
    us = bx ? [bx.x0].concat(g.us, [bx.x1]) : g.us,
    vs = bx ? [bx.z0].concat(g.vs, [bx.z1]) : g.vs,
    hv = (k, n) => (bx && (k == 0 || k == n - 1) ? ph : hw),
    hu = (k, n) => {
      const w = g.uw && g.uw[bx ? k - 1 : k];
      return w ? w.hw + 3.8 : hv(k, n);
    };
  for (let i = 0; i < us.length - 1; i++)
    for (let j = 0; j < vs.length - 1; j++) {
      const u0 = us[i] + hu(i, us.length),
        u1 = us[i + 1] - hu(i + 1, us.length),
        v0 = vs[j] + hv(j, vs.length),
        v1 = vs[j + 1] - hv(j + 1, vs.length);
      if (u1 - u0 < 14 || v1 - v0 < 14) continue;
      let ok = true,
        x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (const [u, v] of [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1]
      ]) {
        const p = Wd(u, v);
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        z0 = Math.min(z0, p[1]);
        z1 = Math.max(z1, p[1]);
        for (let k = 0; k < pl.length; k++) {
          const m = k === g.mkI ? MARKET.hw + 12 : bx ? 6 : 18;
          if (pl[k][0] * p[0] + pl[k][1] * p[1] > pl[k][2] - m) ok = false;
        }
      }
      if (g.cut) for (const R of g.cut) if (x1 > R.x0 && x0 < R.x1 && z1 > R.z0 && z0 < R.z1) ok = false;
      if (!ok) continue;
      /* (batch 101) the city streets are far apart now (race-built towns), so a big block is cut into lots of the old size with 8 m alleys between them: the builders fill
         each lot from its edges as before and the middle of the block is not left empty */
      const nu = g.kind == 'la' ? 1 : Math.max(1, Math.ceil((u1 - u0 + 8) / 98)),
        nv = g.kind == 'la' ? 1 : Math.max(1, Math.ceil((v1 - v0 + 8) / 98)),
        su = (u1 - u0 - 8 * (nu - 1)) / nu,
        sv = (v1 - v0 - 8 * (nv - 1)) / nv;
      for (let a = 0; a < nu; a++)
        for (let b = 0; b < nv; b++) {
          const a0 = u0 + a * (su + 8),
            b0 = v0 + b * (sv + 8);
          fn({i, j, u0: a0, u1: a0 + su, v0: b0, v1: b0 + sv, W: Wd, g, sub: nu * nv > 1});
        }
    }
}
const URB = [CITY, VALLEY];
const inUrban = (x, z, m) => {
  if (inBox(x, z, CITY, m) || inBox(x, z, VALLEY, m) || inBox(x, z, PARK, m) || inBox(x, z, BEACH, m) || inBox(x, z, RESORT, m))
    return true;
  for (const zn of ZONES) if (inZone(x, z, zn, m)) return true;
  for (const fl of FIELDS) if (inBox(x, z, fl.b, m * 0.3)) return true;
  return false;
};
/* ===== a natural town's buildings =====
   Lots line the streets: every street of the town is walked on both sides and a lot is tried every few metres, its front a few metres back from the pavement and turned with the street.
   In the old centre (the inner third) the lots are shops in a row; round it houses with gardens; towards the edge more and more lots stay empty; the edge street has houses on its
   outer side too (fewer), and the roads leading in carry a few houses for the first 250 m (the town thins out into the country instead of stopping at a line).
   A lot is used only if its corners are clear of every road and of the lots already used. */
function organicTown(g, h) {
  const {bld, tree, TH, SHOP, rng, shops} = h,
    placed = [],
    skip = h.skip || (() => false);
  const free = (x, z, r) => {
    for (let k = 0; k < placed.length; k += 3) {
      const dx = placed[k] - x,
        dz = placed[k + 1] - z,
        q = placed[k + 2] + r;
      if (dx * dx + dz * dz < q * q) return false;
    }
    return true;
  };
  const fits = (x, z, cs, sn, hx, hz) => {
    if (SAFEHOUSES.some(q => Math.hypot(q.x - x, q.z - z) < 34 + hx)) return false;
    for (const [a, b] of [
      [0, 0],
      [-hx, -hz],
      [hx, -hz],
      [hx, hz],
      [-hx, hz],
      [0, hz],
      [0, -hz]
    ]) {
      if (nearRoadXZ(x + a * cs - b * sn, z + a * sn + b * cs, 1.4)) return false;
    }
    return true;
  };
  const rrAt = (x, z) => {
    const [u, v] = g.toL(x, z);
    return Math.hypot(u, v) / g.R(Math.atan2(v, u));
  };
  const house = (x, z, cs, sn, hx, hz) => {
    const hh = 3.2 + rng() * 1.5,
      col = TH.pal[(rng() * TH.pal.length) | 0],
      gy = bld(x, z, hx, hz, cs, sn, hh, col, true);
    if (TH.rf == 0) proofR(1, x, z, hx, hz, cs, sn, gy + hh, 1.9 + rng() * 0.7, 150, 92, 76, true);
    else if (TH.rf == 2) proofR(1, x, z, hx, hz, cs, sn, gy + hh, 3.4 + rng() * 1.2, 226, 230, 236, true);
    else pboxR(1, x, z, hx + 0.6, hz + 0.6, cs, sn, gy + hh, gy + hh + 0.4, 226, 214, 190, false, 1);
  };
  const shop = (x, z, cs, sn, hx, hz) => {
    const hh = (h.shopH || 4.6) + rng() * (h.shopH ? 8 : 3),
      col = SHOP[(rng() * SHOP.length) | 0],
      gy = bld(x, z, hx, hz, cs, sn, hh, col, true);
    if (shops && hx > 3 && hz > 3) shops(x, z, hx, hz, cs, sn, gy, hh, col);
    pboxR(1, x, z, hx + 0.3, hz + 0.3, cs, sn, gy + hh, gy + hh + 0.5, 92, 96, 104, false, 1);
  };
  /* the landmark (church, water tower or lodge) on a lot near the centre */
  if (!h.noLandmark) {
    const c = g.toW(0, 0);
    let done = false;
    for (let k = 0; k < 24 && !done; k++) {
      const a = k * 0.785 + 0.39,
        d = 26 + Math.floor(k / 8) * 14,
        x = c[0] + Math.cos(a) * d,
        z = c[1] + Math.sin(a) * d,
        cs = g.cs,
        sn = g.sn,
        hx = g.theme == 'desert' ? 6 : 10,
        hz = g.theme == 'desert' ? 6 : 8;
      if (!fits(x, z, cs, sn, hx + 2, hz + 2)) continue;
      done = true;
      placed.push(x, z, Math.hypot(hx, hz) + 2);
      const y = terrainH(x, z);
      if (g.theme == 'desert') {
        for (const sx of [-3, 3]) for (const sz of [-3, 3]) pbox(1, x + sx, y - 0.4, z + sz, 0.35, y + 12, 0.35, 150, 150, 156, false, 0.8);
        pbox(1, x, y + 12, z, 5, y + 19, 5, 196, 196, 200, false, 0.9);
        COLC.push(x, z, 4.8, y - 0.5, y + 19);
      } else if (g.theme == 'pines') {
        const gy = bld(x, z, 10, 8, cs, sn, 5.5, [122, 90, 66], true);
        proofR(1, x, z, 10, 8, cs, sn, gy + 5.5, 6, 236, 238, 242, true);
      } else {
        const gy = bld(x, z, 6, 9, cs, sn, 8, [236, 232, 222], true);
        proofR(1, x, z, 6, 9, cs, sn, gy + 8, 2.6, 150, 92, 76, false);
        ppyramid(1, x - sn * -6, z + cs * -6, 2.6, gy + 8, 9, cs, sn);
      }
    }
  }
  /* lots along a road: side +1 left of its direction, -1 right; kind(x,z) picks what goes there (0 nothing, 1 house, 2 shop) */
  const line = (r, side, back, kind) => {
    const cl = r.closed ? r.n : r.n - 1;
    let s = 6 + rng() * 6,
      i = 0;
    while (s < r.len - 6) {
      while (i < cl - 1 && r.S[i + 1] < s) i++;
      const t = _tan(r, i),
        cs = t[0],
        sn = t[1],
        nx = -sn * side,
        nz = cs * side,
        x0 = r.X[i] + cs * (s - r.S[i]),
        z0 = r.Z[i] + sn * (s - r.S[i]);
      const k = kind(x0 + nx * (r.hw + 12), z0 + nz * (r.hw + 12));
      if (!k) {
        s += 10 + rng() * 8;
        continue;
      }
      const hx = k == 2 ? 5.5 + rng() * 2.5 : 4 + rng() * 2.5,
        hz = k == 2 ? 6 + rng() : 4.5 + rng() * 1.5,
        off = r.hw + (r.sw || RSH) + back + hz,
        x = x0 + nx * off,
        z = z0 + nz * off;
      if (free(x, z, Math.hypot(hx, hz) + 0.5) && fits(x, z, cs, sn, hx, hz)) {
        placed.push(x, z, Math.hypot(hx, hz) + 0.5);
        if (k == 2) shop(x, z, cs, sn, hx, hz);
        else {
          house(x, z, cs, sn, hx, hz);
          if (rng() < 0.55) {
            const bx = x + nx * (hz + 5),
              bz = z + nz * (hz + 5);
            if (!nearRoadXZ(bx, bz, 4) && free(bx, bz, 1.5)) tree(bx, bz);
          }
        }
        s += hx * 2 + (k == 2 ? 0.6 : 4 + rng() * 6);
      } else s += 4;
    }
  };
  const inner = (x, z) => {
    if (!g.ins(x, z, 4) || skip(x, z)) return 0;
    const rr = rrAt(x, z);
    if (rr < (h.shopR || 0.36)) return rng() < 0.92 ? 2 : 1;
    return rng() < 0.93 - sstep(0.55, 1, rr) * 0.5 ? 1 : 0;
  };
  for (const r of g.roads) for (const sd of [-1, 1]) line(r, sd, 1.5, inner);
  /* the edge street: houses inside it, and on its outer side fewer, further back */
  for (const sd of [-1, 1]) {
    const r = g.per,
      i = Math.round(r.n / 4),
      t = _tan(r, i),
      out = !g.ins(r.X[i] - t[1] * sd * 20, r.Z[i] + t[0] * sd * 20, 0);
    line(r, sd, out ? 4 : 1.5, out ? (x, z) => (!inUrban(x, z, 8) && rng() < 0.42 ? 1 : 0) : inner);
  }
  /* the roads leading in: a few houses for the first 250 m out of town */
  for (const r of ROADS) {
    if (r.city || r.style == 1 || r.style == 2) continue;
    let near = false;
    for (let i = 0; i < r.n; i += 8)
      if (inBox(r.X[i], r.Z[i], g.box, 40)) {
        near = true;
        break;
      }
    if (!near) continue;
    for (const sd of [-1, 1])
      line(r, sd, 5, (x, z) => {
        if (g.ins(x, z, -10)) return 0;
        const dd = -g.sd(x, z);
        return dd < 250 && !inUrban(x, z, 8) && rng() < 0.5 * (1 - dd / 250) ? 1 : 0;
      });
  }
  /* trees in the gardens behind the lots */
  if (!h.noTrees)
    forOrganic(g, B => {
      const n = B.rr > 0.7 ? 7 : 4;
      for (let k = 0; k < n; k++) {
        const u = lerp(B.u0 + 3, B.u1 - 3, rng()),
          v = lerp(B.v0 + 3, B.v1 - 3, rng()),
          p = B.W(u, v);
        if (!g.ins(p[0], p[1], 8) || nearRoadXZ(p[0], p[1], 5) || !free(p[0], p[1], 2.5)) continue;
        placed.push(p[0], p[1], 1.5);
        tree(p[0], p[1]);
      }
    });
}
const LMK = new Set();
const lmk = (B, name, k, i, j) => {
  if (!B.ok) return B.i == i && B.j == j;
  if (!B.full || B.rank !== k || LMK.has(B.g.city + name)) return false;
  LMK.add(B.g.city + name);
  return true;
};
