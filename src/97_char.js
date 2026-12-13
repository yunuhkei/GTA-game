/* ===== People: a proportioned human model with a jointed skeleton, drawn as ONE batched mesh (any number of people = one draw call).
   Each person is posed on the CPU (forward kinematics on 13 body parts), written into a dynamic vertex buffer and drawn with the car shader.
   Colours (skin, hair, top, trousers, shoes) are baked per person into the vertices, so every pedestrian can look different at no extra cost. ===== */
const HUM = (() => {
  const SLOT = {skin: 0, hair: 1, top: 2, bottom: 3, shoes: 4, dark: 5};
  /* ---------- geometry in the rest pose: metres, y up, the person faces -z, +x is their right ---------- */
  const GV = []; /* per vertex: [x,y,z, nx,ny,nz, slot, part] */
  const GI = [];
  const add = (x, y, z, nx, ny, nz, slot, part) => (GV.push([x, y, z, nx, ny, nz, slot, part]), GV.length - 1);
  function ellipsoid(cx, cy, cz, rx, ry, rz, slot, part, lon, lat) {
    lon = lon || 10;
    lat = lat || 6;
    const base = GV.length;
    for (let i = 0; i <= lat; i++) {
      const th = (i / lat) * Math.PI,
        st = Math.sin(th),
        ct = Math.cos(th);
      for (let j = 0; j < lon; j++) {
        const ph = (j / lon) * Math.PI * 2,
          cp = Math.cos(ph),
          sp = Math.sin(ph);
        let nx = (st * cp) / rx,
          ny = ct / ry,
          nz = (st * sp) / rz;
        const l = Math.hypot(nx, ny, nz) || 1;
        add(cx + rx * st * cp, cy + ry * ct, cz + rz * st * sp, nx / l, ny / l, nz / l, slot, part);
      }
    }
    for (let i = 0; i < lat; i++)
      for (let j = 0; j < lon; j++) {
        const a = base + i * lon + j,
          b = base + i * lon + ((j + 1) % lon),
          c = a + lon,
          d = b + lon;
        GI.push(a, c, b, b, c, d);
      }
  }
  /* a tapered limb hanging from the origin down to y = -len (or standing up when len < 0), with rounded ends */
  function tube(r0, r1, len, slot, part, seg, ox, oz, sz) {
    seg = seg || 8;
    ox = ox || 0;
    oz = oz || 0;
    sz = sz || 1; /* sz squashes the depth (feet, forearms) */
    const rings = [
      [0.004, r0 * 0.55, 0.75],
      [0, r0, 0],
      [-len, r1, 0],
      [-len - Math.sign(len || 1) * 0.012, r1 * 0.5, -0.75]
    ];
    const base = GV.length;
    rings.forEach(([y, r, ny]) => {
      for (let j = 0; j < seg; j++) {
        const ph = (j / seg) * Math.PI * 2,
          cp = Math.cos(ph),
          sp = Math.sin(ph),
          k = Math.hypot(1, ny);
        add(ox + r * cp, y, oz + r * sp * sz, cp / k, ny / k, (sp * sz) / k, slot, part);
      }
    });
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < seg; j++) {
        const a = base + i * seg + j,
          b = base + i * seg + ((j + 1) % seg),
          c = a + seg,
          d = b + seg;
        GI.push(a, c, b, b, c, d);
      }
  }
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
  /* pelvis and hips */
  ellipsoid(0, 0.03, 0, 0.168, 0.115, 0.108, SLOT.bottom, P.pelvis, 10, 5);
  /* chest and waist, shoulders broader than hips */
  ellipsoid(0, 0.07, 0, 0.152, 0.11, 0.098, SLOT.top, P.chest, 10, 5);
  ellipsoid(0, 0.25, 0, 0.19, 0.25, 0.115, SLOT.top, P.chest, 12, 7);
  ellipsoid(0, 0.44, 0.0, 0.2, 0.07, 0.1, SLOT.top, P.chest, 10, 4); /* shoulder line */
  /* neck, head, hair, face */
  tube(0.05, 0.052, -0.09, SLOT.skin, P.head, 8, 0, 0.0);
  ellipsoid(0, 0.19, 0, 0.102, 0.125, 0.115, SLOT.skin, P.head, 12, 8);
  ellipsoid(0, 0.228, 0.028, 0.109, 0.118, 0.117, SLOT.hair, P.head, 12, 7);
  ellipsoid(-0.04, 0.2, -0.104, 0.014, 0.011, 0.01, SLOT.dark, P.head, 6, 3);
  ellipsoid(0.04, 0.2, -0.104, 0.014, 0.011, 0.01, SLOT.dark, P.head, 6, 3);
  ellipsoid(0, 0.165, -0.116, 0.015, 0.02, 0.018, SLOT.skin, P.head, 6, 3); /* nose */
  /* arms: sleeves, forearms, hands */
  for (const [u, f, sgn] of [
    [P.uaL, P.faL, -1],
    [P.uaR, P.faR, 1]
  ]) {
    ellipsoid(0, 0.0, 0, 0.056, 0.056, 0.056, SLOT.top, u, 8, 4);
    tube(0.045, 0.036, 0.285, SLOT.top, u, 8);
    tube(0.034, 0.027, 0.255, SLOT.skin, f, 8, 0, 0, 0.95);
    ellipsoid(0, -0.3, 0, 0.03, 0.048, 0.024, SLOT.skin, f, 8, 4);
  }
  /* legs: thighs and shins in trousers, shoes */
  for (const [t, s, f] of [
    [P.thL, P.shL, P.ftL],
    [P.thR, P.shR, P.ftR]
  ]) {
    tube(0.083, 0.06, 0.44, SLOT.bottom, t, 9);
    tube(0.058, 0.042, 0.39, SLOT.bottom, s, 9);
    ellipsoid(0, -0.035, -0.07, 0.05, 0.042, 0.125, SLOT.shoes, f, 8, 4);
  }
  const NV = GV.length,
    NI = GI.length;
  const partOf = new Uint8Array(NV),
    slotOf = new Uint8Array(NV);
  GV.forEach((v, i) => ((partOf[i] = v[7]), (slotOf[i] = v[6])));
  /* ---------- poses ---------- */
  const newPose = () => ({
    hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, shL: 0, shR: 0, elL: 0, elR: 0, abd: 0.07, lean: 0, drop: 0, headP: 0, bob: 0, lie: 0, twist: 0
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
  }
  /* ---------- affine matrices (3x4, row major) ---------- */
  const mk = () => new Float64Array(12);
  function local(m, jx, jy, jz, ax, az) {
    const c = Math.cos(ax),
      s = Math.sin(ax),
      cz = Math.cos(az),
      sz = Math.sin(az);
    m[0] = cz; m[1] = -sz * c; m[2] = sz * s; m[3] = jx;
    m[4] = sz; m[5] = cz * c; m[6] = -cz * s; m[7] = jy;
    m[8] = 0; m[9] = s; m[10] = c; m[11] = jz;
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
    local(LOC, 0, JT[P.pelvis][1] - po.drop + po.bob, 0, po.lean * 0.4, 0);
    mul(W[P.pelvis], ROOT, LOC);
    /* chest: leans and twists */
    local(LOC, 0, JT[P.chest][1], 0, po.lean * 0.6, po.twist);
    mul(W[P.chest], W[P.pelvis], LOC);
    local(LOC, 0, JT[P.head][1], 0, po.headP - po.lean * 0.7, -po.twist * 0.6);
    mul(W[P.head], W[P.chest], LOC);
    const arm = (u, f, side, sh, el) => {
      local(LOC, JT[u][0], JT[u][1], 0, sh, side * po.abd);
      mul(W[u], W[P.chest], LOC);
      local(LOC, 0, JT[f][1], 0, el, 0);
      mul(W[f], W[u], LOC);
    };
    arm(P.uaL, P.faL, -1, po.shL, po.elL);
    arm(P.uaR, P.faR, 1, po.shR, po.elR);
    const leg = (t, s, f, hip, knee, side) => {
      local(LOC, JT[t][0], JT[t][1], 0, hip, side * 0.03);
      mul(W[t], W[P.pelvis], LOC);
      local(LOC, 0, JT[s][1], 0, -knee, 0);
      mul(W[s], W[t], LOC);
      /* hip and knee add up; the foot undoes them so it stays flat */
      const a = -(hip - knee) + po.lean * 0.4;
      local(LOC, 0, JT[f][1], 0, a, 0);
      mul(W[f], W[s], LOC);
    };
    leg(P.thL, P.shL, P.ftL, po.hipL, po.kneeL, -1);
    leg(P.thR, P.shR, P.ftR, po.hipR, po.kneeR, 1);
  }
  /* ---------- the batched, CPU-skinned dynamic mesh ---------- */
  const MAXP = 34;
  const Q = 256; /* vertex units per metre: int16 reaches +-128 m around the batch origin */
  const B = {mesh: null, ab: null, s16: null, i8: null, u8: null, n: 0, ox: 0, oy: 0, oz: 0, uM: new Float32Array(16), ready: 0};
  function init() {
    if (B.ready || !G.gl) return B.ready;
    const gl = G.gl;
    B.ab = new ArrayBuffer(16 * NV * MAXP);
    B.s16 = new Int16Array(B.ab);
    B.i8 = new Int8Array(B.ab);
    B.u8 = new Uint8Array(B.ab);
    const idx = new Uint16Array(NI * MAXP);
    for (let k = 0; k < MAXP; k++) for (let i = 0; i < NI; i++) idx[k * NI + i] = GI[i] + k * NV;
    B.mesh = {vb: mkBuf(gl.ARRAY_BUFFER, B.ab.byteLength, gl.DYNAMIC_DRAW), ib: mkBuf(gl.ELEMENT_ARRAY_BUFFER, idx), n: 0, gf: 0};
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
    return {
      pal: [pick(SKIN), pick(HAIR), pick(TOPS), pick(BOTT), pick(SHOE), [18, 18, 22]],
      scale: 0.93 + rng() * 0.1,
      width: 0.9 + rng() * 0.22
    };
  }
  /* write one person into the batch buffer */
  function put(it, k) {
    skeleton(it);
    const s16 = B.s16,
      i8 = B.i8,
      u8 = B.u8,
      pal = it.pal;
    const base = k * NV;
    for (let i = 0; i < NV; i++) {
      const v = GV[i],
        m = W[partOf[i]];
      const x = v[0],
        y = v[1],
        z = v[2];
      const wx = m[0] * x + m[1] * y + m[2] * z + m[3] - B.ox,
        wy = m[4] * x + m[5] * y + m[6] * z + m[7] - B.oy,
        wz = m[8] * x + m[9] * y + m[10] * z + m[11] - B.oz;
      const o = (base + i) * 8;
      s16[o] = Math.round(wx * Q);
      s16[o + 1] = Math.round(wy * Q);
      s16[o + 2] = Math.round(wz * Q);
      s16[o + 3] = 0;
      const nx = m[0] * v[3] + m[1] * v[4] + m[2] * v[5],
        ny = m[4] * v[3] + m[5] * v[4] + m[6] * v[5],
        nz = m[8] * v[3] + m[9] * v[4] + m[10] * v[5];
      const l = 127 / (Math.hypot(nx, ny, nz) || 1),
        b = (base + i) * 16;
      i8[b + 8] = Math.round(nx * l);
      i8[b + 9] = Math.round(ny * l);
      i8[b + 10] = Math.round(nz * l);
      i8[b + 11] = CGM.rubber;
      const c = pal[slotOf[i]];
      u8[b + 12] = c[0];
      u8[b + 13] = c[1];
      u8[b + 14] = c[2];
      u8[b + 15] = 255;
    }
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
    for (let k = 0; k < n; k++) put(items[k], k);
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
    M4.trs(B.uM, B.ox, B.oy, B.oz, 0, 0, 0, 1 / Q, 1 / Q, 1 / Q);
    drawCarMesh(B.mesh, B.uM, n * NI, 0);
    return n;
  }
  return {P, SLOT, NV, NI, MAXP, newPose, gait, crouch, air, idle, look, draw, lerp: lerp_, clamp: clamp_, skeleton, SKIN, HAIR, TOPS, BOTT, SHOE};
})();
