/* ===== the city: blocks, buildings, landmarks (split out of 22_build.js; the build joins the files in name order) ===== */
function buildCity() {
  LMK.clear();
  buildGarageRoom();
  const rng = mulberry(1337);
  let nb = 0,
    pyramid = false;
  const CORE = {x: -870, z: 310};
  const reg = (cx, cz, hx, hz, cs, sn, top, gy) => {
    const parts = WRECK.pend.splice(0); /* what it looks like, for its pieces when it breaks (batch 102) */
    if (DEADZ.L.length && inDead(cx, cz)) return; /* a building left out for a square (batch 101): no collider either */
    if (gy != null) wreckReg(COLO.length / 7, gy, parts); /* one that can be knocked down (44_wreck.js) */
    COLO.push(cx, cz, hx, hz, cs, sn, top);
  };
  /* a footprint that reaches into a square at a town crossing (batch 101): the whole building is left out (its walls, shops, facade, neon and fire escape all ask the same) */
  const plzHit = (cx, cz, hx, hz, cs, sn) => {
    if (!PLAZAS.length) return false;
    const nu = Math.max(1, Math.ceil(hx / 2)),
      nv = Math.max(1, Math.ceil(hz / 2));
    for (let a = -nu; a <= nu; a++)
      for (let b = -nv; b <= nv; b++) {
        if (Math.abs(a) != nu && Math.abs(b) != nv) continue;
        const lx = (a / nu) * hx,
          lz = (b / nv) * hz;
        if (plazaAt(cx + lx * cs - lz * sn, cz + lx * sn + lz * cs, 2.5)) return true;
      }
    return false;
  };
  const NEONC = [
      [255, 40, 120],
      [40, 220, 255],
      [255, 190, 40],
      [130, 90, 255],
      [60, 255, 150],
      [255, 90, 40]
    ],
    nrng = mulberry(7771);
  /* a neon sign on a wall of a building: a glowing bar standing out of the wall; most tall downtown buildings get one or two */
  const neon = (cx, cz, hx, hz, cs, sn, gy, h) => {
    if (plzHit(cx, cz, hx, hz, cs, sn)) return;
    const k = 1 + (nrng() < 0.4 ? 1 : 0);
    for (let q = 0; q < k; q++) {
      const side = (nrng() * 4) | 0,
        c = NEONC[(nrng() * NEONC.length) | 0],
        vert = nrng() < 0.45,
        y0 = gy + 3 + nrng() * Math.max(0, Math.min(h - 6, 14));
      const ax = side & 1 ? 1 : 0,
        sg = side < 2 ? 1 : -1;
      let lx, lz, hl, hd; /* local centre on the wall, and half sizes along it */
      const along = (nrng() - 0.5) * (ax ? hz : hx) * 1.2;
      if (ax) {
        lx = sg * (hx + 0.25);
        lz = along;
        hl = [0.25, vert ? 0.5 : Math.min(3.2, hz * 0.35)];
      } else {
        lz = sg * (hz + 0.25);
        lx = along;
        hl = [vert ? 0.5 : Math.min(3.2, hx * 0.35), 0.25];
      }
      const wx = cx + lx * cs - lz * sn,
        wz = cz + lx * sn + lz * cs,
        yy0 = vert ? y0 : y0 + 3,
        yy1 = vert ? y0 + Math.min(7, h * 0.4) : y0 + 3 + 1.1;
      pboxR(1, wx, wz, hl[0], hl[1], cs, sn, yy0, yy1, c[0], c[1], c[2], 2, 1);
      NEONS.push(wx, (yy0 + yy1) / 2, wz, c[0] / 255, c[1] / 255, c[2] / 255, vert ? 3.4 : 4.2);
    }
  };
  const roofRng = mulberry(31337),
    shopRng = mulberry(777);
  /* ground-floor shops on the downtown and valley buildings: a dark glass band and a coloured awning over it on some of the four walls, and a pale cornice at the roof */
  const AWN = [
    [196, 52, 44],
    [44, 110, 70],
    [40, 84, 150],
    [226, 176, 52],
    [236, 236, 228],
    [150, 60, 110]
  ];
  const shops = (cx, cz, hx, hz, cs, sn, gy, h, c) => {
    if (plzHit(cx, cz, hx, hz, cs, sn)) return;
    BOOT.shops = (BOOT.shops || 0) + 1;
    for (let side = 0; side < 4; side++) {
      if (shopRng() < 0.4) continue;
      const ax = side & 1,
        sg = side < 2 ? 1 : -1,
        len = ax ? hz : hx,
        w = len * (0.5 + shopRng() * 0.38),
        off = (shopRng() - 0.5) * (len - w) * 0.9,
        col = AWN[(shopRng() * AWN.length) | 0];
      const lx0 = ax ? sg * (hx + 1.2) : off,
        lz0 = ax ? off : sg * (hz + 1.2),
        tg = Math.max(
          gy,
          Math.min(gy + h - 4, terrainH(cx + lx0 * cs - lz0 * sn, cz + lx0 * sn + lz0 * cs))
        ); /* streets slope: sit the band on the ground in front of this side */
      const at = (d, half, y0, y1, r, g, b, win) => {
        const lx = ax ? sg * (hx + d) : off,
          lz = ax ? off : sg * (hz + d),
          wx = cx + lx * cs - lz * sn,
          wz = cz + lx * sn + lz * cs;
        pboxR(1, wx, wz, ax ? half : w, ax ? w : half, cs, sn, y0, y1, r, g, b, win, 0.9);
      };
      at(0.09, 0.09, tg + 0.1, tg + 0.55, 58, 60, 66, false);
      at(0.1, 0.1, tg + 0.55, tg + 3, 104, 118, 134, true);
      at(0.6, 0.6, tg + 3.05, tg + 3.2, col[0], col[1], col[2], false);
      /* (High only) a door in the glass and a painted sign board over the awning */
      const at3 = (d, half, y0, y1, lat, wh, r, g, b, win) => {
        const lx = ax ? sg * (hx + d) : off + lat,
          lz = ax ? off + lat : sg * (hz + d),
          wx = cx + lx * cs - lz * sn,
          wz = cz + lx * sn + lz * cs;
        pboxR(4, wx, wz, ax ? half : wh, ax ? wh : half, cs, sn, y0, y1, r, g, b, win, 0.9);
      };
      at3(0.22, 0.06, tg + 0.12, tg + 2.4, w * 0.3, 0.55, 52, 38, 32, false);
      at3(0.2, 0.05, tg + 0.12, tg + 2.45, w * 0.3, 0.7, 86, 66, 52, false);
      at3(0.14, 0.09, tg + 3.35, tg + 3.95, 0, w * 0.42, col[0] * 0.9, col[1] * 0.9, col[2] * 0.9, false);
    } /* a painted board: the lit flag (2) is a neon, white-hot even by day */
    if (h >= 12)
      pboxR(
        1,
        cx,
        cz,
        hx + 0.2,
        hz + 0.2,
        cs,
        sn,
        gy + h - 0.3,
        gy + h + 0.2,
        Math.min(255, c[0] * 1.08 + 8),
        Math.min(255, c[1] * 1.08 + 8),
        Math.min(255, c[2] * 1.08 + 8),
        false,
        0.9
      );
  };
  /* facade detail, High only (category 3, no triangle cap): corner piers, a parapet, cornice bands every four floors, window fins on the tall ones (on the tile edges, so they stand between the windows) and a stepped crown with a mast on the highest */
  const facade = (cx, cz, hx, hz, cs, sn, y0, y1, c, full, nocrown, fins) => {
    if (plzHit(cx, cz, hx, hz, cs, sn)) return;
    BOOT.facades = (BOOT.facades || 0) + 1;
    const h = y1 - y0,
      lt = [c[0] * 0.86, c[1] * 0.86, c[2] * 0.88],
      dk = [c[0] * 0.98, c[1] * 0.98, c[2] * 1.0],
      at = (lx, lz, ax, az, ya, yb, k) =>
        pboxR(3, cx + lx * cs - lz * sn, cz + lx * sn + lz * cs, ax, az, cs, sn, ya, yb, k[0], k[1], k[2], false, 0.9);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(sx * hx, sz * hz, 0.34, 0.34, y0, y1, lt);
    /* (the parapet is the cornice bld puts on every tier since batch 101) */
    for (let y = y0 + 13.6; y < y1 - 3; y += 13.6) {
      at(0, hz, hx + 0.1, 0.3, y, y + 0.4, lt);
      at(0, -hz, hx + 0.1, 0.3, y, y + 0.4, lt);
      at(hx, 0, 0.3, hz + 0.1, y, y + 0.4, lt);
      at(-hx, 0, 0.3, hz + 0.1, y, y + 0.4, lt);
    }
    if (full && fins !== false) {
      const ya = y0 + 3.4,
        yb = y1 - 0.6,
        f4 = (lx, lz, ax, az) =>
          pboxR(4, cx + lx * cs - lz * sn, cz + lx * sn + lz * cs, ax, az, cs, sn, ya, yb, dk[0], dk[1], dk[2], false, 0.9);
      for (let u = 3.2; u < hx * 2 - 1; u += 3.2) {
        f4(-hx + u, hz, 0.12, 0.19);
        f4(hx - u, -hz, 0.12, 0.19);
      }
      for (let u = 3.2; u < hz * 2 - 1; u += 3.2) {
        f4(hx, hz - u, 0.19, 0.12);
        f4(-hx, -hz + u, 0.19, 0.12);
      }
    }
    if (full && h > 60 && !nocrown) {
      const q = h * 0.05;
      at(0, 0, hx * 0.64, hz * 0.64, y1 + 0.9, y1 + 0.9 + q, lt);
      at(0, 0, hx * 0.34, hz * 0.34, y1 + 0.9 + q, y1 + 0.9 + q * 2, dk);
      at(0, 0, 0.18, 0.18, y1 + 0.9 + q * 2, y1 + 0.9 + q * 2 + Math.min(26, h * 0.14), [200, 204, 210]);
    }
  };
  /* an iron fire escape up one wall of a brick or stucco mid-rise: landings with rails, zig-zag stairs */
  const fireEscape = (cx, cz, hx, hz, cs, sn, gy, h, hs) => {
    if (plzHit(cx, cz, hx, hz, cs, sn)) return;
    BOOT.escapes = (BOOT.escapes || 0) + 1;
    const side = ((hs * 9973) | 0) & 3,
      ax = side & 1,
      sg = side < 2 ? 1 : -1,
      len = ax ? hz : hx,
      off = (((hs * 7919) % 1) - 0.5) * len * 0.7,
      nf = Math.min(9, Math.floor((h - 2) / 3.4)),
      I = [44, 46, 52],
      W = (d, u) => {
        const lx = ax ? sg * (hx + d) : off + u,
          lz = ax ? off + u : sg * (hz + d);
        return [cx + lx * cs - lz * sn, cz + lx * sn + lz * cs];
      },
      box = (d, u, hd, hu, ya, yb) => {
        const p = W(d, u);
        pboxR(4, p[0], p[1], ax ? hd : hu, ax ? hu : hd, cs, sn, ya, yb, I[0], I[1], I[2], false, 1);
      };
    for (let k = 1; k <= nf; k++) {
      const y = gy + 3.4 * k;
      box(0.7, 0, 0.7, 1.3, y, y + 0.1);
      box(1.38, 0, 0.03, 1.3, y + 0.55, y + 0.62);
      box(1.38, 0, 0.03, 1.3, y + 1.05, y + 1.12);
      box(1.38, -1.28, 0.03, 0.03, y, y + 1.12);
      box(1.38, 1.28, 0.03, 0.03, y, y + 1.12);
      if (k < nf) {
        const a = k & 1 ? -1 : 1,
          p0 = W(1.1, -a * 1.1),
          p1 = W(1.1, a * 1.1);
        for (const dd of [-0.25, 0.25]) {
          const q0 = W(1.1 + dd, -a * 1.1),
            q1 = W(1.1 + dd, a * 1.1);
          pbar(4, q0[0], y + 0.1, q0[1], q1[0], y + 3.4, q1[1], 0.05, I[0], I[1], I[2]);
        }
        void p0;
        void p1;
      }
    }
  };
  /* which wall a building gets: true = the procedural window tile, 4 / 5 / 6 = a photographed facade (ambientCG, CC0): glass and concrete, brick with windows, glass tiles; tall buildings favour the glass ones (a hash of the place, not the world stream) */
  const ftype = (cx, cz, h) => {
    const r = Math.abs(Math.sin(cx * 17.31 + cz * 5.77) * 43758.5453) % 1;
    return h >= 28 ? (r < 0.4 ? 4 : r < 0.7 ? 6 : 5) : h >= 12 ? (r < 0.34 ? 5 : r < 0.5 ? 4 : true) : true;
  };
  const bld = (cx, cz, hx, hz, cs, sn, h, c, win) => {
    if (plzHit(cx, cz, hx, hz, cs, sn)) {
      deadAdd(cx, cz, hx + 2.5, hz + 2.5, cs, sn);
      return gmin(cx, cz, hx, hz, cs, sn);
    }
    const gy = gmin(cx, cz, hx, hz, cs, sn),
      ft = win !== false ? ftype(cx, cz, h) : false;
    pboxR(1, cx, cz, hx, hz, cs, sn, gy - 1.5, gy + h, c[0], c[1], c[2], ft, 0.62);
    /* (batch 101) on every tier: a cornice that sticks out round the roof edge and a darker base, so the block has a silhouette and does not read as a flat painted box */
    if (h >= 7 && win !== false && hx > 2 && hz > 2) {
      pboxR(1, cx, cz, hx + 0.4, hz + 0.4, cs, sn, gy + h - 0.55, gy + h + 0.75, c[0] * 0.84, c[1] * 0.84, c[2] * 0.86, false, 0.7);
      pboxR(3, cx, cz, hx + 0.18, hz + 0.18, cs, sn, gy - 1.5, gy + 1.1, c[0] * 0.62, c[1] * 0.62, c[2] * 0.64, false, 0.85);
    }
    WRECK.pend.push([cx, cz, hx, hz, gy, gy + h, c[0], c[1], c[2], ft, 0]);
    reg(cx, cz, hx, hz, cs, sn, gy + h, gy);
    nb++;
    /* air-conditioning boxes, a stair head and a tank on the roof of the taller buildings */
    if (h >= 9 && win !== false && hx > 2.5 && hz > 2.5) {
      const k = 1 + ((roofRng() * 3) | 0);
      for (let q = 0; q < k; q++) {
        const lx = (roofRng() - 0.5) * hx * 1.3,
          lz = (roofRng() - 0.5) * hz * 1.3,
          wx = cx + lx * cs - lz * sn,
          wz = cz + lx * sn + lz * cs,
          s1 = Math.min(hx * 0.4, 0.8 + roofRng() * 1.4),
          s2 = Math.min(hz * 0.4, 0.7 + roofRng() * 1.2),
          hh = 0.8 + roofRng() * 1.8;
        pboxR(1, wx, wz, s1, s2, cs, sn, gy + h, gy + h + hh, 150 + roofRng() * 20, 152 + roofRng() * 16, 156, false, 0.8);
      }
    }
    if (h >= 7 && win !== false && (inBox(cx, cz, CITY, 0) || inBox(cx, cz, VALLEY, 0)) && nrng() < 0.7)
      neon(cx, cz, hx, hz, cs, sn, gy, h);
    if (h >= 9 && win !== false && hx > 3 && hz > 3 && (inBox(cx, cz, CITY, 0) || inBox(cx, cz, VALLEY, 0)))
      shops(cx, cz, hx, hz, cs, sn, gy, h, c);
    if (h >= 9 && win !== false && hx > 3 && hz > 3) {
      facade(cx, cz, hx, hz, cs, sn, gy, gy + h, c, h >= 18, false, ft === true);
      const hs = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453) % 1;
      if (h >= 12 && h < 40 && hs < 0.4 && (inBox(cx, cz, CITY, 0) || inBox(cx, cz, VALLEY, 0)))
        fireEscape(cx, cz, hx, hz, cs, sn, gy, h, hs);
    }
    return gy;
  };
  const treesIn = (B, n) => {
    for (let k = 0; k < n; k++) {
      const u = lerp(B.u0 + 4, B.u1 - 4, rng()),
        v = lerp(B.v0 + 4, B.v1 - 4, rng()),
        p = B.W(u, v);
      if (nearRoadXZ(p[0], p[1], 6)) continue;
      ptree(p[0], p[1], rng, terrainH(p[0], p[1]), true);
      COLC.push(p[0], p[1], 0.55, terrainH(p[0], p[1]) - 0.5, terrainH(p[0], p[1]) + 12);
    }
  };
  for (const g of GRIDS) {
    if (g.kind == 'la') {
      forBlocks(g, B => {
        const cu = (B.u0 + B.u1) / 2,
          cv = (B.v0 + B.v1) / 2,
          [cx, cz] = B.W(cu, cv),
          r = rng(),
          cs = g.cs,
          sn = g.sn,
          wu = B.u1 - B.u0,
          wv = B.v1 - B.v0;
        if (r < 0.36) {
          /* strip mall + parking lot */ const bd = Math.min(26, wv * 0.26),
            bw = wu * 0.74,
            by = B.v0 + bd / 2 + 8,
            [bx, bz] = B.W(cu, by),
            c = [
              [214, 196, 170],
              [196, 200, 206],
              [226, 206, 180]
            ][(rng() * 3) | 0];
          bld(bx, bz, bw / 2, bd / 2, cs, sn, 6 + rng() * 3, c, false);
          const ly = (B.v0 + bd + 14 + B.v1 - 6) / 2,
            lh = (B.v1 - 6 - (B.v0 + bd + 14)) / 2,
            [lx, lz] = B.W(cu, ly);
          pflat(1, lx, lz, wu / 2 - 8, lh, cs, sn, terrainH(lx, lz) + 0.1, 52, 52, 56);
          for (let k = 0; k < 7; k++) {
            const u = lerp(B.u0 + 6, B.u1 - 6, k / 6),
              p = B.W(u, B.v1 - 5);
            if (!onBend(p[0], p[1])) {
              ppalm(p[0], p[1], rng, terrainH(p[0], p[1]));
              COLC.push(p[0], p[1], 0.5, terrainH(p[0], p[1]) - 0.5, terrainH(p[0], p[1]) + 12);
            }
          }
        } else if (r < 0.84) {
          /* a neighbourhood of small stucco houses with palms */ const cols = 4,
            rows = 3,
            pw = wu / cols,
            pd = wv / rows;
          for (let a = 0; a < cols; a++)
            for (let b = 0; b < rows; b++) {
              const u = B.u0 + pw * (a + 0.5),
                v = B.v0 + pd * (b + 0.5),
                [hx0, hz0] = [Math.min(7, pw * 0.34), Math.min(6, pd * 0.32)],
                [px, pz] = B.W(u, v),
                h = 3.3 + rng() * 1.6,
                c = PASTEL[(rng() * PASTEL.length) | 0];
              const gy = bld(px, pz, hx0, hz0, cs, sn, h, c, true);
              proofR(1, px, pz, hx0, hz0, cs, sn, gy + h, 2 + rng(), 150 + rng() * 40, 96, 78, rng() < 0.5);
              if (rng() < 0.7) {
                const p = B.W(u + hx0 + 3.5, v + hz0 + 3);
                if (!onBend(p[0], p[1])) {
                  ppalm(p[0], p[1], rng, terrainH(p[0], p[1]));
                  COLC.push(p[0], p[1], 0.5, terrainH(p[0], p[1]) - 0.5, terrainH(p[0], p[1]) + 12);
                }
              }
            }
        } else {
          /* a glass mid-rise */ bld(
            cx,
            cz,
            Math.min(20, wu * 0.3),
            Math.min(20, wv * 0.3),
            cs,
            sn,
            45 + rng() * 40,
            [112, 134, 156],
            true
          );
        }
      });
      /* palms along every boulevard */
      for (const r of g.roads) {
        for (let i = 3; i < r.n - 3; i += 6) {
          const a = i + 1 < r.n ? i + 1 : i,
            b = i > 0 ? i - 1 : i;
          let tx = r.X[a] - r.X[b],
            tz = r.Z[a] - r.Z[b];
          const l = Math.hypot(tx, tz) || 1;
          tx /= l;
          tz /= l;
          if (r.mk[i] < 0.6) continue;
          for (const sd of [-1, 1]) {
            const px = r.X[i] - tz * sd * (r.hw + RSH + 3.4),
              pz = r.Z[i] + tx * sd * (r.hw + RSH + 3.4);
            if (!onBend(px, pz)) {
              ppalm(px, pz, rng, r.Y[i] - 0.3);
              COLC.push(px, pz, 0.5, terrainH(px, pz) - 0.5, terrainH(px, pz) + 12);
            }
          }
        }
      }
      continue;
    }
    if (g.kind == 'beach') {
      /* Santa Cruz: bungalows and motels, a boardwalk with a Ferris wheel, lifeguard towers, umbrellas on the sand */
      const BUN = [
        [238, 120, 110],
        [250, 200, 96],
        [96, 184, 196],
        [246, 246, 238],
        [210, 140, 190],
        [130, 200, 150],
        [255, 170, 90],
        [110, 150, 214]
      ];
      const palm = (x, z) => {
        if (onBend(x, z)) return; /* (batch 115) not on a racing bend */
        const y = terrainH(x, z);
        if (y < 1.5) return;
        ppalm(x, z, rng, y);
        COLC.push(x, z, 0.5, y - 0.5, y + 12);
      };
      forBlocks(g, B => {
        const cu = (B.u0 + B.u1) / 2,
          cv = (B.v0 + B.v1) / 2,
          cs = g.cs,
          sn = g.sn,
          wu = B.u1 - B.u0,
          wv = B.v1 - B.v0,
          r = rng();
        if (r < 0.22) {
          const [px, pz] = B.W(cu, cv),
            hx0 = wu * 0.42,
            hz0 = Math.min(7, wv * 0.2),
            c = BUN[(rng() * BUN.length) | 0],
            gy = bld(px, pz, hx0, hz0, cs, sn, 4.6, c, true);
          const [sx, sz] = B.W(B.u0 + 5, B.v1 - 6);
          const kid = kpoleBegin();
          pbox(1, sx, gy, sz, 0.25, gy + 9, 0.25, 200, 200, 205, false, 0.7);
          pbox(1, sx, gy + 7, sz, 1.7, gy + 9.2, 0.22, 255, 90, 120, false, 1);
          kpoleEnd(kid, sx, sz, gy, 0.4, gy + 9);
          const [qx, qz] = B.W(cu, cv + hz0 + 8);
          palm(qx, qz);
        } else {
          const lw = wu / 2,
            ld = wv / 2;
          for (let a = 0; a < 2; a++)
            for (let b = 0; b < 2; b++) {
              const u = B.u0 + lw * (a + 0.5),
                v = B.v0 + ld * (b + 0.5),
                [px, pz] = B.W(u, v),
                hx0 = Math.min(8.5, lw * 0.36),
                hz0 = Math.min(6.5, ld * 0.34),
                h = 3.1 + rng() * 1.3,
                c = BUN[(rng() * BUN.length) | 0],
                gy = bld(px, pz, hx0, hz0, cs, sn, h, c, true);
              proofR(1, px, pz, hx0, hz0, cs, sn, gy + h, 1.8 + rng() * 0.8, [196, 90, 74, 120][(rng() * 4) | 0], 110, 92, rng() < 0.5);
              if (rng() < 0.65) {
                const [qx, qz] = B.W(u + hx0 + 3, v + hz0 + 2.5);
                palm(qx, qz);
              }
            }
        }
      });
      /* boardwalk shops between the last street and the beach road, and a Ferris wheel */
      {
        const zS = BEACH.z1 - 34,
          uP = -350;
        for (let i = 0; i < g.us.length - 1; i++) {
          const u0 = g.us[i],
            u1 = g.us[i + 1],
            uc = (u0 + u1) / 2,
            half = (u1 - u0) / 2 - g.hw - 8;
          if (half < 8) continue;
          if (uc > uP - 45 && uc < uP + 45) continue; /* the pier entrance */
          if (i == g.us.length - 3 || (g.us.length < 4 && i == 1)) {
            /* Ferris wheel */ const gy = terrainH(uc, zS),
              cy = gy + 19,
              R = 15.5,
              N = 20,
              C2 = [
                [230, 70, 70],
                [240, 200, 60],
                [70, 160, 230],
                [90, 200, 120],
                [220, 120, 220]
              ];
            for (const sd of [-1, 1]) {
              pbox(1, uc + sd * 9, gy - 0.5, zS, 0.7, cy, 0.7, 200, 204, 212, false, 0.8);
              COLC.push(uc + sd * 9, zS, 1, gy - 0.5, gy + 19);
            }
            pbox(1, uc, cy - 1.2, zS, 1.5, cy + 1.2, 1.2, 230, 230, 236, false, 0.9);
            for (let k = 0; k < N; k++) {
              const an = (k / N) * TAU,
                c = C2[k % 5];
              pbox(
                1,
                uc + Math.cos(an) * R,
                cy + Math.sin(an) * R - 1.2,
                zS,
                1.15,
                cy + Math.sin(an) * R + 1.2,
                1.0,
                c[0],
                c[1],
                c[2],
                false,
                0.9
              );
              if (k % 2 == 0)
                for (const f of [0.38, 0.69])
                  pbox(
                    1,
                    uc + Math.cos(an) * R * f,
                    cy + Math.sin(an) * R * f - 0.3,
                    zS,
                    0.3,
                    cy + Math.sin(an) * R * f + 0.3,
                    0.3,
                    236,
                    236,
                    240,
                    false,
                    1
                  );
            }
            continue;
          }
          for (const k of [-1, 1]) {
            const px = uc + k * half * 0.52,
              hx0 = half * 0.46,
              gy = bld(px, zS, hx0, 7.5, 1, 0, 4.4 + rng() * 1.2, BUN[(rng() * BUN.length) | 0], true);
            const c = BUN[(rng() * BUN.length) | 0];
            pboxR(1, px, zS + 9, hx0, 1.8, 1, 0, gy + 3, gy + 3.5, c[0], c[1], c[2], false, 1);
          }
        }
      }
      /* lifeguard towers and beach umbrellas on the sand south of the beach road */
      for (const x of [-455, -215]) {
        const z = BEACH.z1 + 34,
          y = terrainH(x, z);
        if (y < 1) continue;
        pbox(1, x - 0.9, y - 0.4, z - 0.9, 0.2, y + 2, 0.2, 230, 230, 236, false, 0.8);
        pbox(1, x + 0.9, y - 0.4, z - 0.9, 0.2, y + 2, 0.2, 230, 230, 236, false, 0.8);
        pbox(1, x - 0.9, y - 0.4, z + 0.9, 0.2, y + 2, 0.2, 230, 230, 236, false, 0.8);
        pbox(1, x + 0.9, y - 0.4, z + 0.9, 0.2, y + 2, 0.2, 230, 230, 236, false, 0.8);
        pbox(1, x, y + 2, z, 1.5, y + 4.1, 1.5, 240, 70, 60, true, 0.9);
        pbox(1, x, y + 4.1, z, 1.9, y + 4.5, 1.9, 250, 250, 250, false, 1);
        COLC.push(x, z, 1.7, y - 0.5, y + 4.5);
      }
      {
        const ur = mulberry(3131),
          UC = [
            [240, 70, 60],
            [250, 210, 70],
            [70, 160, 230],
            [250, 250, 250],
            [240, 130, 60]
          ];
        for (let k = 0; k < 26; k++) {
          const x = lerp(BEACH.x0 + 20, BEACH.x1 - 20, ur()),
            z = BEACH.z1 + 22 + ur() * 24,
            y = terrainH(x, z);
          if (y < 1.2 || y > 8 || nearRoadXZ(x, z, 9)) continue;
          const c = UC[(ur() * 5) | 0];
          pbox(1, x, y - 0.2, z, 0.07, y + 2.2, 0.07, 230, 230, 236, false, 0.8);
          pcone(1, x, y + 1.9, z, 1.7, 0.55, c[0], c[1], c[2], 8, ur() * 6);
        }
      }
      /* palms along the beach road and the pier road */
      {
        const bp = ROADS.find(q => q.id == 'btp');
        if (bp)
          for (let i = 4; i < bp.n - 4; i += 5) {
            const a = (i + 1) % bp.n,
              b = (i + bp.n - 1) % bp.n;
            let tx = bp.X[a] - bp.X[b],
              tz = bp.Z[a] - bp.Z[b];
            const l = Math.hypot(tx, tz) || 1;
            tx /= l;
            tz /= l;
            if (bp.mk[i] < 0.6) continue;
            for (const sd of [-1, 1]) {
              const px = bp.X[i] - tz * sd * (bp.hw + RSH + 3.4),
                pz = bp.Z[i] + tx * sd * (bp.hw + RSH + 3.4);
              if (nearRoadXZ(px, pz, 1.5)) continue;
              palm(px, pz);
            }
          }
      }
      continue;
    }
    if (g.kind == 'ps') {
      /* Palm Springs: mid-century hotels round big pools, a golf course, villas with pools, palm boulevards */
      const lawn = (cx, cz, hx, hz, cs, sn, c0, c1, c2, lift, t) => {
        t = t || 14;
        const nu = Math.max(1, Math.ceil((hx * 2) / t)),
          nv = Math.max(1, Math.ceil((hz * 2) / t)),
          tu = (hx * 2) / nu,
          tv = (hz * 2) / nv;
        for (let a = 0; a < nu; a++)
          for (let b = 0; b < nv; b++) {
            const lu = -hx + tu * (a + 0.5),
              lv = -hz + tv * (b + 0.5),
              px = cx + lu * cs - lv * sn,
              pz = cz + lu * sn + lv * cs;
            let y = -1e9;
            for (const [du, dv] of [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
              [0, 0]
            ]) {
              const qx = px + ((du * tu) / 2) * cs - ((dv * tv) / 2) * sn,
                qz = pz + ((du * tu) / 2) * sn + ((dv * tv) / 2) * cs;
              y = Math.max(y, terrainH(qx, qz));
            }
            pflat(1, px, pz, tu / 2 + 0.05, tv / 2 + 0.05, cs, sn, y + lift, c0, c1, c2);
          }
      };
      const palmAt = (x, z) => {
        if (onBend(x, z)) return; /* (batch 115) not on a racing bend */
        const y = terrainH(x, z);
        ppalm(x, z, rng, y);
        COLC.push(x, z, 0.5, y - 0.5, y + 12);
      };
      forBlocks(g, B => {
        const cs = g.cs,
          sn = g.sn,
          wu = B.u1 - B.u0,
          wv = B.v1 - B.v0,
          cu = (B.u0 + B.u1) / 2,
          cv = (B.v0 + B.v1) / 2,
          typ = (B.i + B.j * 2) % 4,
          P = (u, v) => B.W(u, v),
          pm = (u, v) => {
            const p = P(u, v);
            palmAt(p[0], p[1]);
          };
        if (typ == 0 || typ == 3) {
          /* hotel: a long main wing, a side wing, a pool deck */
          const [mx, mz] = P(cu, B.v0 + 20),
            gy = bld(mx, mz, wu * 0.46, 10, cs, sn, 10, typ == 0 ? [238, 226, 200] : [244, 200, 190], true);
          pboxR(1, mx, mz, wu * 0.46 + 3, 13, cs, sn, gy + 10, gy + 10.7, 70, 170, 180, false, 1);
          const [wx, wz] = P(B.u0 + 18, cv + 8),
            gy2 = bld(wx, wz, 10, wv * 0.28, cs, sn, 7.5, [236, 170, 170], true);
          pboxR(1, wx, wz, 13, wv * 0.28 + 3, cs, sn, gy2 + 7.5, gy2 + 8.1, 70, 170, 180, false, 1);
          const [dx, dz] = P(cu + 26, cv + 24);
          lawn(dx, dz, 34, 17, cs, sn, 232, 226, 210, 0.1);
          lawn(dx, dz, 24, 10, cs, sn, 72, 176, 214, 0.2, 12);
          for (const [u, v] of [
            [cu - 4, cv + 8],
            [cu + 56, cv + 8],
            [cu - 4, cv + 42],
            [cu + 56, cv + 42],
            [cu + 26, cv + 4],
            [cu + 26, cv + 46]
          ])
            pm(u, v);
          const [lx, lz] = P(cu, B.v1 - 14);
          lawn(lx, lz, wu * 0.36, 9, cs, sn, 64, 64, 70, 0.1, 16);
          const [sx, sz] = P(B.u1 - 10, B.v0 + 6),
            sy = terrainH(sx, sz);
          pbox(1, sx, sy - 0.5, sz, 0.5, sy + 15, 0.5, 236, 236, 240, false, 0.8);
          pbox(1, sx, sy + 10, sz, 3.2, sy + 16, 0.5, 250, 120, 150, false, 1);
          COLC.push(sx, sz, 0.9, sy - 0.5, sy + 15);
        } else if (typ == 1) {
          /* golf course with a pond and a clubhouse */
          lawn(...P(cu, cv), wu / 2 - 3, wv / 2 - 3, cs, sn, 56, 124, 56, 0.1, 16);
          lawn(...P(cu - 10, cv - 24), wu * 0.4, 9, cs, sn, 92, 168, 80, 0.2, 16);
          lawn(...P(cu + 12, cv + 22), wu * 0.38, 9, cs, sn, 92, 168, 80, 0.2, 16);
          const [px, pz] = P(cu + 34, cv - 2);
          lawn(px, pz, 17, 11, cs, sn, 64, 150, 204, 0.3, 12);
          const [cx0, cz0] = P(B.u0 + 26, B.v1 - 18),
            gy = bld(cx0, cz0, 18, 9, cs, sn, 6.5, [236, 226, 210], true);
          proofR(1, cx0, cz0, 19, 10, cs, sn, gy + 6.5, 2.2, 160, 120, 100, true);
          for (let k = 0; k < 22; k++) {
            const u = lerp(B.u0 + 8, B.u1 - 8, rng()),
              v = lerp(B.v0 + 8, B.v1 - 8, rng()),
              p = P(u, v);
            if (Math.hypot(p[0] - px, p[1] - pz) < 24 || Math.hypot(p[0] - cx0, p[1] - cz0) < 30) continue;
            const y = terrainH(p[0], p[1]);
            if (onBend(p[0], p[1])) continue;
            if (rng() < 0.55) ppalm(p[0], p[1], rng, y);
            else ptree(p[0], p[1], rng, y, true);
            COLC.push(p[0], p[1], 0.55, y - 0.5, y + 12);
          }
        } else {
          /* villas: nine flat-roofed houses, each with a small pool */
          const lw = wu / 3,
            ld = wv / 3,
            HC = [
              [240, 232, 214],
              [226, 196, 170],
              [200, 222, 226],
              [236, 214, 180]
            ];
          for (let a = 0; a < 3; a++)
            for (let b = 0; b < 3; b++) {
              const u = B.u0 + lw * (a + 0.5),
                v = B.v0 + ld * (b + 0.5),
                [hx, hz] = P(u - 4, v - 6),
                h = 3.4 + rng() * 0.8,
                gy = bld(hx, hz, Math.min(13, lw * 0.28), Math.min(8, ld * 0.2), cs, sn, h, HC[(rng() * 4) | 0], true);
              pboxR(
                1,
                hx,
                hz,
                Math.min(13, lw * 0.28) + 1.4,
                Math.min(8, ld * 0.2) + 1.4,
                cs,
                sn,
                gy + h,
                gy + h + 0.45,
                226,
                226,
                230,
                false,
                1
              );
              const [wx, wz] = P(u + 3, v + 12);
              lawn(wx, wz, 9, 5, cs, sn, 232, 226, 210, 0.1, 12);
              lawn(wx, wz, 6.5, 3, cs, sn, 72, 176, 214, 0.2, 12);
              pm(u + lw * 0.36, v + ld * 0.3);
              if (rng() < 0.6) pm(u - lw * 0.36, v + ld * 0.3);
            }
        }
      });
      /* palms along the boulevards and the ring boulevard */
      for (const r of g.roads.concat(ROADS.filter(q => q.id == 'psp'))) {
        for (let i = 3; i < r.n - 3; i += 6) {
          const a = i + 1 < r.n ? i + 1 : (i + 1) % r.n,
            b = i > 0 ? i - 1 : r.n - 1;
          let tx = r.X[a] - r.X[b],
            tz = r.Z[a] - r.Z[b];
          const l = Math.hypot(tx, tz) || 1;
          tx /= l;
          tz /= l;
          if (r.mk[i] < 0.6) continue;
          for (const sd of [-1, 1]) {
            const px = r.X[i] - tz * sd * (r.hw + RSH + 3.4),
              pz = r.Z[i] + tx * sd * (r.hw + RSH + 3.4);
            if (nearRoadXZ(px, pz, 1.5)) continue;
            palmAt(px, pz);
          }
        }
      }
      continue;
    }
    if (g.kind == 'outskirts') {
      /* round Downtown, the Valley, Santa Cruz and Palm Springs: houses on the outer side of the boulevard and along the roads leading in */
      const TH = {pal: g.theme == 'city' ? BRICK.concat(PASTEL.slice(0, 3)) : PASTEL, rf: g.theme == 'desert' || g.theme == 'la' ? 1 : 0};
      const tree = (x, z) => {
        if (onBend(x, z)) return; /* (batch 115) not on a racing bend */
        const y = terrainH(x, z);
        if (y < 2) return;
        if (g.theme == 'city') ptree(x, z, rng, y, true);
        else ppalm(x, z, rng, y);
        COLC.push(x, z, 0.5, y - 0.5, y + 12);
      };
      organicTown(g, {bld, tree, TH, SHOP: PASTEL, rng, skip: () => true, noLandmark: 1, noTrees: 1});
      continue;
    }
    if (g.kind == 'cityedge') {
      /* a natural city's cut blocks and outskirts: lots along the streets, houses thinning out along the roads leading in */
      const PAL =
        {
          vegas: [
            [214, 184, 146],
            [226, 200, 160],
            [236, 220, 190],
            [200, 170, 140]
          ],
          cap: BRICK,
          tech: [
            [236, 238, 240],
            [214, 220, 226],
            [200, 206, 214],
            [226, 226, 220]
          ]
        }[g.theme] || PASTEL;
      const TH = {pal: PAL, rf: g.theme == 'cap' ? 0 : 1},
        SHOPC = [
          [236, 120, 110],
          [250, 200, 96],
          [96, 170, 196],
          [240, 240, 232],
          [130, 200, 150],
          [214, 150, 90]
        ];
      const tree = (x, z) => {
        if (onBend(x, z)) return; /* (batch 115) not on a racing bend */
        const y = terrainH(x, z);
        if (y < 2) return;
        if (g.theme == 'vegas') ppalm(x, z, rng, y);
        else ptree(x, z, rng, y, true);
        COLC.push(x, z, 0.5, y - 0.5, y + 12);
      };
      organicTown(g, {
        bld,
        shops,
        tree,
        TH,
        SHOP: SHOPC,
        rng,
        skip: (x, z) => inFullBlock(g, x, z),
        noLandmark: 1,
        noTrees: 1,
        shopR: 0.7,
        shopH: 7
      });
      continue;
    }
    if (g.kind == 'town') {
      /* a small town: houses, a row of shops, trees, one landmark (church, water tower or lodge) */
      const TH = {
        coast: {pal: PASTEL, rf: 0},
        farm: {
          pal: [
            [240, 238, 230],
            [230, 226, 214],
            [196, 64, 56],
            [186, 198, 206],
            [232, 220, 170]
          ],
          rf: 0
        },
        desert: {
          pal: [
            [214, 184, 146],
            [226, 200, 160],
            [196, 164, 128],
            [232, 214, 180]
          ],
          rf: 1
        },
        pines: {
          pal: [
            [110, 80, 60],
            [130, 96, 70],
            [92, 70, 56],
            [150, 112, 80]
          ],
          rf: 2
        }
      }[g.theme] || {pal: PASTEL, rf: 0};
      const SHOP = [
        [236, 120, 110],
        [250, 200, 96],
        [96, 170, 196],
        [240, 240, 232],
        [130, 200, 150],
        [214, 150, 90]
      ];
      let lm = false;
      const tree = (x, z) => {
        if (onBend(x, z)) return; /* (batch 115) not on a racing bend */
        const y = terrainH(x, z);
        if (y < 2) return;
        if (g.theme == 'desert' || g.theme == 'coast') ppalm(x, z, rng, y);
        else ptree(x, z, rng, y, true);
        COLC.push(x, z, 0.5, y - 0.5, y + 12);
      };
      if (g.organic) {
        organicTown(g, {bld, shops, tree, TH, SHOP, rng});
        continue;
      }
      forBlocks(g, B => {
        const cu = (B.u0 + B.u1) / 2,
          cv = (B.v0 + B.v1) / 2,
          cs = B.cs != null ? B.cs : g.cs,
          sn = B.sn != null ? B.sn : g.sn,
          wu = B.u1 - B.u0,
          wv = B.v1 - B.v0,
          ok = B.ok || (() => true),
          rr = B.rr || 0;
        let r = rng();
        /* a natural town: shops and the landmark in the old centre, houses round it, trees and empty lots towards the edge */
        if (B.ok) {
          if (rr < 0.38) r = r < 0.5 ? 0.22 + r * 0.1 : 0.6 + (r - 0.5) * 0.4;
          else if (rr > 0.72) r = r < 0.55 ? r * 0.6 + 0.06 : 0.8 + (r - 0.55) * 0.4;
        }
        if (!lm && r < 0.22 && (!B.ok || rr < 0.5) && ok(cu, cv, Math.min(13, wu * 0.3), Math.min(10, wv * 0.3))) {
          lm = true;
          const [px, pz] = B.W(cu, cv),
            y = terrainH(px, pz);
          if (g.theme == 'desert') {
            for (const sx of [-3, 3])
              for (const sz of [-3, 3]) pbox(1, px + sx, y - 0.4, pz + sz, 0.35, y + 12, 0.35, 150, 150, 156, false, 0.8);
            pbox(1, px, y + 12, pz, 5, y + 19, 5, 196, 196, 200, false, 0.9);
            COLC.push(px, pz, 4.8, y - 0.5, y + 19);
          } else if (g.theme == 'pines') {
            const gy = bld(px, pz, Math.min(13, wu * 0.3), Math.min(9, wv * 0.28), cs, sn, 5.5, [122, 90, 66], true);
            proofR(1, px, pz, Math.min(13, wu * 0.3), Math.min(9, wv * 0.28), cs, sn, gy + 5.5, 7, 236, 238, 242, true);
          } else {
            const gy = bld(px, pz, 6, 10, cs, sn, 8, [236, 232, 222], true);
            proofR(1, px, pz, 6, 10, cs, sn, gy + 8, 2.6, 150, 92, 76, false);
            ppyramid(1, ...B.W(cu, cv - 6), 2.6, gy + 8, 9, cs, sn);
          }
          return;
        }
        if (r < 0.6) {
          const cols = B.ok ? Math.max(2, Math.round(wu / 26)) : wu > 58 ? 3 : 2,
            rows = B.ok ? Math.max(2, Math.round(wv / 28)) : 2,
            lw = wu / cols,
            ld = wv / rows;
          for (let a = 0; a < cols; a++)
            for (let c = 0; c < rows; c++) {
              const u = B.u0 + lw * (a + 0.5),
                v = B.v0 + ld * (c + 0.5),
                [px, pz] = B.W(u, v),
                hx0 = Math.min(8, lw * 0.36),
                hz0 = Math.min(6.5, ld * 0.34);
              if (!ok(u, v, hx0, hz0) || (B.ok && rng() < sstep(0.6, 1, rr) * 0.55)) continue;
              const h = 3.2 + rng() * 1.5,
                col = TH.pal[(rng() * TH.pal.length) | 0],
                gy = bld(px, pz, hx0, hz0, cs, sn, h, col, true);
              if (TH.rf == 0) proofR(1, px, pz, hx0, hz0, cs, sn, gy + h, 1.9 + rng() * 0.7, 150, 92, 76, rng() < 0.5);
              else if (TH.rf == 2) proofR(1, px, pz, hx0, hz0, cs, sn, gy + h, 4 + rng() * 1.2, 226, 230, 236, rng() < 0.5);
              else pboxR(1, px, pz, hx0 + 0.6, hz0 + 0.6, cs, sn, gy + h, gy + h + 0.4, 226, 214, 190, false, 1);
              if (rng() < 0.6) {
                const p = B.W(u + hx0 + 3, v + hz0 + 2.5);
                tree(p[0], p[1]);
              }
            }
        } else if (r < 0.8) {
          const n = B.ok ? Math.max(2, Math.round(wu / 22)) : 3,
            lw = wu / n;
          for (let a = 0; a < n; a++) {
            const u = B.u0 + lw * (a + 0.5),
              hx0 = lw / 2 - 1.5,
              hz0 = Math.min(7, wv * 0.22),
              sv = B.ok ? B.v0 + hz0 + 1 : cv,
              [px, pz] = B.W(u, sv);
            if (!ok(u, sv, hx0, hz0)) continue;
            const h = 4.5 + rng() * 2.5,
              col = SHOP[(rng() * SHOP.length) | 0],
              gy = bld(px, pz, hx0, hz0, cs, sn, h, col, true);
            if (hx0 > 3 && hz0 > 3) shops(px, pz, hx0, hz0, cs, sn, gy, h, col);
            pboxR(1, px, pz, hx0 + 0.3, hz0 + 0.3, cs, sn, gy + h, gy + h + 0.5, 92, 96, 104, false, 1);
          }
        } else {
          for (let k = 0; k < 12; k++) {
            const u = lerp(B.u0 + 4, B.u1 - 4, rng()),
              v = lerp(B.v0 + 4, B.v1 - 4, rng()),
              p = B.W(u, v);
            if (!nearRoadXZ(p[0], p[1], 5) && ok(u, v, 0, 0)) tree(p[0], p[1]);
          }
        }
      });
      continue;
    }
    if (g.kind == 'ind') {
      /* industrial: warehouses, tanks with a chimney, container yards */
      const CONT = [
        [200, 64, 52],
        [52, 110, 170],
        [220, 170, 50],
        [70, 140, 90],
        [180, 180, 184]
      ];
      forBlocks(g, B => {
        const cu = (B.u0 + B.u1) / 2,
          cv = (B.v0 + B.v1) / 2,
          cs = B.cs != null ? B.cs : g.cs,
          sn = B.sn != null ? B.sn : g.sn,
          wu = B.u1 - B.u0,
          wv = B.v1 - B.v0,
          r = rng(),
          ok = B.ok || (() => true);
        if (r < 0.45) {
          let k = 1;
          while (k > 0.3 && !ok(cu, cv, Math.min(48, wu * 0.42) * k, Math.min(26, wv * 0.38) * k)) k -= 0.15;
          if (k <= 0.3) return; /* (a natural district: the shed shrinks to fit its lot) */
          const hx0 = Math.min(48, wu * 0.42) * k,
            hz0 = Math.min(26, wv * 0.38) * k,
            h = 8 + rng() * 5,
            [px, pz] = B.W(cu, cv),
            col = [
              [150, 156, 166],
              [176, 170, 160],
              [120, 134, 150],
              [170, 150, 130]
            ][(rng() * 4) | 0],
            gy = bld(px, pz, hx0, hz0, cs, sn, h, col, false);
          pboxR(1, px, pz, hx0 + 0.5, hz0 + 0.5, cs, sn, gy + h, gy + h + 0.6, 92, 96, 104, false, 1);
        } else if (r < 0.75) {
          for (let a = 0; a < 2; a++)
            for (let c = 0; c < 2; c++) {
              const u = B.u0 + wu * (0.25 + 0.5 * a),
                v = B.v0 + wv * (0.28 + 0.44 * c);
              if (!ok(u, v, 7, 7)) continue;
              const [px, pz] = B.W(u, v),
                h = 10 + rng() * 8;
              bld(px, pz, 7, 7, cs, sn, h, [210, 212, 214], false);
            }
          if (!ok(cu, cv, 2, 2)) return;
          const [cx0, cz0] = B.W(cu, cv),
            y = terrainH(cx0, cz0);
          ptrunk(1, cx0, y - 0.4, cz0, 1.6, 38, 150, 140, 130);
          COLC.push(cx0, cz0, 1.7, y - 0.5, y + 38);
        } else {
          for (let k = 0; k < 10; k++) {
            const u = B.u0 + wu * (0.12 + 0.76 * ((k % 5) / 4)),
              v = B.v0 + wv * (0.3 + 0.4 * ((k / 5) | 0));
            if (!ok(u, v, 6, 1.3)) continue;
            const [px, pz] = B.W(u, v);
            bld(px, pz, 6, 1.3, cs, sn, 2.6 + (rng() < 0.4 ? 2.6 : 0), CONT[(rng() * CONT.length) | 0], false);
          }
        }
      });
      continue;
    }
    if (g.kind == 'vegas') {
      /* Las Vegas: hotel towers in gold, black glass and pink over wide podiums, a black pyramid with a beam of light, a needle tower, low casinos with lit marquees, neon everywhere, palms */
      const vr = mulberry(7007),
        HOT = [
          [214, 172, 64],
          [34, 38, 50],
          [236, 124, 164],
          [58, 168, 190],
          [238, 232, 218],
          [152, 44, 56],
          [96, 66, 156],
          [226, 150, 50]
        ],
        cs = g.cs,
        sn = g.sn;
      let pyr = false,
        ndl = false;
      const glow = (x, y, z, c, sz) => NEONS.push(x, y, z, c[0] / 255, c[1] / 255, c[2] / 255, sz),
        palmV = (x, z) => {
          const y = terrainH(x, z);
          if (y < 2 || nearRoadXZ(x, z, 0.5) || onBend(x, z)) return;
          ppalm(x, z, vr, y);
          COLC.push(x, z, 0.5, y - 0.5, y + 12);
        };
      /* a sign pylon by the street: a post and a lit panel */
      const pylon = (x, z, h, c) => {
        const y = terrainH(x, z);
        pbox(1, x, y - 0.4, z, 0.45, y + h, 0.45, 70, 72, 80, false, 0.8);
        pboxR(1, x, z, 2.6, 0.35, cs, sn, y + h * 0.55, y + h, c[0], c[1], c[2], 2, 1);
        pboxR(1, x, z, 2.9, 0.25, cs, sn, y + h, y + h + 0.5, 250, 240, 200, 2, 1);
        COLC.push(x, z, 0.7, y - 0.5, y + h);
        glow(x, y + h * 0.78, z, c, 5);
      };
      forBlocks(g, B => {
        if (B.ok && !B.full) return;
        const cs = B.cs != null ? B.cs : g.cs,
          sn = B.sn != null ? B.sn : g.sn; /* (a natural city: only whole blocks here, the cut ones are lined with lots by organicTown) */
        const cu = (B.u0 + B.u1) / 2,
          cv = (B.v0 + B.v1) / 2,
          wu = B.u1 - B.u0,
          wv = B.v1 - B.v0,
          [cx, cz] = B.W(cu, cv),
          r = vr(),
          c = HOT[(vr() * HOT.length) | 0],
          c2 = NEONC[(vr() * NEONC.length) | 0];
        if (!pyr && lmk(B, 'pyr', 1, 1, 2)) {
          pyr = true;
          const hb = Math.min(wu, wv) * 0.4,
            gy = gmin(cx, cz, hb, hb, cs, sn);
          pboxR(1, cx, cz, hb + 3, hb + 3, cs, sn, gy - 1.5, gy + 1.2, 60, 58, 56, false, 0.8);
          ppyramid(1, cx, cz, hb, gy + 1.2, hb * 1.3, cs, sn, [30, 32, 42]);
          reg(cx, cz, hb * 0.7, hb * 0.7, cs, sn, gy + hb);
          nb++;
          pbox(1, cx, gy + hb * 1.3, cz, 0.5, gy + hb * 1.3 + 70, 0.5, 255, 250, 225, 2, 1);
          glow(cx, gy + hb * 1.3 + 2, cz, [255, 250, 220], 9);
          const [sx, sz] = B.W(B.u0 + 5, B.v1 - 5);
          pylon(sx, sz, 13, [250, 200, 60]);
          return;
        }
        if (!ndl && lmk(B, 'ndl', 4, 4, 1)) {
          ndl = true;
          const y = terrainH(cx, cz);
          pfrus(1, cx, y - 0.5, cz, 3.4, 1.5, 104, 214, 214, 220, 8);
          pfrus(1, cx, y + 100, cz, 2, 9.5, 3, 226, 226, 232, 10);
          pfrus(1, cx, y + 103, cz, 9.5, 8, 3.2, 90, 170, 220, 10);
          pfrus(1, cx, y + 106.2, cz, 8, 1, 5, 226, 226, 232, 10);
          pbox(1, cx, y + 111, cz, 0.3, y + 132, 0.3, 255, 90, 90, 2, 1);
          COLC.push(cx, cz, 3.6, y - 0.5, y + 100);
          glow(cx, y + 105, cz, [90, 190, 255], 10);
          glow(cx, y + 131, cz, [255, 60, 60], 5);
          for (const [du, dv] of [
            [-0.3, -0.3],
            [0.3, 0.3]
          ]) {
            const [px, pz] = B.W(cu + wu * du, cv + wv * dv);
            bld(px, pz, wu * 0.16, wv * 0.16, cs, sn, 7, HOT[(vr() * HOT.length) | 0], true);
          }
          return;
        }
        if (r < 0.55) {
          /* a hotel: a slab tower on a podium, a lit crown, a pylon sign */
          const h = 42 + vr() * 48,
            hx = wu * 0.36,
            hz = Math.min(11, wv * 0.2),
            [tx, tz] = B.W(cu, B.v0 + hz + 6),
            gy = bld(tx, tz, hx, hz, cs, sn, h, c, true);
          pboxR(1, tx, tz, hx + 0.4, hz + 0.4, cs, sn, gy + h, gy + h + 1.6, c2[0], c2[1], c2[2], 2, 1);
          glow(tx, gy + h + 1, tz, c2, 8);
          if (vr() < 0.6) {
            const [wx, wz] = B.W(cu + (vr() < 0.5 ? -1 : 1) * (hx - hz), cv + 2);
            bld(wx, wz, hz, wv * 0.22, cs, sn, h * 0.8, c, true);
          }
          const [px, pz] = B.W(cu, cv + wv * 0.2);
          bld(px, pz, wu * 0.44, wv * 0.22, cs, sn, 8, [c[0] * 0.8 + 40, c[1] * 0.8 + 40, c[2] * 0.8 + 40], false);
          pboxR(
            1,
            px,
            pz,
            wu * 0.44 + 0.3,
            wv * 0.22 + 0.3,
            cs,
            sn,
            gy + 8,
            gy + 8.5,
            c[0] * 0.5 + 30,
            c[1] * 0.5 + 30,
            c[2] * 0.5 + 30,
            false,
            1
          );
          for (const sd of [-1, 1]) {
            const [mx, mz] = B.W(cu, cv + wv * 0.2 + sd * (wv * 0.22 + 0.35));
            pboxR(1, mx, mz, wu * 0.4, 0.3, cs, sn, gy + 6.3, gy + 7.6, c2[0], c2[1], c2[2], 2, 1);
          }
          const [sx, sz] = B.W(B.u0 + 5, B.v1 - 5);
          pylon(sx, sz, 11 + vr() * 6, c2);
          for (let k = 0; k < 4; k++) {
            const [qx, qz] = B.W(lerp(B.u0 + 12, B.u1 - 6, k / 3), B.v1 - 4);
            palmV(qx, qz);
          }
        } else if (r < 0.82) {
          /* a low casino under a big marquee */
          const gy = bld(cx, cz, wu * 0.42, wv * 0.34, cs, sn, 10 + vr() * 4, [c[0] * 0.6 + 70, c[1] * 0.6 + 70, c[2] * 0.6 + 70], false);
          for (const sd of [-1, 1]) {
            const [mx, mz] = B.W(cu, cv + sd * (wv * 0.34 + 0.5));
            pboxR(1, mx, mz, wu * 0.3, 0.5, cs, sn, gy + 5, gy + 9, c2[0], c2[1], c2[2], 2, 1);
            glow(mx, gy + 7, mz, c2, 7);
          }
          const [dx, dz] = B.W(cu + wu * 0.2, cv);
          pfrus(1, dx, gy + 10, dz, Math.min(wu, wv) * 0.16, 2, 7, c[0], c[1], c[2], 10);
          for (let k = 0; k < 3; k++) {
            const [qx, qz] = B.W(lerp(B.u0 + 8, B.u1 - 8, k / 2), B.v0 + 4);
            palmV(qx, qz);
          }
        } else {
          /* a parking lot with palms and a small white chapel with a spire */
          pflat(1, cx, cz, wu / 2 - 4, wv / 2 - 4, cs, sn, terrainH(cx, cz) + 0.12, 48, 48, 54);
          const [px, pz] = B.W(B.u0 + 14, B.v0 + 12),
            gy = bld(px, pz, 6, 4.5, cs, sn, 4.5, [244, 244, 240], true);
          proofR(1, px, pz, 6, 4.5, cs, sn, gy + 4.5, 2.4, 200, 70, 90, true);
          ppyramid(1, px, pz, 1.3, gy + 6, 7, cs, sn, [244, 244, 240]);
          glow(px, gy + 5, pz, [255, 120, 180], 4);
          for (let k = 0; k < 5; k++) {
            const [qx, qz] = B.W(lerp(B.u0 + 8, B.u1 - 8, k / 4), B.v1 - 5);
            palmV(qx, qz);
          }
        }
      });
      /* palms down both sides of the Strip */
      for (const r of g.roads) {
        if (r.hw < 11) continue;
        for (let i = 4; i < r.n - 4; i += 5) {
          if (r.mk[i] < 0.6) continue;
          const t = _tan(r, i);
          for (const sd of [-1, 1]) palmV(r.X[i] - t[1] * sd * (r.hw + SWW + 2.2), r.Z[i] + t[0] * sd * (r.hw + SWW + 2.2));
        }
      }
      continue;
    }
    if (g.kind == 'cap') {
      /* Sacramento: red and brown brick blocks with stone cornices and shop awnings, a white capitol with a gold dome and columns in a park, brick row houses, oaks */
      const sr2 = mulberry(4004),
        cs = g.cs,
        sn = g.sn,
        BR = [
          [150, 74, 58],
          [168, 96, 70],
          [132, 70, 60],
          [176, 122, 92],
          [120, 84, 70],
          [158, 110, 96]
        ],
        AW = [
          [40, 110, 70],
          [150, 40, 44],
          [36, 70, 130],
          [220, 180, 60]
        ];
      let capd = false;
      const oak = (x, z) => {
        const y = terrainH(x, z);
        if (y < 2 || nearRoadXZ(x, z, 1)) return;
        let c0 = 0;
        const fr = () => (c0++ == 0 ? 0.8 : sr2());
        ptree(x, z, fr, y, true);
        COLC.push(x, z, 0.5, y - 0.5, y + 10);
      };
      forBlocks(g, B => {
        if (B.ok && !B.full) return;
        const cs = B.cs != null ? B.cs : g.cs,
          sn = B.sn != null ? B.sn : g.sn; /* (a natural city: only whole blocks here, the cut ones are lined with lots by organicTown) */
        const cu = (B.u0 + B.u1) / 2,
          cv = (B.v0 + B.v1) / 2,
          wu = B.u1 - B.u0,
          wv = B.v1 - B.v0,
          [cx, cz] = B.W(cu, cv),
          r = sr2();
        if (!capd && lmk(B, 'cap', 0, 2, 2)) {
          capd = true;
          /* the capitol */ const y = terrainH(cx, cz);
          pflat(1, cx, cz, wu / 2 - 2, wv / 2 - 2, cs, sn, y + 0.1, 60, 118, 58);
          const gy = bld(cx, cz, wu * 0.3, wv * 0.17, cs, sn, 13, [236, 232, 220], true);
          pboxR(1, cx, cz, wu * 0.3 + 0.6, wv * 0.17 + 0.6, cs, sn, gy + 13, gy + 14, 226, 222, 210, false, 1);
          for (const sd of [-1, 1]) {
            const [wx, wz] = B.W(cu + sd * wu * 0.3, cv);
            bld(wx, wz, wu * 0.08, wv * 0.22, cs, sn, 10, [232, 228, 216], true);
          }
          pfrus(1, cx, gy + 14, cz, 7.4, 7.4, 7, 232, 228, 216, 14);
          pblob(1, cx, gy + 19.5, cz, 7.6, 7.2, 214, 178, 70, 0);
          ptrunk(1, cx, gy + 28, cz, 0.9, 3.4, 236, 232, 220);
          pcone(1, cx, gy + 31.4, cz, 1.1, 2.2, 214, 178, 70, 8, 0);
          for (let k = 0; k < 8; k++) {
            const [px, pz] = B.W(cu + (k - 3.5) * wu * 0.05, cv + wv * 0.17 + 1.6);
            ptrunk(1, px, gy - 0.3, pz, 0.5, 10.5, 238, 236, 228);
          }
          {
            const [px, pz] = B.W(cu, cv + wv * 0.17 + 1.6);
            pboxR(1, px, pz, wu * 0.2, 1.3, cs, sn, gy + 10.2, gy + 12.6, 236, 232, 220, false, 0.9);
            reg(px, pz, wu * 0.2, 1.2, cs, sn, gy + 12);
          }
          for (let k = 0; k < 14; k++) {
            const a = (k / 14) * TAU,
              [px, pz] = B.W(cu + Math.cos(a) * wu * 0.42, cv + Math.sin(a) * wv * 0.4);
            oak(px, pz);
          }
          return;
        }
        if (r < 0.14) {
          /* a square: lawn, oaks, a bandstand */ const y = terrainH(cx, cz);
          pflat(1, cx, cz, wu / 2 - 3, wv / 2 - 3, cs, sn, y + 0.1, 58, 112, 56);
          pfrus(1, cx, y, cz, 3.4, 3.4, 0.7, 200, 196, 188, 8);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * TAU;
            ptrunk(1, cx + Math.cos(a) * 3, y + 0.7, cz + Math.sin(a) * 3, 0.12, 2.8, 236, 236, 232);
          }
          pcone(1, cx, y + 3.5, cz, 3.9, 1.6, 150, 60, 52, 8, 0);
          COLC.push(cx, cz, 3.4, y - 0.5, y + 4);
          for (let k = 0; k < 10; k++) {
            const [px, pz] = B.W(lerp(B.u0 + 5, B.u1 - 5, sr2()), lerp(B.v0 + 5, B.v1 - 5, sr2()));
            if (Math.hypot(px - cx, pz - cz) > 7) oak(px, pz);
          }
          return;
        }
        if (r < 0.72) {
          /* brick blocks: two or three lots, a stone cornice, awnings over the shops */
          const lots = wu > 70 ? 3 : 2,
            lw = wu / lots;
          for (let a = 0; a < lots; a++) {
            const u = B.u0 + lw * (a + 0.5),
              [px, pz] = B.W(u, cv),
              c = BR[(sr2() * BR.length) | 0],
              h = 12 + ((sr2() * 4) | 0) * 3.4,
              hx = lw / 2 - 1.2,
              hz = wv / 2 - 2,
              gy = bld(px, pz, hx, hz, cs, sn, h, c, true);
            pboxR(1, px, pz, hx + 0.45, hz + 0.45, cs, sn, gy + h, gy + h + 0.8, 214, 206, 190, false, 1);
            const aw = AW[(sr2() * AW.length) | 0];
            for (const sd of [-1, 1]) {
              const [ax, az] = B.W(u, cv + sd * (hz + 0.7));
              pboxR(1, ax, az, hx * 0.8, 0.7, cs, sn, gy + 3.1, gy + 3.5, aw[0], aw[1], aw[2], false, 1);
            }
          }
        } else {
          /* brick row houses with gables */
          const depth = Math.min(13, wv / 2 - 2);
          for (const side of [-1, 1]) {
            const v = side < 0 ? B.v0 + depth / 2 + 1 : B.v1 - depth / 2 - 1;
            let u = B.u0 + 1,
              ua = 1e9,
              ub = -1e9;
            while (u < B.u1 - 6) {
              const w = Math.min(7 + sr2() * 2.5, B.u1 - u - 1),
                c = BR[(sr2() * BR.length) | 0],
                h = 7.5 + sr2() * 2.5,
                [px, pz] = B.W(u + w / 2, v),
                gy = gmin(px, pz, w / 2, depth / 2, cs, sn);
              if (plzHit(px, pz, w / 2, depth / 2, cs, sn)) {
                u += w;
                continue;
              }
              ua = Math.min(ua, u);
              ub = Math.max(ub, u + w);
              pboxR(1, px, pz, w / 2 - 0.1, depth / 2, cs, sn, gy - 2, gy + h, c[0], c[1], c[2], true, 0.7);
              proofR(1, px, pz, w / 2 - 0.1, depth / 2, cs, sn, gy + h, 2.6, 86, 82, 84, false);
              WRECK.pend.push([px, pz, w / 2 - 0.1, depth / 2, gy, gy + h, c[0], c[1], c[2], true, 2.6, 86, 82, 84]);
              u += w;
            }
            if (ub > ua) {
              const [rx, rz] = B.W((ua + ub) / 2, v);
              reg(rx, rz, (ub - ua) / 2, depth / 2, cs, sn, terrainH(rx, rz) + 11, terrainH(rx, rz) - 1.5);
            }
            nb++;
          }
          for (let k = 0; k < 3; k++) {
            const [px, pz] = B.W(lerp(B.u0 + 8, B.u1 - 8, k / 2), cv);
            oak(px, pz);
          }
        }
      });
      continue;
    }
    if (g.kind == 'tech') {
      /* San Jose: a ring-shaped headquarters in a park, low glass and white campuses on lawns, car parks under solar roofs, windowless data halls, white apartment blocks */
      const tq = mulberry(9009),
        cs = g.cs,
        sn = g.sn,
        GL = [
          [120, 168, 196],
          [136, 184, 176],
          [108, 150, 190],
          [150, 176, 200]
        ];
      let ringd = false;
      const sap = (x, z) => {
        const y = terrainH(x, z);
        if (y < 2 || nearRoadXZ(x, z, 1)) return;
        ptrunk(2, x, y - 0.2, z, 0.12, 2.4, 96, 80, 62);
        pcrown(2, x, y + 3.6, z, 1.5, 1.6, 1.5, 5, 2, (x * 5.1 + z * 3.3) | 0, 70, 128, 58, 0);
        COLC.push(x, z, 0.35, y - 0.5, y + 5);
      };
      const solar = (px, pz, hx, hz) => {
        const y = terrainH(px, pz);
        pflat(1, px, pz, hx, hz, cs, sn, y + 0.12, 52, 54, 60);
        for (const k of [-1, 1]) {
          const lz = k * hz * 0.5,
            wx = px - lz * sn,
            wz = pz + lz * cs;
          pboxR(1, wx, wz, hx - 1, 2.6, cs, sn, y + 3.1, y + 3.3, 26, 44, 96, false, 1);
          for (const q of [-1, 1]) {
            const ex = wx + q * (hx - 2) * cs,
              ez = wz + q * (hx - 2) * sn;
            pbox(1, ex, y, ez, 0.14, y + 3.1, 0.14, 180, 182, 188, false, 0.8);
            COLC.push(ex, ez, 0.25, y - 0.5, y + 3.1);
          }
        }
      };
      forBlocks(g, B => {
        if (B.ok && !B.full) return;
        const cs = B.cs != null ? B.cs : g.cs,
          sn = B.sn != null ? B.sn : g.sn; /* (a natural city: only whole blocks here, the cut ones are lined with lots by organicTown) */
        const cu = (B.u0 + B.u1) / 2,
          cv = (B.v0 + B.v1) / 2,
          wu = B.u1 - B.u0,
          wv = B.v1 - B.v0,
          [cx, cz] = B.W(cu, cv),
          r = tq(),
          c = GL[(tq() * GL.length) | 0];
        if (!ringd && lmk(B, 'ring', 0, 2, 1)) {
          ringd = true;
          /* the ring */ const y = terrainH(cx, cz),
            Rr = Math.min(wu, wv) * 0.4,
            N = 18,
            sw = ((Rr * TAU) / N) * 0.56;
          pflat(1, cx, cz, wu / 2 - 2, wv / 2 - 2, cs, sn, y + 0.1, 70, 132, 62);
          for (let k = 0; k < N; k++) {
            const a = (k / N) * TAU,
              px = cx + Math.cos(a) * Rr,
              pz = cz + Math.sin(a) * Rr,
              c2 = Math.cos(a + Math.PI / 2),
              s2 = Math.sin(a + Math.PI / 2),
              gy = gmin(px, pz, sw, 5, c2, s2);
            pboxR(1, px, pz, sw, 5, c2, s2, gy - 1, gy + 13, 150, 196, 214, true, 0.72);
            pboxR(1, px, pz, sw + 0.2, 5.5, c2, s2, gy + 13, gy + 13.7, 240, 240, 244, false, 1);
            reg(px, pz, sw, 5, c2, s2, gy + 13.7);
            nb++;
          }
          for (let k = 0; k < 9; k++) {
            const a = (k / 9) * TAU + 0.3;
            sap(cx + Math.cos(a) * Rr * 0.5, cz + Math.sin(a) * Rr * 0.5);
          }
          return;
        }
        if (r < 0.5) {
          /* a campus: two low glass buildings with white bands, a lawn, a car park under solar roofs */
          const y = terrainH(cx, cz);
          pflat(1, cx, cz, wu / 2 - 2, wv / 2 - 2, cs, sn, y + 0.1, 74, 134, 64);
          for (const k of [-1, 1]) {
            const [px, pz] = B.W(cu + k * wu * 0.24, B.v0 + wv * 0.3),
              hx = wu * 0.2,
              hz = wv * 0.2,
              h = 9 + ((tq() * 3) | 0) * 3.5,
              gy = bld(px, pz, hx, hz, cs, sn, h, c, true);
            for (let q = 3.5; q < h; q += 3.5)
              pboxR(1, px, pz, hx + 0.25, hz + 0.25, cs, sn, gy + q - 0.35, gy + q, 238, 240, 244, false, 1);
            pboxR(1, px, pz, hx + 0.25, hz + 0.25, cs, sn, gy + h, gy + h + 0.5, 238, 240, 244, false, 1);
          }
          {
            const [px, pz] = B.W(cu, B.v1 - wv * 0.2);
            solar(px, pz, wu * 0.4, wv * 0.14);
          }
          for (let k = 0; k < 5; k++) {
            const [px, pz] = B.W(lerp(B.u0 + 6, B.u1 - 6, k / 4), cv + 2);
            sap(px, pz);
          }
        } else if (r < 0.72) {
          /* a data hall: a big white windowless box with cooling units on the roof and a fence of vents */
          const hx = wu * 0.4,
            hz = wv * 0.34,
            gy = bld(cx, cz, hx, hz, cs, sn, 11, [232, 234, 238], false);
          pboxR(1, cx, cz, hx + 0.3, hz + 0.3, cs, sn, gy + 4, gy + 4.5, 40, 120, 200, false, 1);
          for (let k = 0; k < 6; k++) {
            const lx = ((k % 3) - 1) * hx * 0.55,
              lz = (((k / 3) | 0) - 0.5) * hz * 0.9,
              wx = cx + lx * cs - lz * sn,
              wz = cz + lx * sn + lz * cs;
            pboxR(1, wx, wz, 3, 2, cs, sn, gy + 11, gy + 12.6, 160, 166, 174, false, 0.85);
          }
        } else {
          /* white apartment blocks with balconies */
          for (const k of [-1, 1]) {
            const [px, pz] = B.W(cu + k * wu * 0.25, cv),
              hx = wu * 0.17,
              hz = wv * 0.36,
              h = 15 + tq() * 5,
              gy = bld(px, pz, hx, hz, cs, sn, h, [236, 236, 232], true);
            for (let q = 3.2; q < h - 1; q += 3.2)
              for (const sd of [-1, 1]) {
                const lx = sd * (hx + 0.5),
                  wx = px + lx * cs,
                  wz = pz + lx * sn;
                pboxR(1, wx, wz, 0.5, hz * 0.9, cs, sn, gy + q, gy + q + 0.25, 150, 156, 164, false, 1);
              }
          }
          for (let k = 0; k < 4; k++) {
            const [px, pz] = B.W(cu, lerp(B.v0 + 6, B.v1 - 6, k / 3));
            sap(px, pz);
          }
        }
      });
      continue;
    }
    /* San Francisco blocks */
    forBlocks(g, B => {
      const cu = (B.u0 + B.u1) / 2,
        cv = (B.v0 + B.v1) / 2,
        [cx, cz] = B.W(cu, cv),
        cs = g.cs,
        sn = g.sn,
        wu = B.u1 - B.u0,
        wv = B.v1 - B.v0,
        dcore = Math.hypot(cx - CORE.x, cz - CORE.z),
        th = terrainH(cx, cz),
        r = rng();
      if (g.skip && g.skip.indexOf(B.i + ',' + B.j) >= 0) {
        treesIn(B, 5);
        return;
      } /* the Lombard Street block */
      if (r < 0.07) {
        treesIn(B, 9);
        return;
      } /* pocket park */
      if (dcore < 340 && r < 0.92) {
        /* financial district towers */
        const lots = rng() < 0.3 ? 1 : 2,
          gap = 2 + rng() * 3,
          tall = Math.max(0, 1 - dcore / 340);
        for (let a = 0; a < lots; a++) {
          const lw = wu / lots,
            u = B.u0 + lw * (a + 0.5),
            [px, pz] = B.W(u, cv),
            hx0 = lw / 2 - gap / 2,
            hz0 = wv / 2 - gap / 2,
            c = [
              [150, 160, 175],
              [176, 170, 158],
              [126, 140, 158],
              [112, 122, 138],
              [188, 184, 176],
              [96, 108, 126]
            ][(rng() * 6) | 0],
            h = 18 + rng() * 24 + tall * tall * (60 + rng() * 130);
          if (!pyramid && dcore < 150 && a == 0) {
            pyramid = true;
            const gy = gmin(px, pz, hx0, hz0, cs, sn),
              hb = Math.min(hx0, hz0) - 2;
            pboxR(1, px, pz, hb + 4, hb + 4, cs, sn, gy - 1.5, gy + 10, 206, 204, 198, true, 0.7);
            ppyramid(1, px, pz, hb, gy + 10, 230, cs, sn);
            reg(px, pz, hb * 0.6, hb * 0.6, cs, sn, gy + 120);
            nb++;
            continue;
          }
          const ph = 7 + rng() * 6,
            gy = bld(px, pz, hx0, hz0, cs, sn, Math.min(h, ph), [c[0] * 0.92, c[1] * 0.9, c[2] * 0.88]);
          const ins = 1 + rng() * 4,
            ux = hx0 - ins,
            uz = hz0 - ins,
            yb0 = gy + Math.min(h, ph),
            hsb = Math.abs(Math.sin(px * 91.7 + pz * 17.3) * 43758.5453) % 1;
          /* the tall towers step back: a lower tier, then a narrower one (hash of the place, not the world stream) */
          const ft = ftype(px, pz, h);
          if (h - ph > 46 && hsb < 0.6 && ux > 8 && uz > 8) {
            const yt = yb0 + (h - yb0 + gy) * (0.5 + hsb * 0.3),
              k = 0.66 + hsb * 0.12;
            pboxR(1, px, pz, ux, uz, cs, sn, yb0, yt, c[0], c[1], c[2], ft, 0.62);
            pboxR(1, px, pz, ux * k, uz * k, cs, sn, yt, gy + h, c[0], c[1], c[2], ft, 0.62);
            WRECK.pend.push([px, pz, ux, uz, yb0, yt, c[0], c[1], c[2], ft, 0], [px, pz, ux * k, uz * k, yt, gy + h, c[0], c[1], c[2], ft, 0]);
            pboxR(1, px, pz, ux + 0.4, uz + 0.4, cs, sn, yt - 0.55, yt + 0.75, c[0] * 0.84, c[1] * 0.84, c[2] * 0.86, false, 0.7);
            pboxR(1, px, pz, ux * k + 0.4, uz * k + 0.4, cs, sn, gy + h - 0.55, gy + h + 0.75, c[0] * 0.84, c[1] * 0.84, c[2] * 0.86, false, 0.7);
            facade(px, pz, ux, uz, cs, sn, yb0, yt, c, true, true, ft === true);
            facade(px, pz, ux * k, uz * k, cs, sn, yt, gy + h, c, true, false, ft === true);
          } else {
            pboxR(1, px, pz, ux, uz, cs, sn, yb0, gy + h, c[0], c[1], c[2], ft, 0.62);
            WRECK.pend.push([px, pz, ux, uz, yb0, gy + h, c[0], c[1], c[2], ft, 0]);
            pboxR(1, px, pz, ux + 0.4, uz + 0.4, cs, sn, gy + h - 0.55, gy + h + 0.75, c[0] * 0.84, c[1] * 0.84, c[2] * 0.86, false, 0.7);
            if (h > ph + 8 && ux > 3 && uz > 3) facade(px, pz, ux, uz, cs, sn, yb0, gy + h, c, true, false, ft === true);
          }
          reg(px, pz, ux, uz, cs, sn, gy + h, gy);
          if (nrng() < 0.85) neon(px, pz, hx0, hz0, cs, sn, gy, Math.min(h, ph));
        }
      } else if (th > 22 || rng() < 0.6) {
        /* Victorian row houses: narrow pastel fronts side by side */
        const depth = Math.min(17, wv / 2 - 1.5);
        let maxH = 0;
        for (const side of [-1, 1]) {
          const v = side < 0 ? B.v0 + depth / 2 : B.v1 - depth / 2;
          let u = B.u0,
            ua = 1e9,
            ub = -1e9;
          const hs = [];
          while (u < B.u1 - 5) {
            const w = Math.min(6.4 + rng() * 2.4, B.u1 - u),
              c = PASTEL[(rng() * PASTEL.length) | 0],
              h = 9 + rng() * 4.5,
              pu = u + w / 2,
              [px, pz] = B.W(pu, v),
              gy = gmin(px, pz, w / 2, depth / 2, cs, sn);
            if (plzHit(px, pz, w / 2, depth / 2 + 1.5, cs, sn)) {
              u += w;
              continue;
            }
            ua = Math.min(ua, u);
            ub = Math.max(ub, u + w);
            pboxR(1, px, pz, w / 2 - 0.12, depth / 2, cs, sn, gy - 2.5, gy + h, c[0], c[1], c[2], true, 0.7);
            const rh = 1.8 + rng() * 1.4;
            proofR(1, px, pz, w / 2 - 0.12, depth / 2, cs, sn, gy + h, rh, 150, 110, 96, false);
            WRECK.pend.push([px, pz, w / 2 - 0.12, depth / 2, gy, gy + h, c[0], c[1], c[2], true, rh, 150, 110, 96]);
            /* a bay window pushed out over the sidewalk */ pboxR(
              1,
              ...B.W(pu, v + side * (depth / 2 + 0.7)),
              w * 0.3,
              0.75,
              cs,
              sn,
              gy + 2.2,
              gy + h - 1.6,
              Math.min(255, c[0] + 14),
              Math.min(255, c[1] + 14),
              Math.min(255, c[2] + 14),
              true,
              0.8
            );
            if (nrng() < 0.1) neon(px, pz, w / 2 - 0.12, depth / 2, cs, sn, gy, h);
            maxH = Math.max(maxH, gy + h);
            u += w;
          }
          if (ub > ua) {
            const [rx, rz] = B.W((ua + ub) / 2, v);
            reg(rx, rz, (ub - ua) / 2, depth / 2, cs, sn, maxH, terrainH(rx, rz) - 1.5);
          }
          nb++;
        }
      } else {
        /* mid-rise apartments in brick and stucco */
        const lots = 2,
          lw = wu / lots;
        for (let a = 0; a < lots; a++) {
          const u = B.u0 + lw * (a + 0.5),
            [px, pz] = B.W(u, cv),
            c = rng() < 0.5 ? BRICK[(rng() * 4) | 0] : PASTEL[(rng() * PASTEL.length) | 0];
          bld(px, pz, lw / 2 - 3, wv / 2 - 3, cs, sn, 16 + rng() * 16, c, true);
        }
      }
    });
  }
  /* farms: barn, silo, house, shed */
  for (const f of FARMS) {
    const cs = f.cs,
      sn = f.sn,
      Wd = (lx, lz) => [f.x + lx * cs - lz * sn, f.z + lx * sn + lz * cs];
    let p = Wd(0, 0);
    let gy = bld(p[0], p[1], 8, 6, cs, sn, 6, [176, 52, 44], true);
    proofR(1, p[0], p[1], 8, 6, cs, sn, gy + 6, 3, 110, 56, 48, true);
    p = Wd(-16, 10);
    {
      const y = terrainH(p[0], p[1]);
      ptrunk(1, p[0], y - 0.4, p[1], 2.4, 11, 200, 200, 204);
      pcone(1, p[0], y + 11, p[1], 2.8, 2.4, 170, 60, 52, 8, 0);
      COLC.push(p[0], p[1], 2.6, y - 0.5, y + 13);
    }
    p = Wd(14, 14);
    gy = bld(p[0], p[1], 5, 4.2, cs, sn, 4.4, [238, 234, 226], true);
    proofR(1, p[0], p[1], 5, 4.2, cs, sn, gy + 4.4, 2.2, 150, 90, 76, true);
    p = Wd(-8, -16);
    bld(p[0], p[1], 4, 3, cs, sn, 3, [160, 150, 140], false);
  }
  /* safe houses: a real garage BUILDING you drive into: 20 x 16 m, 6.5 m high, brick walls, a wide open roller door on the side that faces the road with a green neon band over it,
     a lit concrete bay inside (the pad you park on to save and repair, SAFE.pad in 63_safe.js), a workbench and tool chests along the walls, and the tall green sign by it. Local frame: a along
     the road (cs, sn), b towards the road (f = 1) or away from it. */
  for (const s of SAFEHOUSES) {
    const cs = s.cs,
      sn = s.sn,
      nx = -sn,
      nz = cs,
      f = -(s.side || -1),
      Wd = (a, b) => [s.x + cs * a + nx * b * f, s.z + sn * a + nz * b * f],
      HA = 10,
      B0 = -7,
      B1 = 9,
      H = 6.5,
      DW = 3.9;
    let gy = -1e9,
      g0 = 1e9;
    for (const a of [-HA, 0, HA])
      for (const b of [B0, 1, B1]) {
        const q = Wd(a, b),
          t = terrainH(q[0], q[1]);
        gy = Math.max(gy, t);
        g0 = Math.min(g0, t);
      }
    const wall = (a, b, ha, hb, y0, y1, c, col) => {
      const q = Wd(a, b);
      pboxR(1, q[0], q[1], ha, hb, cs, sn, y0, y1, c[0], c[1], c[2], false, 0.72);
      if (col) COLO.push(q[0], q[1], ha, hb, cs, sn, y1);
    };
    const BR = [150, 74, 58],
      TR = [205, 200, 190],
      DK = [52, 54, 60];
    wall(0, B0, HA + 0.3, 0.3, g0 - 1.5, gy + H, BR, 1); /* back wall */
    for (const sa of [-1, 1]) wall(sa * HA, (B0 + B1) / 2, 0.3, (B1 - B0) / 2, g0 - 1.5, gy + H, BR, 1); /* side walls */
    for (const sa of [-1, 1])
      wall((sa * (DW + HA)) / 2, B1, (HA - DW) / 2, 0.3, g0 - 1.5, gy + H, BR, 1); /* the front, either side of the door */
    wall(0, B1, DW, 0.3, gy + 4.4, gy + H, BR, 0); /* over the door */
    wall(0, B1 + 0.35, DW + 0.2, 0.35, gy + 4.1, gy + 4.6, DK, 0); /* the rolled-up door in its housing */
    wall(0, (B0 + B1) / 2, HA + 0.6, (B1 - B0) / 2 + 0.6, gy + H, gy + H + 0.45, TR, 0); /* the roof, with a pale trim */
    for (const sa of [-1, 1]) wall(sa * (HA + 0.05), (B0 + B1) / 2, 0.08, (B1 - B0) / 2 + 0.05, gy + H - 0.5, gy + H, TR, 0);
    wall(0, B1 + 0.05, HA + 0.05, 0.08, gy + H - 0.5, gy + H, TR, 0);
    {
      const q = Wd(0, B1 + 0.42);
      pboxR(1, q[0], q[1], DW + 0.6, 0.06, cs, sn, gy + 4.75, gy + 5.05, 60, 240, 130, 2, 1);
      NEONS.push(q[0], gy + 4.9, q[1], 0.24, 0.94, 0.5, 4.2);
    } /* the green neon band over the door */
    for (const sa of [-1, 1]) {
      const q = Wd(sa * (DW + 0.9), B1 + 0.4);
      pboxR(1, q[0], q[1], 0.22, 0.1, cs, sn, gy + 3.4, gy + 3.7, 255, 240, 200, 2, 1);
      NEONS.push(q[0], gy + 3.55, q[1], 1, 0.92, 0.75, 2.4);
    } /* lamps by the door */
    for (const sa of [-1, 1]) {
      const q = Wd(sa * 6.2, B1 + 0.33);
      pboxR(1, q[0], q[1], 1.6, 0.05, cs, sn, gy + 1.4, gy + 3.3, 40, 46, 58, 1, 1);
    } /* office windows */
    /* inside: a concrete floor, strip lights, a workbench and tool chests */
    for (let a = -HA + 1.25; a < HA; a += 2.5)
      for (let b = B0 + 1.25; b < B1; b += 2.5) {
        const q = Wd(a, b),
          t = terrainH(q[0], q[1]);
        pboxR(1, q[0], q[1], 1.25, 1.25, cs, sn, t + 0.02, t + 0.05, 92, 92, 96, false, 1);
      }
    for (const sa of [-1, 0, 1]) {
      const q = Wd(sa * 5.5, (B0 + B1) / 2);
      pboxR(1, q[0], q[1], 0.12, 5, cs, sn, gy + H - 0.1, gy + H - 0.04, 190, 186, 172, 2, 1);
    }
    {
      const q = Wd(0, B0 + 0.9);
      const t = terrainH(q[0], q[1]);
      pboxR(1, q[0], q[1], 4, 0.55, cs, sn, t, t + 1, 120, 96, 70, false, 0.8);
      COLO.push(q[0], q[1], 4, 0.55, cs, sn, t + 1);
    }
    for (const sa of [-1, 1]) {
      const q = Wd(sa * (HA - 0.8), B0 + 2.5),
        t = terrainH(q[0], q[1]);
      pboxR(1, q[0], q[1], 0.5, 1.2, cs, sn, t, t + 1.6, 200, 40, 36, false, 0.8);
      COLO.push(q[0], q[1], 0.5, 1.2, cs, sn, t + 1.6);
    }
    /* a concrete apron from the door to the road */
    for (let b = B1 + 1; b < B1 + 6; b += 2) {
      const q = Wd(0, b),
        t = terrainH(q[0], q[1]);
      pboxR(1, q[0], q[1], DW + 0.6, 1, cs, sn, t + 0.015, t + 0.045, 112, 112, 116, false, 1);
    }
    /* the tall green sign you can see from far away */
    const pq = Wd(HA + 3.5, B1 - 2),
      px = pq[0],
      pz = pq[1],
      y = terrainH(px, pz);
    const kid = kpoleBegin();
    pbox(1, px, y - 0.4, pz, 0.3, y + 13, 0.3, 200, 200, 206, false, 0.8);
    pbox(1, px, y + 10, pz, 2.4, y + 14, 0.45, 60, 235, 130, false, 1);
    kpoleEnd(kid, px, pz, y, 0.5, y + 13);
    s.gy = gy;
  }
  /* drive-through repair shops: two long walls and a roof over a bay you drive straight through, a blue and white striped front, a big glowing white cross on a blue sign, a dark floor */
  for (const p of REPAIRS) {
    const cs = p.cs,
      sn = p.sn,
      nx = -sn,
      nz = cs,
      hl = p.L / 2,
      hw = p.W / 2,
      Wd = (a, b) => [p.x + cs * a + nx * b, p.z + sn * a + nz * b];
    let gy = 1e9;
    for (const a of [-hl, 0, hl])
      for (const b of [-hw, hw]) {
        const q = Wd(a, b);
        gy = Math.min(gy, terrainH(q[0], q[1]));
      }
    for (const sd of [-1, 1]) {
      const q = Wd(0, sd * (hw + 0.25));
      pboxR(1, q[0], q[1], hl, 0.25, cs, sn, gy - 1.5, gy + 4.6, 226, 230, 236, false, 0.7);
      COLO.push(
        q[0],
        q[1],
        hl - 0.45,
        0.3,
        cs,
        sn,
        gy + 4.6
      ); /* the solid part stops 45 cm short of each opening, so lining up a little late scrapes past the corner instead of hitting it */
      for (let k = -2; k <= 2; k++) {
        const s2 = Wd(k * hl * 0.4, sd * (hw + 0.52));
        pboxR(1, s2[0], s2[1], hl * 0.16, 0.03, cs, sn, gy + 1.2, gy + 2.0, 30, 90, 220, false, 1);
      }
    } /* blue bands on the walls */
    pboxR(1, p.x, p.z, hl + 0.4, hw + 0.6, cs, sn, gy + 4.6, gy + 5.1, 40, 90, 210, false, 1); /* the roof, blue */
    for (const e of [-1, 1]) {
      const q = Wd(e * (hl + 0.3), 0);
      pboxR(1, q[0], q[1], 0.15, hw + 0.6, cs, sn, gy + 4.0, gy + 4.6, 250, 250, 252, false, 1); /* a white lintel over each opening */
      for (let k = -3; k <= 3; k++) {
        const s3 = Wd(e * (hl - 1.5), (k * hw) / 3.5);
        pboxR(1, s3[0], s3[1], 0.08, 0.32, cs, sn, gy + 4.1, gy + 4.18, 255, 244, 214, 2, 1);
      }
    } /* lights inside */
    for (let a = -hl + 1; a < hl; a += 2.4) {
      const q = Wd(a, 0);
      pboxR(1, q[0], q[1], 1.25, hw - 0.4, cs, sn, terrainH(q[0], q[1]) + 0.02, terrainH(q[0], q[1]) + 0.05, 46, 50, 58, false, 1);
    } /* the floor */
    /* (batch 111) the slip road: paved from the edge of the road, round to each opening, with white edge lines (it was two gravel patches) */
    {
      repairPath(p);
      const r = ROADS.find(q => q.id == p.road),
        li = laneInfo(r.hw, r.style),
        edge = r.hw - (li.x0 + li.lw * (li.nl - 0.5)),
        P = p.path,
        A = (p.pn - 1) * 2;
      for (let k = 0; k < p.pn - 1; k += 3) {
        const k2 = Math.min(p.pn - 1, k + 3),
          a = -A / 2 + k + k2;
        if (Math.abs(a) < hl || Math.max(p.sep[k], p.sep[k2]) < edge - 2.2) continue; /* (batch 112) 6 m pieces: the long bends are gentle */
        const x0 = P[k * 2],
          z0 = P[k * 2 + 1],
          x1 = P[k2 * 2],
          z1 = P[k2 * 2 + 1],
          l = Math.hypot(x1 - x0, z1 - z0) || 1,
          c2 = (x1 - x0) / l,
          s2 = (z1 - z0) / l,
          mx = (x0 + x1) / 2,
          mz = (z0 + z1) / 2,
          y = (p.py[k] + p.py[k2]) / 2 - 0.03; /* (batch 112) at the road's height (the car drives on it: slipAt), a slab down into the ground */
        pboxR(1, mx, mz, l / 2 + 0.35, 2.9, c2, s2, y - 0.6, y + 0.045, 62, 63, 66, false, 1);
        for (const sd of [-1, 1]) pboxR(1, mx - s2 * sd * 2.7, mz + c2 * sd * 2.7, l / 2 + 0.3, 0.09, c2, s2, y + 0.045, y + 0.06, 225, 225, 215, false, 1);
      }
    }
    /* the sign: a blue board on a post by the road with a white cross that glows */
    {
      const q = Wd(0, -p.side * (hw + 3.5)),
        y = terrainH(q[0], q[1]);
      const kid = kpoleBegin();
      pbox(1, q[0], y - 0.4, q[1], 0.2, y + 7.5, 0.2, 200, 200, 206, false, 0.8);
      pboxR(1, q[0], q[1], 2.2, 0.18, cs, sn, y + 6, y + 9.2, 30, 90, 220, false, 1);
      const f = [nx * -p.side * 0.2, nz * -p.side * 0.2];
      pboxR(1, q[0] + f[0], q[1] + f[1], 1.3, 0.1, cs, sn, y + 7.35, y + 7.85, 250, 252, 255, 2, 1);
      pboxR(1, q[0] + f[0], q[1] + f[1], 0.25, 0.1, cs, sn, y + 6.4, y + 8.8, 250, 252, 255, 2, 1);
      kpoleEnd(kid, q[0], q[1], y, 0.35, y + 7.5);
      NEONS.push(q[0], y + 7.6, q[1], 0.7, 0.85, 1, 4);
    }
    p.gy = gy;
  }
  /* roadside stops: u along the road, v away from it (v 0 is the middle of the lot, the road is at v = -(hw+9)) */
  const RSC = [
    [205, 60, 50],
    [230, 190, 70],
    [60, 120, 200],
    [40, 150, 90],
    [200, 200, 205],
    [180, 90, 40],
    [120, 60, 140]
  ];
  for (const p of RSTOPS) {
    const cs = p.cs,
      sn = p.sn,
      ax = -sn * p.side,
      az = cs * p.side,
      W = (u, v) => [p.x + cs * u + ax * v, p.z + sn * u + az * v],
      rg = mulberry(p.seed | 0),
      col = RSC[p.seed % RSC.length],
      cA = Math.atan2(sn, cs);
    const Bx = (u, v, hu, hv, y0, h, c, win) => {
      const q = W(u, v),
        y = y0 == null ? terrainH(q[0], q[1]) : y0;
      pboxR(1, q[0], q[1], hu, hv, cs, sn, y - 1.2, y + h, c[0], c[1], c[2], win, 0.62);
      COLO.push(q[0], q[1], hu, hv, cs, sn, y + h);
      return y;
    };
    const deco = (u, v, hu, hv, y, h, c, fl) => {
      const q = W(u, v);
      pboxR(1, q[0], q[1], hu, hv, cs, sn, y, y + h, c[0], c[1], c[2], fl || false, 1);
    };
    /* the lot: gravel, a strip of asphalt to the road */
    for (let u = -p.hl; u <= p.hl; u += 8)
      for (let v = -p.hw; v <= p.hw; v += 8) {
        const q = W(u, v),
          y = terrainH(q[0], q[1]);
        pboxR(1, q[0], q[1], 4.2, 4.2, cs, sn, y + 0.01, y + 0.035, 96, 92, 84, false, 1);
      }
    for (let v = -p.hw - 8; v < -p.hw; v += 3) {
      const q = W(-6, v),
        y = terrainH(q[0], q[1]);
      pboxR(1, q[0], q[1], 5, 1.6, cs, sn, y + 0.012, y + 0.04, 70, 70, 74, false, 1);
    }
    /* a sign on a tall pole by the road: a coloured board that glows */
    const sign = (u, c, label) => {
      const q = W(u, -p.hw - 4),
        y = terrainH(q[0], q[1]);
      pbox(1, q[0], y - 0.4, q[1], 0.18, y + 9, 0.18, 190, 190, 196, false, 0.8);
      COLC.push(q[0], q[1], 0.3, y - 0.5, y + 9);
      const t = W(u, -p.hw - 4.1);
      pboxR(1, t[0], t[1], 2.6, 0.2, cs, sn, y + 7, y + 10, c[0], c[1], c[2], false, 1);
      pboxR(1, t[0], t[1], 2.2, 0.24, cs, sn, y + 8.2, y + 8.8, 255, 250, 230, 2, 1);
      NEONS.push(t[0], y + 8.5, t[1], c[0] / 255, c[1] / 255, c[2] / 255, 4.5);
    };
    if (p.kind == 0) {
      /* gas station: a canopy on four pillars over two pump islands, the shop behind */
      const gy = terrainH(p.x, p.z);
      for (const u of [-7, 7])
        for (const v of [-6, 2]) {
          const q = W(u, v);
          pbox(1, q[0], gy - 0.4, q[1], 0.25, gy + 5, 0.25, 230, 230, 235, false, 0.8);
          COLC.push(q[0], q[1], 0.35, gy - 0.5, gy + 5);
        }
      deco(0, -2, 9.5, 6.5, gy + 5, 0.7, col, false);
      deco(0, -2, 9.6, 6.6, gy + 5.7, 0.15, [245, 245, 245]);
      for (const u of [-7, 7]) deco(0, -2, 0.1, 6.4, gy + 4.9, 0.1, [255, 250, 230], 2);
      for (const u of [-4, 4]) {
        const q = W(u, -2);
        pboxR(1, q[0], q[1], 2.2, 0.5, cs, sn, gy, gy + 0.25, 120, 120, 125, false, 1);
        for (const w of [-1.2, 1.2]) {
          const e = W(u + w, -2);
          pboxR(1, e[0], e[1], 0.3, 0.35, cs, sn, gy + 0.25, gy + 1.8, col[0], col[1], col[2], false, 1);
        }
        COLO.push(q[0], q[1], 2.2, 0.6, cs, sn, gy + 1.8);
      }
      Bx(0, 10, 9, 4, null, 4.2, [226, 222, 214], true);
      deco(0, 10 - 4.05, 9, 0.05, terrainH(...W(0, 6)) + 3.2, 0.8, col);
      sign(p.hl - 4, col);
    } else if (p.kind == 1) {
      /* diner: a long low building with a stripe and a big sign, a few parked boxes */
      const y = Bx(-3, 4, 11, 5, null, 4.4, [236, 232, 224], true);
      deco(-3, 4 - 5.05, 11, 0.05, y + 2.9, 0.6, col);
      deco(-3, 4, 11.4, 5.4, y + 4.4, 0.35, [60, 60, 66]);
      sign(p.hl - 5, col);
      for (let k = 0; k < 4; k++) {
        const c = RSC[(p.seed + k * 3) % RSC.length],
          q = W(-12 + k * 6, -7),
          yy = terrainH(q[0], q[1]);
        pboxR(1, q[0], q[1], 1, 2.2, cs, sn, yy + 0.25, yy + 1.35, c[0], c[1], c[2], false, 0.8);
        COLO.push(q[0], q[1], 1, 2.2, cs, sn, yy + 1.3);
      }
    } else if (p.kind == 2) {
      /* motel: two wings round a car park, a row of doors, a tall sign */
      const y = Bx(-4, 9, 15, 4, null, 3.6, [222, 210, 186], true);
      Bx(13, 0, 4, 8, null, 3.6, [222, 210, 186], true);
      deco(-4, 9, 15.4, 4.4, y + 3.6, 0.3, col);
      for (let k = 0; k < 8; k++) {
        const q = W(-17 + k * 3.7, 4.9),
          yy = terrainH(q[0], q[1]);
        pboxR(1, q[0], q[1], 0.5, 0.05, cs, sn, yy, yy + 2.1, col[0] * 0.6, col[1] * 0.6, col[2] * 0.6, false, 1);
      }
      sign(-p.hl + 3, col);
    } else {
      /* a few houses with pitched roofs */
      for (let k = 0; k < 3; k++) {
        const u = -15 + k * 15 + (rg() - 0.5) * 4,
          v = (rg() - 0.5) * 8,
          c = RSC[(p.seed + k) % RSC.length],
          hc = [200 + rg() * 40, 190 + rg() * 40, 170 + rg() * 40],
          y = Bx(u, v, 4.5, 3.5, null, 3, hc, true);
        const q = W(u, v);
        proofR(1, q[0], q[1], 4.8, 3.8, cs, sn, y + 3, 1.8, c[0] * 0.7, c[1] * 0.5, c[2] * 0.5, true);
      }
    }
    /* a billboard behind the lot */
    {
      const q = W(rg() * 20 - 10, p.hw + 6),
        y = terrainH(q[0], q[1]),
        c = RSC[(p.seed + 5) % RSC.length];
      for (const u of [-3, 3]) {
        const e = W(rg() * 0 + (q === null ? 0 : 0) + u + W(0, 0)[0] * 0, p.hw + 6);
        void e;
      }
      for (const du of [-3, 3]) {
        const e = [q[0] + cs * du, q[1] + sn * du];
        pbox(1, e[0], y - 0.4, e[1], 0.15, y + 5, 0.15, 120, 110, 100, false, 0.8);
      }
      pboxR(1, q[0], q[1], 4.5, 0.15, cs, sn, y + 5, y + 8, c[0], c[1], c[2], false, 1);
      pboxR(1, q[0], q[1], 4.2, 0.18, cs, sn, y + 5.4, y + 6.4, 250, 248, 240, false, 1);
    }
  }
  /* Golden Gate Park: dense trees round a lake, kept clear of the drive */
  {
    const pr = mulberry(909),
      lk = LAKES[0];
    let np = 0;
    for (let x = PARK.x0 + 4; x < PARK.x1 - 4; x += 8)
      for (let z = PARK.z0 + 4; z < PARK.z1 - 4; z += 8) {
        const px = x + (pr() - 0.5) * 7,
          pz = z + (pr() - 0.5) * 7;
        if (Math.hypot(px - lk[0], pz - lk[1]) < lk[2] + 5) continue;
        const gi = Math.round((px + W.half) / W.T),
          gj = Math.round((pz + W.half) / W.T);
        if (W.D8[gj * W.N + gi] < 5 || pr() < 0.25 || nearRoadXZ(px, pz, 8)) continue;
        ptree(px, pz, pr, terrainH(px, pz), true);
        COLC.push(px, pz, 0.55, terrainH(px, pz) - 0.5, terrainH(px, pz) + 12);
        np++;
      }
  }
  /* suburb: low houses on a loose grid around the city, clear of every road and of the districts */
  const sub = mulberry(77);
  let ns = 0;
  for (const [
    SB,
    mx,
    mz
  ] of [] /* (every district now thins out along its own roads: organicTown, kinds 'cityedge' and 'outskirts') */ /* (the natural towns thin out along their own roads, organicTown) */)
    for (let x = SB.x0 - mx; x < SB.x1 + mx; x += 34)
      for (let z = SB.z0 - mz; z < SB.z1 + mz; z += 34) {
        if (inUrban(x, z, 50)) continue;
        const px = x + (sub() - 0.5) * 20,
          pz = z + (sub() - 0.5) * 20,
          gi = Math.round((px + W.half) / W.T),
          gj = Math.round((pz + W.half) / W.T);
        if (gi < 2 || gj < 2 || gi >= W.N - 2 || gj >= W.N - 2) continue;
        const dr = W.D8[gj * W.N + gi];
        if (dr < 9 || sub() < 0.45 || nearRoadXZ(px, pz, 12)) continue;
        const h0 = terrainH(px, pz);
        if (h0 < 5 || terrainSlope(px, pz) > 0.12) continue;
        const dcity = Math.max(SB.x0 - px, px - SB.x1, SB.z0 - pz, pz - SB.z1, 0);
        if (sub() > 0.9 - dcity * (0.58 / mx)) continue;
        const hx = 4.5 + sub() * 3,
          hz = 4 + sub() * 3,
          h = 3.4 + sub() * 2.4,
          wall = PASTEL[(sub() * PASTEL.length) | 0];
        pbox(1, px, h0 - 0.4, pz, hx, h0 + h, hz, wall[0], wall[1], wall[2], true, 0.7);
        proof(1, px, h0 + h, pz, hx, hz, 2.2 + sub(), 120 + sub() * 40, 70, 58, hx > hz);
        COLR.push(px - hx, pz - hz, px + hx, pz + hz, h0 + h);
        ns++;
      }
  /* trees: forests and a few roadside trees */
  const tr = mulberry(4242);
  let nt = 0;
  for (let x = -2400; x < 3500; x += 21)
    for (let z = -4700; z < 2900; z += 21) {
      /* Same density, a slightly wider grid step */
      const px = x + (tr() - 0.5) * 16,
        pz = z + (tr() - 0.5) * 16,
        gi = Math.round((px + W.half) / W.T),
        gj = Math.round((pz + W.half) / W.T);
      if (gi < 2 || gj < 2 || gi >= W.N - 2 || gj >= W.N - 2) continue;
      const h = W.hm[gj * W.N + gi],
        dr = W.D8[gj * W.N + gi],
        sl = terrainSlope(px, pz);
      let p = 0;
      if (forestAt(px, pz, h, sl, dr)) p = 0.66;
      else if (dr > 13 && dr < 190 && h > 6 && sl < 0.4 && !inUrban(px, pz, 60))
        p = (0.2 + 0.35 * sstep(1, 2, fbm(px * 0.003, pz * 0.003, 55, 2) * 2)) * (1 - 0.6 * sstep(70, 190, dr)); /* the country between the towns is not bare grass: woods and lone trees out to ~190 m from the road */
      if (h < 5 || tr() > p || nearRoadXZ(px, pz, 9)) continue;
      ptree(px, pz, tr, h);
      COLC.push(px, pz, 0.55, terrainH(px, pz) - 0.5, terrainH(px, pz) + 12);
      nt++;
    }
  /* the new land beyond the old woods' box (the north-west peninsula, the west coast, the south-west headland, the southern point, the islands): the same rule, its own seed, so the old woods stay where they were */
  {
    const t2 = mulberry(5656);
    for (let x = -4400; x < 3500; x += 21)
      for (let z = -4800; z < 4700; z += 21) {
        if (x >= -2400 && z < 2900 && z >= -4700) continue;
        const px = x + (t2() - 0.5) * 16,
          pz = z + (t2() - 0.5) * 16;
        if (coastD(px, pz) < 20) {
          t2();
          continue;
        }
        const gi = Math.round((px + W.half) / W.T),
          gj = Math.round((pz + W.half) / W.T);
        if (gi < 2 || gj < 2 || gi >= W.N - 2 || gj >= W.N - 2) continue;
        const h = W.hm[gj * W.N + gi],
          dr = W.D8[gj * W.N + gi],
          sl = terrainSlope(px, pz);
        let p = 0;
        if (forestAt(px, pz, h, sl, dr)) p = 0.66;
        else if (dr > 13 && dr < 190 && h > 6 && sl < 0.4 && !inUrban(px, pz, 60))
          p = (0.2 + 0.35 * sstep(1, 2, fbm(px * 0.003, pz * 0.003, 55, 2) * 2)) * (1 - 0.6 * sstep(70, 190, dr));
        if (h < 5 || t2() > p || nearRoadXZ(px, pz, 9)) continue;
        ptree(px, pz, t2, h);
        COLC.push(px, pz, 0.55, terrainH(px, pz) - 0.5, terrainH(px, pz) + 12);
        nt++;
      }
  }
  return {buildings: nb, houses: ns, trees: nt, scenery: buildScenery()};
}
