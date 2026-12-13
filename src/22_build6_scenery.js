/* ===== scenery along the open roads (split out of 22_build.js; the build joins the files in name order) ===== */
/* ---------- scenery along the open roads: poles + wires, gantry signs, billboards, speed + curve signs, fences, groves, bushes, rocks, cacti, wind turbines, gas stations ---------- */
function buildScenery() {
  const sr = mulberry(5150),
    St = {
      poles: 0,
      delin: 0,
      gantry: 0,
      bill: 0,
      chev: 0,
      sign: 0,
      fence: 0,
      groves: 0,
      trees: 0,
      bush: 0,
      rock: 0,
      cactus: 0,
      turb: 0,
      gas: 0,
      farm: 0,
      hv: 0,
      tuft: 0,
      street: 0,
      at: {gas: [], farm: [], bill: [], gantry: [], turb: [], hv: []}
    };
  const dryAt = (x, z) => Math.min(1, sstep(1300, 2300, z) * 0.8 + sstep(500, 1800, x) * 0.15 + sstep(2600, 3800, x) * 0.9);
  const BB = [
    [214, 64, 52],
    [244, 196, 44],
    [44, 108, 214],
    [236, 236, 232],
    [34, 148, 92],
    [238, 120, 36],
    [130, 60, 170]
  ];
  const sideAt = (r, i, tx, tz, sd, g) => {
    const o = r.hw * r.wk[i] + RSH + g,
      px = r.X[i] - tz * sd * o,
      pz = r.Z[i] + tx * sd * o;
    return [px, pz, terrainH(px, pz)];
  };
  const free = (px, pz, y, g, dy) => {
    const ty = terrainH(px, pz);
    return ty > 3 && Math.abs(ty - y) < dy && !nearRoadXZ(px, pz, Math.min(g * 0.7, 6));
  };
  const quad2 = (m, A, B, C, D, nx, ny, nz, r, g, b) => {
    const f = [A, B, C, D].map(p => m.v(p[0], p[1], p[2], nx, ny, nz, r, g, b, 0.03, 0.03, 0)),
      k = [D, C, B, A].map(p => m.v(p[0], p[1], p[2], -nx, -ny, -nz, r * 0.8, g * 0.8, b * 0.8, 0.03, 0.03, 0));
    m.q(f[0], f[1], f[2], f[3]);
    m.q(k[0], k[1], k[2], k[3]);
  };
  /* street trees along the city streets: broadleaf trees on the sidewalk, every other lamp's distance */
  ROADS.forEach((r, ri) => {
    if (!r.city || r.style == 4) return;
    const n = r.n,
      rg = mulberry(8800 + ri);
    let d = rg() * 20;
    for (let i = 1; i < n - 1; i++) {
      d += Math.hypot(r.X[i] - r.X[i - 1], r.Z[i] - r.Z[i - 1]);
      if (d < 24) continue;
      d = 0;
      if (r.br[i] || r.mk[i] < 0.9 || r.wk[i] < 0.9 || rg() < 0.45) continue;
      const dx = r.X[i + 1] - r.X[i - 1],
        dz = r.Z[i + 1] - r.Z[i - 1],
        l = Math.hypot(dx, dz) || 1,
        nx = -dz / l,
        nz = dx / l,
        sd = rg() < 0.5 ? -1 : 1,
        o = r.hw * r.wk[i] + (r.sw ? 1.3 : RSH + 0.55),
        px = r.X[i] + nx * sd * o,
        pz = r.Z[i] + nz * sd * o,
        ty = terrainH(px, pz);
      if (
        ty < 3 ||
        Math.abs(ty - r.Y[i]) > 2.5 ||
        nearRepair(px, pz, 4) ||
        otherAsphalt(px, pz, r, r.Y[i], RSH + 0.4) ||
        (r.sw && !swOn(r, sd > 0 ? 1 : 0, r.S[i]))
      )
        continue;
      let c0 = 0;
      const q = mulberry((px * 7 + pz * 3) | 0),
        fr = () => (c0++ == 0 ? 0.8 : q());
      ptree(px, pz, fr, ty, true);
      COLC.push(px, pz, 0.5, ty - 0.5, ty + 8);
      St.street++;
    }
  });
  /* the dirt trails: woods on both sides (trees 3-14 m from the edge, with trunks you can hit), now and then a rock */
  ROADS.forEach((r, ri) => {
    if (r.style != 5) return;
    const rg = mulberry(9100 + ri);
    for (let i = 6; i < r.n - 6; i += 2)
      for (const sd of [-1, 1]) {
        if (rg() > 0.62) continue;
        const tx = r.X[i + 1] - r.X[i - 1],
          tz = r.Z[i + 1] - r.Z[i - 1],
          l = Math.hypot(tx, tz) || 1,
          g = 2.5 + rg() * 11,
          [px, pz, ty] = sideAt(r, i, tx / l, tz / l, sd, g);
        if (!free(px, pz, r.Y[i], g, 3.5) || otherAsphalt(px, pz, r, r.Y[i], RSH + 2)) continue;
        if (rg() < 0.08) {
          pbush(px, pz, ty, 1.2, 0.8, 110, 104, 96, rg() * 6);
          St.rock++;
          continue;
        }
        ptree(px, pz, rg, ty, false);
        COLC.push(px, pz, 0.5, ty - 0.5, ty + 12);
        St.trees++;
      }
  });
  ROADS.forEach((r, ri) => {
    if (r.city || r.style == 5) return;
    const n = r.n,
      hwy = r.style == 1,
      poleSide = (ri * 5 + 3) & 1 ? 1 : -1;
    const nx_ = {
      pole: sr() * 40,
      del: sr() * 40,
      gan: 250 + sr() * 700,
      bill: 300 + sr() * 800,
      sign: 150 + sr() * 400,
      grove: 0,
      turb: 500 + sr() * 700,
      gas: 700 + sr() * 1500,
      home: 600 + sr() * 1200,
      hv: 300 + sr() * 2000,
      hvn: 0
    };
    let d = 0,
      pp = null,
      lastChev = -1e9;
    const fence = [{n: 0}, {n: 0}],
      hv = {n: 0, sd: 1, p: null};
    for (let i = 0; i < n; i++) {
      const ip = (i - 1 + n) % n,
        inn = (i + 1) % n;
      if (!r.closed && (i < 1 || i > n - 2)) continue;
      d += Math.hypot(r.X[i] - r.X[ip], r.Z[i] - r.Z[ip]);
      if (r.br[i] || r.mk[i] < 0.99 || r.wk[i] < 0.9) continue;
      let tx = r.X[inn] - r.X[ip],
        tz = r.Z[inn] - r.Z[ip];
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      const nx = -tz,
        nz = tx,
        cx = r.X[i],
        cz = r.Z[i],
        Y = r.Y[i],
        hwl = r.hw * r.wk[i];
      /* telegraph poles with two wires along one side of the two-lane roads */
      if (!hwy && r.hw <= 11 && d >= nx_.pole) {
        nx_.pole = d + 52;
        const [px, pz, ty] = sideAt(r, i, tx, tz, poleSide, 3.6);
        if (free(px, pz, Y, 2, 3.5)) {
          const kid = kpoleBegin();
          ptrunk(0, px, ty - 0.2, pz, 0.17, 9.2, 92, 72, 52);
          pboxR(0, px, pz, 1.15, 0.07, nx, nz, ty + 8.2, ty + 8.45, 70, 58, 44, false, 1);
          St.poles++;
          if (pp && Math.hypot(px - pp[0], pz - pp[1]) < 80)
            for (const o of [-0.95, 0.95]) {
              const a = [pp[0] + pp[3] * o, pp[2] + 8.5, pp[1] + pp[4] * o],
                b = [px + nx * o, ty + 8.5, pz + nz * o],
                mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.75, (a[2] + b[2]) / 2];
              pbar(0, a[0], a[1], a[2], mid[0], mid[1], mid[2], 0.05, 24, 24, 28);
              pbar(0, mid[0], mid[1], mid[2], b[0], b[1], b[2], 0.05, 24, 24, 28);
            } /* the wires to the last pole come down with this one */
          kpoleEnd(kid, px, pz, ty, 0.3, ty + 9);
          pp = [px, pz, ty, nx, nz];
        } else pp = null;
      }
      /* white reflector posts along the edge of the highways */
      if (hwy && d >= nx_.del) {
        nx_.del = d + 44;
        for (const sd of [-1, 1]) {
          const [px, pz, ty] = sideAt(r, i, tx, tz, sd, 0.45);
          if (free(px, pz, Y, 0.5, 2)) {
            ptrunk(0, px, ty - 0.1, pz, 0.05, 1.05, 238, 238, 232);
            St.delin++;
          }
        }
      }
      /* overhead gantry signs on the highways: two legs, a beam, a green panel for each carriageway */
      if (hwy && hwl >= 8 && d >= nx_.gan) {
        nx_.gan = d + 500 + sr() * 600;
        const a = sideAt(r, i, tx, tz, -1, 2.6),
          b = sideAt(r, i, tx, tz, 1, 2.6);
        if (free(a[0], a[1], Y, 2.6, 4) && free(b[0], b[1], Y, 2.6, 4)) {
          const o = hwl + RSH + 2.6;
          for (const p of [a, b]) {
            ptrunk(1, p[0], p[2] - 0.4, p[1], 0.34, Y + 7.3 - p[2] + 0.4, 112, 116, 122);
            COLC.push(p[0], p[1], 0.5, p[2] - 0.5, Y + 7);
          }
          pboxR(1, cx, cz, o, 0.35, nx, nz, Y + 6.7, Y + 7.35, 112, 116, 122, false, 0.9);
          for (const lat of [-hwl * 0.5, hwl * 0.5]) {
            const sx = cx + nx * lat,
              sz = cz + nz * lat;
            pboxR(1, sx, sz, 3.1, 0.1, nx, nz, Y + 4.7, Y + 6.7, 14, 104, 68, false, 1);
            for (const sg of [-1, 1])
              for (const [w, yc] of [
                [2.2, 6.2],
                [1.4, 5.7],
                [1.9, 5.2]
              ])
                pboxR(
                  1,
                  sx - nz * sg * 0.115,
                  sz + nx * sg * 0.115,
                  w,
                  0.015,
                  nx,
                  nz,
                  Y + yc - 0.11,
                  Y + yc + 0.11,
                  240,
                  240,
                  234,
                  false,
                  1
                );
          }
          St.at.gantry.push([cx, cz, tx, tz]);
          St.gantry++;
        }
      }
      /* billboards on stilts, facing the road */
      if (d >= nx_.bill) {
        nx_.bill = d + 260 + sr() * 380;
        const sd = sr() < 0.5 ? -1 : 1,
          g = 11 + sr() * 9,
          [px, pz, ty] = sideAt(r, i, tx, tz, sd, g);
        if (free(px, pz, Y, g, 3.5) && !inBox(px, pz, CITY, 100) && !inBox(px, pz, VALLEY, 100)) {
          const c = BB[(sr() * BB.length) | 0],
            c2 = BB[(sr() * BB.length) | 0],
            dk = c[0] + c[1] + c[2] > 520 ? [24, 24, 30] : [245, 245, 240],
            k = sr();
          for (const q of [-4, 4]) {
            ptrunk(1, px + tx * q, ty - 0.4, pz + tz * q, 0.34, 9.4, 100, 100, 106);
            COLC.push(px + tx * q, pz + tz * q, 0.5, ty - 0.5, ty + 9);
          }
          pboxR(1, px, pz, 6.2, 0.22, tx, tz, ty + 8.7, ty + 13.5, c[0], c[1], c[2], false, 0.9);
          const fo = -sd * 0.25,
            ox = px + nx * fo,
            oz = pz + nz * fo;
          pboxR(1, ox, oz, 4.6, 0.02, tx, tz, ty + 11.5, ty + 12.7, dk[0], dk[1], dk[2], false, 1);
          pboxR(1, ox, oz, 3.2 - k, 0.02, tx, tz, ty + 10.0, ty + 10.8, dk[0], dk[1], dk[2], false, 1);
          pboxR(
            1,
            ox + tx * (k > 0.5 ? 3.9 : -3.9),
            oz + tz * (k > 0.5 ? 3.9 : -3.9),
            1.2,
            0.02,
            tx,
            tz,
            ty + 9.1,
            ty + 9.9,
            c2[0],
            c2[1],
            c2[2],
            false,
            1
          );
          St.at.bill.push([px, pz, tx, tz]);
          St.bill++;
        }
      }
      /* speed limit signs */
      if (d >= nx_.sign) {
        nx_.sign = d + 420 + sr() * 300;
        for (const sd of hwy ? [-1, 1] : [poleSide * -1]) {
          const [px, pz, ty] = sideAt(r, i, tx, tz, sd, 1.6);
          if (!free(px, pz, Y, 1.6, 2.5)) continue;
          ptrunk(0, px, ty - 0.2, pz, 0.045, 2.5, 150, 150, 156);
          pboxR(0, px, pz, 0.34, 0.02, nx, nz, ty + 1.55, ty + 2.45, 236, 236, 232, false, 1);
          for (const sg of [-1, 1])
            pboxR(0, px - nz * sg * 0.03, pz + nx * sg * 0.03, 0.2, 0.012, nx, nz, ty + 1.78, ty + 2.2, 26, 26, 30, false, 1);
          St.sign++;
        }
      }
      /* chevron boards on the outside of the bends */
      {
        const a = (i - 6 + n) % n,
          b = (i + 6) % n;
        if ((r.closed || (i > 6 && i < n - 7)) && d - lastChev > (hwy ? 46 : 36)) {
          const ax = r.X[i] - r.X[a],
            az = r.Z[i] - r.Z[a],
            bx = r.X[b] - r.X[i],
            bz = r.Z[b] - r.Z[i],
            al = Math.hypot(ax, az) || 1,
            bl = Math.hypot(bx, bz) || 1,
            cr = (ax * bz - az * bx) / (al * bl);
          if (Math.abs(cr) > 0.2) {
            const ix = bx / bl - ax / al,
              iz = bz / bl - az / al,
              sd = nx * ix + nz * iz > 0 ? -1 : 1,
              [px, pz, ty] = sideAt(r, i, tx, tz, sd, 1.5);
            if (free(px, pz, Y, 1.5, 2.5)) {
              lastChev = d;
              ptrunk(0, px, ty - 0.2, pz, 0.05, 1.4, 150, 150, 156);
              pboxR(0, px, pz, 0.8, 0.035, tx, tz, ty + 1.2, ty + 2.25, 242, 196, 28, false, 1);
              pboxR(0, px - nx * sd * 0.05, pz - nz * sd * 0.05, 0.52, 0.012, tx, tz, ty + 1.42, ty + 2.03, 26, 26, 30, false, 1);
              St.chev++;
            }
          }
        }
      }
      /* fences, groves, bushes, rocks and cacti on both sides */
      if (d >= nx_.grove) {
        nx_.grove = d + 15;
        for (let si = 0; si < 2; si++) {
          const sd = si ? 1 : -1,
            dry0 = dryAt(cx + nx * sd * 30, cz + nz * sd * 30),
            fz = fence[si];
          /* a fence along fields */
          if (fz.n > 0) {
            const [px, pz, ty] = sideAt(r, i, tx, tz, sd, 2.8);
            if (free(px, pz, Y, 2.8, 3)) {
              ptrunk(0, px, ty - 0.2, pz, 0.07, 1.15, 112, 88, 62);
              if (fz.p && Math.hypot(px - fz.p[0], pz - fz.p[1]) < 24)
                for (const hh of [0.45, 0.95]) pbar(0, fz.p[0], fz.p[2] + hh, fz.p[1], px, ty + hh, pz, 0.07, 124, 100, 72);
              fz.p = [px, pz, ty];
              fz.n--;
            } else {
              fz.n = 0;
              fz.p = null;
            }
          } else if (dry0 < 0.5 && sr() < 0.025) {
            fz.n = 7 + ((sr() * 9) | 0);
            fz.p = null;
            St.fence++;
          }
          /* the tree belts come and go with a noise field; the dry country gets rocks and cacti instead */
          const nz2 = fbm((cx + nx * sd * 30) * 0.004, (cz + nz * sd * 30) * 0.004, 77, 2),
            g = 4 + sr() * 24,
            [px, pz, ty] = sideAt(r, i, tx, tz, sd, g);
          if (!free(px, pz, Y, g, 7)) continue;
          if (dry0 > 0.55) {
            const q = sr();
            if (q < 0.28) {
              const h = 3.2 + sr() * 3.4;
              ptrunk(2, px, ty - 0.2, pz, 0.3, h, 72, 112, 66);
              const arms = 1 + ((sr() * 2) | 0);
              for (let k = 0; k < arms; k++) {
                const a = sr() * TAU,
                  ax = Math.cos(a),
                  az = Math.sin(a),
                  y1 = ty + h * (0.35 + sr() * 0.2);
                pbar(2, px, y1, pz, px + ax * 0.95, y1, pz + az * 0.95, 0.27, 72, 112, 66);
                pbar(2, px + ax * 0.95, y1, pz + az * 0.95, px + ax * 0.95, y1 + 1.2 + sr() * 0.9, pz + az * 0.95, 0.27, 76, 118, 70);
              }
              COLC.push(px, pz, 0.4, ty - 0.5, ty + h);
              St.cactus++;
            } else if (q < 0.45) {
              const k = 1 + ((sr() * 3) | 0);
              for (let j = 0; j < k; j++) {
                const ox = px + (sr() - 0.5) * 4,
                  oz = pz + (sr() - 0.5) * 4,
                  sc = 0.7 + sr() * 1.4,
                  c = 104 + sr() * 40,
                  ty2 = terrainH(ox, oz);
                prock(ox, oz, ty2, 1.5 * sc, 1.05 * sc, c, c * 0.93, c * 0.82, sr() * 6);
                if (j == 0) COLC.push(ox, oz, 1.1 * sc, ty2 - 0.5, ty2 + 1.3 * sc);
              }
              St.rock++;
            } else if (q < 0.8) {
              const sc = 0.7 + sr() * 0.8,
                c = 116 + sr() * 30;
              pbush(px, pz, ty, 1.1 * sc, 0.8 * sc, c, c * 0.9, c * 0.5, sr() * 6);
              St.bush++;
            }
          } else if (nz2 > 0.36 && sr() < 0.2 + 0.65 * sstep(0.4, 0.62, nz2)) {
            const k = 2 + ((sr() * 5) | 0);
            St.groves++;
            for (let j = 0; j < k; j++) {
              const ox = px + (sr() - 0.5) * 14,
                oz = pz + (sr() - 0.5) * 14,
                ty2 = terrainH(ox, oz);
              if (!free(ox, oz, Y, g, 8)) continue;
              ptree(ox, oz, sr, ty2, true);
              COLC.push(ox, oz, 0.55, ty2 - 0.5, ty2 + 12);
              St.trees++;
            }
          } else if (sr() < 0.5) {
            const sc = 0.8 + sr() * 0.9,
              gr = sr() < 0.2 ? [104, 110, 56] : [48 + sr() * 26, 92 + sr() * 30, 44];
            pbush(px, pz, ty, 1.3 * sc, 1.0 * sc, gr[0], gr[1], gr[2], sr() * 6);
            St.bush++;
          }
          /* (High only) forested stretches close to the road where the noise field is high: the near trees flashing past are what makes a road feel fast; category 5, its own random stream, no colliders (they are not drawn on Low and Medium) */
          if (dry0 < 0.5 && nz2 > 0.18) {
            const er = mulberry(((Math.round(cx) * 73856093) ^ (Math.round(cz) * 19349663) ^ (si * 83492791)) >>> 0);
            if (er() < 0.4 + 0.5 * sstep(0.2, 0.6, nz2)) {
              const k = 1 + ((er() * 2) | 0);
              for (let j = 0; j < k; j++) {
                const g3 = 5 + er() * 8,
                  [ex, ez] = sideAt(r, i, tx, tz, sd, g3),
                  jx = ex + (er() - 0.5) * 7,
                  jz = ez + (er() - 0.5) * 7;
                if (!free(jx, jz, Y, g3, 5)) continue;
                TC = 5;
                ptree(jx, jz, er, terrainH(jx, jz), true);
                TC = 2;
                BOOT.edgeTrees = (BOOT.edgeTrees || 0) + 1;
              }
            }
          }
          if (g < 12 && sr() < 0.5) {
            const sc = 0.7 + sr() * 0.8,
              gr = dry0 > 0.55 ? [132, 120, 70] : [56 + sr() * 20, 98 + sr() * 20, 48],
              g2 = 3 + sr() * 3,
              [bx, bz, by] = sideAt(r, i, tx, tz, sd, g2);
            if (free(bx, bz, Y, g2, 3)) {
              pbush(bx, bz, by, 1.0 * sc, 0.75 * sc, gr[0], gr[1], gr[2], sr() * 6);
              St.bush++;
            }
          }
          /* tufts of tall grass along the verge (golden in the dry country) */
          {
            const nT = 1 + ((sr() * 3) | 0),
              dc = dry0 > 0.45;
            for (let q = 0; q < nT; q++) {
              const gt = 1.4 + sr() * 9,
                [ux, uz] = sideAt(r, i, tx, tz, sd, gt),
                jx = ux + (sr() - 0.5) * 5,
                jz = uz + (sr() - 0.5) * 5,
                uy = terrainH(jx, jz),
                sc = 0.8 + sr() * 0.9,
                cc = dc ? [150 + sr() * 30, 128 + sr() * 20, 66] : [88 + sr() * 30, 126 + sr() * 26, 56];
              if (!free(jx, jz, Y, gt, 3)) continue;
              ptuft(jx, uy - 0.05, jz, sr() * 3, 1.5 * sc, 1.05 * sc, cc[0], cc[1], cc[2]);
              St.tuft++;
            }
          }
        }
      }
      /* wind turbines on the open country, in rows of three */
      if (d >= nx_.turb) {
        nx_.turb = d + 800 + sr() * 900;
        const sd = sr() < 0.5 ? -1 : 1,
          g = 70 + sr() * 120,
          rot = sr() * 6,
          fx = Math.cos(rot),
          fz = Math.sin(rot);
        for (let k = 0; k < 3; k++) {
          const [bx, bz] = sideAt(r, i, tx, tz, sd, g),
            px = bx + tx * k * 105 + (sr() - 0.5) * 14,
            pz = bz + tz * k * 105 + (sr() - 0.5) * 14,
            ty = terrainH(px, pz);
          if (ty < 6 || terrainSlope(px, pz) > 0.14 || nearRoadXZ(px, pz, 40) || inUrban(px, pz, 120)) continue;
          const h = 48 + sr() * 10,
            hy = ty + h;
          pfrus(1, px, ty - 0.6, pz, 1.7, 0.95, h + 0.6, 232, 234, 236, 7);
          pboxR(1, px, pz, 1.5, 0.85, fx, fz, hy - 0.9, hy + 0.9, 226, 228, 232, false, 0.9);
          const hx = px + fx * 1.9,
            hz = pz + fz * 1.9,
            sx = -fz,
            sz = fx,
            th0 = sr() * TAU;
          for (let b = 0; b < 3; b++) {
            const th = th0 + (b * TAU) / 3,
              c = Math.cos(th),
              s = Math.sin(th),
              L = 31,
              ux = sx * s,
              uy = c,
              uz = sz * s,
              wx = sx * c,
              wy = -s,
              wz = sz * c,
              m = pmb(px, pz, 1, 8);
            quad2(
              m,
              [hx + wx * 1.0, hy + wy * 1.0, hz + wz * 1.0],
              [hx - wx * 1.0, hy - wy * 1.0, hz - wz * 1.0],
              [hx + ux * L - wx * 0.14, hy + uy * L - wy * 0.14, hz + uz * L - wz * 0.14],
              [hx + ux * L + wx * 0.14, hy + uy * L + wy * 0.14, hz + uz * L + wz * 0.14],
              fx,
              0,
              fz,
              236,
              238,
              240
            );
          }
          COLC.push(px, pz, 1.7, ty - 0.5, ty + 14);
          St.at.turb.push([px, pz, tx, tz]);
          St.turb++;
        }
      }
      /* a farmstead (barn, silo, house) or, in the dry country, an adobe house with a water tower, back from the road */
      if (d >= nx_.home) {
        nx_.home = d + 380 + sr() * 520;
        const sd = sr() < 0.5 ? -1 : 1,
          g = (hwy || r.hw > 13 ? 52 : 34) + sr() * 34 /* farms and houses along the highways too, further back */,
          [px, pz, ty] = sideAt(r, i, tx, tz, sd, g),
          cs = tx,
          sn = tz,
          fz = -sd,
          dry = dryAt(px, pz) > 0.55;
        const Wd = (lx, lz) => [px + lx * cs - lz * sn, pz + lx * sn + lz * cs];
        let ok = !inUrban(px, pz, 80);
        for (const c of [
          [-22, -16],
          [22, -16],
          [22, 16],
          [-22, 16],
          [0, 0]
        ]) {
          const w = Wd(c[0], c[1]);
          if (!free(w[0], w[1], Y, g - 14, 3)) {
            ok = false;
            break;
          }
        }
        if (ok) {
          const gy = gmin(px, pz, 20, 14, cs, sn);
          let w;
          if (!dry) {
            w = Wd(-9, -fz * 3);
            pboxR(1, w[0], w[1], 7.5, 5, cs, sn, gy - 1, gy + 5.5, 170, 54, 46, true, 0.7);
            proofR(1, w[0], w[1], 7.5, 5, cs, sn, gy + 5.5, 3.2, 112, 58, 50, true);
            reg2(w[0], w[1], 7.5, 5, cs, sn, gy + 8);
            pboxR(1, ...Wd(-9, -fz * 3 + fz * 5.04), 2.3, 0.05, cs, sn, gy, gy + 4, 64, 34, 28, false, 1);
            w = Wd(-21, -fz * 6);
            pfrus(1, w[0], gy - 0.4, w[1], 2.5, 2.4, 11, 204, 204, 208, 8);
            pcone(1, w[0], gy + 11, w[1], 2.8, 2.6, 168, 60, 52, 8, 0);
            COLC.push(w[0], w[1], 2.6, gy - 0.5, gy + 13);
            w = Wd(9, -fz * 2);
            pboxR(1, w[0], w[1], 5.2, 4.2, cs, sn, gy - 1, gy + 4.4, 236, 232, 222, true, 0.7);
            proofR(1, w[0], w[1], 5.2, 4.2, cs, sn, gy + 4.4, 2.4, 150, 92, 78, true);
            reg2(w[0], w[1], 5.2, 4.2, cs, sn, gy + 6.5);
            w = Wd(12, -fz * 13);
            pboxR(1, w[0], w[1], 3.6, 2.8, cs, sn, gy - 0.5, gy + 3, 160, 150, 138, false, 0.7);
            reg2(w[0], w[1], 3.6, 2.8, cs, sn, gy + 3);
          } else {
            w = Wd(0, 0);
            pboxR(1, w[0], w[1], 6.5, 4.2, cs, sn, gy - 1, gy + 3.6, 214, 184, 146, true, 0.75);
            pboxR(1, w[0], w[1], 6.8, 4.5, cs, sn, gy + 3.6, gy + 4.1, 196, 164, 128, false, 1);
            reg2(w[0], w[1], 6.5, 4.2, cs, sn, gy + 4.1);
            w = Wd(10, -fz * 2);
            pboxR(1, w[0], w[1], 3, 3.2, cs, sn, gy - 1, gy + 2.8, 226, 200, 160, false, 0.75);
            reg2(w[0], w[1], 3, 3.2, cs, sn, gy + 2.8);
            w = Wd(-16, -fz * 6);
            for (const sx of [-1, 1])
              for (const sz of [-1, 1]) ptrunk(1, w[0] + sx * 2.1, gy - 0.3, w[1] + sz * 2.1, 0.26, 13, 120, 118, 114);
            pfrus(1, w[0], gy + 13, w[1], 3.3, 3.3, 4.6, 176, 172, 168, 8);
            pcone(1, w[0], gy + 17.6, w[1], 3.5, 2.2, 150, 60, 52, 8, 0);
            COLC.push(w[0], w[1], 3, gy - 0.5, gy + 13);
          }
          for (let q = 0; q < (dry ? 2 : 5); q++) {
            const a = sr() * TAU,
              rr = 13 + sr() * 8,
              tp = Wd(Math.cos(a) * rr * 1.3, Math.sin(a) * rr),
              ty2 = terrainH(tp[0], tp[1]);
            if (!free(tp[0], tp[1], Y, g - 12, 4)) continue;
            if (dry) {
              ptrunk(2, tp[0], ty2 - 0.2, tp[1], 0.3, 3.4, 72, 112, 66);
              COLC.push(tp[0], tp[1], 0.4, ty2 - 0.5, ty2 + 3.4);
            } else {
              ptree(tp[0], tp[1], sr, ty2, true);
              COLC.push(tp[0], tp[1], 0.55, ty2 - 0.5, ty2 + 12);
            }
          }
          St.at.farm.push([px, pz, tx, tz]);
          St.farm++;
        } else nx_.home = d + 60; /* no room here: try again a little further on */
      }
      /* high voltage lines marching along the highways: pairs of tall legs with a cross beam and three wires */
      if (hwy) {
        if (hv.n <= 0 && d >= nx_.hv) {
          hv.n = 7 + ((sr() * 8) | 0);
          hv.sd = sr() < 0.5 ? -1 : 1;
          hv.p = null;
          nx_.hv = d + 1e9;
          nx_.hvn = d;
        }
        if (hv.n > 0 && d >= nx_.hvn) {
          nx_.hvn = d + 100;
          const [px, pz, ty] = sideAt(r, i, tx, tz, hv.sd, 42 + sr() * 4);
          if (free(px, pz, Y, 36, 6)) {
            const L = 21,
              o = 3.8;
            for (const q of [-1, 1]) {
              const lx = px + nx * o * q,
                lz = pz + nz * o * q,
                t2 = terrainH(lx, lz);
              ptrunk(1, lx, t2 - 0.4, lz, 0.42, L + 0.4, 150, 152, 158);
              COLC.push(lx, lz, 0.6, t2 - 0.5, t2 + 20);
            }
            pbar(1, px - nx * 6.2, ty + L, pz - nz * 6.2, px + nx * 6.2, ty + L, pz + nz * 6.2, 0.5, 140, 142, 148);
            pbar(1, px - nx * o, ty + L - 5, pz - nz * o, px + nx * o, ty + L - 5, pz + nz * o, 0.35, 140, 142, 148);
            if (hv.p && Math.hypot(px - hv.p[0], pz - hv.p[1]) < 130)
              for (const o2 of [-5.6, 0, 5.6]) {
                const a = [hv.p[0] + hv.p[3] * o2, hv.p[2] + L - 0.3, hv.p[1] + hv.p[4] * o2],
                  b = [px + nx * o2, ty + L - 0.3, pz + nz * o2],
                  mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 2.4, (a[2] + b[2]) / 2];
                pbar(1, a[0], a[1], a[2], mid[0], mid[1], mid[2], 0.09, 26, 26, 30);
                pbar(1, mid[0], mid[1], mid[2], b[0], b[1], b[2], 0.09, 26, 26, 30);
              }
            hv.p = [px, pz, ty, nx, nz];
            hv.n--;
            St.hv++;
          } else {
            hv.p = null;
            hv.n--;
          }
          if (hv.n <= 0) nx_.hv = d + 2500 + sr() * 3500;
        }
      }
      /* a gas station with a canopy, a shop and a tall price sign, beside the highways and the bigger roads */
      if ((hwy || r.hw >= 9) && d >= nx_.gas) {
        nx_.gas = d + 1100 + sr() * 1300;
        const sd = sr() < 0.5 ? -1 : 1,
          g = 26,
          [px, pz, ty] = sideAt(r, i, tx, tz, sd, g),
          cs = tx,
          sn = tz,
          fz = -sd;
        const Wd = (lx, lz) => [px + lx * cs - lz * sn, pz + lx * sn + lz * cs];
        let ok = !inUrban(px, pz, 60);
        for (const c of [
          [-17, -13],
          [17, -13],
          [17, 13],
          [-17, 13],
          [0, 0]
        ]) {
          const w = Wd(c[0], c[1]);
          if (!free(w[0], w[1], Y, g - 6, 2.6)) {
            ok = false;
            break;
          }
        }
        if (ok) {
          const gy = gmin(px, pz, 17, 13, cs, sn);
          pboxR(1, px, pz, 17, 13, cs, sn, gy - 1.2, gy + 0.12, 62, 64, 68, false, 0.9);
          for (const sx of [-1, 1])
            for (const sz of [-1, 1]) {
              const w = Wd(-3 + sx * 6.4, fz * 2 + sz * 2.7);
              pbox(1, w[0], gy, w[1], 0.2, gy + 4.7, 0.2, 200, 200, 204, false, 0.8);
              COLC.push(w[0], w[1], 0.3, gy - 0.5, gy + 4.7);
            }
          let w = Wd(-3, fz * 2);
          pboxR(1, w[0], w[1], 8.2, 3.6, cs, sn, gy + 4.7, gy + 5.3, 232, 232, 236, false, 0.9);
          pboxR(1, w[0], w[1], 8.3, 3.7, cs, sn, gy + 4.95, gy + 5.2, 206, 50, 42, false, 1);
          for (const sx of [-1, 1]) {
            const p = Wd(-3 + sx * 3, fz * 2);
            pboxR(1, p[0], p[1], 0.4, 0.32, cs, sn, gy + 0.12, gy + 1.4, 212, 212, 216, false, 0.9);
            pboxR(1, p[0], p[1], 0.3, 0.33, cs, sn, gy + 1.0, gy + 1.25, 40, 60, 150, false, 1);
            COLC.push(p[0], p[1], 0.5, gy, gy + 1.4);
          }
          w = Wd(5.5, -fz * 7);
          pboxR(1, w[0], w[1], 7.2, 3.6, cs, sn, gy + 0.12, gy + 3.7, 228, 224, 212, true, 0.7);
          pboxR(1, w[0], w[1], 7.5, 3.9, cs, sn, gy + 3.7, gy + 4.15, 206, 50, 42, false, 1);
          reg2(w[0], w[1], 7.2, 3.6, cs, sn, gy + 4.2);
          w = Wd(-14, fz * 10.5);
          ptrunk(1, w[0], gy - 0.3, w[1], 0.36, 11.5, 196, 196, 202);
          pboxR(1, w[0], w[1], 1.35, 0.16, nx, nz, gy + 9.6, gy + 13.4, 226, 56, 40, false, 1);
          for (const sg of [-1, 1])
            for (const [yc, c] of [
              [12.4, [250, 244, 230]],
              [11.2, [250, 200, 50]],
              [10.1, [250, 200, 50]]
            ])
              pboxR(
                1,
                w[0] - nz * sg * 0.17,
                w[1] + nx * sg * 0.17,
                1.0,
                0.012,
                nx,
                nz,
                gy + yc - 0.28,
                gy + yc + 0.28,
                c[0],
                c[1],
                c[2],
                false,
                1
              );
          COLC.push(w[0], w[1], 0.5, gy - 0.5, gy + 12);
          NEONS.push(w[0], gy + 11.4, w[1], 1, 0.55, 0.2, 6);
          St.at.gas.push([px, pz, tx, tz]);
          St.gas++;
        }
      }
    }
  });
  return St;
}
const reg2 = (cx, cz, hx, hz, cs, sn, top) => {
  COLO.push(cx, cz, hx, hz, cs, sn, top);
};
/* finalise prop meshes into plain arrays the GL side uploads */
function finishProps() {
  const out = [];
  PSET.forEach((L, k) => {
    const cat = k & 7;
    for (const m of L) {
      if (!m.n) continue;
      m.outIdx = out.length;
      out.push({
        cat,
        V: m.f.subarray(0, m.n * 7),
        I: m.ix.subarray(0, m.ni),
        cx: (m.x0 + m.x1) / 2,
        cy: (m.y0 + m.y1) / 2,
        cz: (m.z0 + m.z1) / 2,
        rad: Math.hypot(m.x1 - m.x0, m.y1 - m.y0, m.z1 - m.z0) / 2 + 1
      });
    }
  });
  return out;
}
/* ---------- spatial hash for road queries + colliders ---------- */
const QH = {cs: 64, nc: 0, st: null, li: null, segR: null, segI: null, cst: null, cli: null, ccs: 32, cnc: 0};
