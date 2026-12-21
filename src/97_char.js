/* ===== People: a proportioned human model with a jointed skeleton, drawn as ONE batched mesh (any number of people = one draw call).
   Each person is posed on the CPU (forward kinematics on 13 body parts), written into a dynamic vertex buffer and drawn with the car shader.
   Colours (skin, hair, top, trousers, shoes) are baked per person into the vertices, so every pedestrian can look different at no extra cost. ===== */
const HUM = (() => {
  /* slots (what colour a vertex takes): sleeveLo is the forearm (a sleeve or bare skin), legLo the lower leg (trousers or shorts) */
  const SLOT = {skin: 0, hair: 1, top: 2, bottom: 3, shoes: 4, dark: 5, sleeveLo: 6, legLo: 7, gold: 8, bag: 9};
  /* part ids */
  const P = {pelvis: 0, chest: 1, head: 2, uaL: 3, uaR: 4, faL: 5, faR: 6, thL: 7, thR: 8, shL: 9, shR: 10, ftL: 11, ftR: 12, N: 13};
  /* joints: offset from the parent's joint, rest pose */
  const JT = [];
  JT[P.pelvis] = [0, 0.93, 0, -1];
  JT[P.chest] = [0, 0.1, 0, P.pelvis];
  JT[P.head] = [0, 0.5, 0.0, P.chest];
  JT[P.uaL] = [-0.205, 0.42, 0, P.chest];
  JT[P.uaR] = [0.205, 0.42, 0, P.chest];
  JT[P.faL] = [0, -0.29, 0, P.uaL];
  JT[P.faR] = [0, -0.29, 0, P.uaR];
  JT[P.thL] = [-0.09, -0.02, 0, P.pelvis];
  JT[P.thR] = [0.09, -0.02, 0, P.pelvis];
  JT[P.shL] = [0, -0.44, 0, P.thL];
  JT[P.shR] = [0, -0.44, 0, P.thR];
  JT[P.ftL] = [0, -0.4, 0, P.shL];
  JT[P.ftR] = [0, -0.4, 0, P.shR];
  /* ---------- the mesh: ONE smooth skinned body built in Blender (tools/blender/human.py -> src/96_humdata.js).
     Every vertex follows up to two bones, so elbows, knees and hips bend like skin instead of like separate blocks. ---------- */
  const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const D = HUMDATA,
    NV = D.n,
    NI = D.ni;
  const gpos = new Int16Array(unb64(D.pos).buffer),
    gnrm = new Int8Array(unb64(D.nrm).buffer),
    gmeta = unb64(D.meta),
    GI = new Uint16Array(unb64(D.idx).buffer);
  const slotOf = new Uint8Array(NV),
    grpOf = new Uint8Array(NV),
    bA = new Uint8Array(NV),
    bB = new Uint8Array(NV),
    wA = new Float32Array(NV),
    aoOf = new Float32Array(NV),
    lpA = new Float32Array(NV * 3),
    lpB = new Float32Array(NV * 3),
    gn = new Float32Array(NV * 3);
  /* joint positions in the rest pose (model space) */
  const JWR = [];
  (function () {
    for (let i = 0; i < P.N; i++) {
      const t = JT[i],
        p = t[3] >= 0 ? JWR[t[3]] : [0, 0, 0];
      JWR[i] = [p[0] + t[0], p[1] + t[1], p[2] + t[2]];
    }
    for (let i = 0; i < NV; i++) {
      slotOf[i] = gmeta[i * 6];
      grpOf[i] = gmeta[i * 6 + 1];
      bA[i] = gmeta[i * 6 + 2];
      bB[i] = gmeta[i * 6 + 3];
      wA[i] = gmeta[i * 6 + 4] / 255;
      aoOf[i] = 0.5 + (0.5 * gmeta[i * 6 + 5]) / 255; /* baked ambient occlusion: creases and armpits are darker */
      for (let k = 0; k < 3; k++) {
        const c = gpos[i * 3 + k] / D.q;
        lpA[i * 3 + k] = c - JWR[bA[i]][k];
        lpB[i * 3 + k] = c - JWR[bB[i]][k];
        gn[i * 3 + k] = gnrm[i * 3 + k] / 127;
      }
    }
  })();
  /* ---------- poses ---------- */
  const newPose = () => ({
    hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, shL: 0, shR: 0, elL: 0, elR: 0, abd: 0.07, lean: 0, drop: 0, headP: 0, bob: 0, lie: 0, twist: 0, roll: 0, torsoY: 0, pelvY: 0, headY: 0, ankL: 0, ankR: 0, pRoll: 0, sway: 0
  });
  const lerp_ = (a, b, t) => a + (b - a) * t;
  const clamp_ = (v, a, b) => (v < a ? a : v > b ? b : v);
  /* walking, jogging and sprinting from one gait cycle; speed in m/s, phase 0..2pi */
  function gait(po, v, ph, o) {
    o = o || {};
    const k = clamp_((v - 0.4) / 6.4, 0, 1); /* 0 = standing, 1 = full sprint */
    const run = clamp_((v - 1.8) / 2.6, 0, 1); /* 0 = walk, 1 = jog */
    const A = lerp_(0.1, 0.42, clamp_(v / 1.7, 0, 1)) + run * 0.42 + clamp_((v - 4.2) / 3, 0, 1) * 0.22;
    const K = lerp_(0.12, 0.35, clamp_(v / 1.7, 0, 1)) + run * 0.95 + clamp_((v - 4.2) / 3, 0, 1) * 0.35;
    const s = Math.sin(ph),
      c = Math.cos(ph);
    po.hipL = A * s;
    po.hipR = -A * s;
    po.kneeL = K * Math.max(0, c) + 0.05 + run * 0.12;
    po.kneeR = K * Math.max(0, -c) + 0.05 + run * 0.12;
    const arm = lerp_(0.12, 0.34, clamp_(v / 1.7, 0, 1)) + run * 0.5 + clamp_((v - 4.2) / 3, 0, 1) * 0.3;
    po.shL = -arm * s;
    po.shR = arm * s;
    const el = 0.15 + run * 0.9 + clamp_((v - 4.2) / 3, 0, 1) * 0.4;
    po.elL = el * (0.7 + 0.3 * Math.max(0, -s));
    po.elR = el * (0.7 + 0.3 * Math.max(0, s));
    po.lean = k * 0.1 + run * 0.1 + clamp_((v - 4.2) / 3, 0, 1) * 0.14;
    po.bob = Math.cos(2 * ph) * (0.006 + 0.026 * run) - 0.004 * run;
    po.twist = s * 0.05 * (1 + run);
    po.pelvY = -s * (0.05 + 0.1 * run) * k;
    /* feet roll: heel first when the leg comes forward, toes pushing off when it is behind; the hips drop and sway with each step */
    const fr = a => (Math.max(0, a) ** 3) * 0.32 - (Math.max(0, -a) ** 2) * (0.35 + 0.35 * run);
    po.ankL = fr(s) * k;
    po.ankR = fr(-s) * k;
    po.pRoll = -s * (0.03 + 0.03 * run) * k;
    po.sway = -s * (0.012 + 0.012 * run) * k;
    po.torsoY = s * (0.09 + 0.17 * run) * k;
    po.abd = 0.07 + 0.04 * (1 - k);
  }
  /* crouching: knees and hips folded, body lowered and leaning in */
  function crouch(po, k) {
    po.drop += 0.34 * k;
    po.hipL += 0.95 * k;
    po.hipR += 0.95 * k;
    po.kneeL += 1.75 * k;
    po.kneeR += 1.75 * k;
    po.lean += 0.32 * k;
    po.headP -= 0.25 * k;
    po.shL += 0.4 * k;
    po.shR += 0.4 * k;
    po.elL += 0.5 * k;
    po.elR += 0.5 * k;
  }
  /* in the air: knees up, arms out */
  function air(po, k, up) {
    po.hipL = lerp_(po.hipL, up ? 1.0 : 0.5, k);
    po.hipR = lerp_(po.hipR, up ? 0.2 : -0.2, k);
    po.kneeL = lerp_(po.kneeL, up ? 1.5 : 0.9, k);
    po.kneeR = lerp_(po.kneeR, up ? 0.5 : 0.4, k);
    po.shL = lerp_(po.shL, up ? -1.1 : -0.5, k);
    po.shR = lerp_(po.shR, up ? -1.1 : -0.5, k);
    po.abd = lerp_(po.abd, 0.5, k);
  }
  /* idle breathing and a slight sway of the weight */
  function idle(po, t) {
    po.bob += Math.sin(t * 1.9) * 0.004;
    po.shL += Math.sin(t * 1.9 + 1) * 0.03;
    po.shR += Math.sin(t * 1.9) * 0.03;
    po.headP += Math.sin(t * 0.7) * 0.02;
    /* now and then glance to one side and shift the weight from foot to foot */
    const g = Math.max(0, Math.sin(t * 0.27)) ** 2;
    po.headY += Math.sin(t * 0.55) * 0.5 * g;
    po.pRoll += Math.sin(t * 0.33) * 0.025;
    po.sway += Math.sin(t * 0.33) * 0.012;
  }
  /* ---------- affine matrices (3x4, row major) ---------- */
  const mk = () => new Float64Array(12);
  function local(m, jx, jy, jz, ax, az, ay) {
    const c = Math.cos(ax),
      s = Math.sin(ax),
      cz = Math.cos(az),
      sz = Math.sin(az);
    m[0] = cz; m[1] = -sz * c; m[2] = sz * s; m[3] = jx;
    m[4] = sz; m[5] = cz * c; m[6] = -cz * s; m[7] = jy;
    m[8] = 0; m[9] = s; m[10] = c; m[11] = jz;
    if (ay) {
      /* turn about the vertical axis of the part: columns 0 and 2 rotate */
      const cy = Math.cos(ay),
        sy = Math.sin(ay);
      for (let r = 0; r < 3; r++) {
        const a0 = m[4 * r],
          a2 = m[4 * r + 2];
        m[4 * r] = a0 * cy - a2 * sy;
        m[4 * r + 2] = a0 * sy + a2 * cy;
      }
    }
  }
  function mul(o, a, b) {
    for (let r = 0; r < 3; r++) {
      const a0 = a[4 * r],
        a1 = a[4 * r + 1],
        a2 = a[4 * r + 2];
      o[4 * r] = a0 * b[0] + a1 * b[4] + a2 * b[8];
      o[4 * r + 1] = a0 * b[1] + a1 * b[5] + a2 * b[9];
      o[4 * r + 2] = a0 * b[2] + a1 * b[6] + a2 * b[10];
      o[4 * r + 3] = a0 * b[3] + a1 * b[7] + a2 * b[11] + a[4 * r + 3];
    }
  }
  const W = [],
    TMP = mk();
  for (let i = 0; i < P.N; i++) W.push(mk());
  const ROOT = mk(),
    LOC = mk();
  /* the joint chain for one person: fills W[part] (part -> world) */
  function skeleton(it) {
    const po = it.pose,
      sc = it.scale || 1,
      w = it.width || 1;
    const cy = Math.cos(-it.yaw),
      sy = Math.sin(-it.yaw);
    /* root: yaw about the vertical, then (if lying) tipped over about the feet, scaled, moved to the feet */
    const cl = Math.cos(po.lie),
      sl = Math.sin(po.lie);
    /* R = Ry * Rx(lie) */
    ROOT[0] = cy * sc * w; ROOT[1] = sy * sl * sc; ROOT[2] = sy * cl * sc; ROOT[3] = it.x;
    ROOT[4] = 0; ROOT[5] = cl * sc; ROOT[6] = -sl * sc; ROOT[7] = it.y + (po.lie ? 0.13 * sc : 0);
    ROOT[8] = -sy * sc * w; ROOT[9] = cy * sl * sc; ROOT[10] = cy * cl * sc; ROOT[11] = it.z;
    /* pelvis */
    local(LOC, po.sway, JT[P.pelvis][1] - po.drop + po.bob, 0, po.lean * 0.4, po.roll * 0.5 + po.pRoll, po.pelvY);
    mul(W[P.pelvis], ROOT, LOC);
    /* chest: leans and twists */
    local(LOC, 0, JT[P.chest][1], 0, po.lean * 0.6, po.twist + po.roll * 0.5 - po.pRoll * 0.7, po.torsoY);
    mul(W[P.chest], W[P.pelvis], LOC);
    local(LOC, 0, JT[P.head][1], 0, po.headP - po.lean * 0.7, -po.twist * 0.6 - po.roll * 0.6 + po.pRoll * 0.3, po.headY - po.torsoY * 0.8 - po.pelvY * 0.6);
    mul(W[P.head], W[P.chest], LOC);
    const arm = (u, f, side, sh, el) => {
      local(LOC, JT[u][0], JT[u][1], 0, sh, side * po.abd);
      mul(W[u], W[P.chest], LOC);
      local(LOC, 0, JT[f][1], 0, el, 0);
      mul(W[f], W[u], LOC);
    };
    arm(P.uaL, P.faL, -1, po.shL, po.elL);
    arm(P.uaR, P.faR, 1, po.shR, po.elR);
    const leg = (t, s, f, hip, knee, side, ank) => {
      local(LOC, JT[t][0], JT[t][1], 0, hip, side * 0.03);
      mul(W[t], W[P.pelvis], LOC);
      local(LOC, 0, JT[s][1], 0, -knee, 0);
      mul(W[s], W[t], LOC);
      /* hip and knee add up; the foot undoes them so it stays flat */
      const a = -(hip - knee) + po.lean * 0.4 + ank;
      local(LOC, 0, JT[f][1], 0, a, 0);
      mul(W[f], W[s], LOC);
    };
    leg(P.thL, P.shL, P.ftL, po.hipL, po.kneeL, -1, po.ankL);
    leg(P.thR, P.shR, P.ftR, po.hipR, po.kneeR, 1, po.ankR);
  }
  /* ---------- the batched, CPU-skinned dynamic mesh ---------- */
  const MAXP = 24;
  const Q = 256; /* vertex units per metre: int16 reaches +-128 m around the batch origin */
  const B = {mesh: null, ab: null, s16: null, i8: null, u8: null, n: 0, ox: 0, oy: 0, oz: 0, uM: new Float32Array(16), ready: 0};
  function init() {
    if (B.ready || !G.gl) return B.ready;
    const gl = G.gl;
    B.ab = new ArrayBuffer(16 * NV * MAXP);
    B.s16 = new Int16Array(B.ab);
    B.i8 = new Int8Array(B.ab);
    B.u8 = new Uint8Array(B.ab);
    B.ix = new Uint16Array(NI * MAXP);
    B.mesh = {vb: mkBuf(gl.ARRAY_BUFFER, B.ab.byteLength, gl.DYNAMIC_DRAW), ib: mkBuf(gl.ELEMENT_ARRAY_BUFFER, B.ix.byteLength, gl.DYNAMIC_DRAW), n: 0, gf: 0};
    B.ready = 1;
    return 1;
  }
  const SKIN = [[255, 224, 196], [241, 194, 150], [224, 172, 120], [190, 134, 92], [141, 94, 62], [96, 62, 42]];
  const HAIR = [[18, 14, 12], [52, 34, 22], [96, 64, 34], [158, 118, 62], [210, 180, 110], [120, 120, 124], [150, 40, 30], [30, 30, 34]];
  const TOPS = [[200, 48, 44], [44, 96, 190], [236, 190, 52], [52, 150, 86], [226, 226, 230], [128, 60, 160], [240, 130, 36], [36, 36, 40], [90, 150, 170], [188, 98, 120]];
  const BOTT = [[44, 52, 84], [32, 32, 38], [90, 78, 62], [120, 120, 128], [60, 82, 62], [160, 140, 110], [70, 40, 36]];
  const SHOE = [[30, 30, 34], [236, 236, 238], [110, 70, 40], [190, 40, 40]];
  /* a random look for one person from a seeded generator (rng: () => 0..1) */
  function look(rng) {
    const pick = a => a[(rng() * a.length) | 0];
    const pal = [pick(SKIN), pick(HAIR), pick(TOPS), pick(BOTT), pick(SHOE), [18, 18, 22]];
    const r1 = rng(),
      r2 = rng();
    /* style (hair, cap, shorts, sleeves) comes from the digits of the two numbers above, so the random stream stays the same length as before */
    const f = (x, k) => (x * k) % 1;
    return {
      pal,
      scale: 0.93 + r1 * 0.1,
      width: 0.9 + r2 * 0.22,
      st: {
        hair: f(r1, 97) < 0.1 ? 0 : (h => (h < 0.3 ? 2 : h < 0.42 ? 3 : h < 0.52 ? 4 : 1))(f(r1, 389)),
        cap: f(r2, 211) < 0.14 ? 1 : 0,
        shorts: f(r2, 811) < 0.2 ? 1 : 0,
        sleeves: f(r1, 1699) < 0.55 ? 1 : 0,
        jacket: f(r2, 3011) < 0.3 ? 1 : 0,
        hood: f(r1, 4421) < 0.16 ? 1 : 0,
        pack: f(r2, 5413) < 0.14 ? 1 : 0,
        glasses: f(r1, 6101) < 0.2 ? 1 : 0,
        beard: f(r2, 7211) < 0.16 ? 1 : 0,
        jcol: TOPS[Math.floor(f(r1, 8191) * TOPS.length)]
      }
    };
  }
  /* which optional pieces a person wears: group id -> shown? (0 = the body, always) */
  function shown(g, st) {
    switch (g) {
      case 0: return 1;
      case 1: return (st.hair === 1 || st.hair === 2 || st.hair === 4) && !st.cap;
      case 2: return st.hair === 2;
      case 3: case 4: return st.cap;
      case 5: return st.jacket;
      case 6: return st.hood;
      case 7: return st.pack;
      case 8: return st.glasses;
      case 9: return st.beard;
      case 10: return st.sleeves;
      case 11: return !st.shorts;
      case 12: return st.hair === 4 && !st.cap;
      case 13: return st.hair === 3 && !st.cap;
    }
    return 0;
  }
  const DEFST = {hair: 1, cap: 0, shorts: 0, sleeves: 1, jacket: 0, hood: 0, pack: 0, glasses: 0, beard: 0};
  const triGrp = new Uint8Array(NI / 3);
  for (let t = 0; t < NI / 3; t++) triGrp[t] = grpOf[GI[t * 3]];
  const vis = new Uint8Array(14);
  /* write one person into the batch buffer: smooth skinning of every vertex by its two bones; returns how many index entries were written */
  function put(it, k, ix, ixn) {
    skeleton(it);
    const s16 = B.s16,
      i8 = B.i8,
      u8 = B.u8,
      pal = it.pal,
      st = it.st || DEFST;
    for (let g = 0; g < 14; g++) vis[g] = shown(g, st) ? 1 : 0;
    const jc = st.jacket && st.jcol ? st.jcol : pal[2];
    const col = [pal[0], pal[1], jc, pal[3], pal[4], pal[5], st.sleeves ? jc : pal[0], st.shorts ? pal[0] : pal[3], [214, 178, 84], pal[3]];
    const base = k * NV;
    for (let i = 0; i < NV; i++) {
      const hide = !vis[grpOf[i]];
      const ma = W[bA[i]],
        mb = W[bB[i]],
        w = wA[i],
        v = 1 - w,
        i3 = i * 3;
      let ax = lpA[i3], ay = lpA[i3 + 1], az = lpA[i3 + 2];
      let bx = lpB[i3], by = lpB[i3 + 1], bz = lpB[i3 + 2];
      if (hide) {
        ax = bx = 0; ay = by = 0; az = bz = 0;
      }
      const wx = w * (ma[0] * ax + ma[1] * ay + ma[2] * az + ma[3]) + v * (mb[0] * bx + mb[1] * by + mb[2] * bz + mb[3]) - B.ox,
        wy = w * (ma[4] * ax + ma[5] * ay + ma[6] * az + ma[7]) + v * (mb[4] * bx + mb[5] * by + mb[6] * bz + mb[7]) - B.oy,
        wz = w * (ma[8] * ax + ma[9] * ay + ma[10] * az + ma[11]) + v * (mb[8] * bx + mb[9] * by + mb[10] * bz + mb[11]) - B.oz;
      const o = (base + i) * 8;
      s16[o] = Math.round(wx * Q);
      s16[o + 1] = Math.round(wy * Q);
      s16[o + 2] = Math.round(wz * Q);
      s16[o + 3] = 0;
      const nx0 = gn[i3], ny0 = gn[i3 + 1], nz0 = gn[i3 + 2];
      const nx = w * (ma[0] * nx0 + ma[1] * ny0 + ma[2] * nz0) + v * (mb[0] * nx0 + mb[1] * ny0 + mb[2] * nz0),
        ny = w * (ma[4] * nx0 + ma[5] * ny0 + ma[6] * nz0) + v * (mb[4] * nx0 + mb[5] * ny0 + mb[6] * nz0),
        nz = w * (ma[8] * nx0 + ma[9] * ny0 + ma[10] * nz0) + v * (mb[8] * nx0 + mb[9] * ny0 + mb[10] * nz0);
      const l = 127 / (Math.hypot(nx, ny, nz) || 1),
        b = (base + i) * 16;
      i8[b + 8] = Math.round(nx * l);
      i8[b + 9] = Math.round(ny * l);
      i8[b + 10] = Math.round(nz * l);
      i8[b + 11] = CGM.rubber;
      const c = col[slotOf[i]],
        ao = aoOf[i];
      u8[b + 12] = c[0] * ao;
      u8[b + 13] = c[1] * ao;
      u8[b + 14] = c[2] * ao;
      u8[b + 15] = 255;
    }
    /* only the triangles of the pieces this person wears go to the card */
    let n = ixn;
    for (let t = 0, T = NI / 3; t < T; t++)
      if (vis[triGrp[t]]) {
        ix[n++] = GI[t * 3] + base;
        ix[n++] = GI[t * 3 + 1] + base;
        ix[n++] = GI[t * 3 + 2] + base;
      }
    return n;
  }
  /* draw a list of people: [{x,y,z,yaw,scale,width,pal,pose}], at most MAXP; everything uses the current camera as the origin */
  function draw(items) {
    if (!items.length || !init()) return 0;
    const gl = G.gl,
      e = G.P.car;
    B.ox = Math.round(R.cx / 16) * 16;
    B.oy = Math.round(R.cy / 16) * 16;
    B.oz = Math.round(R.cz / 16) * 16;
    const n = Math.min(MAXP, items.length);
    let ixn = 0;
    for (let k = 0; k < n; k++) ixn = put(items[k], k, B.ix, ixn);
    gl.useProgram(e.p);
    setEnvU(e);
    gl.uniformMatrix4fv(e.u.uVP, false, R.VP);
    gl.uniform4fv(e.u.uMat, CARM.mat);
    gl.uniform1f(e.u.uGl, 0);
    carPaintU(e, [1, 1, 1]);
    attrs(3);
    gl.disable(gl.CULL_FACE);
    gl.uniform3f(e.u.uBr, 0, 0, 0);
    gl.uniform1f(e.u.uAlpha, 1);
    gl.uniform3f(e.u.uWh, 0, 1, 0);
    gl.uniform4f(e.u.uArch, 0, 0, 0, 0);
    gl.uniform4f(e.u.uDm, 0, 0, 0, 0);
    gl.uniform4f(e.u.uCr, 0, 0, 0, 0);
    gl.uniform1f(e.u.uZc, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, B.mesh.vb);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.ab, 0, n * NV * 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.mesh.ib);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, B.ix, 0, ixn);
    M4.trs(B.uM, B.ox, B.oy, B.oz, 0, 0, 0, 1 / Q, 1 / Q, 1 / Q);
    drawCarMesh(B.mesh, B.uM, ixn, 0);
    return n;
  }
  return {P, SLOT, NV, NI, MAXP, newPose, gait, crouch, air, idle, look, draw, lerp: lerp_, clamp: clamp_, skeleton, SKIN, HAIR, TOPS, BOTT, SHOE};
})();
