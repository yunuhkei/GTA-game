/* ===== collisions: static world, wrecks, car against car, you against cars (split out of 60_traffic.js; the build joins the files in name order) ===== */
/* push a circle out of the static colliders (buildings, poles, trees); returns the summed push in _sx,_sz */
function trStatic(cx, cz, r, y) {
  _sx = _sz = 0;
  const cs = QH.ccs,
    cn = QH.cnc,
    a = Math.floor((cx + W.half) / cs),
    b = Math.floor((cz + W.half) / cs);
  if (a < 1 || b < 1 || a >= cn - 1 || b >= cn - 1) return false;
  let hit = false;
  for (let bb = b - 1; bb <= b + 1; bb++)
    for (let aa = a - 1; aa <= a + 1; aa++) {
      const c = bb * cn + aa;
      for (let q = QH.cst[c]; q < QH.cst[c + 1]; q++) {
        const k = QH.cli[q];
        let nx = 0,
          nz = 0,
          pen = 0;
        if (k < QH.nR) {
          const x0 = QH.CR[k * 5],
            z0 = QH.CR[k * 5 + 1],
            x1 = QH.CR[k * 5 + 2],
            z1 = QH.CR[k * 5 + 3],
            top = QH.CR[k * 5 + 4];
          if (y > top + 0.5) continue;
          const px = cx < x0 ? x0 : cx > x1 ? x1 : cx,
            pz = cz < z0 ? z0 : cz > z1 ? z1 : cz,
            dx = cx - px,
            dz = cz - pz,
            d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2);
            nx = dx / d;
            nz = dz / d;
            pen = r - d;
          } else {
            const l = cx - x0,
              rr = x1 - cx,
              t = cz - z0,
              bt = z1 - cz,
              m = Math.min(l, rr, t, bt);
            if (m == l) nx = -1;
            else if (m == rr) nx = 1;
            else if (m == t) nz = -1;
            else nz = 1;
            pen = r + m;
          }
        } else if (k < QH.nR + QH.nC) {
          const j = k - QH.nR,
            x = QH.CC[j * 5],
            z = QH.CC[j * 5 + 1],
            rr = QH.CC[j * 5 + 2] + r * 0.6,
            dx = cx - x,
            dz = cz - z,
            d2 = dx * dx + dz * dz;
          if (d2 >= rr * rr || d2 < 1e-8) continue;
          if (y > QH.CC[j * 5 + 4] + 0.2 || y + 1.2 < QH.CC[j * 5 + 3]) continue;
          const d = Math.sqrt(d2);
          nx = dx / d;
          nz = dz / d;
          pen = rr - d;
        } else {
          const j = k - QH.nR - QH.nC,
            ox = QH.CO[j * 7],
            oz = QH.CO[j * 7 + 1],
            hx = QH.CO[j * 7 + 2],
            hz = QH.CO[j * 7 + 3],
            c2 = QH.CO[j * 7 + 4],
            s2 = QH.CO[j * 7 + 5],
            top = QH.CO[j * 7 + 6];
          if (y > top + 0.5) continue;
          const ddx = cx - ox,
            ddz = cz - oz,
            lx = ddx * c2 + ddz * s2,
            lz = -ddx * s2 + ddz * c2,
            px = lx < -hx ? -hx : lx > hx ? hx : lx,
            pz = lz < -hz ? -hz : lz > hz ? hz : lz,
            ex = lx - px,
            ez = lz - pz,
            d2 = ex * ex + ez * ez;
          let nlx = 0,
            nlz = 0;
          if (d2 >= r * r) continue;
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2);
            nlx = ex / d;
            nlz = ez / d;
            pen = r - d;
          } else {
            const a1 = lx + hx,
              a2 = hx - lx,
              a3 = lz + hz,
              a4 = hz - lz,
              m = Math.min(a1, a2, a3, a4);
            if (m == a1) nlx = -1;
            else if (m == a2) nlx = 1;
            else if (m == a3) nlz = -1;
            else nlz = 1;
            pen = r + m;
          }
          nx = nlx * c2 - nlz * s2;
          nz = nlx * s2 + nlz * c2;
        }
        _sx += nx * pen;
        _sz += nz * pen;
        hit = true;
      }
    }
  return hit;
}
function trWreck(c, dt) {
  c.px = c.x;
  c.pz = c.z;
  c.py = c.y;
  c.pyaw = c.yaw;
  c.age += dt;
  c.wt += dt;
  c.brake = 0;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.yaw += c.om * dt;
  if (typeof railWreck == 'function') railWreck(c);
  const sp = Math.hypot(c.vx, c.vz);
  if (sp > 0) {
    /* a wreck is a ton and a half of metal on its tyres and belly: it scrubs off speed hard, harder still going sideways */ const hs =
        Math.abs((c.vx * Math.cos(c.yaw) + c.vz * Math.sin(c.yaw)) / sp),
      fr = (9 + 5 * hs) * dt;
    if (sp > fr) {
      const k = 1 - fr / sp;
      c.vx *= k;
      c.vz *= k;
    } else {
      c.vx = c.vz = 0;
    }
  }
  c.om *= Math.exp(-dt * (sp > 4 ? 1.3 : 3));
  if (sp < 0.05 && Math.abs(c.om) < 0.03) c.om = 0;
  c.v = sp;
  /* static things stop it */
  const sy = Math.sin(c.yaw),
    cy = Math.cos(c.yaw);
  for (const o of [-1, 1]) {
    const cx = c.x + sy * o * c.hl * 0.55,
      cz = c.z - cy * o * c.hl * 0.55;
    if (trStatic(cx, cz, c.hw + 0.1, c.y)) {
      c.x += _sx;
      c.z += _sz;
      const l = Math.hypot(_sx, _sz) || 1,
        nx = _sx / l,
        nz = _sz / l,
        vn = c.vx * nx + c.vz * nz;
      if (vn < 0) {
        c.vx -= 1.2 * vn * nx;
        c.vz -= 1.2 * vn * nz;
        c.om *= 0.7;
      }
    }
  }
  const flipped = trTumble(c, dt);
  if (c.rec && !flipped && !c.air && !c.rf && c.wt > 2.4 && sp < 3 && trReattach(c)) return;
  if (c.block) {
    c.life -= dt;
    if (c.life <= 0) trKill(c, 1);
  } else if (c.wt > TR.wreckLife) {
    trKill(c, 1);
  }
}
/* a knocked car gets back onto the nearest lane and drives on, slower and weaker the more it is damaged */
function trReattach(c) {
  if (!trProbe(c.x, c.z)) return false;
  const ri = TRP.ri,
    r = ROADS[ri],
    o = LG.ofRoad[ri],
    i = TRP.i,
    j = i + 1 < r.n ? i + 1 : i,
    tx = r.X[j] - r.X[i],
    tz = r.Z[j] - r.Z[i],
    hx = Math.sin(c.yaw),
    hz = -Math.cos(c.yaw),
    dir = tx * hx + tz * hz >= 0 ? 0 : 1,
    lanes = o[dir];
  const u = Math.max(3, Math.min(r.n - 6, dir == 0 ? i : r.n - 1 - i));
  let bk = 0,
    bd = 1e18;
  for (let k = 0; k < lanes.length; k++) {
    const e = lanes[k],
      q = Math.min(Math.floor(u), e.n - 2),
      d = (e.X[q] - c.x) ** 2 + (e.Z[q] - c.z) ** 2;
    if (d < bd) {
      bd = d;
      bk = k;
    }
  }
  const e = lanes[bk];
  c.e = e;
  c.u = Math.min(Math.floor(u), e.n - 2);
  c.L = null;
  c.lu = 0;
  c.state = 0;
  c.pjid = -1;
  c.pickJ = -1;
  c.hn = 0;
  c.stk = 0;
  c.v = 0;
  c.vx = c.vz = c.om = 0;
  c.rec = 0;
  c.v0f = Math.max(0.4, c.v0f * (1 - 0.55 * (c.dmg || 0)));
  c.A = Math.max(0.8, c.A * (1 - 0.4 * (c.dmg || 0)));
  const t = lgTan(e, c.u | 0);
  c.off = Math.max(-8, Math.min(8, (c.x - e.X[c.u | 0]) * -t[1] + (c.z - e.Z[c.u | 0]) * t[0]));
  return true;
}
TR.wreckLife = 30;
function trKill(c, why) {
  if (!c.alive) return;
  if (c.kind === 1 && c.cm >= 1 && c.cm != 3 && c.state != 1 && COP.heat > 0)
    COP.gone =
      (COP.gone || 0) +
      1; /* a chaser removed without being wrecked (left behind, recycled, stuck) keeps its place used: it is not replaced */
  c.alive = 0;
  TR.nAlive--;
  TR.stat.despawn++;
  if (why == 2) TR.stat.stuck++;
}
/* two bodies hit (a: car, wreck or the player proxy; b: car or wreck). Returns the impact energy (J) or 0. a and b have x,z,yaw,vx,vz,om,m,I,hl,hw; normal points from b to a. */
const HIT = {nx: 0, nz: 0, cx: 0, cz: 0, pen: 0, vn: 0, E: 0, jn: 0};
function trObb(a, b) {
  const ca = Math.cos(a.yaw),
    sa = Math.sin(a.yaw),
    cb = Math.cos(b.yaw),
    sb = Math.sin(b.yaw); /* forward = (sin,-cos), right = (cos,sin) */
  const ax = [ca, sa],
    az = [sa, -ca],
    bx = [cb, sb],
    bz = [sb, -cb],
    dx = a.x - b.x,
    dz = a.z - b.z;
  let best = 1e9,
    bnx = 0,
    bnz = 0;
  const axes = [
    [ca, sa, a.hw, a.hl],
    [sa, -ca, a.hl, a.hw]
  ];
  const test = (ux, uz) => {
    const ra = Math.abs(ux * ca + uz * sa) * a.hw + Math.abs(ux * sa - uz * ca) * a.hl,
      rb = Math.abs(ux * cb + uz * sb) * b.hw + Math.abs(ux * sb - uz * cb) * b.hl,
      dd = dx * ux + dz * uz,
      ov = ra + rb - Math.abs(dd);
    if (ov < best) {
      best = ov;
      if (dd >= 0) {
        bnx = ux;
        bnz = uz;
      } else {
        bnx = -ux;
        bnz = -uz;
      }
    }
    return ov > 0;
  };
  if (!test(ca, sa) || !test(sa, -ca) || !test(cb, sb) || !test(sb, -cb)) return false;
  HIT.nx = bnx;
  HIT.nz = bnz;
  HIT.pen = best;
  /* contact point: the middle of the corners of one box that lie inside the other (for a head-on hit, the middle of the face that touches) */
  let sx = 0,
    sz = 0,
    cnt = 0;
  for (const [s1, s2] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
  ]) {
    let qx = a.x + ca * s1 * a.hw + sa * s2 * a.hl,
      qz = a.z + sa * s1 * a.hw - ca * s2 * a.hl,
      lx = (qx - b.x) * cb + (qz - b.z) * sb,
      lz = (qx - b.x) * sb - (qz - b.z) * cb;
    if (Math.abs(lx) <= b.hw + 0.05 && Math.abs(lz) <= b.hl + 0.05) {
      sx += qx;
      sz += qz;
      cnt++;
    }
    qx = b.x + cb * s1 * b.hw + sb * s2 * b.hl;
    qz = b.z + sb * s1 * b.hw - cb * s2 * b.hl;
    lx = (qx - a.x) * ca + (qz - a.z) * sa;
    lz = (qx - a.x) * sa - (qz - a.z) * ca;
    if (Math.abs(lx) <= a.hw + 0.05 && Math.abs(lz) <= a.hl + 0.05) {
      sx += qx;
      sz += qz;
      cnt++;
    }
  }
  let px, pz;
  if (cnt) {
    px = sx / cnt;
    pz = sz / cnt;
  } else {
    px = (a.x + b.x) / 2;
    pz = (a.z + b.z) / 2;
  }
  HIT.cx = px;
  HIT.cz = pz;
  return true;
}
const BA = {x: 0, z: 0, yaw: 0, vx: 0, vz: 0, om: 0, m: 1, I: 1, hl: 1, hw: 1},
  BB = {x: 0, z: 0, yaw: 0, vx: 0, vz: 0, om: 0, m: 1, I: 1, hl: 1, hw: 1};
/* resolve one contact between two bodies with an impulse (restitution e, friction mu); moves them apart; returns the energy lost in the crash (J) */
function trResolve(a, b, e, mu) {
  const nx = HIT.nx,
    nz = HIT.nz,
    pen = HIT.pen,
    ima = 1 / a.m,
    imb = 1 / b.m,
    tot = ima + imb;
  /* positions apart, the lighter one moves more */
  const ka = ima / tot,
    kb = imb / tot;
  a.x += nx * pen * ka;
  a.z += nz * pen * ka;
  b.x -= nx * pen * kb;
  b.z -= nz * pen * kb;
  const rax = HIT.cx - a.x,
    raz = HIT.cz - a.z,
    rbx = HIT.cx - b.x,
    rbz = HIT.cz - b.z;
  const vax = a.vx - a.om * raz,
    vaz = a.vz + a.om * rax,
    vbx = b.vx - b.om * rbz,
    vbz = b.vz + b.om * rbx,
    rvx = vax - vbx,
    rvz = vaz - vbz,
    vn = rvx * nx + rvz * nz;
  if (vn >= 0) {
    HIT.vn = 0;
    HIT.E = 0;
    HIT.jn = 0;
    return 0;
  }
  const rna = rax * nz - raz * nx,
    rnb = rbx * nz - rbz * nx,
    den = tot + (rna * rna) / a.I + (rnb * rnb) / b.I,
    j = (-(1 + e) * vn) / den;
  a.vx += j * nx * ima;
  a.vz += j * nz * ima;
  a.om += (rax * (j * nz) - raz * (j * nx)) / a.I;
  b.vx -= j * nx * imb;
  b.vz -= j * nz * imb;
  b.om -= (rbx * (j * nz) - rbz * (j * nx)) / b.I;
  /* friction along the contact */
  const tx = -nz,
    tz = nx,
    vt = rvx * tx + rvz * tz,
    rta = rax * tz - raz * tx,
    rtb = rbx * tz - rbz * tx,
    dt_ = tot + (rta * rta) / a.I + (rtb * rtb) / b.I;
  let jt = -vt / dt_;
  const lim = mu * j;
  jt = jt > lim ? lim : jt < -lim ? -lim : jt;
  a.vx += jt * tx * ima;
  a.vz += jt * tz * ima;
  a.om += (rax * (jt * tz) - raz * (jt * tx)) / a.I;
  b.vx -= jt * tx * imb;
  b.vz -= jt * tz * imb;
  b.om -= (rbx * (jt * tz) - rbz * (jt * tx)) / b.I;
  const mu_ = (a.m * b.m) / (a.m + b.m);
  HIT.vn = -vn;
  HIT.jn = j;
  HIT.E = 0.5 * mu_ * (1 - e * e) * vn * vn;
  return HIT.E;
}
function trBody(B, c) {
  B.x = c.x;
  B.z = c.z;
  B.yaw = c.yaw;
  if (c.state == 0) {
    B.vx = Math.sin(c.yaw) * c.v;
    B.vz = -Math.cos(c.yaw) * c.v;
    B.om = 0;
  } else {
    B.vx = c.vx;
    B.vz = c.vz;
    B.om = c.om;
  }
  B.m = c.m;
  B.I = (c.m * (c.hl * c.hl + c.hw * c.hw)) / 3;
  B.hl = c.hl;
  B.hw = c.hw;
}
/* write a body back into a car: a hard hit (or any hit on a wreck) makes it a wreck, a light bump just changes its speed */
/* a crash leaves a dent in the car: where (on its body), how deep and how wide; two dents are kept per car and a new one near an old one deepens it. The shader (trV) pushes the metal in. */
const TDCAP = [
  170000, 150000, 230000, 280000, 250000, 900000, 900000, 400000, 170000, 260000, 170000, 170000, 170000, 150000, 260000, 170000, 170000,
  260000, 170000, 170000, 230000, 300000, 900000
]; /* energy that finishes a sedan / hatch / SUV / van / police car (J) */
function trDent(c, wx, wz, E) {
  if (E < 2500 || (TR.hitP && (c.kind === 2 || c.kind === 0) && E < 12000)) return;
  /* you leaning on a racer or a traffic car at low speed does not wear it */ c.dmg = Math.min(
    1,
    (c.dmg || 0) +
      (c.kind == 1 && !(TR.hitP && TR.hitF)
        ? Math.max(0, E - 40000) * 0.5
        : E * (c.kind == 0 ? 1.6 : c.kind == 2 ? (TR.rRam ? 0.1 : 0.4) : 1)) /
        (TDCAP[c.type] || 180000)
  );
  /* racers wear 20 % slower */ const sy = Math.sin(c.yaw),
    cy = Math.cos(c.yaw),
    dx = wx - c.x,
    dz = wz - c.z;
  let lr = dx * cy + dz * sy,
    lf = dx * sy - dz * cy;
  const k = Math.max(Math.abs(lr) / c.hw, Math.abs(lf) / c.hl, 1e-3);
  lr /= k;
  lf /= k;
  const q = Math.sqrt(E / 120000),
    dep = Math.min(0.62, 0.09 + 0.5 * q),
    rad = 0.55 + 0.6 * q,
    d = c.dn || (c.dn = new Float32Array(12));
  let slot = -1;
  for (let s = 0; s < 3; s++)
    if (d[s * 4 + 2] > 0 && Math.hypot(d[s * 4] - lr, d[s * 4 + 1] - lf) < 0.8) {
      slot = s;
      break;
    }
  if (slot < 0) {
    slot = d[2] <= 0 ? 0 : d[6] <= 0 ? 1 : d[10] <= 0 ? 2 : d[2] <= d[6] && d[2] <= d[10] ? 0 : d[6] <= d[10] ? 1 : 2;
  }
  if (d[slot * 4 + 2] > 0 && Math.hypot(d[slot * 4] - lr, d[slot * 4 + 1] - lf) < 0.8) {
    d[slot * 4 + 2] = Math.min(0.7, d[slot * 4 + 2] + dep * 0.9);
    d[slot * 4 + 3] = Math.max(d[slot * 4 + 3], rad);
  } else {
    d[slot * 4] = lr;
    d[slot * 4 + 1] = lf;
    d[slot * 4 + 2] = dep;
    d[slot * 4 + 3] = rad;
  }
  /* the panel nearest the hit springs open once the car is hurt: bonnet (front), boot (rear), doors (sides) */
  const pm = typeof TRM !== 'undefined' && TRM.pm ? TRM.pm[c.type] : 0;
  if (pm && (E >= 50000 || c.dmg > 0.3)) {
    const side = Math.abs(lr) / c.hw,
      fr = Math.abs(lf) / c.hl,
      rd = trHash((c.x * 31) | 0, (c.z * 17) | 0);
    if (fr >= side) {
      if (lf > 0) {
        if (pm & 1) c.pf |= 16;
      } else if (pm & 2) c.pf |= 32;
    } else if (lr > 0) {
      if (pm & 4) c.pf |= 64;
    } else if (pm & 8) c.pf |= 128;
    if (c.dmg > 0.75 && rd < 0.6) {
      if (pm & 4) c.pf |= 64;
      if (pm & 8 && rd < 0.35) c.pf |= 128;
    }
  }
}
function trBack(B, c, E) {
  if (c.kind == 2 && c.race && !TR.hitP)
    E *= 0.2; /* racers bump each other and the traffic without being wrecked: only YOU take a racer out */
  trDent(c, HIT.cx, HIT.cz, E);
  if (c.state == 3 && (c.kind == 1 || c.kind == 2) && (c.dmg || 0) >= 0.92) {
    /* a chasing cop or a racer worn down by hits is destroyed, like a car taken out by one big hit */ E = Math.max(
      E,
      c.kind == 1 || TR.hitP ? 140000 : 230000
    );
    if (c.kind == 1) {
      c.cm = 2;
      c.siren = 0;
      c.block = 0;
    }
  }
  if (c.state == 3) {
    /* a chasing cop: it keeps driving, with the new velocity */ const hx = Math.sin(c.yaw),
      hz = -Math.cos(c.yaw);
    c.x = B.x;
    c.z = B.z;
    {
      const v0 = c.v,
        vn = Math.max(0, B.vx * hx + B.vz * hz);
      /* (batch 117) the floor is for a racer you hit from behind or the side: one whose nose points INTO you (spun round in front of you) is not driven on into
         your car (it ground against you and stopped dead: "it spins out and gets stuck to me") */
      const into = hx * HIT.nx + hz * HIT.nz > 0.3;
      c.v = c.kind == 2 && TR.hitP && !(c.spinT > 0) && !(c.recT > 0) && !into ? Math.max(vn, C.t - (c.hitT || -9) > 0.4 ? v0 * 0.68 : v0 - 0.025) : vn;
    }
    /* a hit costs a racer 32 % of its speed */ /* the racer too: it loses the speed the hit takes */ /* a racer leaning on you does not grind to a halt either */ c.vx =
      B.vx;
    c.vz = B.vz;
    {
      const f1 = C.t - (c.hitT || -9) > 0.4 ? 1 : 0,
        dv = (HIT.jn || 0) / c.m,
        ln = -(HIT.nx * Math.cos(c.yaw) + HIT.nz * Math.sin(c.yaw)),
        fn = -(HIT.nx * Math.sin(c.yaw) - HIT.nz * Math.cos(c.yaw));
      c.jrv = (c.jrv || 0) + Math.max(-4, Math.min(4, -ln * (0.45 * f1 + dv * 0.9)));
      c.jpv = (c.jpv || 0) + Math.max(-2.6, Math.min(2.6, fn * (0.3 * f1 + dv * 0.6)));
    }
    if (c.kind == 2) {
      /* a racer that is hit is shoved sideways and slews round smoothly (a knock speed and a spin that die away), never snapped */ const lat =
          B.vx * Math.cos(c.yaw) + B.vz * Math.sin(c.yaw),
        kl = Math.max(-11, Math.min(11, lat * (TR.hitP ? 0.8 : 0.6)));
      /* heavier: your hits move it 20 % less */ c.kx = Math.cos(c.yaw) * kl;
      c.kz = Math.sin(c.yaw) * kl;
      if (TR.hitP) {
        /* (batch 117) and backwards too: a racer you push back (one turned round in front of you) is moved by the push instead of being held still on your
           bumper (only its forward speed and the side slide were kept, so a backward shove was lost) */
        const fw = B.vx * hx + B.vz * hz;
        if (fw < 0) {
          const kb = Math.max(-11, fw);
          c.kx += hx * kb;
          c.kz += hz * kb;
        }
      }
      c.ks = Math.max(-2.6, Math.min(2.6, (c.ks || 0) + B.om * (TR.hitP ? 0.35 : 0.12)));
      if (TR.hitP && !TR.rRam)
        c.loose = Math.max(
          c.loose || 0,
          Math.min(1.3, 0.35 + (TR.pin || 0) * 0.05 + Math.abs(kl) * 0.04)
        ); /* YOUR hits move it for real: it takes all the sideways speed you give it (up to 31 mph), slews round with the hit, and its tyres are loose for a moment (it cannot just steer straight back) */
      /* SPIN-OUT: a hard hit on its rear quarter (from you) sends it spinning for a moment, sliding on along its old path */ if (
        TR.hitP &&
        !TR.rRam
      ) {
        const hf = Math.sin(c.yaw),
          hz = -Math.cos(c.yaw),
          along = (HIT.cx - c.x) * hf + (HIT.cz - c.z) * hz;
        const latn = Math.abs(HIT.nx * Math.cos(c.yaw) + HIT.nz * Math.sin(c.yaw));
        if (along < -0.15 && latn > 0.4 && ((TR.pin || 0) > 4 || Math.abs(kl) > 5) && !(c.spinT > 0)) {
          c.spinT = 4; /* (batch 133) it now ends when the car has nearly stopped or stopped spinning (69_racers1_drive.js) */
          /* a real PIT: a nudge on its back corner at 9 mph or a push sideways there is enough to spin it */ c.sdir = Math.atan2(
            B.vx,
            -B.vz
          );
          c.ks = (B.om >= 0 ? 1 : -1) * Math.min(6, 3.2 + ((TR.pin || 0) + Math.abs(kl)) * 0.1); /* (batch 133) enough to go right round */
        }
      }
      /* (batch 117) A SPINNING RACER SLIDES ON WITH ALL ITS MOMENTUM: its speed is the whole speed after the hit, along the way it is now going (it was cut to the
         part along its nose, near nothing once it had turned sideways, so a car you spun at low speed stopped dead against you and you pushed it along) */
      if (c.spinT > 0) {
        /* (batch 133) whoever bumps it: a spinning car is sliding sideways, so the speed along its nose is near nothing (a touch from a rival or the
           traffic stopped it dead in the middle of its spin: "it gets stuck") */
        const vv = Math.hypot(B.vx, B.vz);
        if (vv > 0.5) {
          c.sdir = Math.atan2(B.vx, -B.vz);
          c.v = vv;
          c.kx = c.kz = 0;
        }
      }
    } else c.yaw += Math.max(-0.6, Math.min(0.6, B.om * 0.08));
    if (E > (TR.hitP ? 110000 : 300000) && c.kind == 1) {
      c.state = 1;
      c.siren = 0;
      c.wt = 0;
      c.block = 0;
      TR.stat.wrecks++;
      trFlipKick(c, E);
    }
    const aft =
      c.kind == 2 &&
      !TR.hitP &&
      C.t - (c.pHitT ?? -99) < 2 &&
      (HIT.vn || 0) >
        12; /* within 2 s of your slam */ /* and the crash after it is a real one */ /* AFTERTOUCH: a racer you hit that then slams into traffic or another racer within 4 s is wrecked, and it is your takedown */
    if (
      c.kind == 2 &&
      (TR.hitP
        ? !TR.rRam &&
          ((TR.pin || 0) > (Math.abs(HIT.nx * Math.cos(c.yaw) + HIT.nz * Math.sin(c.yaw)) > 0.55 ? 20 : 27) || (c.dmg || 0) >= 0.92)
        : E > 1.6e6 || aft)
    ) {
      if (aft) {
        c.byP = 1;
        c.state = 1;
        c.wt = 0;
        TR.stat.wrecks++;
        trFlipKick(c, Math.max(E, 1.6e5));
        /* flipped as hard as the crash was */ if (typeof evTakedown == 'function') evTakedown(c);
        if (typeof boostTakedown == 'function') boostTakedown(c);
        return;
      }
      /* easier: a side slam at 38 mph closing speed or a hit from behind at 54 mph takes a racer out, and so does wearing it down */ /* you wreck a racer by driving into it at 85 mph or more (your own speed into it), not by a tap; its own ram into you never wrecks it */ /* a racer takes a much bigger hit to wreck, and never wrecks itself ramming you */ c.state = 1;
      c.wt = 0;
      TR.stat.wrecks++;
      trFlipKick(c, E);
    }
    return;
  } /* a racer wrecked by a big hit is out of the race */
  if (c.state == 0 && E < (TR.hitP ? 9000 : 2500)) {
    /* a gentle tap from you just pushes a traffic car */ const hx = Math.sin(c.yaw),
      hz = -Math.cos(c.yaw);
    c.v = Math.max(0, B.vx * hx + B.vz * hz);
    c.x = B.x;
    c.z = B.z;
    return;
  }
  if (c.state == 0) {
    c.state = 1;
    c.wt = 0;
    c.brake = 0;
    c.L = null;
    TR.stat.wrecks++;
    c.rec = c.kind == 0 && E < 32000 && (c.dmg || 0) < 0.72 ? 1 : 0;
  } /* a knock spins it round and it drives on, limping; a big hit finishes it */
  c.x = B.x;
  c.z = B.z;
  c.vx = B.vx;
  c.vz = B.vz;
  c.om = B.om > 5 ? 5 : B.om < -5 ? -5 : B.om;
  c.v = Math.hypot(c.vx, c.vz);
  trFlipKick(c, E);
} /* a big hit throws it up and rolls it */
/* (batch 110) CARS STACK. A car that comes down on another from above lands on its roof: the roof is ground to it (each wheel of yours, the middle of a racer or a wreck). It rides there
   (metal on metal: it is dragged along with the friction of the roof) and slides or falls off when the car under it drives away. Nothing passes through the other or is pushed out sideways.
   Only a car that is in the air, or is already riding a roof, looks for one: a car on the road beside or behind yours never climbs onto it (a steep hill puts one car's middle above the other's roof). */
const RC = {n: 0, c: [null, null, null, null, null, null], top: new Float32Array(6), hit: null},
  PL_H = 1.3; /* the height of your roof over the road */
/* the top of a car: its roof, a side if it lies on its side, its belly if it lies on its roof */
function trTop(c) {
  if (c === C) return C.y + PL_H;
  const r = c.roll || 0,
    p = c.pitch || 0;
  return c.y + Math.max(0, c.hw * 1.55 * Math.cos(r) * Math.cos(p)) + c.hw * Math.abs(Math.sin(r));
}
/* the cars near (x, z) whose top is no more than 0.7 m above y (the bottom of the car that looks for ground); you are one of them unless you look */
function roofCands(x, z, y, self, r) {
  RC.n = 0;
  if (!TR.on) return 0;
  const r2 = (r + 2.8) * (r + 2.8);
  if (self !== C && !TUM.on) {
    const t = C.y + PL_H,
      dx = C.x - x,
      dz = C.z - z;
    if (t <= y + 0.7 && dx * dx + dz * dz < r2) {
      RC.c[0] = C;
      RC.top[0] = t;
      RC.n = 1;
    }
  }
  if (!TR.nAlive) return RC.n;
  const cx = Math.floor(x / 48),
    cz = Math.floor(z / 48),
    cars = TR.cars;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const k = (Math.imul(cx + a + 4096, 73856093) ^ Math.imul(cz + b + 4096, 19349663)) & 4095;
      for (let q = TR.head[k]; q >= 0 && RC.n < 6; q = cars[q].nxt) {
        const o = cars[q];
        if (o === self || !o.alive) continue;
        const dx = o.x - x,
          dz = o.z - z;
        if (dx * dx + dz * dz > r2) continue;
        const t = trTop(o);
        if (t > y + 0.7) continue;
        RC.c[RC.n] = o;
        RC.top[RC.n++] = t;
      }
    }
  return RC.n;
}
/* the highest roof of those under the point (x, z), or -1e9; RC.hit is its car */
function roofOver(x, z) {
  let best = -1e9;
  RC.hit = null;
  for (let i = 0; i < RC.n; i++) {
    const o = RC.c[i],
      pl = o === C,
      yaw = pl ? C.yaw : o.yaw,
      hl = pl ? TR.P.hl : o.hl,
      hw = pl ? TR.P.hw : o.hw,
      dx = x - (pl ? C.x : o.x),
      dz = z - (pl ? C.z : o.z),
      sy = Math.sin(yaw),
      cy = Math.cos(yaw);
    if (Math.abs(dx * sy - dz * cy) > hl + 0.05 || Math.abs(dx * cy + dz * sy) > hw + 0.05) continue;
    if (RC.top[i] > best) {
      best = RC.top[i];
      RC.hit = o;
    }
  }
  return best;
}
/* a car came down on another's roof at vertical speed imp (m/s): a bang, and the car underneath feels it (you: a jolt and the landing's damage; a traffic driver leans on the horn) */
function trRoofLand(under, imp, top) {
  if (imp < 1.5) return;
  if (under === C) {
    if (typeof audioBang == 'function') audioBang(Math.min(0.8, 0.15 + imp / 16));
    C.shake = Math.min(1, C.shake + imp * 0.05);
    C.bob = -Math.min(0.22, imp * 0.015);
    C.jpv = (C.jpv || 0) + Math.min(2, imp * 0.12);
    if (imp > 4 && !(C.shield > 0) && typeof impactAdd == 'function') impactAdd(2, imp, 0.5 * (top.m || 1400) * imp * imp, top.m || 1400, top.x, top.z, 0, 0);
  } else {
    if (under.kind == 0 && under.state == 0 && !(under.hornT > 0)) under.hornT = 0.4 + (under.seed % 4) * 0.08;
    under.jpv = (under.jpv || 0) + Math.min(2, imp * 0.1);
  }
}
/* riding a roof: the car on top is dragged toward the speed of the one under it, and pushes back on that one by the masses. Your car on a roof rolls on its tyres: sideways they grip
   (mu .5), along your heading they only roll (mu .05), as on any moving floor. A wreck on a roof is metal on metal (mu .5). A racer on yours drives itself (off it). */
function trRoofRide(top, under, dt) {
  if (top === C ? !C.grounded : top.air || top.state != 1) return;
  const ux = under === C ? C.vx : under.state == 0 ? Math.sin(under.yaw) * under.v : under.vx,
    uz = under === C ? C.vz : under.state == 0 ? -Math.cos(under.yaw) * under.v : under.vz;
  let dx = ux - (top === C ? C.vx : top.vx),
    dz = uz - (top === C ? C.vz : top.vz);
  if (top === C) {
    const hx = Math.sin(C.yaw),
      hz = -Math.cos(C.yaw);
    let a = dx * hx + dz * hz,
      b = dx * hz - dz * hx;
    const ma = 0.05 * GRAV * dt,
      mb = 0.5 * GRAV * dt;
    a = a > ma ? ma : a < -ma ? -ma : a;
    b = b > mb ? mb : b < -mb ? -mb : b;
    dx = a * hx + b * hz;
    dz = a * hz - b * hx;
    C.vx += dx;
    C.vz += dz;
  } else {
    const d = Math.hypot(dx, dz),
      mx = 0.5 * GRAV * dt;
    if (d < 1e-4) return;
    if (d > mx) {
      dx *= mx / d;
      dz *= mx / d;
    }
    top.vx += dx;
    top.vz += dz;
  }
  const k = (top === C ? TR.P.m : top.m) / (under === C ? TR.P.m : under.m);
  if (under === C) {
    C.vx -= dx * k * 0.5;
    C.vz -= dz * k * 0.5;
  } else if (under.state == 1) {
    under.vx -= dx * k;
    under.vz -= dz * k;
  }
}
/* the two are stacked: one rides the other, or did less than half a second ago and may still hang over it (the tail of a car that just drove off a roof) */
const trStacked = (a, b) => a.rf === b || b.rf === a || (a.rfL === b && C.t - a.rfLt < 0.5) || (b.rfL === a && C.t - b.rfLt < 0.5);
/* the player against every car near it (called from the fixed-step loop, 120 Hz) */
/* shielded: just respawned (the 2.5-3 s shield): you still pass through traffic and cops, but a racer is solid, so you and a racer never drive through each other (no damage to you, the shield sees to that) */
function trPlayerCollide(shielded) {
  if (!TR.on || !TR.nAlive) return;
  const P = TR.P;
  trPlayerSync();
  const cx = Math.floor(C.x / 48),
    cz = Math.floor(C.z / 48),
    cars = TR.cars,
    st = ++TR.stamp;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const k = (Math.imul(cx + a + 4096, 73856093) ^ Math.imul(cz + b + 4096, 19349663)) & 4095;
      for (let q = TR.head[k]; q >= 0; q = cars[q].nxt) {
        const c = cars[q];
        if (c.stamp === st || !c.alive) continue;
        c.stamp = st;
        if (shielded && (!(c.kind == 2 && c.race) || (typeof window != 'undefined' && window.__botGhost))) continue; /* (__botGhost: the story test bots keep a shield on to ride through racers) */
        const dx = c.x - C.x,
          dz = c.z - C.z;
        if (dx * dx + dz * dz > 36) continue;
        /* (batch 110) one on top of the other: the roof carries it (carStep, racerStep, trTumble); here only the friction between them */
        if (trStacked(C, c)) {
          if (C.rf === c || c.rf === C) trRoofRide(C.rf === c ? C : c, C.rf === c ? c : C, 1 / 120);
          continue;
        }
        if ((!C.grounded && C.y >= trTop(c) - 0.45) || ((c.air || c.rf) && c.y - (c.state == 1 ? trRestH(c) : 0) >= C.y + PL_H - 0.45)) continue; /* coming down on it from above: it lands, it is not shoved */
        if (Math.abs(c.y - C.y) > 2.2) continue;
        if (c.hitT > C.t) c.hitT = -9; /* (a time from before your clock was reset is no recent touch) */
        trBody(BA, {x: C.x, z: C.z, yaw: C.yaw, state: 1, vx: C.vx, vz: C.vz, om: C.wyaw, m: P.m, hl: P.hl, hw: P.hw});
        trBody(BB, c);
        /* (batch 136) a racer spinning out or just getting going again after one is HELPLESS: tyres loose, nobody driving it into you. You shove it out of
           the way like a car of its own weight (it was 60 % heavier, held its speed into you and pushed you back: "it becomes a wall") */
        const helpless = c.kind == 2 && c.state == 3 && (c.spinT > 0 || c.recT > 0);
        if (c.kind == 2 && c.state == 3 && !helpless) {
          BB.m *= 1.6;
          BB.I *= 1.6;
        } /* a racer is HEAVY in a fight with you: it trades blows as a car 60 % heavier */
        if (!trObb(BA, BB)) continue;
        const pvx = C.vx,
          pvz = C.vz;
        const e = trResolve(BA, BB, 0.1, 0.45);
        /* cars crumple into each other instead of bouncing off (restitution .26 -> .1), and grind along each other more (friction .32 -> .45) */ if (
          HIT.vn > 0
        ) {
          /* the player: velocity and a share of the spin (the driving model keeps its own yaw) */
          C.vx = BA.vx;
          C.vz = BA.vz;
          C.wyaw += clamp(BA.om - C.wyaw, -1.6, 1.6) * 0.55;
          {
            const f1 = C.t - (c.hitT || -9) > 0.4 ? 1 : 0,
              dv = (HIT.jn || 0) / P.m,
              ln = HIT.nx * Math.cos(C.yaw) + HIT.nz * Math.sin(C.yaw),
              fn = HIT.nx * Math.sin(C.yaw) - HIT.nz * Math.cos(C.yaw);
            C.jrv = (C.jrv || 0) + clamp(-ln * (0.45 * f1 + dv * 0.9), -4, 4);
            C.jpv = (C.jpv || 0) + clamp(fn * (0.3 * f1 + dv * 0.6), -2.6, 2.6);
          } /* the body rocks with the hit */
          /* a bump from a racer or a cop does not stop you: you keep at least 90 % of your forward speed unless you hit it nose first */ if (
            c.kind == 1 ||
            c.kind == 2
          ) {
            const hf = Math.sin(C.yaw),
              hz = -Math.cos(C.yaw),
              f0 = pvx * hf + pvz * hz,
              f1 = C.vx * hf + C.vz * hz,
              nose = -(HIT.nx * hf + HIT.nz * hz);
            const fresh = C.t - (c.hitT || -9) > 0.4,
              floor = fresh ? f0 * 0.55 : f0 - 0.025;
            if (f0 > 5 && (nose < 0.7 || helpless) && f1 < floor) {
              const add = floor - f1;
              C.vx += hf * add;
              C.vz += hz * add;
            }
            /* WEIGHT: a bump trades momentum by the two cars' real masses (you lose speed into a car you hit, a heavier car shoves you harder); only a loss of more than 45 % in one touch is stopped, and leaning on each other costs almost nothing */ if (
              fresh &&
              HIT.vn > 0.8
            ) {
              if (typeof audioBang == 'function') audioBang(0.18 + HIT.vn / 14);
              C.shake = Math.min(1, C.shake + 0.08 + HIT.vn * 0.05);
              C.bob = -Math.min(0.16, 0.02 + HIT.vn * 0.01);
              if (typeof sparkAt == 'function' && HIT.vn > 1.5)
                sparkAt(
                  HIT.cx,
                  C.y + 0.45,
                  HIT.cz,
                  HIT.nx,
                  HIT.nz,
                  Math.min(22, 4 + Math.round(HIT.vn * 1.2)),
                  Math.min(12, 2 + HIT.vn * 0.6)
                );
            } /* small low-speed bumps thud too (from 2 mph closing speed; it took 6 mph) */ else if (!fresh) {
              /* GRINDING: cars rubbing side by side throw a stream of sparks and scrape (every 0.1 s), however fast you are going */ const rvx =
                  pvx - c.vx,
                rvz = pvz - c.vz,
                slide = Math.abs(rvx * -HIT.nz + rvz * HIT.nx);
              C.grT = (C.grT || 0) - 1 / 120;
              if (slide > 1.5 && C.grT <= 0) {
                C.grT = 0.1;
                if (typeof sparkAt == 'function')
                  sparkAt(
                    HIT.cx,
                    C.y + 0.4,
                    HIT.cz,
                    HIT.nx,
                    HIT.nz,
                    Math.min(10, 2 + Math.round(slide * 0.5)),
                    Math.min(9, 2 + slide * 0.3)
                  );
                if (typeof audioBang == 'function') audioBang(0.12 + Math.min(0.25, slide / 60));
                C.shake = Math.min(1, C.shake + 0.05);
              }
            }
          }
          /* only the first touch of a contact costs a little; leaning on each other costs nothing */ C.x = BA.x;
          C.z = BA.z;
          const vn = HIT.vn;
          if (c.kind == 0 && vn > 3 && C.t - (c.hitT || -9) > 0.4 && typeof audioBang == 'function') audioBang(vn / 16);
          if (c.kind == 0 && vn > 2 && !(c.hornT > 0) && C.t - (c.hitT || -9) > 0.4) c.hornT = 0.35 + (c.seed % 4) * 0.08; /* (batch 107) the driver you hit leans on the horn (a sound only) */
          C.hit = Math.max(C.hit, vn);
          C.shake = Math.min(1, C.shake + vn * 0.04);
          C.flash = Math.max(C.flash, Math.min(0.25, vn * 0.01));
          /* RAMMING a racer or a cop (you drive into it) costs you nothing, at any speed: no damage, no roll, no crash movie; their rams on you still hurt */
          const ram = (c.kind == 1 || c.kind == 2) && -(C.vx * HIT.nx + C.vz * HIT.nz) > 2.5;
          if (!ram) impactAdd(3, vn, e, c.m, HIT.cx, HIT.cz, HIT.nx, HIT.nz);
          if (C.t - c.hitT > 0.5) TR.stat.hits++;
          const hnx = HIT.nx,
            hnz = HIT.nz;
          /* WHO WAS AT FAULT: only a crash YOU drive into is a crime. The normal points from the car to you: your speed into it against its speed into you */
          const pin = -(pvx * HIT.nx + pvz * HIT.nz) + 0,
            cin = c.state == 0 ? Math.sin(c.yaw) * c.v * HIT.nx - Math.cos(c.yaw) * c.v * HIT.nz : c.vx * HIT.nx + c.vz * HIT.nz,
            fault =
              pin > 2.5 &&
              pin > cin &&
              !(
                c.state == 0 &&
                c.L &&
                c.L.kind != 0
              ); /* (a car caught turning across you, pulling out of a side road, is to blame, not you: after the batch 13-16 towns' new junctions) */
          const was = c.state;
          if (c.kind == 1) copRammed(c, e, fault);
          else if (fault && e > 5000) copTrigger(e > 70000 ? 2 : 1, 'crash'); /* crashing into a car is a crime */
          TR.hitP = 1;
          TR.hitF = fault ? 1 : 0;
          TR.rRam = c.kind == 2 && !helpless && cin > pin + 8 && cin > pin * 1.5;
          /* A RACER THAT LEANS OR SWINGS INTO YOU PUSHES YOU: away from it by how hard it came in (a door slam moves you over most of a lane), and a car leaning on you keeps shoving you while it does */
          const nsg = (C.x - c.x) * HIT.nx + (C.z - c.z) * HIT.nz < 0 ? -1 : 1,
            pnx = HIT.nx * nsg,
            pnz = HIT.nz * nsg; /* the contact normal, turned to point from it to you (its sign is not to be trusted here) */
          if (c.kind == 2 && c.state == 3 && !TR.rRam && !helpless) {
            const rvn = c.vx * pnx + c.vz * pnz,
              pvn = C.vx * pnx + C.vz * pnz,
              fresh2 = C.t - (c.hitT || -9) > 0.4;
            /* it is heavy: you get out of its way at least as fast as it is coming into you, and a fresh slam throws you on further */
            if (rvn > 0.4 && rvn + (fresh2 ? 2.5 : 0) > pvn) {
              const add = Math.min(9, rvn + (fresh2 ? 1.8 + rvn * 0.5 : 0) - pvn);
              C.vx += pnx * add;
              C.vz += pnz * add;
              if (fresh2) {
                const lat3 = pnx * Math.cos(C.yaw) + pnz * Math.sin(C.yaw);
                C.wyaw += clamp(lat3 * rvn * 0.06, -0.6, 0.6);
                C.shake = Math.min(1, C.shake + 0.12 + rvn * 0.03);
              }
            }
          }
          if (c.kind == 2 && cin > 3) {
            C.hitByT = C.t;
            C.hitBy = (c.race && c.race.name) || 'A RACER';
          }
          TR.pin = HIT.vn;
          if (TR.rRam) {
            /* a racer that rams YOU knocks you about the way you knock it: a real shove sideways and a spin */ const k = Math.min(
                1,
                cin / 18
              ),
              rx = Math.cos(C.yaw),
              rz = Math.sin(C.yaw),
              fx2 = Math.sin(C.yaw),
              fz2 = -Math.cos(C.yaw),
              cl = HIT.cx - C.x,
              cz2 = HIT.cz - C.z,
              along = cl * fx2 + cz2 * fz2,
              lat2 = HIT.nx * rx + HIT.nz * rz,
              sp = Math.sign((along < 0 ? 1 : -1) * (lat2 || 1));
            C.wyaw += sp * (1.6 + 2.8 * k);
            {
              const ddx = C.x - c.x,
                ddz = C.z - c.z,
                dl = Math.hypot(ddx, ddz) || 1;
              C.vx += (ddx / dl) * cin * 0.3;
              C.vz += (ddz / dl) * cin * 0.3;
            }
            /* pushed AWAY from the racer (the contact normal's sign was backwards: a shove from behind slowed you down) */ C.shake =
              Math.min(1, C.shake + 0.5);
            /* a hard hit on your rear quarter spins you out (the tyres let go for a second) */ if (
              along < -0.3 &&
              Math.abs(lat2) > 0.6 &&
              cin > 12
            )
              (C.spinT = 4), (C.spinM = 1); /* (batch 133) a real spin-out (40_car.js): it ends when the car has nearly stopped or stopped spinning */
          }
          /* only a real PIT (a side-on hit at your back corner), and only briefly: a straight shove from behind just pushes you on */ trBack(
            BB,
            c,
            e
          );
          TR.hitP = 0;
          TR.rRam = 0;
          /* (batch 117) A SLOW OR SPINNING RACER SLIDES OFF YOUR NOSE: one that stays on your car for over a third of a second (spun round in front of you, or
             crawling) is slid off to the side it is already on, as a spinning car glances off a bumper, instead of being carried along on it */
          if (c.kind == 2 && c.state == 3) {
            const gap = C.t - (c.hitT ?? -9);
            c.lean = gap >= 0 && gap < 0.05 ? (c.lean || 0) + gap : 0;
            if (c.lean > (helpless ? 0.12 : 0.35) && (c.spinT > 0 || c.v < 6 || helpless)) {
              const rx = Math.cos(C.yaw),
                rz = Math.sin(C.yaw),
                sg = (c.x - C.x) * rx + (c.z - C.z) * rz >= 0 ? 1 : -1,
                lat = ((c.vx - C.vx) * rx + (c.vz - C.vz) * rz) * sg;
              if (lat < 3.5) {
                c.kx = (c.kx || 0) + rx * sg * (3.5 - lat);
                c.kz = (c.kz || 0) + rz * sg * (3.5 - lat);
                c.loose = Math.max(c.loose || 0, 0.5);
              }
            }
          }
          c.hitT = C.t;
          if (e > 50000) {
            c.pHitT = C.t;
            c.pHitE = e;
          } /* a real slam (50 kJ: about 30 mph into its side or its tail), not a tap (a 20 mph side bump is 21 kJ and armed it) */ /* only a real hit (not a brush) arms the aftertouch */
          /* when you last touched it: if it crashes in the next 4 s, that is your takedown */ if (was !== 1 && c.state == 1) {
            c.byP = 1;
            evTakedown(c);
            boostTakedown(c);
          }
          if (fault && c.kind == 0 && was == 0 && c.state == 1) copTrigger(2, 'wreck');
          if (!PHYS.classic && !ram) {
            TUM.preV = Math.hypot(pvx, pvz);
            tumbleFromCar(hnx, hnz, vn, e, c.m);
            TUM.preV = 0;
          }
        } else {
          C.x = BA.x;
          C.z = BA.z;
          c.x = BB.x;
          c.z = BB.z;
        }
      }
    }
}
/* wreck against car / wreck against wreck (not the player) */
function trCarCollide() {
  const cars = TR.cars;
  for (let i = 0; i < TRN; i++) {
    const a = cars[i];
    if (!a.alive) continue;
    const cx = Math.floor(a.x / 48),
      cz = Math.floor(a.z / 48),
      st = ++TR.stamp;
    a.stamp = st;
    for (let p = -1; p <= 1; p++)
      for (let q = -1; q <= 1; q++) {
        const k = (Math.imul(cx + p + 4096, 73856093) ^ Math.imul(cz + q + 4096, 19349663)) & 4095;
        for (let n = TR.head[k]; n >= 0; n = cars[n].nxt) {
          const b = cars[n];
          if (b.stamp === st || !b.alive || b.i <= a.i) continue;
          b.stamp = st;
          const dx = b.x - a.x,
            dz = b.z - a.z;
          if (dx * dx + dz * dz > 40 || Math.abs(a.y - b.y) > 2.2) continue;
          if (trStacked(a, b)) {
            if (a.rf === b || b.rf === a) trRoofRide(a.rf === b ? a : b, a.rf === b ? b : a, 1 / 60);
            continue;
          } /* (batch 110) stacked: the friction between them only */
          if ((a.air && a.y - (a.state == 1 ? trRestH(a) : 0) >= trTop(b) - 0.45) || (b.air && b.y - (b.state == 1 ? trRestH(b) : 0) >= trTop(a) - 0.45)) continue;
          trBody(BA, a);
          trBody(BB, b);
          if (!trObb(BA, BB)) continue;
          if (a.state == 0 && b.state == 0 && (TR.t - a.crT > 1.5 || TR.t - b.crT > 1.5)) {
            a.crT = b.crT = TR.t;
            TR.stat.aiCrash++;
            if (TR.onCrash) TR.onCrash(a, b);
          }
          const e = trResolve(BA, BB, 0.1, 0.42);
          if (HIT.vn > 0 && HIT.vn < 4 && a.state == 0 && b.state == 0 && a.kind == 0 && b.kind == 0) {
            for (const [c, B] of [
              [a, BA],
              [b, BB]
            ]) {
              const hx = Math.sin(c.yaw),
                hz = -Math.cos(c.yaw);
              c.x = B.x;
              c.z = B.z;
              c.v = Math.max(0, Math.min(c.v, B.vx * hx + B.vz * hz));
            }
          } else if (HIT.vn > 0) {
            trBack(BA, a, e);
            trBack(BB, b, e);
            if (e > 2500) {
              a.hitT = b.hitT = C.t; /* (batch 117) on YOUR clock, as every reader of hitT counts it: it was the traffic clock, so after a racer bumped a car every touch of yours counted as one long lean (no fresh hit) and it kept pressing its speed into you */
            }
          } else {
            a.x = BA.x;
            a.z = BA.z;
            b.x = BB.x;
            b.z = BB.z;
          }
        }
      }
  }
}
