'use strict';
/* ===== (batch 131) ONLINE: drive with a friend =====
   Two phones, peer to peer (WebRTC through PeerJS, assets/lib/peerjs.min.js, MIT). One taps ONLINE in the pause console, then HOST: the game shows a 4-letter code.
   The other types the code and taps JOIN. PeerJS's free public server only introduces the two phones; after that the cars go straight from phone to phone.
   Both phones build the same county (the world is seeded), so only the cars are sent: where each one is, about 15 times a second, smoothed on the other side
   (drawn 110 ms in the past, between the two nearest updates). Traffic, cops and the AI racers stay each phone's own.
   Your friend's car: drawn with the traffic car renderer (61_trafficgl.js trPrep takes netCars()) as the nearest body the traffic has to their car, in their colour,
   with their name over it, a pink dot on the minimap and the world map. It does not collide yet (you drive through each other).
   RACES TOGETHER: while connected, START on an event asks your friend first (RACE INVITE: JOIN / NO). If they join, both phones start the event at the same moment
   (the half round trip is taken off the guest's wait); each runs its own AI racers. When both have finished, the side feed says who won and by how much.
   Off GitHub Pages (or with no network) the ONLINE panel just says it could not connect; nothing else changes.
   Tests: ?peerhost=localhost&peerport=9000 points at a local PeerServer (tests/rnet2.js). Codes come from crypto, not from the simulation's generator. */
const NET = {on: false, role: '', code: '', peer: null, conn: null, name: '', them: null, car: null, buf: [], koff: null, rtt: 120, sendI: 0, pingI: 0, lastRx: 0,
  status: '', wait: null, inv: null, race: null, ui: null, hiKey: ''};
const NET_PFX = 'racerx-',
  NET_AB = 'ABCDEFGHJKMNPQRSTVWXYZ',
  NET_COL = '#ff4fd8';
try {
  NET.name = (localStorage.getItem('racer.name') || '').slice(0, 12);
} catch (e) {}
function netOpts() {
  const q = new URLSearchParams(location.search),
    o = {debug: 0, config: {iceServers: [{urls: 'stun:stun.l.google.com:19302'}, {urls: 'stun:stun1.l.google.com:19302'}]}};
  if (q.get('peerhost')) {
    o.host = q.get('peerhost');
    o.port = +(q.get('peerport') || 9000);
    o.secure = q.get('peersecure') == '1';
    o.path = '/';
  }
  return o;
}
function netCode() {
  const a = new Uint8Array(4);
  try {
    crypto.getRandomValues(a);
  } catch (e) {
    const t = Date.now();
    for (let i = 0; i < 4; i++) a[i] = (t >> (i * 5)) & 255;
  }
  return Array.from(a, v => NET_AB[v % NET_AB.length]).join('');
}
function netMyName() {
  return (NET.name || 'PLAYER').toUpperCase();
}
function netStatus(s) {
  NET.status = s;
  netUiSync();
}
/* ---------- connecting ---------- */
function netHost() {
  netLeave(1);
  if (typeof Peer != 'function') return netStatus('Online needs the internet (the connection library did not load).');
  NET.role = 'host';
  NET.code = netCode();
  netStatus('Getting a code…');
  let p;
  try {
    p = NET.peer = new Peer(NET_PFX + NET.code.toLowerCase(), netOpts());
  } catch (e) {
    return netStatus('Could not start online: ' + e.message);
  }
  p.on('open', () => netStatus('Code ' + NET.code + '. Tell your friend to tap JOIN and type it in.'));
  p.on('connection', c => {
    if (NET.conn && NET.conn.open) {
      c.on('open', () => {
        c.send({t: 'full'});
        setTimeout(() => c.close(), 500);
      });
      return;
    }
    netUse(c);
  });
  p.on('error', e => {
    if (e.type == 'unavailable-id' && NET.role == 'host') return netHost(); /* the code is taken: another one */
    netStatus(netErr(e));
  });
  p.on('disconnected', () => {
    if (NET.peer === p && !p.destroyed) p.reconnect(); /* the introducing server dropped us: the friend can still reach us once it is back */
  });
}
function netJoin(code) {
  code = String(code || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  if (code.length != 4) return netStatus('The code is 4 letters.');
  netLeave(1);
  if (typeof Peer != 'function') return netStatus('Online needs the internet (the connection library did not load).');
  NET.role = 'guest';
  NET.code = code;
  netStatus('Looking for ' + code + '…');
  let p;
  try {
    p = NET.peer = new Peer(netOpts());
  } catch (e) {
    return netStatus('Could not start online: ' + e.message);
  }
  p.on('open', () => {
    const c = p.connect(NET_PFX + code.toLowerCase(), {serialization: 'json', reliable: true});
    netUse(c);
    setTimeout(() => {
      if (NET.conn === c && !c.open) netStatus('No answer from ' + code + '. Check the code, or try Wi-Fi on both phones.');
    }, 15000);
  });
  p.on('error', e => netStatus(e.type == 'peer-unavailable' ? 'No game with the code ' + code + '. Check it with your friend.' : netErr(e)));
}
function netErr(e) {
  const t = e && e.type;
  if (t == 'network' || t == 'server-error' || t == 'socket-error' || t == 'socket-closed') return 'Could not reach the online server. Check the internet and try again.';
  if (t == 'browser-incompatible') return 'This browser cannot do online play.';
  return 'Online error: ' + ((e && (e.type || e.message)) || 'unknown');
}
function netUse(c) {
  NET.conn = c;
  c.on('open', () => {
    NET.on = true;
    NET.lastRx = performance.now();
    NET.buf = [];
    NET.koff = null;
    NET.hiKey = '';
    netHi();
    clearInterval(NET.sendI);
    clearInterval(NET.pingI);
    NET.sendI = setInterval(netSend, 66);
    NET.pingI = setInterval(netPing, 2000);
    netStatus('Connected. Close this and drive.');
  });
  c.on('data', m => netMsg(m));
  c.on('close', () => {
    if (NET.conn !== c) return;
    const n = NET.them && NET.them.name;
    netDrop();
    netStatus(n ? n + ' left.' : 'Disconnected.');
    if (n) safeToast(n + ' LEFT', 2.5);
  });
  c.on('error', () => {});
}
/* the connection is gone (the peer object stays: a host keeps its code for the next join) */
function netDrop() {
  clearInterval(NET.sendI);
  clearInterval(NET.pingI);
  NET.on = false;
  NET.conn = null;
  NET.them = null;
  NET.car = null;
  NET.buf = [];
  NET.wait = null;
  NET.inv = null;
  NET.race = null;
  if (EV.card && EV.card.net) EV.card = null;
}
function netLeave(quiet) {
  try {
    if (NET.conn) NET.conn.close();
  } catch (e) {}
  netDrop();
  try {
    if (NET.peer) NET.peer.destroy();
  } catch (e) {}
  NET.peer = null;
  NET.role = '';
  NET.code = '';
  if (!quiet) netStatus('');
}
function netTx(m) {
  const c = NET.conn;
  if (c && c.open)
    try {
      c.send(m);
    } catch (e) {}
}
/* who I am and what I drive (sent again when the car or its paint changes) */
function netHi() {
  const d = typeof CAR_ROSTER != 'undefined' && CAR_ROSTER[CARSEL.cur],
    p = CARM.paint ? Array.from(CARM.paint, v => Math.round(v * 1000) / 1000) : [0.5, 0.05, 0.05],
    key = (d ? d.id : '') + p.join(',') + netMyName();
  if (key == NET.hiKey) return;
  NET.hiKey = key;
  netTx({t: 'hi', name: netMyName(), car: d ? d.id : '', paint: p, v: typeof RACER_VER != 'undefined' ? RACER_VER : ''});
}
const netR2 = v => Math.round(v * 100) / 100;
/* my car's pose in the traffic renderer's angles (61_trafficgl.js: roll, then pitch, then yaw), taken from the matrix the game draws my car with, so a tumble
   (TUM: a free rigid body, 42_tumble.js) goes over as it is: a roll onto the roof, a flip, a spin (batch 132) */
const _netM = new Float32Array(16);
function netMyPose() {
  const o = carPose(_netM, 1, 1, 0, 1);
  return {x: o[12], y: o[13], z: o[14], a: Math.atan2(-o[8], o[10]), p: Math.asin(clamp(-o[9], -1, 1)), r: Math.atan2(o[1], o[5])}; /* (the traffic body's z axis is mine reversed: its rotation (61_trafficgl rt) mirrors z) */
}
function netSend() {
  if (!NET.on) return;
  if (((NET.k = (NET.k | 0) + 1) & 15) == 0) netHi();
  const q = netMyPose(),
    d = typeof CAR_ROSTER != 'undefined' && CAR_ROSTER[CARSEL.cur];
  netTx({t: 's', ts: Math.round(performance.now()), x: netR2(q.x), y: netR2(q.y), z: netR2(q.z), a: Math.round(q.a * 1000) / 1000, p: Math.round(q.p * 1000) / 1000,
    r: Math.round(q.r * 1000) / 1000, v: netR2(C.speed || 0), b: C.braking ? 1 : 0, tm: TUM.on ? 1 : 0, sh: C.shield > 0 || CC.on ? 1 : 0, m: d && d.real ? d.real.kg || 1400 : 1400});
  if (performance.now() - NET.lastRx > 12000 && NET.conn) {
    const c = NET.conn;
    netStatus('Lost the connection.');
    try {
      c.close();
    } catch (e) {}
  }
}
function netPing() {
  netTx({t: 'p', a: performance.now()});
}
function netMsg(m) {
  if (!m || typeof m != 'object') return;
  const now = performance.now();
  NET.lastRx = now;
  const fin = v => typeof v == 'number' && isFinite(v); /* (batch 139) a broken or tampered message is dropped, never half used */
  if (m.t == 's') {
    if (!NET.them || !['ts', 'x', 'y', 'z', 'a', 'p', 'r', 'v'].every(k => fin(m[k])) || Math.abs(m.x) > 1e5 || Math.abs(m.z) > 1e5 || Math.abs(m.y) > 1e4) return;
    const k = now - m.ts;
    NET.koff = NET.koff == null ? k : Math.min(k, NET.koff + 0.02 * 66); /* the smallest delay seen, creeping up slowly so a clock drift is followed */
    NET.buf.push(m);
    if (NET.buf.length > 40) NET.buf.shift();
  } else if (m.t == 'hi') {
    const was = NET.them;
    NET.them = {name: String(m.name || 'FRIEND').slice(0, 12).toUpperCase(), car: String(m.car || ''), paint: Array.isArray(m.paint) && m.paint.length >= 3 && m.paint.slice(0, 3).every(fin) ? m.paint.slice(0, 3).map(v => clamp(v, 0, 1)) : null};
    NET.car = netMakeCar(NET.them);
    if (!was) {
      safeToast(NET.them.name + ' IS HERE', 2.5);
      netStatus('Connected to ' + NET.them.name + '. Close this and drive.');
    }
  } else if (m.t == 'p') netTx({t: 'q', a: m.a});
  else if (m.t == 'q') {
    if (fin(m.a) && now - m.a >= 0 && now - m.a < 1e4) NET.rtt = NET.rtt * 0.7 + (now - m.a) * 0.3;
  }
  else if (m.t == 'full') netStatus('That game already has two players.');
  else if (m.t == 'inv') netGotInvite(m);
  else if (m.t == 'acc') netAccepted(m);
  else if (m.t == 'inv0') {
    /* they started alone or cancelled */
    if (NET.inv && NET.inv.id == m.id) {
      NET.inv = null;
      if (EV.card && EV.card.net) EV.card = null;
      safeToast(NET.them.name + ' CANCELLED', 2);
    }
  }
  else if (m.t == 'dec') netDeclined(m);
  else if (m.t == 'go') netGo(m);
  else if (m.t == 'fin') netGotFin(m);
}
/* ---------- your friend's car ---------- */
/* the traffic body nearest to their car: the same playable car if the racers have it, the same Close Call body, else the racer car nearest in top speed */
function netType(id) {
  if (typeof RACER_POOL != 'undefined') {
    const p = RACER_POOL.find(q => q.id == id);
    if (p) return p.type;
  }
  let k = TTYPES.findIndex(t => t.n == id && !t.cop);
  if (k >= 0) return k;
  const d = typeof CAR_ROSTER != 'undefined' && CAR_ROSTER.find(q => q.id == id),
    top = d && d.real ? d.real.top : 70;
  if (typeof RACER_POOL != 'undefined' && RACER_POOL.length) {
    let b = RACER_POOL[0];
    for (const p of RACER_POOL) if (Math.abs(p.top - top) < Math.abs(b.top - top)) b = p;
    return b.type;
  }
  return 0;
}
function netMakeCar(th) {
  let col = 3;
  if (th.paint && th.paint.length >= 3) {
    let bd = 1e9;
    TCOLS.forEach((c, k) => {
      const d = (c[0] - th.paint[0]) ** 2 + (c[1] - th.paint[1]) ** 2 + (c[2] - th.paint[2]) ** 2;
      if (d < bd) {
        bd = d;
        col = k;
      }
    });
  }
  const old = NET.car;
  return {alive: true, net: 1, type: netType(th.car), col, x: old ? old.x : 0, y: old ? old.y : -999, z: old ? old.z : 0, px: 0, py: 0, pz: 0, yaw: 0, pyaw: 0,
    pitch: 0, roll: 0, v: 0, brake: 0, dn: null, dmg: 0, pf: 0, seen: 0};
}
/* where their car is NOW (batch 132; it was drawn 110 ms in the past, which put it metres behind where it really was at speed: no good for bumping into each other).
   Their newest update is carried forward to their present moment (their clock: now, less the smallest delay seen, plus half the round trip) with the speed and the turn
   rate of their last two updates; the car on screen follows that target smoothly: it moves on at its own speed every frame and closes 10 % of the gap per 1/100 s, so
   a late or early update never makes it jump (more than 8 m off, or a reset after a crash, and it is simply put there). */
function netTarget(c) {
  const B = NET.buf,
    L = B[B.length - 1];
  let P = null;
  for (let j = B.length - 2; j >= 0; j--)
    if (L.ts - B[j].ts >= 45) {
      P = B[j];
      break;
    }
  let vx = 0,
    vy = 0,
    vz = 0,
    w = 0;
  if (P) {
    const dt = (L.ts - P.ts) / 1000;
    if (Math.hypot(L.x - P.x, L.z - P.z) < 30 * Math.max(1, dt * 4)) {
      vx = (L.x - P.x) / dt;
      vy = (L.y - P.y) / dt;
      vz = (L.z - P.z) / dt;
      w = angd(L.a, P.a) / dt;
    }
  }
  const T = performance.now() - NET.koff + Math.min(250, NET.rtt * 0.5),
    e = clamp((T - L.ts) / 1000, 0, 0.35);
  c.vx = vx;
  c.vz = vz;
  c.vy = vy;
  c.om = clamp(w, -8, 8);
  c.tx = L.x + vx * e;
  c.ty = L.y + vy * e;
  c.tz = L.z + vz * e;
  c.ta = L.a + c.om * e;
  return L;
}
function netPose() {
  const c = NET.car,
    B = NET.buf;
  if (!c || !B.length || NET.koff == null) return null;
  const now = performance.now(),
    dt = c.lt ? Math.min(0.1, (now - c.lt) / 1000) : 0;
  if (c.lt && dt < 0.001) return c; /* already placed this frame */
  c.lt = now;
  const L = netTarget(c);
  if (!c.seen || Math.hypot(c.tx - c.x, c.tz - c.z) > 8 || Math.abs(c.ty - c.y) > 6) {
    c.x = c.tx;
    c.y = c.ty;
    c.z = c.tz;
    c.yaw = c.ta;
    c.pitch = L.p;
    c.roll = L.r;
  } else {
    const k = 1 - Math.exp(-dt * 10.5),
      kr = 1 - Math.exp(-dt * 16);
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.z += c.vz * dt;
    c.yaw += c.om * dt;
    c.x += (c.tx - c.x) * k;
    c.y += (c.ty - c.y) * k;
    c.z += (c.tz - c.z) * k;
    c.yaw += angd(c.ta, c.yaw) * k;
    c.pitch += angd(L.p, c.pitch) * kr;
    c.roll += angd(L.r, c.roll) * kr;
  }
  c.v = Math.hypot(c.vx, c.vz);
  c.brake = L.b;
  c.tum = L.tm;
  c.sh = L.sh;
  c.m = L.m || 1400;
  c.px = c.x;
  c.py = c.y;
  c.pz = c.z;
  c.pyaw = c.yaw;
  c.seen = 1;
  return c;
}
/* (batch 132) BUMPING INTO EACH OTHER: every physics step (worldStep, 120 Hz) my car against theirs, as the traffic does it (trObb / trResolve, the same
   crumple and grind), but only MY car is moved: their phone does the same for theirs, so each side sees the hit. Not while either of us is shielded after a reset
   or in a crash movie. A fresh hit thuds, sparks, rocks the body and dents (impactAdd, source 3: a big one can still roll you). */
const NBB = {x: 0, z: 0, yaw: 0, vx: 0, vz: 0, om: 0, m: 1, I: 1, hl: 1, hw: 1};
function netCollide(shielded) {
  const c = NET.car;
  if (!NET.on || !c || !c.seen) return;
  if (c.kx || c.kz) {
    /* the shove: moves their car on my screen, fading in about half a second (netPose then eases it back to where their phone says it is) */
    c.x += c.kx / 120;
    c.z += c.kz / 120;
    const f = 0.985;
    c.kx = Math.abs(c.kx * f) < 0.05 ? 0 : c.kx * f;
    c.kz = Math.abs(c.kz * f) < 0.05 ? 0 : c.kz * f;
  }
  if (shielded || c.sh || CC.on || GAME.state) return;
  const dx = c.x - C.x,
    dz = c.z - C.z;
  if (dx * dx + dz * dz > 49 || Math.abs(c.y - C.y) > 2.2) return;
  const P = TR.P,
    T = TTYPES[c.type] || TTYPES[0];
  trPlayerSync();
  trBody(BA, {x: C.x, z: C.z, yaw: C.yaw, state: 1, vx: C.vx, vz: C.vz, om: C.wyaw, m: P.m, hl: P.hl, hw: P.hw});
  trBody(NBB, {x: c.x, z: c.z, yaw: c.yaw, state: 1, vx: (c.vx || 0) + (c.kx || 0), vz: (c.vz || 0) + (c.kz || 0), om: c.om || 0, m: c.m || 1400, hl: T.hl, hw: T.hw});
  if (!trObb(BA, NBB)) return;
  const pvx = C.vx,
    pvz = C.vz,
    e = trResolve(BA, NBB, 0.12, 0.45);
  if (!(HIT.vn > 0)) return;
  /* their car is shoved on my screen at once (a push that fades in half a second), so it does not stand there like a wall until their phone's own answer arrives */
  c.kx = (c.kx || 0) + clamp(NBB.vx - ((c.vx || 0) + (c.kx || 0)), -25, 25);
  c.kz = (c.kz || 0) + clamp(NBB.vz - ((c.vz || 0) + (c.kz || 0)), -25, 25);
  c.x = NBB.x;
  c.z = NBB.z;
  C.vx = BA.vx;
  C.vz = BA.vz;
  C.x = BA.x;
  C.z = BA.z;
  C.wyaw += clamp(BA.om - C.wyaw, -1.6, 1.6) * 0.55;
  const fresh = C.t - (NET.hitT || -9) > 0.4 || NET.hitT > C.t,
    vn = HIT.vn;
  if (fresh) {
    NET.hitT = C.t;
    const ln = HIT.nx * Math.cos(C.yaw) + HIT.nz * Math.sin(C.yaw),
      fn = HIT.nx * Math.sin(C.yaw) - HIT.nz * Math.cos(C.yaw),
      dv = (HIT.jn || 0) / P.m;
    C.jrv = (C.jrv || 0) + clamp(-ln * (0.45 + dv * 0.9), -4, 4);
    C.jpv = (C.jpv || 0) + clamp(fn * (0.3 + dv * 0.6), -2.6, 2.6);
    if (vn > 0.8) {
      if (typeof audioBang == 'function') audioBang(0.18 + vn / 14);
      if (typeof sparkAt == 'function' && vn > 1.5) sparkAt(HIT.cx, C.y + 0.45, HIT.cz, HIT.nx, HIT.nz, Math.min(22, 4 + Math.round(vn * 1.2)), Math.min(12, 2 + vn * 0.6));
      C.bob = -Math.min(0.16, 0.02 + vn * 0.01);
    }
    impactAdd(3, vn, e, c.m || 1400, HIT.cx, HIT.cz, HIT.nx, HIT.nz);
  } else {
    /* rubbing side by side: sparks and a scrape every 0.1 s */
    const slide = Math.abs((pvx - (c.vx || 0)) * -HIT.nz + (pvz - (c.vz || 0)) * HIT.nx);
    NET.grT = (NET.grT || 0) - 1 / 120;
    if (slide > 1.5 && NET.grT <= 0) {
      NET.grT = 0.1;
      if (typeof sparkAt == 'function') sparkAt(HIT.cx, C.y + 0.4, HIT.cz, HIT.nx, HIT.nz, Math.min(10, 2 + Math.round(slide * 0.5)), Math.min(9, 2 + slide * 0.3));
      if (typeof audioBang == 'function') audioBang(0.12 + Math.min(0.25, slide / 60));
    }
  }
  C.hit = Math.max(C.hit, vn);
  C.shake = Math.min(1, C.shake + vn * 0.04);
}
const _netL = [];
/* (for trPrep) the cars to draw besides the traffic */
function netCars() {
  _netL.length = 0;
  if (NET.on && NET.car && netPose()) _netL.push(NET.car);
  return _netL;
}
/* the name over their car, and the ONLINE tag by the minimap */
function netHud(c, W_, H_, u) {
  if (!NET.on && !NET.peer) return;
  c.save();
  const mm = UI.mm;
  if (mm && !MENU.open && !CC.on) {
    const car = NET.car,
      tx = NET.on && NET.them ? '● ' + NET.them.name + (car && car.seen ? '  ' + fmtLen(Math.hypot(car.x - C.x, car.z - C.z)).toUpperCase() : '') : NET.role == 'host' ? '● CODE ' + NET.code : '● ONLINE';
    c.font = '700 ' + Math.round(u * 0.2) + 'px ' + UIF;
    c.textAlign = 'left';
    c.shadowColor = 'rgba(0,0,0,.8)';
    c.shadowBlur = 4;
    c.fillStyle = NET.on ? NET_COL : '#cfd6df';
    c.fillText(tx, mm.cx + mm.r + u * 0.22, mm.cy - mm.r + u * 0.28);
  }
  const car = NET.car;
  if (NET.on && car && car.seen && !UI.paused && !UI.mapOpen && !MENU.open) {
    const V = R.VP,
      d = Math.hypot(car.x - C.x, car.z - C.z),
      wy = car.y + 2.3,
      w = V[3] * car.x + V[7] * wy + V[11] * car.z + V[15];
    if (w > 1 && d < 900) {
      const nx = (V[0] * car.x + V[4] * wy + V[8] * car.z + V[12]) / w,
        ny = (V[1] * car.x + V[5] * wy + V[9] * car.z + V[13]) / w;
      if (Math.abs(nx) < 1.05 && Math.abs(ny) < 1.05) {
        const px = (nx * 0.5 + 0.5) * W_,
          py = (1 - (ny * 0.5 + 0.5)) * H_,
          k = Math.max(0.6, Math.min(1, 60 / Math.max(1, d) + 0.55)),
          t = NET.them.name;
        c.font = '800 ' + Math.round(u * 0.24 * k) + 'px ' + UIF;
        c.textAlign = 'center';
        const tw = c.measureText(t).width + u * 0.3 * k;
        c.shadowColor = 'rgba(0,0,0,.6)';
        c.shadowBlur = 5;
        c.fillStyle = NET_COL;
        rr(c, px - tw / 2, py - u * 0.36 * k, tw, u * 0.36 * k, u * 0.08);
        c.fill();
        c.shadowBlur = 0;
        c.fillStyle = '#fff';
        c.fillText(t, px, py - u * 0.1 * k);
        c.beginPath();
        c.moveTo(px - u * 0.08 * k, py);
        c.lineTo(px + u * 0.08 * k, py);
        c.lineTo(px, py + u * 0.1 * k);
        c.fillStyle = NET_COL;
        c.fill();
      }
    }
  }
  c.restore();
}
/* their dot on a map: px / pz turn world x / z into map units, r is the dot size */
function netMapDot(ctx, px, pz, r) {
  const car = NET.car;
  if (!NET.on || !car || !car.seen) return;
  ctx.save();
  ctx.fillStyle = NET_COL;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = r * 0.35;
  ctx.beginPath();
  ctx.arc(px(car.x), pz(car.z), r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
/* ---------- races together ---------- */
function netEvOK(ev) {
  return NET.on && NET.them && ev && !ev.story && !ev.street;
}
/* START on an event card: alone, or ask your friend first */
function netEvStart(ev) {
  if (!netEvOK(ev)) return evStart(ev);
  NET.wait = {id: ev.id, t0: performance.now()};
  netTx({t: 'inv', id: ev.id, name: ev.name});
  EV.card = {
    net: 1,
    title: 'WAITING FOR ' + NET.them.name,
    titleCol: NET_COL,
    sub: ev.name,
    lines: [['Asked ' + NET.them.name + ' to race with you.', '#fff']],
    btns: [
      {label: 'START ALONE', col: '#ff7a1a', act: () => {
        NET.wait = null;
        netTx({t: 'inv0', id: ev.id});
        evStart(ev);
      }},
      {label: 'CANCEL', col: '#8a94a6', act: () => {
        NET.wait = null;
        netTx({t: 'inv0', id: ev.id});
        EV.card = null;
      }}
    ]
  };
}
function netGotInvite(m) {
  const ev = EV.list.find(e => e.id == m.id);
  if (!ev || EV.run || GAME.state || MENU.open) return netTx({t: 'dec', id: m.id, why: 'busy'});
  NET.inv = {id: ev.id};
  EV.card = {
    net: 1,
    title: 'RACE INVITE',
    titleCol: NET_COL,
    sub: ev.name,
    lines: [[NET.them.name + ' wants to race you.', '#fff'], ['You both start at the same time.', '#9cc8ff']],
    btns: [
      {label: 'JOIN', col: '#ff7a1a', act: () => {
        if (typeof copEventBlock == 'function' && copEventBlock()) return; /* (batch 138) lose the police first */
        EV.card = {net: 1, title: 'GET READY', titleCol: NET_COL, sub: ev.name, lines: [['Starting with ' + NET.them.name + '…', '#fff']], btns: []};
        netTx({t: 'acc', id: ev.id});
      }},
      {label: 'NO', col: '#8a94a6', act: () => {
        NET.inv = null;
        EV.card = null;
        netTx({t: 'dec', id: ev.id});
      }}
    ]
  };
  if (UI.paused && typeof pauseClose == 'function') pauseClose();
}
function netAccepted(m) {
  const w = NET.wait;
  if (!w || w.id != m.id) return;
  NET.wait = null;
  const ev = EV.list.find(e => e.id == m.id),
    D = 1500;
  if (!ev) return;
  EV.card = {net: 1, title: 'GET READY', titleCol: NET_COL, sub: ev.name, lines: [[NET.them.name + ' joined!', '#fff']], btns: []};
  netTx({t: 'go', id: ev.id, d: D});
  setTimeout(() => netBegin(ev), D);
}
function netDeclined(m) {
  if (!NET.wait || NET.wait.id != m.id) return;
  NET.wait = null;
  const ev = EV.list.find(e => e.id == m.id);
  if (EV.card && EV.card.net) EV.card = ev ? evOfferCard(ev) : null;
  safeToast(NET.them.name + (m.why == 'busy' ? ' IS BUSY' : ' SAID NO'), 2.2);
}
function netGo(m) {
  if (!NET.inv || NET.inv.id != m.id) return;
  NET.inv = null;
  const ev = EV.list.find(e => e.id == m.id);
  if (ev) setTimeout(() => netBegin(ev), Math.max(0, (m.d || 1500) - NET.rtt / 2));
}
function netBegin(ev) {
  if (EV.card && EV.card.net) EV.card = null;
  if (UI.paused && typeof pauseClose == 'function') pauseClose();
  if (EV.run) evQuit();
  NET.race = {id: ev.id, me: null, them: null};
  evStart(ev);
}
/* (from evFinish / evFinishFail / evQuit) the end of an event: if it was a race with your friend, tell them and see who won */
function netEvEnd(ev, t, ok) {
  const r = NET.race;
  if (!r || !ev || r.id != ev.id || r.me) return;
  r.me = {t, ok: !!ok};
  netTx({t: 'fin', id: ev.id, tm: t, ok: !!ok});
  netResult();
}
function netGotFin(m) {
  const r = NET.race;
  if (!r || r.id != m.id || r.them) return; /* (batch 139) their first finish message is final */
  const tm = +m.tm;
  r.them = {t: tm, ok: !!m.ok && isFinite(tm) && tm > 0}; /* (batch 139) a time that is not a time counts as not finished */
  if (!r.me && NET.them) safeToast(NET.them.name + (m.ok ? ' FINISHED  ' + netTime(r.them.t) : ' IS OUT'), 2.5);
  netResult();
}
function netTime(t) {
  const m = Math.floor(t / 60),
    s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
function netResult() {
  const r = NET.race;
  if (!r || !r.me || !r.them) return;
  NET.race = null;
  const n = NET.them ? NET.them.name : 'FRIEND',
    a = r.me,
    b = r.them;
  let msg;
  if (a.ok && (!b.ok || a.t < b.t)) msg = 'YOU BEAT ' + n + (b.ok ? '  BY ' + (b.t - a.t).toFixed(1) + ' S' : '');
  else if (b.ok && (!a.ok || b.t < a.t)) msg = n + ' WON' + (a.ok ? '  BY ' + (a.t - b.t).toFixed(1) + ' S' : '');
  else if (a.ok && b.ok) msg = 'A TIE WITH ' + n;
  else msg = 'NOBODY FINISHED';
  NET.lastRes = msg;
  safeToast(msg, 5);
}
/* ---------- the ONLINE panel (a plain page layer over the game: real text boxes for the name and the code) ---------- */
function netUiOpen() {
  let d = NET.ui;
  if (!d) {
    d = NET.ui = document.createElement('div');
    d.id = 'netui';
    d.innerHTML =
      '<style>#netui{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(4,6,10,.62);font-family:' +
      UIF.replace(/"/g, "'") +
      ';color:#e8eef5}#netui .p{width:min(94vw,520px);max-height:96vh;overflow:auto;background:rgba(14,20,30,.95);border:1px solid rgba(120,200,255,.35);border-radius:12px;padding:10px 14px;box-sizing:border-box}' +
      '#netui .r{display:flex;gap:8px;align-items:center;margin:6px 0}#netui h2{margin:0;font-size:22px;letter-spacing:2px;color:' + NET_COL + ';flex:0 0 auto}' +
      '#netui input{flex:1;min-width:0;box-sizing:border-box;font:inherit;font-size:18px;padding:6px 9px;border-radius:7px;border:1px solid #3a4a5e;background:#0a0f16;color:#fff;text-transform:uppercase}' +
      '#netui button{flex:1;font:inherit;font-weight:700;font-size:17px;letter-spacing:1px;padding:8px 6px;border-radius:8px;border:0;color:#111;background:#ff7a1a}' +
      '#netui button.g{background:#8a94a6}#netui button.k{background:' + NET_COL + ';color:#fff}#netui .s{min-height:20px;margin:4px 0;font-size:15px;color:#cfe9f5}' +
      '#netui .c{flex:1;font-size:30px;font-weight:700;letter-spacing:8px;text-align:center;color:#fff}#netui .l{font-size:13px;opacity:.75;letter-spacing:1px;flex:0 0 auto}</style>' +
      '<div class="p"><div class="r"><h2>ONLINE</h2><span class="l">NAME</span><input id="netname" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>' +
      '<div class="r"><button id="nethost" class="k">HOST</button><div class="c" id="netcode"></div></div>' +
      '<div class="r"><span class="l">CODE</span><input id="netjc" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false"><button id="netjoin">JOIN</button></div>' +
      '<div class="s" id="netst"></div><div class="r"><button id="netleave" class="g">LEAVE</button><button id="netclose" class="g">CLOSE</button></div></div>';
    document.body.appendChild(d);
    const $n = id => d.querySelector('#' + id),
      saveName = () => {
        NET.name = $n('netname').value.trim().slice(0, 12);
        try {
          localStorage.setItem('racer.name', NET.name);
        } catch (e) {}
        NET.hiKey = '';
        if (NET.on) netHi();
      };
    $n('netname').addEventListener('change', saveName);
    $n('nethost').onclick = () => {
      saveName();
      netHost();
    };
    $n('netjoin').onclick = () => {
      saveName();
      netJoin($n('netjc').value);
    };
    $n('netleave').onclick = () => netLeave();
    $n('netclose').onclick = () => netUiClose();
    for (const ev of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'keydown', 'keyup'])
      d.addEventListener(ev, e => e.stopPropagation()); /* taps and keys in the panel are not driving */
  }
  d.style.display = 'flex';
  d.querySelector('#netname').value = NET.name;
  NET.uiOpen = true;
  netUiSync();
}
function netUiClose() {
  if (NET.ui) {
    const a = document.activeElement;
    if (a && a.blur) a.blur();
    NET.ui.style.display = 'none';
  }
  NET.uiOpen = false;
}
function netUiSync() {
  const d = NET.ui;
  if (!d) return;
  d.querySelector('#netst').textContent = NET.status || (NET.on ? 'Connected.' : 'Host a game, or join your friend’s with their code.');
  d.querySelector('#netcode').textContent = NET.role == 'host' && NET.code ? NET.code : '';
  d.querySelector('#netleave').style.display = NET.peer ? '' : 'none';
}
window.addEventListener('pagehide', () => {
  try {
    if (NET.conn) NET.conn.close();
  } catch (e) {}
});
