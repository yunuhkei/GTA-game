'use strict';
/* ===== AI racers: RACES, DEATH RACES and rare STREET RACERS =====
   A racer is a traffic car taken off the lanes (state 3, kind 2, like a chasing cop) that follows a race route: it looks ahead along the route, takes bends at the speed its grip allows (a skill
   number per racer: grip 8.6-10 m/s2, top 64-76 m/s), slows for and overtakes traffic in its way (it moves over 3.5 m to the side that is free), gets a small catch-up push when far behind you,
   backs out when stuck, and is wrecked by a big hit (it is then out of the race).
   RACE: 4 racers on a grid; the order is by how far along the route each is; prizes for 1st / 2nd / 3rd. No police. You must pass the same checkpoint gates as in a time trial.
   DEATH RACE: the same with 5 racers that also try to ram you when you are close; every racer you wreck is 500 points, finishing 1st / 2nd / 3rd 1,500 / 1,000 / 500; medals by points.
   STREET RACERS: now and then (at most one, a chance every 100 s on the open road) a fast car joins the traffic ahead of you, a yellow light flashing over it; drive up behind or beside it and it
   challenges you to a race to the next town; first there wins. */
const RACE = {sr: null, srT: 60, pending: null};
const RACER_TYPES = [10, 12, 16, 18, 19],
  RACER_COLS = [0, 3, 6, 9, 12, 15, 1, 4, 7, 10];
/* a racer at distance S along the route, lat metres to the right of it */
function racerSpawn(Rt, S, lat, k, skill, aggr) {
  let j = 0;
  while (j < Rt.n - 2 && Rt.S[j + 1] < S) j++;
  const p = Rt.pts,
    dx = p[j * 3 + 3] - p[j * 3],
    dz = p[j * 3 + 5] - p[j * 3 + 2],
    l = Math.hypot(dx, dz) || 1,
    ux = dx / l,
    uz = dz / l,
    back = Math.min(0, S),
    x = p[j * 3] + ux * back,
    z = p[j * 3 + 2] + uz * back; /* S < 0: behind the start line */
  {
    const ok = L => roadAt(x - uz * L, z + ux * L, p[j * 3 + 1] + 1) && Math.abs(RQ.lat) < RQ.hw - 1.3;
    if (!ok(lat)) {
      let f = null;
      for (const L of [lat * 0.7, lat * 0.45, -lat * 0.45, 0, -lat * 0.7])
        if (ok(L)) {
          f = L;
          break;
        }
      lat = f == null ? 0 : f;
    }
  }
  const sn = navSnap(x, z, 40);
  if (!sn) return null;
  const la = navLane(sn, x, z, ux, uz);
  if (!la) return null;
  const c = trPlace(
    la.e,
    la.u,
    skill.type != null ? skill.type : RACER_TYPES[k % RACER_TYPES.length],
    skill.type != null ? skill.col : RACER_COLS[k % RACER_COLS.length],
    0,
    7000 + k
  );
  if (!c) return null;
  c.x = c.px = x - uz * lat;
  c.z = c.pz = z + ux * lat;
  c.y = c.py = groundAt(c.x, c.z, p[j * 3 + 1] + 1);
  c.yaw = c.pyaw = Math.atan2(ux, -uz);
  c.v = 0;
  c.vx = c.vz = c.om = 0;
  c.state = 3;
  c.kind = 2;
  c.cm = 0;
  c.siren = 0;
  c.L = null;
  c.stk = 0;
  c.rev = 0;
  c.hn = 0;
  c.race = {
    Rt,
    fi: j,
    s: S,
    go: false,
    done: -1,
    skill,
    aggr: aggr || 0,
    off: lat,
    offT: lat,
    launch: 4,
    ramCd: aggr == 2 ? 1.2 : 3.5,
    name: ['Viper', 'Blaze', 'Ghost', 'Nova', 'Rook', 'Jinx', 'Vandal', 'Comet'][k % 8]
  };
  return c;
}
const _ra = (Rt, bi, s) => {
  let k = bi;
  while (k < Rt.n - 1 && Rt.S[k] < s) k++;
  return k;
};
/* a racer's tyres are YOUR tyres: the same sideways grip as your car (a base grip and the aero grip that grows with speed), not a flat 1.5 g (half of yours at speed, so they crawled round every bend) */
const racerA = (sk, v) => (sk.a0 != null ? sk.a0 + sk.a1 * v * v : sk.grip);
const racerVc = (sk, kc) => (sk.a0 != null ? (kc > sk.a1 + 1e-5 ? Math.sqrt(sk.a0 / (kc - sk.a1)) : 1e9) : Math.sqrt(sk.grip / kc));
/* a short cut: is the straight line from the car to (x,z) drivable? On the asphalt, or across open ground (no wall, tree, pole or rail, no big bump) for at most a third of it, and never more than 16 m from the route */
/* DRIFTING: a racer or a chasing cop that takes a bend near the limit of its tyres hangs its tail out, like you do: the body turns into the bend by up to ~23 degrees
   while the car travels round its line, and it straightens out on the way out (tyre smoke and black marks behind it). c.yaw is the body; the driving (racerStep, copFree) is done along
   the line it travels (c.yaw - c.dA), so the slide costs nothing: it is the look of a car on the limit. Some racers slide more than others. */
function aiDrive(c, dt) {
  const d0 = c.dA || 0;
  if (d0) c.yaw -= d0;
  const x0 = c.x,
    z0 = c.z;
  if (c.kind == 2) racerStep(c, dt);
  else copFree(c, dt);
  if (d0) c.pyaw += d0;
  if (Math.hypot(c.x - x0, c.z - z0) > 15) {
    c.dA = 0;
    return;
  } /* put back on the route: a fresh start */
  if (!c.alive || c.state !== 3 || c.spinT > 0 || c.air || c.rev > 0) {
    if (d0) c.yaw += d0;
    c.dA = 0;
    return;
  }
  const v = c.v,
    A = c.kind == 2 && c.race && c.race.skill ? racerA(c.race.skill, v) : copA(v),
    r = (v * Math.abs(c.om || 0)) / Math.max(1, A),
    sty = c.kind == 2 ? 0.75 + 0.55 * (((c.seed | 0) % 5) / 4) : 0.85;
  /* (batch 123) racers slide like you do: from 40 % of the grip, up to ~30 degrees (cops as before, up to ~15) */
  const tA =
    c.kind == 2
      ? v > 12 && r > 0.4
        ? Math.sign(c.om) * Math.min(0.52, (r - 0.4) * 1.6 * sty)
        : 0
      : v > 15 && r > 0.55
        ? Math.sign(c.om) * Math.min(0.26, (r - 0.55) * 0.9 * sty)
        : 0;
  let d = d0 + (tA - d0) * (1 - Math.exp(-dt * (Math.abs(tA) > Math.abs(d0) ? 2.2 : 1.8)));
  if (Math.abs(d) < 0.003) d = 0;
  c.dA = d;
  c.yaw += d;
}
/* how much road a racer has to straighten a bend with, along a route (the road's width less a car's width either side), worked out once per route point */
function racerRoom(Rt, k) {
  if (!Rt.room) {
    Rt.room = new Float32Array(Rt.n).fill(-1);
  }
  let w = Rt.room[k];
  if (w < 0) {
    const p = Rt.pts;
    w = roadAt(p[k * 3], p[k * 3 + 2], p[k * 3 + 1] + 1.5) ? Math.max(0, Math.min(12, 2 * RQ.hw - 4.5)) : 2;
    Rt.room[k] = w;
  }
  return w;
}
/* the bend it really drives: the route's own radius plus what the width of the road lets it open the line out by (the line cuts across the inside at the apex) */
const racerKc = (Rt, k, kc) => kc / (1 + kc * racerRoom(Rt, k) * 1.5);
function racerCutOK(c, Rt, bi, j, x, z, y1) {
  const dx = x - c.x,
    dz = z - c.z,
    d = Math.hypot(dx, dz),
    n = Math.max(2, Math.ceil(d / 4)),
    p = Rt.pts;
  let off = 0;
  for (let k = 1; k < n; k++) {
    const t = k / n,
      sx = c.x + dx * t,
      sz = c.z + dz * t,
      sy = c.y + (y1 - c.y) * t;
    if (PLAZAS.length && plazaAt(sx, sz, -1.5, sy, 2.2)) {
      /* a square at a town crossing: all of it is asphalt (batch 101) */
    } else if (roadAt(sx, sz, sy + 1.5) && Math.abs(RQ.lat) < RQ.hw - 0.9) {
      if (Math.abs(RQ.y - sy) > 2.2) return false;
    } else {
      if (++off > n * 0.34) return false;
      const g = terrainH(sx, sz);
      if (Math.abs(g - sy) > 1.6 || trStatic(sx, sz, 1.3, sy)) return false;
    }
    if (railHit(sx, sz, sy, 1.3) >= 0) return false;
    let md = 1e9;
    for (let q = bi; q <= j; q++) {
      const e = (p[q * 3] - sx) ** 2 + (p[q * 3 + 2] - sz) ** 2;
      if (e < md) md = e;
    }
    if (md > 256) return false;
  }
  return true;
}
function racerStep(c, dt) {
  c.px = c.x;
  c.pz = c.z;
  c.py = c.y;
  c.pyaw = c.yaw;
  c.age += dt;
  const R = c.race;
  if (!R) {
    c.state = 1;
    return;
  }
  const Rt = R.Rt,
    p = Rt.pts;
  /* where it is along the route */
  let bi = R.fi,
    bd = 1e18;
  for (let k = Math.max(0, bi - 4); k < Math.min(Rt.n, bi + 40); k++) {
    const d = (p[k * 3] - c.x) ** 2 + (p[k * 3 + 2] - c.z) ** 2;
    if (d < bd) {
      bd = d;
      bi = k;
    }
  }
  R.fi = bi;
  R.s = Rt.S[bi];
  if (R.done < 0 && R.s >= Rt.len - 10 && R.go) R.done = EV.t;
  /* knocked off its route and driving away (fast, so the stuck check never fires): more than 30 m from the route for 1.5 s, it is put back on it */
  if (R.go && R.done < 0) {
    R.lostT = bd > 900 ? (R.lostT || 0) + dt : 0;
    if (R.lostT > 1.5) {
      R.lostT = 0;
      if (racerRespot(c)) return;
    }
  }
  /* (batch 107) NO PROGRESS for 3 s: under 12 m along its route (about 9 mph), however fast it is going. A racer spun out against a guard rail ground along it at ~10 mph (too fast for the stuck check
     below) or circled its own aim point; it is put back on the route. Not while it is spinning, ambushing or fighting you. */
  if (R.go && R.done < 0 && c.state == 3) {
    if (R.pgS == null || R.s > R.pgS + 12 || R.s < R.pgS - 40) {
      R.pgS = R.s;
      R.pgT = 0;
    } else R.pgT += dt;
    if (R.pgT > 3 && !(c.spinT > 0) && !(R.amb > 0) && !(R.fT > 0)) {
      R.pgT = 0;
      if (racerRespot(c)) return;
    }
  }
  /* stuck for 5 s (a jam, a pile-up, a wall): it is put back on the route a little further on, on a clear spot */
  if (R.go && R.done < 0) {
    R.still = c.v < 2.5 ? (R.still || 0) + dt : 0;
    if (R.still > 2.4 && racerRespot(c)) return;
    if (R.still > 7) {
      R.still = 0;
      if (EV.run && EV.run.ev.type == 'rage') {
        c.race = null;
        trKill(c, 0);
        return;
      }
    } /* no clear spot to put it back on for 7 s: in a takedown it is removed, so the next wave can come */
  }
  if (!R.go || R.done >= 0) {
    const k = Math.exp(-dt * (R.done >= 0 ? 0.8 : 20));
    c.v *= k;
  } else {
    const v = c.v,
      sk = R.skill,
      ahead = _ra(Rt, bi, R.s + Math.max(8, v * 0.7));
    /* the tightest bend in the next stretch: the curvature of the circle through three points of it (Menger), at two distances, and the speed its grip allows there */
    let cornerV = 1e9;
    /* corners: the speed the tightest bend in the next ~3 s allows, looked at every 9 m (the two coarse samples above smoothed a 90-degree turn away), with the braking it takes to get there */
    {
      const bk = (sk.brk || 9) * 1.0,
        maxD = Math.max(90, v * 3.2),
        hd = q => {
          const a = _ra(Rt, bi, q),
            b = _ra(Rt, bi, q + 10);
          return Math.atan2(p[b * 3] - p[a * 3], -(p[b * 3 + 2] - p[a * 3 + 2]));
        };
      let h0 = hd(R.s - 8);
      for (let d = -2; d < maxD; d += 6) {
        const h1 = hd(R.s + d),
          kc0 = Math.abs(angd(h1, h0)) / 6;
        h0 = h1;
        const kc = kc0 > 1e-3 ? racerKc(Rt, _ra(Rt, bi, R.s + d), kc0) : 0;
        /* from where it is now, every 6 m: the scan began 12 m ahead, so a car already in a tight turn stopped seeing it and accelerated out wide */ if (
          kc > 1e-3
        ) {
          const vc = racerVc(sk, kc);
          cornerV = Math.min(cornerV, Math.sqrt(vc * vc + 2 * bk * Math.max(0, d)));
        }
      }
    }
    /* CRESTS: over a crest the car leaves the road (it cannot steer in the air); where a bend follows the crest it eases off to the speed that keeps it on the ground there */
    {
      const bk = (sk.brk || 9) * 1.0,
        yA = q => p[_ra(Rt, bi, q) * 3 + 1],
        hd = q => {
          const a = _ra(Rt, bi, q),
            b = _ra(Rt, bi, q + 10);
          return Math.atan2(p[b * 3] - p[a * 3], -(p[b * 3 + 2] - p[a * 3 + 2]));
        };
      for (let d = 4; d < Math.max(80, v * 2.5); d += 8) {
        const q = R.s + d,
          kv = (yA(q - 10) - 2 * yA(q) + yA(q + 10)) / 100;
        if (kv < -0.002) {
          const vcr = Math.sqrt(GRAV / -kv) * 1.05;
          if (vcr < v + 15 && Math.abs(angd(hd(q + Math.max(20, v * 0.9)), hd(q))) > 0.14)
            cornerV = Math.min(cornerV, Math.sqrt(vcr * vcr + 2 * bk * Math.max(0, d - 6)));
        }
      }
    }
    /* THE RACING LINE: into a bend it runs out wide, clips the inside at the apex and lets the car run out wide again, like you do (the road's full width, less a car's
       width): the bend it drives is much wider than the route's own centre line, so it carries more speed (the corner speeds above count on it) */
    R.lnT = (R.lnT || 0) - dt;
    if (R.lnT <= 0) {
      R.lnT = 0.1;
      const hd2 = q => {
        const a = _ra(Rt, bi, q),
          b = _ra(Rt, bi, q + 8);
        return Math.atan2(p[b * 3] - p[a * 3], -(p[b * 3 + 2] - p[a * 3 + 2]));
      };
      const n1 = Math.max(22, v * 0.9),
        hn = hd2(R.s + n1),
        tn = angd(hn, hd2(R.s)),
        tf = angd(hd2(R.s + n1 + Math.max(30, v * 1.4)), hn);
      /* the road's real edges where it is heading (the route is not always on the road's centre line; on a divided road it keeps to its own side of the median), as offsets from the route */
      R.oMin = -4.5;
      R.oMax = 4.5;
      {
        const a2 = Math.min(Rt.n - 1, ahead + 1),
          rx = p[a2 * 3] - p[ahead * 3],
          rz = p[a2 * 3 + 2] - p[ahead * 3 + 2];
        if (roadAt(p[ahead * 3], p[ahead * 3 + 2], p[ahead * 3 + 1] + 1.5)) {
          const sg = RQ.tx * rx + RQ.tz * rz >= 0 ? 1 : -1,
            la = RQ.lat,
            e = RQ.hw - 1.9;
          let lo = -e,
            hi = e;
          if (RQ.mm > 0.5) {
            if (la >= 0) lo = Math.min(e, MEDW + 1.6);
            else hi = -Math.min(e, MEDW + 1.6);
          }
          if (hi > lo) {
            const A = sg * (lo - la),
              B = sg * (hi - la);
            R.oMin = Math.min(A, B);
            R.oMax = Math.max(A, B);
          }
        }
        /* in a square at a town crossing (batch 101) it may use all of it: as far as 3 m inside its edge either side of the route */
        const PZ = PLAZAS.length ? plazaAt(p[ahead * 3], p[ahead * 3 + 2], 0, p[ahead * 3 + 1], 2.5) : null;
        if (PZ) {
          const rl = Math.hypot(rx, rz) || 1,
            nx = -rz / rl,
            nz = rx / rl,
            lc = (p[ahead * 3] - PZ.x) * nx + (p[ahead * 3 + 2] - PZ.z) * nz,
            fc = Math.abs((p[ahead * 3] - PZ.x) * (rx / rl) + (p[ahead * 3 + 2] - PZ.z) * (rz / rl)),
            half = Math.sqrt(Math.max(0, (PZ.r - 3) ** 2 - fc * fc));
          R.oMin = Math.min(R.oMin, -half - lc);
          R.oMax = Math.max(R.oMax, half - lc);
        }
      }
      const mid = (R.oMin + R.oMax) / 2,
        W = Math.max(0, (R.oMax - R.oMin) / 2);
      let L = 0;
      if (Math.abs(tn) > 0.16) L = mid + Math.sign(tn) * W * Math.min(1, Math.abs(tn) / 0.6);
      else if (Math.abs(tf) > 0.3) L = mid - Math.sign(tf) * W * 0.6 * Math.min(1, Math.abs(tf) / 0.8);
      R.line = v > 14 ? L : 0;
    }
    /* NITRO, EARNED AND SPENT LIKE YOURS: a tank (R.nos) that fills the way yours does (a slow trickle, the slipstream, holding top speed, near misses, the oncoming lane,
       taking you down) and empties at your rate while it burns (+26 % top speed, as yours). It goes for it: with the tank low it tucks into the slipstream of the car ahead. It burns it
       when it is losing (you ahead of it: by 60 m on Easy, 25 m on Normal, 10 m on Hard), to pass a racer just ahead, to hold you off when you close in (Normal, Hard), in the last
       900 m, and off the line if it has enough; only on a straight (never into a bend), and it stops before a bend to save the rest. A racer without nitro (a story lineup) has none. */
    {
      const dl = typeof DIFF != 'undefined' ? DIFF.lv : 1;
      if (R.nos == null) {
        R.nos = sk.nitro ? [0.3, 0.4, 0.55][dl] + ((c.seed | 0) % 5) * 0.05 : 0;
        R.fast = 0;
        R.opp = 0;
        R.nmP = {};
      }
      if (sk.nitro) {
        let earn = dt * 0.012;
        if ((c.slip || 0) > 0.15) earn += dt * 0.12 * c.slip;
        const vf = Math.min(53.65, (sk.vtop || sk.vmax) * 0.88);
        if (v > vf && !(R.nzT > 0)) {
          R.fast += dt;
          if (R.fast > 2) earn += dt * 0.05;
        } else R.fast = 0;
        R.nmT = (R.nmT || 0) - dt;
        if (R.nmT <= 0) {
          R.nmT = 0.1;
          const fx = Math.sin(c.yaw),
            fz = -Math.cos(c.yaw);
          for (const o of TR.cars) {
            if (!o.alive || o.kind !== 0 || o.state == 1) continue;
            const dx = o.x - c.x,
              dz = o.z - c.z;
            if (dx * dx + dz * dz > 400) {
              delete R.nmP[o.i];
              continue;
            }
            const f = dx * fx + dz * fz,
              l = dx * -fz + dz * fx,
              pf = R.nmP[o.i];
            R.nmP[o.i] = f;
            if (pf === undefined || pf > 0 === f > 0) continue;
            const gap = Math.abs(l) - (o.hw || 1) - c.hw;
            if (gap > -0.05 && gap < 1.5 && v > 14) earn += 0.07;
          }
        }
        if (roadAt(c.x, c.z, c.y + 1) && ROADS[RQ.ri] && !ROADS[RQ.ri].oneway) {
          const sg = Math.sin(c.yaw) * RQ.tx - Math.cos(c.yaw) * RQ.tz >= 0 ? 1 : -1;
          if (RQ.lat * sg < -0.6 && v > 12) {
            R.opp += dt;
            if (R.opp > 0.5) earn += dt * 0.05;
          } else R.opp = 0;
        }
        if (CC.on && CC.tdn && C.hitBy === R.name) {
          if (!R.tdg) {
            R.tdg = 1;
            earn += 0.35;
          }
        } else R.tdg = 0;
        R.nos = Math.min(1, R.nos + earn);
        const gapP = EV.run && EV.run.ps != null ? EV.run.ps - R.s : 0,
          left = Rt.len - R.s,
          straight = cornerV > v + 12;
        if (R.nzT > 0) {
          R.nos -= dt * 0.3;
          R.burnT = (R.burnT || 0) - dt;
          R.burnFor = (R.burnFor || 0) + dt;
          if (
            R.nos <= 0 ||
            R.burnT <= 0 ||
            cornerV < v ||
            (cornerV < v + 4 && R.burnFor > 1.2) ||
            (R.burnFor > 0.25 && R.vt != null && R.vt < v - 0.5) ||
            R.amb > 0
          ) {
            /* nitro means going faster: it is put out the moment the racer has to ease off (a bend, a car in the way, holding back for you), so flames never show on a car that is slowing */
            R.burnFor = 0;
            R.nos = Math.max(0, R.nos);
            R.nzT = 0;
          }
        } else {
          let racerAhead = false;
          for (const o of TR.cars) {
            if (!o.alive || o === c || o.kind !== 2 || !o.race || o.state !== 3) continue;
            const dx = o.x - c.x,
              dz = o.z - c.z,
              f = dx * Math.sin(c.yaw) - dz * Math.cos(c.yaw);
            if (f > 3 && f < 30 && Math.abs(dx * Math.cos(c.yaw) + dz * Math.sin(c.yaw)) < 6) {
              racerAhead = true;
              break;
            }
          }
          const launch = !R.started;
          R.started = 1;
          const want =
            launch ||
            gapP > [60, 25, 10][dl] ||
            racerAhead ||
            (dl > 0 && gapP < 0 && gapP > -30 && C.speed > v + 2) ||
            (dl > 0 && left < 900);
          if (want && R.nos >= 0.3 && (launch || (straight && v > 22 && !(R.vt != null && R.vt < v + 2) && !(R.amb > 0))) && !(R.launch > 0 && !launch)) {
            R.nzT = 1;
            R.burnT = launch ? 1.4 : 99;
          }
        }
        /* chasing the slipstream when the tank is low */
        R.dsT = (R.dsT || 0) - dt;
        if (R.nos < 0.7 && !(R.nzT > 0) && R.dsT <= 0 && !(R.amb > 0) && !(R.defT > 0.5)) {
          R.dsT = 0.5;
          const fx = Math.sin(c.yaw),
            fz = -Math.cos(c.yaw);
          let tg = null,
            bf = 1e9;
          for (const o of [C].concat((EV.run && EV.run.racers) || [])) {
            if (o === c || (o !== C && (!o.alive || o.state !== 3))) continue;
            const dx = o.x - c.x,
              dz = o.z - c.z,
              f = dx * fx + dz * fz,
              l = dx * -fz + dz * fx;
            if (f > 8 && f < 40 && Math.abs(l) < 6 && f < bf) {
              bf = f;
              tg = {l};
            }
          }
          if (tg) R.offT = Math.max(-4.5, Math.min(4.5, R.off + tg.l * 0.8));
        }
      }
    }
    const vLim =
      (sk.vtop || sk.vmax) *
      (R.nzT > 0 ? RACER_NZ : 1); /* the car's real top speed, +26 % while its nitro burns: exactly what your boost gives you */
    let vt = sk.vmax * (R.nzT > 0 ? RACER_NZ : 1);
    for (const L of [Math.max(40, v * 1.4), Math.max(80, v * 2.6)]) {
      const A = _ra(Rt, bi, R.s + 10),
        B = _ra(Rt, bi, R.s + 10 + L / 2),
        Cc = _ra(Rt, bi, R.s + 10 + L);
      const ax = p[A * 3],
        az = p[A * 3 + 2],
        bx = p[B * 3],
        bz = p[B * 3 + 2],
        cx = p[Cc * 3],
        cz = p[Cc * 3 + 2];
      const ar = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)),
        dd = Math.hypot(bx - ax, bz - az) * Math.hypot(cx - bx, cz - bz) * Math.hypot(cx - ax, cz - az),
        kc = dd > 1e-3 ? (2 * ar) / dd : 0;
      if (kc > 1e-4) {
        const vb = racerVc(sk, racerKc(Rt, B, kc)),
          dist = Math.max(0, Rt.S[A] - R.s);
        vt = Math.min(vt, Math.sqrt(vb * vb + 2 * (sk.brk || 9) * 1.0 * dist));
      }
    }
    /* catch-up: a little faster when far behind you, a little slower when far ahead */
    const gap = EV.run && EV.run.ps != null ? EV.run.ps - R.s : 0;
    {
      const e = (typeof DIFF != 'undefined' ? DIFF.lv : 1) == 0;
      vt *= e
        ? gap > 300
          ? 1.2
          : gap > 150
            ? 1.1
            : gap > 60
              ? 1.04
              : gap < -320
                ? 0.93
                : 1
        : gap > 250
          ? 1.35
          : gap > 120
            ? 1.25
            : gap > 25
              ? 1.15
              : gap < -320 && EV.run && EV.run.ev && EV.run.ev.type == 'death' && (typeof DIFF != 'undefined' ? DIFF.lv : 1) != 2
                ? 0.95
                : 1; /* (batch 124) a racer ahead of you in a race no longer eases off (it was 5 % slower 320 m ahead on Normal); in a death race it still waits for the fight */
    }
    /* Normal and Hard come back at you harder when you are ahead; Easy as before */ if (R.catchT > 0) {
      R.catchT -= dt;
      if (gap > 20) vt *= 1.12;
    }
    {
      const sf = slipRacer(c),
        dl0 = typeof DIFF != 'undefined' ? DIFF.lv : 1,
        rb = gap > 25 ? [1, 1.08, 1.18][dl0] : 1,
        story = !!(EV.run && EV.run.ev && EV.run.ev.lineup);
      let cap = vLim * sf * rb;
      /* KEEPING UP WITH YOU: in a free-roam race on Normal or Hard, with you 20 m+ ahead, it may go as fast as you are going (Hard: 5 % faster), your nitro included - whatever your car, upgrades and nitro, the field stays on you on the straights. Story races do not do this: there your car and its upgrades decide it. */
      /* and alongside you too (from 40 m behind you to 25 m ahead): it races you wheel to wheel at your pace instead of dropping back the moment it reaches you. Story races too now (a little under free roam), so a 200 mph car does not leave a story field standing */
      if (dl0 > 0 && gap > -25) {
        const near = gap <= 20,
          k = story ? (dl0 == 2 ? (near ? 1 : 1.02) : near ? 0.97 : 0.98) : dl0 == 2 ? (near ? 1.02 : 1.05) : near ? 1 : 1;
        cap = Math.max(cap, C.speed * k * (R.nzT > 0 ? RACER_NZ : 1)); /* its nitro lifts this pace too: a burn beside you is +26 % on top, like yours (it used to give nothing here) */
      }
      /* the cap moves smoothly: up quickly, down slowly */
      {
        const cs = R.capS == null ? cap : R.capS;
        R.capS = cap > cs ? cs + (cap - cs) * Math.min(1, dt * 4) : cs + (cap - cs) * Math.min(1, dt * 0.6);
      }
      R.capV = R.capS;
      vt = Math.min(vt * sf, R.capS);
    } /* with you ahead, a racer may push past its car's top speed: 3 % on Normal, 8 % on Hard (it never could, so a quick player left the Hard racers behind) */ /* catch-up brings it up to its car's limit, never past it (a slipstream adds up to 6 %, as yours adds 8 %) */
    vt = Math.min(
      vt,
      cornerV
    ); /* it really comes back at you after you knock it out or leave it behind */ /* it chases harder when it is behind you, and eases off only when it is a long way ahead */
    /* traffic in the way: overtake on the free side */
    const sy = Math.sin(c.yaw),
      cy = -Math.cos(c.yaw),
      look = Math.max(40, v * 1.6),
      lat2 = (o, dx, dz) => {
        const ovx = Math.sin(o.yaw) * o.v,
          ovz = -Math.cos(o.yaw) * o.v,
          lt = dx * -cy + dz * sy,
          lv = ovx * -cy + ovz * sy;
        return [lt, lt + lv * 0.9];
      } /* where it is across our path now and in 0.9 s (a car changing lanes) */,
      inLane = (o, off) => {
        const dx = o.x - c.x,
          dz = o.z - c.z,
          f = dx * sy + dz * cy;
        if (f < 2 || f > look) return -1;
        const L = lat2(o, dx, dz),
          q = off - R.off;
        return Math.min(Math.abs(L[0] - q), Math.abs(L[1] - q), (L[0] - q) * (L[1] - q) < 0 ? 0 : 9) < 2.3 ? f : -1;
      }; /* a car only blocks it when really in its line */ /* L is measured from this car; off is from the route centre, where this car is R.off */
    /* a civilian car in a racer's way that you cannot see (more than 140 m from you) simply turns off the road: racers no longer queue behind traffic out of your sight */
    for (const o of TR.cars) {
      if (!o.alive || o === c || o.kind != 0 || (o.state != 0 && o.state != 1)) continue;
      const dx = o.x - c.x,
        dz = o.z - c.z,
        f = dx * sy + dz * cy;
      if (f < 0 || f > 70) continue;
      /* a wreck too */ if (Math.abs(dx * -cy + dz * sy - 0) > 9) continue;
      if (Math.hypot(o.x - C.x, o.z - C.z) > 140) trKill(o, 0);
    }
    /* GOING ROUND: a stopped or crawling car (a wreck, a car pulling out) close ahead in its path: it picks the side with room and drives round it at a speed it can
       make the swerve at, instead of stopping behind it */
    R.go2 = null;
    {
      let ob = null,
        bf = 1e9,
        bl = 0;
      for (const o of TR.cars) {
        if (!o.alive || o === c || (o.v > Math.max(4, v * 0.35) && o.state !== 1)) continue;
        const dx = o.x - c.x,
          dz = o.z - c.z,
          f = dx * sy + dz * cy;
        if (f < 2 || f > Math.max(30, v * 1.1) || f > bf) continue;
        const l = dx * -cy + dz * sy,
          w = (o.hw || 1) + (c.hw || 1) + 0.5;
        if (Math.abs(l - (R.offT - R.off) * 0.5) > w + 1.2) continue;
        ob = o;
        bf = f;
        bl = l;
      }
      if (ob) {
        const w = (ob.hw || 1) + (c.hw || 1) + 1.5,
          ok = L => {
            const px = c.x + sy * (bf + 3) + -cy * L,
              pz = c.z + cy * (bf + 3) + sy * L;
            return (
              !trStatic(px, pz, (c.hw || 1) + 0.3, c.y + 0.5) &&
              roadAt(px, pz, c.y + 2) &&
              Math.abs(RQ.lat) < RQ.hw - 0.6 &&
              railHit(px, pz, c.y, 1) < 0
            );
          };
        const A = bl + w,
          B = bl - w,
          pa = ok(A),
          pb = ok(B);
        let L = null;
        if (pa && pb) L = Math.abs(A) < Math.abs(B) ? A : B;
        else if (pa) L = A;
        else if (pb) L = B;
        if (L != null) {
          R.go2 = {o: ob, x: c.x + sy * (bf + 4) + -cy * L, z: c.z + cy * (bf + 4) + sy * L};
          vt = Math.min(vt, Math.max(0, (ob.state == 1 ? 0 : ob.v || 0) * Math.cos(angd(ob.yaw, c.yaw))) + 8 + bf * 2);
        } /* the swerve its tyres can make in the room it has */
      }
    }
    const vtFree = vt;
    let block = null,
      bdist = 1e9;
    for (const o of TR.cars) {
      if (!o.alive || o === c || (R.go2 && o === R.go2.o) || (R.rfT > 0 && o === R.rfO)) continue;
      const f = inLane(o, R.off);
      if (f > 0 && f < bdist) {
        bdist = f;
        block = o;
      }
    }
    /* a car ahead that is turning or changing lanes (not going our way): be ready to stop behind it */
    for (const o of TR.cars) {
      if (!o.alive || o === c || o.kind == 2 || (R.go2 && o === R.go2.o)) continue;
      const dx = o.x - c.x,
        dz = o.z - c.z,
        f = dx * sy + dz * cy;
      if (f < 3 || f > look) continue;
      const lt = dx * -cy + dz * sy;
      if (Math.abs(lt) > 7) continue;
      const ad = Math.abs(angd(o.yaw, c.yaw));
      if (ad <= 0.12) continue;
      {
        const q = R.offT - R.off,
          lv = Math.sin(o.yaw) * o.v * -cy + -Math.cos(o.yaw) * o.v * sy,
          tt = Math.min(2, f / Math.max(v, 5)),
          l2 = lt + lv * tt,
          w = (o.hw || 1) + (c.hw || 1) + 0.6;
        if (Math.abs(lt - q) > w && Math.abs(l2 - q) > w && (lt - q) * (l2 - q) > 0) continue;
      }
      if (ad > 0.12) vt = Math.min(vt, Math.max(o.v * Math.cos(angd(o.yaw, c.yaw)), 0) + Math.max(0, f - 12) * 0.5);
    }
    if (block && block.kind === 2 && block.race && !(block.v < vtFree - 1.5)) {
      const gap = v * 0.38 + 7;
      if (bdist < gap) vt = Math.min(vt, block.v + (bdist - gap) * 0.6);
    } /* a racer ahead in its lane: hang back a car length or two */
    if (block && (block.v < v - 1 || block.v < vtFree - 1.5)) {
      /* it also goes past a car (a racer too) that is slower than it wants to go, instead of queueing behind it */ /* overtake on whichever side is clear; if neither is, slow down behind it in good time */
      let moved = false;
      for (const side of [R.off <= 0 ? 3.6 : -3.6, R.off <= 0 ? -3.6 : 3.6]) {
        const off = Math.max(-6, Math.min(6, R.off + side));
        let clear = true;
        for (const o of TR.cars) {
          if (!o.alive || o === c) continue;
          const dx = o.x - c.x,
            dz = o.z - c.z,
            f = dx * sy + dz * cy;
          if (f > -8 && f < bdist + 15) {
            const L = lat2(o, dx, dz),
              q = off - R.off;
            if (Math.min(Math.abs(L[0] - q), Math.abs(L[1] - q)) < 2.5 || (L[0] - q) * (L[1] - q) < 0) {
              clear = false;
              break;
            } /* it squeezes past with 2.5 m */
          }
        }
        if (clear) {
          R.offT = off;
          moved = true;
          break;
        }
      }
      const closing = v - block.v,
        need = moved ? 8 : (closing * closing) / (2 * 12) + 6;
      if (!moved || bdist < need) vt = Math.min(vt, block.v + Math.max(0, bdist - 7) * 0.6);
    } /* pulling out to pass, it keeps its speed; boxed in, it sits closer behind */ /* until it is actually beside it, it keeps a speed it can still stop from */ else if (
      !block
    ) {
      if (R.pref == null) R.pref = Math.max(-3.2, Math.min(3.2, R.off * 0.85));
      if (R.launch > 0) R.launch -= dt;
      else {
        const lt = R.pref * (R.line ? 0.3 : 1) + (R.line || 0);
        R.offT += (lt - R.offT) * (1 - Math.exp(-dt * (R.line ? 1.8 : 0.4)));
      } /* for the first 4 s it holds its grid lane */
      /* defending: a car right behind you in a race gets its nose across your line (a move every 1.2 s, never more than 4 m off the route) */
      if (EV.run && EV.run.ev && EV.run.t >= 0 && !(c.spinT > 0)) {
        R.defT = (R.defT || 0) - dt;
        const dpx = C.x - c.x,
          dpz = C.z - c.z,
          fd = dpx * sy + dpz * cy,
          lt = dpx * -cy + dpz * sy;
        /* racing you for position (every racer event, takedowns too): with you close behind or alongside it floors it, lights its nitro when you draw level, and once its nose is ahead of yours it cuts across in front of you (a move every second, never more than 4.5 m off the route) */
        if (fd > -28 && fd < 9 && Math.abs(lt) < 10 && v > 12) {
          vt = Math.min(cornerV, vLim);
        } /* it no longer lights its nitro the moment you draw level: its nitro runs on its own clock */
        if (R.aggr > 0 && R.defT <= 0 && fd < -1.5 && fd > -20 && Math.abs(lt) < 7 && v > 18) {
          R.defT = 2.5;
          /* a move every 2.5 s with you right behind */ /* clean racers (aggr 0) race you for position but never block */ R.offT =
            Math.max(-4.5, Math.min(4.5, R.off + Math.sign(lt || 1) * Math.min(3, Math.abs(lt) + 0.8)));
        }
      }
    }
    /* a racer right beside it: move apart */
    /* any racer close ahead and not clearly to one side: ease off to keep 5.5 m + 0.22 s (the inLane test above can miss a car merging diagonally where the road narrows) */
    for (const o of TR.cars) {
      if (!o.alive || o === c || o.kind !== 2 || !o.race || o.state !== 3 || (R.go2 && o === R.go2.o)) continue;
      const dx = o.x - c.x,
        dz = o.z - c.z,
        f = dx * sy + dz * cy;
      if (f <= 0 || f > 16) continue;
      if (R.rfT > 0 && o === R.rfO) continue; /* the rival it is fighting: no keeping its distance */
      const lt = dx * -cy + dz * sy;
      if (Math.abs(lt - (R.offT - R.off)) < 2.9 && Math.abs(lt) < 3.2) vt = Math.min(vt, o.v + (f - (5.5 + v * 0.22)) * 0.7);
    }
    R.sepT = (R.sepT || 0) - dt;
    if (R.sepT <= 0 && !(R.rfT > 0)) {
      for (const o of TR.cars) {
        if (!o.alive || o === c || o.kind !== 2 || !o.race || o.state !== 3) continue;
        if (o.race.rfT > 0 && o.race.rfO === c) continue; /* a rival coming at you: you do not just step aside */
        const dx = o.x - c.x,
          dz = o.z - c.z,
          f = dx * sy + dz * cy,
          lt = dx * -cy + dz * sy;
        if (Math.abs(f) < 6 && Math.abs(lt) < 3.6) {
          R.offT = Math.max(-4.5, Math.min(4.5, R.off + (lt > 0 ? -1 : 1) * (3.8 - Math.abs(lt))));
          if (f > 0) vt = Math.min(vt, o.v - 1.5);
          R.sepT = 0.35;
          break;
        }
      }
    } /* the one behind yields */
    if (R.oMax > R.oMin) R.offT = Math.max(R.oMin, Math.min(R.oMax, R.offT)); /* never aim past the road's edge */
    R.off += (R.offT - R.off) * Math.min(1, dt * 2.6);
    let tx = p[ahead * 3],
      tz = p[ahead * 3 + 2];
    {
      const a2 = Math.min(Rt.n - 1, ahead + 1),
        dx = p[a2 * 3] - tx,
        dz = p[a2 * 3 + 2] - tz,
        l = Math.hypot(dx, dz) || 1;
      /* never aim off the asphalt: an offset that would put the car on the verge or into the barrier is pulled back towards the route */
      R.rdT = (R.rdT || 0) - dt;
      if (R.rdT <= 0) {
        R.rdT = 0.15;
        const ax = tx - (dz / l) * R.off,
          az = tz + (dx / l) * R.off;
        if (R.off !== 0 && !(PLAZAS.length && plazaAt(ax, az, -2, c.y, 2.5)) && !(roadAt(ax, az, c.y + 1) && Math.abs(RQ.lat) < RQ.hw - 1.1)) {
          R.offT *= 0.4;
          R.off *= 0.6;
          R.launch = 0;
        }
      }
      tx += (-dz / l) * R.off;
      tz += (dx / l) * R.off;
    }
    /* SHORT CUTS: it looks further along the route (up to ~1.5 s ahead) and, where the straight line there is drivable (across a junction, the inside of a bend, the corner
       of a lot), it aims straight for it instead of following the road round, as you would */
    if (v > 14 && R.go && !(R.amb > 0) && !(c.spinT > 0)) {
      R.cutT = (R.cutT || 0) - dt;
      if (R.cutT <= 0) {
        R.cutT = 0.15;
        R.cut = -1;
        for (const m of [2.2, 1.7, 1.3]) {
          const D = Math.min(95, Math.max(22, v * 0.7 * m)),
            j = _ra(Rt, bi, R.s + D);
          if (j <= ahead + 1) continue;
          const j2 = Math.min(Rt.n - 1, j + 1),
            ex = p[j2 * 3] - p[j * 3],
            ez = p[j2 * 3 + 2] - p[j * 3 + 2],
            el = Math.hypot(ex, ez) || 1,
            ox = p[j * 3] - (ez / el) * R.off * 0.5,
            oz = p[j * 3 + 2] + (ex / el) * R.off * 0.5;
          if (racerCutOK(c, Rt, bi, j, ox, oz, p[j * 3 + 1] || c.y)) {
            R.cut = j;
            R.cx = ox;
            R.cz = oz;
            break;
          }
        }
      }
      if (R.cut > ahead && R.cut > bi) {
        tx = R.cx;
        tz = R.cz;
      }
    } else R.cut = -1;
    /* THE AMBUSH: now and then (one racer at a time; every 20-28 s on Easy, 14-22 s on Normal, 10-16 s on Hard) a racer AHEAD of you pulls into your lane in front of you, eases off to let you
       draw level (it starts 15-60 m ahead and eases off harder the further ahead it is), then slams into you (the fight below); a clean racer (aggr 0) never does. No warning. It gives up after 9 s, or once it has hit you. */
    if (R.aggr && EV.run && EV.run.t > 2 && !TUM.on && !CC.on) {
      const dpx = C.x - c.x,
        dpz = C.z - c.z,
        fy = dpx * sy + dpz * cy,
        ly = dpx * -cy + dpz * sy,
        dl = typeof DIFF != 'undefined' ? DIFF.lv : 1;
      if (R.ambCd == null) R.ambCd = 6 + ((c.seed | 0) % 9);
      R.ambCd -= dt;
      if (
        !(R.amb > 0) &&
        R.ambCd <= 0 &&
        (!RACE.amb || !RACE.amb.alive || !(RACE.amb.race && RACE.amb.race.amb > 0)) &&
        fy < -12 &&
        fy > -35 &&
        Math.abs(ly) < 10 &&
        C.speed > 16 &&
        !(c.spinT > 0)
      ) {
        R.amb = 5;
        R.ambHit = 0;
        RACE.amb = c;
        RACE.ambN = (RACE.ambN || 0) + 1;
        R.ambCd = [30, 22, 16][dl] + TR.rng() * [10, 8, 8][dl];
      } /* no call-out: the ambush comes without warning */ else if (R.ambCd <= 0) R.ambCd = 1.5;
      if (R.amb > 0) {
        R.amb -= dt;
        if (fy < -5) {
          /* still ahead of you: into your lane, easing off a little so you catch it */ vt = Math.min(vt, Math.max(12, C.speed * 0.9));
          R.offT = Math.max(-4.5, Math.min(4.5, R.off + Math.max(-1.6, Math.min(1.6, -ly * 0.5))));
        } else R.ramCd = Math.min(R.ramCd, 0);
        if (C.t - (C.hitByT || -99) < 0.2 && C.hitBy === R.name) R.ambHit = 1;
        if (R.ambHit || fy > 14) R.amb = 0;
      }
    }
    /* a death racer goes for you when you are close */
    if (R.aggr && EV.run && !TUM.on) {
      R.ramCd -= dt;
      const dpx = C.x - c.x,
        dpz = C.z - c.z,
        dp = Math.hypot(dpx, dpz);
      if (EV.run.ev && EV.run.ev.type == 'death' && dpx * sy + dpz * cy < -6 && dp < 110)
        vt = Math.min(
          vt,
          Math.max(C.speed * 1.04, 26)
        ); /* a death racer stays in reach of you instead of running away from you: it is a fight */
      /* THE FIGHT: within 75 m it comes for you: from behind it aims at your rear corner (a PIT), alongside it swings into your door, then it backs off a second and comes again */
      const dth = EV.run.ev && EV.run.ev.type == 'death';
      R.fT = dp < (dth ? 75 : 30) && R.ramCd <= 0 ? (R.fT || 0) + dt : 0;
      if (!dth && R.fT > 3) {
        R.ramCd = 6 + TR.rng() * 4;
        R.fT = 0;
      } /* in a race it goes for you only when you are within 30 m, and gives up after 3 s to get on with the race */
      if (dp < (dth ? 75 : 30) && R.ramCd <= 0 && C.speed > 15 && !(c.spinT > 0) && dpx * sy + dpz * cy > (dth ? -28 : -6)) {
        /* (only a moving target: a racer does not park itself against you when you have stopped) */ const lt = dpx * -cy + dpz * sy,
          side = Math.sign(lt || 1),
          fwd = dpx * sy + dpz * cy,
          cvx = C.vx,
          cvz = C.vz,
          cs = Math.hypot(cvx, cvz) || 1,
          lead = Math.min(0.6, dp / Math.max(8, v));
        let ax = C.x + cvx * lead,
          az = C.z + cvz * lead;
        if (fwd > 2) {
          ax -= (cvx / cs) * 2.2;
          az -= (cvz / cs) * 2.2;
        }
        ax -= (-cvz / cs) * side * 0.4;
        az -= (cvx / cs) * side * 0.4;
        const ra = Math.atan2(tx - c.x, -(tz - c.z)),
          aa = Math.atan2(ax - c.x, -(az - c.z));
        if ((dp < 16 || Math.abs(angd(aa, ra)) < 0.35) && roadAt(ax, az, c.y + 1)) {
          tx = ax;
          tz = az;
          vt = Math.max(vt, Math.min(C.speed + 18, cornerV * 1.05, vLim));
        } else vt = Math.max(vt, Math.min(C.speed + 12, cornerV, vLim));
        if (dp < 4.8) R.ramCd = dth ? 1.1 : 5 + TR.rng() * 4;
      }
    }
    /* RACERS FIGHT EACH OTHER in races and death races (never in a takedown: there they only go for you): now and then a racer with a rival right beside it
       swings into its door for about a second, keeping its speed (every 5-10 s on Hard, 7-12 on Normal, 9-14 on Easy; clean racers never do) */
    if (R.aggr && EV.run && EV.run.ev && (EV.run.ev.type == 'race' || EV.run.ev.type == 'death') && EV.run.t > 3 && !(c.spinT > 0) && !(R.amb > 0)) {
      const dlr = typeof DIFF != 'undefined' ? DIFF.lv : 1;
      if (R.rfCd == null) R.rfCd = 4 + ((c.seed | 0) % 5);
      R.rfCd -= dt;
      if (R.rfT > 0) {
        R.rfT -= dt;
        const o = R.rfO;
        if (!o || !o.alive || o.state !== 3) R.rfT = 0;
        else {
          const dx = o.x - c.x,
            dz = o.z - c.z,
            lt = dx * -cy + dz * sy;
          R.offT = Math.max(R.oMax > R.oMin ? R.oMin : -4.5, Math.min(R.oMax > R.oMin ? R.oMax : 4.5, R.off + lt * 1.2));
          vt = Math.max(vt, Math.min(o.v + 2, cornerV, vLim));
        }
      } else if (R.rfCd <= 0) {
        R.rfCd = 0.5;
        if (v > 15)
          for (const o of TR.cars) {
            if (!o.alive || o === c || o.kind !== 2 || !o.race || o.state !== 3) continue;
            const dx = o.x - c.x,
              dz = o.z - c.z,
              f = dx * sy + dz * cy,
              lt = dx * -cy + dz * sy;
            if (Math.abs(f) < 7 && Math.abs(lt) > 1.8 && Math.abs(lt) < 7) {
              R.rfO = o;
              R.rfT = 1.3;
              R.rfCd = [9, 7, 5][dlr] + TR.rng() * 5;
              break;
            }
          }
      }
    }
    /* the point it steers at moves smoothly */
    {
      if (R.ax == null || Math.hypot(R.ax - tx, R.az - tz) > 40) {
        R.ax = tx;
        R.az = tz;
      } else {
        const k = 1 - Math.exp(-dt / 0.18);
        R.ax += (tx - R.ax) * k;
        R.az += (tz - R.az) * k;
      }
      if (Math.hypot(C.x - c.x, C.z - c.z) >= 16) {
        tx = R.ax;
        tz = R.az;
      }
    }
    if (R.rfT > 0 && R.rfO && R.rfO.alive) {
      /* in a fight with a rival: steer straight at its door (a little ahead of it) */
      const o = R.rfO;
      tx = o.x + (o.vx || 0) * 0.25;
      tz = o.z + (o.vz || 0) * 0.25;
    }
    if (R.go2) {
      tx = R.go2.x;
      tz = R.go2.z;
    }
    if (c.rev > 0) {
      c.rev -= dt;
      c.yaw += c.revS * 1.1 * dt;
      c.v = 0;
      c.x -= sy * 4 * dt;
      c.z -= cy * 4 * dt;
      c.vx = -sy * 4;
      c.vz = -cy * 4;
      if (trStatic(c.x, c.z, c.hw + 0.1, c.y)) {
        c.x += _sx;
        c.z += _sz;
      }
      const g = groundAt(c.x, c.z, c.y + 0.5);
      c.y += (g - c.y) * Math.min(1, dt * 18);
      return;
    }
    if (c.stk > 0.8 && c.v < 2) {
      c.rev = 1;
      c.revS = angd(Math.atan2(tx - c.x, -(tz - c.z)), c.yaw) > 0 ? -1 : 1;
      c.stk = 0.3;
    }
    let sEnd = 0;
    if (c.spinT > 0) {
      /* (batch 133) spinning out: no steering; it slides on the way it was going while the tyres scrub the speed off (6 to 12 m/s2, more the more it is
         sideways) and it ends nearly at rest: only the part of what speed is left that points along its nose carries on (it used to stop turning half way
         round and drive off at speed in whatever direction it then faced) */
      c.spinT -= dt;
      const sl = c.sdir != null ? Math.abs(Math.sin(angd(c.yaw, c.sdir))) : 1;
      c.v = Math.max(0, c.v - dt * (6 + 6 * sl));
      c.ks = c.ks || 0;
      if (c.v < 2.5 || Math.abs(c.ks) < 0.45) c.spinT = Math.min(c.spinT, 0);
      if (c.spinT <= 0) {
        c.v = Math.max(0, c.v * (c.sdir != null ? Math.cos(angd(c.yaw, c.sdir)) : 1));
        c.sdir = null;
        c.ks *= 0.3;
        c.recT = 1.4; /* and it gets going again gently: half its pull for 1.4 s */
        sEnd = 1; /* (batch 136) and the speed it is left with is kept this step: the drive below worked from the speed before (v), so a spin that ended
           while it was still sliding fast (a touch from you took the spin out of it) handed it all that speed back along its nose, and a car turned round
           drove its nose into you at 30 mph and more: "it becomes a wall" */
      }
    }
    if (c.recT > 0) c.recT -= dt;
    const err = angd(Math.atan2(tx - c.x, -(tz - c.z)), c.yaw),
      maxYr = Math.min(2.4, (racerA(sk, v) * 1.2) / Math.max(v, 4)),
      yr = c.spinT > 0 || c.air ? 0 : Math.max(-maxYr, Math.min(maxYr, err * 3)) * (c.loose > 0 ? Math.max(0.2, 1 - c.loose * 0.9) : 1);
    c.om = yr;
    c.yaw += yr * dt;
    {
      const ea = Math.abs(angd(Math.atan2(tx - c.x, -(tz - c.z)), c.yaw));
      if (ea > 0.75 && !(c.spinT > 0)) vt = Math.min(vt, v * 0.98);
    } /* still turning in (pointing well away from where it is going): it does not put the power down yet */
    R.cv = cornerV;
    R.vt = vt;
    const vCapA = Math.max(sk.vmax * (R.nzT > 0 ? RACER_NZ : 1), (R.capV || 0) * 0.97),
      accNow =
        sk.acc *
        (1 - 0.8 * Math.pow(Math.min(1, v / vCapA), 1.6)) *
        (R.nzT > 0 ? 1.9 : 1) *
        (c.recT > 0 ? 0.5 : 1) *
        ((EV.run && EV.run.ps != null ? EV.run.ps - R.s : 0) > 25 ? [1, 1.15, 1.3][typeof DIFF != 'undefined' ? DIFF.lv : 1] : 1),
      a = vt < v ? Math.max(-(sk.brk || 11), (vt - v) * 5) : Math.min(accNow, (vt - v) * 1.6);
    /* it brakes as hard as its plan counts on */ if (!(c.spinT > 0) && !sEnd && !c.air)
      c.v = Math.max(
        0,
        Math.min(Math.max(vLim * (1 + 0.06 * (c.slip || 0)), R.capV || 0, v - 7 * dt), v + a * dt)
      ) /* over its cap it slows like a car coasting (7 m/s2), never in one frame */ /* the cap is the one worked out above */;
    c.brake = a < -2.5 ? 1 : 0;
    if (c.v < 1.5) c.stk += dt;
    else if (c.stk > 0) c.stk = Math.max(0, c.stk - dt * 0.5);
  }
  const mvy = c.spinT > 0 && c.sdir != null ? c.sdir : c.yaw,
    sy = Math.sin(mvy),
    cy = Math.cos(mvy);
  c.vx = sy * c.v;
  c.vz = -cy * c.v;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  /* a knock: a sideways drift and a spin that die away in about half a second */ if (c.kx || c.kz) {
    c.x += c.kx * dt;
    c.z += c.kz * dt;
    c.vx += c.kx;
    c.vz += c.kz;
    const kl = Math.hypot(c.kx, c.kz),
      nk = Math.max(0, kl - dt * (c.loose > 0 ? 6.5 : 14) - kl * dt * 0.8);
    c.kx *= nk / kl;
    c.kz *= nk / kl;
    if (nk < 0.15) c.kx = c.kz = 0;
  }
  if (c.ks) {
    c.yaw += c.ks * dt;
    c.ks *= Math.exp(-dt * (c.spinT > 0 ? 0.42 + 2.2 * (1 - Math.min(1, c.v / 8)) : c.loose > 0 ? 1.6 : 4));
    if (Math.abs(c.ks) < 0.02) c.ks = 0;
  }
  /* the sideways slide is scrubbed off by the tyres (a steady ~0.7 g while they are loose), so a shove carries it several metres across: off the road if you push it there */ if (
    c.loose > 0
  )
    c.loose -= dt;
  for (const o of [-1, 1]) {
    const px = c.x + sy * o * c.hl * 0.55,
      pz = c.z - cy * o * c.hl * 0.55;
    if (trStatic(px, pz, c.hw + 0.1, c.y)) {
      const vh = Math.hypot(c.vx, c.vz);
      c.x += _sx;
      c.z += _sz;
      c.v *= 0.6;
      c.stk += 0.2;
      if (c.state == 3 && c.alive && C.t - (c.pHitT ?? -99) < 2 && vh > 9) {
        /* a racer you hit that goes into a wall or a pole within 4 s, at 20 mph or more, is taken down (and it is your takedown) */ c.state = 1;
        c.wt = 0;
        c.byP = 1;
        TR.stat.wrecks++;
        trFlipKick(c, Math.max(1.6e5, 0.5 * c.m * vh * vh));
        evTakedown(c);
        boostTakedown(c);
        return;
      } /* thrown as hard as it hit */
    }
  }
  if (c.state == 3 && railRacer(c)) return;
  /* THE ROAD UNDER A RACER is the route's own road when it is on it: over a bridge or up an elevated ramp the ground probes found the ground UNDERNEATH, so at speed it 'saw' a crest,
     took off, flew under the deck and popped back up onto it (or was put back on the route): a glitch on the racers' every lap of some routes */
  const Rr = c.race && c.race.Rt,
    rI = Rr ? Math.min(Rr.n - 1, c.race.fi | 0) : 0,
    rY = Rr ? Rr.pts[rI * 3 + 1] : null,
    onR = Rr && Math.hypot(c.x - Rr.pts[rI * 3], c.z - Rr.pts[rI * 3 + 2]) < 9 && c.y > rY - 6;
  const rYat = q => {
    const k = _ra(Rr, Math.max(0, rI - 6), q);
    return Rr.pts[k * 3 + 1];
  }; /* the guard rails stop racers too */
  /* JUMPS, with your car's rule: it follows the road only while the road pushes up on it; over a crest or off a ramp lip, where the ground falls away faster than gravity (24 m/s2, as yours) can pull it down,
     it leaves the road with the road's own vertical speed and flies a ballistic arc (no steering, no power) until it lands. */
  /* (batch 110) riding a roof (yours, or another car's): it stays up while that car is under it, and drops off (a fall, not a slide down) when it is not */
  if (c.rf && !c.air) {
    const t = roofCands(c.x, c.z, c.y, c, 0.5) ? roofOver(c.x, c.z) : -1e9;
    if (t < c.y - 0.4) {
      c.rf = null;
      c.air = 1;
      c.airT = 0;
      c.vy = Math.min(0, c.vy || 0);
    } else {
      c.rf = RC.hit;
      c.rfY = t;
      c.rfL = c.rf;
      c.rfLt = C.t;
    }
  }
  if (c.air) {
    c.vy -= GRAV * dt * 1.35; /* a racer comes back down a little quicker than you */
    c.y += c.vy * dt;
    c.airT = (c.airT || 0) + dt;
    let g = gw(c.x, c.z, (onR ? Math.max(c.y, rY) : c.y) + 0.5),
      rf = null;
    if (roofCands(c.x, c.z, c.y, c, 0.5)) {
      const t = roofOver(c.x, c.z);
      if (t > g) {
        g = t;
        rf = RC.hit;
      }
    } /* (batch 110) it comes down on a car (on you): it lands on the roof */
    if (c.y <= g && c.vy <= 0) {
      if (rf) trRoofLand(rf, -c.vy, c);
      c.rf = rf;
      c.rfY = g;
      if (rf) {
        c.rfL = rf;
        c.rfLt = C.t;
      }
      c.y = g;
      c.air = 0;
      c.vy = 0;
      c.gs = c.gsp = g;
      c.landT = 0.3;
      c.kv = 0;
    }
    c.pitch += (Math.atan2(c.vy, Math.max(8, c.v)) * 0.6 - c.pitch) * Math.min(1, dt * 3);
    c.roll *= 0.97;
  } else {
    /* probed from its own height, as your car does (from up to 1 m higher, and from the smoothed ground that lags above it on a descent, it caught a curb or a crossing street's level and rode 0.5-0.7 m over the road down every steep hill); on the route never below the route's own height (bridges) */
    const g = c.rf ? Math.max(c.rfY, gw(c.x, c.z, Math.max(c.y, onR ? rY : -1e9) + 0.3)) : gw(c.x, c.z, Math.max(c.y, onR ? rY : -1e9) + 0.3);
    const v = c.v;
    if (c.gs == null || Math.abs(c.gs - g) > 3) {
      c.gs = g;
      c.gsp = g;
    }
    c.gs += (g - c.gs) * (1 - Math.exp(-dt / 0.03));
    let vG = (c.gs - c.gsp) / dt;
    c.gsp = c.gs;
    {
      const vm = 0.7 * v + 4;
      vG = Math.max(-vm, Math.min(vm, vG));
    } /* the ground's own vertical speed under the car, smoothed as for yours */
    if (v > 16 && c.state == 3) {
      /* the rise and fall over the same 3.5-9 m as your car reads it (batch 101: it read 6-16 m, which smoothed every hilltop away, so you flew over a crest and the racers beside you stayed glued to it) */
      const d = Math.max(3.5, Math.min(9, v * 0.09)),
        /* the real road surface ahead and behind, looked for from just above the route's height there (so on a bridge it finds the deck, not the ground below; the route's own height line is bumpier than the road and was read as crests at every cross street on a steep hill) */
        pA = onR ? rYat(c.race.s + d) - rY + g + 2.5 : c.y + 2.5,
        pB = onR ? rYat(c.race.s - d) - rY + g + 2.5 : c.y + 2.5,
        hA = gw(c.x + sy * d, c.z - cy * d, pA),
        hB = gw(c.x - sy * d, c.z + cy * d, pB);
      const kv =
        (Math.max(-d, Math.min(d, hA - g)) + Math.max(-d, Math.min(d, hB - g))) / (d * d);
      c.kv = (c.kv || 0) + (kv - (c.kv || 0)) * (1 - Math.exp(-dt / 0.06));
      if (c.landT > 0) c.landT -= dt;
      else if (-c.kv * v * v > GRAV * 1.05 && Math.abs(c.y - g) < 0.6) {
        /* over a crest it flies by your car's rule: once the ground curves away faster than gravity can pull it down, also when that is still on the way up a hill (batch 101: batch 96
           also asked for the road ahead to drop away steeper than ~30 degrees, so only ramp lips threw racers and they stuck to every hilltop you flew over). The hovering on long descents
           that batch 96 fixed came from where the ground was probed (above), not from this. It leaves with the ground's own vertical speed, never thrown up faster than a quarter of its speed */
        c.air = 1;
        c.airT = 0;
        c.vy = Math.min(vG, v * 0.25);
        c.y = g;
      }
    } else c.kv = 0;
    if (!c.air) {
      /* on the road it sits on the road, downhill too (easing down after the road made it hover up to 1 m over every long descent); only a real drop (over 2.5 m) is eased */
      if (c.y - g < 2.5) c.y = g;
      else c.y += (g - c.y) * Math.min(1, dt * 30);
      if (c.y < g) c.y = g;
    }
    const gf = groundAt(c.x + sy * 1.6, c.z - cy * 1.6, c.y + 0.5),
      gb = groundAt(c.x - sy * 1.6, c.z + cy * 1.6, c.y + 0.5);
    c.pitch += (Math.atan2(gf - gb, 3.2) - c.pitch) * Math.min(1, dt * 10);
    c.roll *= 0.9;
  }
  /* the body jolt from a hit (the same spring as yours) */ {
    const K = 120,
      D = 7.5;
    c.jrv = (c.jrv || 0) + (-K * (c.jr || 0) - D * (c.jrv || 0)) * dt;
    c.jr = Math.max(-0.16, Math.min(0.16, (c.jr || 0) + c.jrv * dt));
    c.jpv = (c.jpv || 0) + (-K * (c.jp || 0) - D * (c.jpv || 0)) * dt;
    c.jp = Math.max(-0.1, Math.min(0.1, (c.jp || 0) + c.jpv * dt));
    if (Math.abs(c.jr) + Math.abs(c.jrv) > 0.001) c.roll = c.jr;
    if (Math.abs(c.jp) + Math.abs(c.jpv) > 0.001) c.pitch += c.jp - (c.jpPrev || 0);
    c.jpPrev = c.jp;
  }
}
/* a racer is one of the playable cars: the pool car about as fast as yours (the lead racer 3 % faster), driven with that car's own figures: its grip, top speed, acceleration and braking, a little under what you can do with it (95-99 %) */
let _rTier = null; /* the event's car band (km/h), from its difficulty */
