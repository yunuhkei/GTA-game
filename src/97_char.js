/* ===== People: real animated characters (CC0 models by Quaternius, baked by tools/blender/bake_chars.py into src/96_npcdata.js).
   Every person is skinned on the CPU (4 bones per vertex) from baked animation clips, written into ONE dynamic vertex buffer and drawn with
   the car shader in a single draw call. Colours (skin, hair, shirt, trousers, shoes) are baked per person into the vertices, so one model can be
   worn by many different people. ===== */
const HUM = (() => {
  const D = NPCDATA;
  const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  /* ---------- skeletons and their clips: per frame, per deform bone, a 3x4 skinning matrix (pose * inverse rest), game space ---------- */
  const SK = {};
  for (const k in D.skel) {
    const s = D.skel[k],
      nb = s.bones.length,
      clips = {};
    for (const cn in s.clips) {
      const c = s.clips[cn],
        raw = new Int16Array(unb64(c.d).buffer),
        m = new Float32Array(raw.length);
      for (let i = 0; i < raw.length; i++) m[i] = raw[i] / (i % 4 === 3 ? 8192 : 16384);
      clips[cn] = {n: c.n, fps: c.fps, dur: c.n / c.fps, v: c.v, m};
    }
    SK[k] = {nb, clips};
  }
  /* ---------- models ---------- */
  const MD = [];
  const byKey = {};
  for (const d of D.models) {
    const nv = d.nv,
      pos = new Int16Array(unb64(d.pos).buffer),
      nrm = new Int8Array(unb64(d.nrm).buffer),
      bw8 = unb64(d.bw),
      m = {
        key: d.key,
        skel: d.skel,
        role: d.role,
        nv,
        ni: d.ni,
        slot: unb64(d.slot),
        bi: unb64(d.bi),
        bw: new Float32Array(nv * 4),
        p: new Float32Array(nv * 3),
        n: new Float32Array(nv * 3),
        idx: new Uint16Array(unb64(d.idx).buffer),
        fixed: d.fixed
      };
    for (let i = 0; i < nv * 4; i++) m.bw[i] = bw8[i] / 255;
    for (let i = 0; i < nv * 3; i++) {
      m.p[i] = pos[i] / d.q;
      m.n[i] = nrm[i] / 127;
    }
    byKey[d.key] = MD.length;
    MD.push(m);
  }
  const NPC_MODELS = MD.map((m, i) => (m.role === 'low' ? i : -1)).filter(i => i >= 0);
  const NV = Math.max(...MD.map(m => m.nv)),
    NI = Math.max(...MD.map(m => m.ni));
  const MAXV = 62000; /* 16 bit indices: all people drawn together stay under this many vertices */
  const MAXP = 24;
  const clamp_ = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp_ = (a, b, t) => a + (b - a) * t;
  /* ---------- animation state ----------
     Each person has a set of looping clips with fading weights (idle / walk / run) and at most one one-shot clip (punch, jump, death) laid over them.
     Walk and run share one phase, so blending between them keeps the feet in step. */
  const newPose = () => ({w: {Idle: 1}, t: {}, ph: 0, shot: null, drop: 0, lean: 0, hold: 0});
  const LOOPS = {Idle: 1, Walk: 1, Run: 1};
  const REFV = {Walk: 1.5, Run: 2.26};
  /* advance one person: targets are the wanted weights of the looping clips, speed is the body speed (m/s) used to pace the feet */
  function drive(po, dt, targets, speed) {
    const k = Math.min(1, dt * 11);
    for (const c in targets) if (!(c in po.w)) po.w[c] = 0;
    for (const c in po.w) {
      po.w[c] += ((targets[c] || 0) - po.w[c]) * k;
      if (po.w[c] < 0.004 && !targets[c]) delete po.w[c];
    }
    /* feet: one phase for walk and run, paced by the speed so they do not slide */
    const wk = po.w.Walk || 0,
      rn = po.w.Run || 0,
      lw = wk + rn;
    if (lw > 0.01) {
      const cyW = 26 / 24 / Math.max(0.3, speed / REFV.Walk),
        cyR = 22 / 24 / Math.max(0.3, Math.min(2.2, speed / REFV.Run));
      const cy = (wk * cyW + rn * cyR) / lw;
      po.ph = (po.ph + dt / cy) % 1;
    }
    po.t.Idle = ((po.t.Idle || 0) + dt) % (101 / 24);
    if (po.shot) {
      const s = po.shot;
      s.t += dt * s.rate;
      if (!s.hold && s.t >= s.dur) po.shot = null;
      else if (s.hold && s.t > s.dur) s.t = s.dur;
    }
  }
  function shot(po, name, rate, hold) {
    const sk = SK.men.clips[name];
    po.shot = {c: name, t: 0, rate: rate || 1, hold: hold ? 1 : 0, dur: sk.dur};
  }
  /* ---------- sampling: blend all active clips into one set of bone matrices ---------- */
  const PM = new Float32Array(64 * 12),
    RM = new Float32Array(64 * 12);
  function sample(po, sk, out) {
    const nb = sk.nb,
      n12 = nb * 12;
    out.fill(0, 0, n12);
    let tot = 0;
    const add = (cn, t, w) => {
      const c = sk.clips[cn];
      if (!c || w < 0.002) return;
      let f = t * c.fps;
      let f0 = Math.floor(f),
        a = f - f0;
      let f1 = f0 + 1;
      if (LOOPS[cn]) {
        f0 %= c.n;
        f1 %= c.n;
      } else {
        f0 = Math.min(f0, c.n - 1);
        f1 = Math.min(f1, c.n - 1);
      }
      const m = c.m,
        o0 = f0 * n12,
        o1 = f1 * n12,
        wa = w * (1 - a),
        wb = w * a;
      for (let i = 0; i < n12; i++) out[i] += m[o0 + i] * wa + m[o1 + i] * wb;
      tot += w;
    };
    const sw = po.shot ? clamp_(Math.min(po.shot.t / 0.09, po.shot.hold ? 1 : (po.shot.dur - po.shot.t) / (0.13 * po.shot.rate)), 0, 1) : 0;
    for (const cn in po.w) {
      const w = po.w[cn] * (1 - sw);
      if (cn === 'Idle') add(cn, po.t.Idle || 0, w);
      else add(cn, po.ph * sk.clips[cn].dur, w);
    }
    if (po.shot) add(po.shot.c, po.shot.t / po.shot.rate * po.shot.rate, sw);
    if (tot < 0.001) {
      add('Idle', 0, 1);
      tot = 1;
    }
    if (Math.abs(tot - 1) > 0.002) for (let i = 0; i < n12; i++) out[i] /= tot;
  }
  /* ---------- the batched, CPU-skinned dynamic mesh ---------- */
  const Q = 256; /* vertex units per metre: int16 reaches +-128 m around the batch origin */
  const B = {mesh: null, ab: null, s16: null, i8: null, u8: null, ix: null, ox: 0, oy: 0, oz: 0, uM: new Float32Array(16), ready: 0};
  function init() {
    if (B.ready || !G.gl) return B.ready;
    const gl = G.gl;
    B.ab = new ArrayBuffer(16 * (MAXV + NV));
    B.s16 = new Int16Array(B.ab);
    B.i8 = new Int8Array(B.ab);
    B.u8 = new Uint8Array(B.ab);
    B.ix = new Uint16Array(3 * 40000);
    B.mesh = {vb: mkBuf(gl.ARRAY_BUFFER, B.ab.byteLength, gl.DYNAMIC_DRAW), ib: mkBuf(gl.ELEMENT_ARRAY_BUFFER, B.ix.byteLength, gl.DYNAMIC_DRAW), n: 0, gf: 0};
    B.ready = 1;
    return 1;
  }
  const SKIN = [[255, 224, 196], [241, 194, 150], [224, 172, 120], [190, 134, 92], [141, 94, 62], [96, 62, 42]];
  const HAIR = [[18, 14, 12], [52, 34, 22], [96, 64, 34], [158, 118, 62], [210, 180, 110], [120, 120, 124], [150, 40, 30], [30, 30, 34]];
  const TOPS = [[200, 48, 44], [44, 96, 190], [236, 190, 52], [52, 150, 86], [226, 226, 230], [128, 60, 160], [240, 130, 36], [36, 36, 40], [90, 150, 170], [188, 98, 120]];
  const BOTT = [[44, 52, 84], [32, 32, 38], [90, 78, 62], [120, 120, 128], [60, 82, 62], [160, 140, 110], [70, 40, 36]];
  const SHOE = [[30, 30, 34], [236, 236, 238], [110, 70, 40], [190, 40, 40]];
  const SUIT = [[24, 24, 28], [28, 34, 58], [56, 56, 62]];
  /* a random look for one person from a seeded generator (rng: () => 0..1). It always draws exactly seven numbers, so the world stays the same. */
  function look(rng) {
    const pick = a => a[(rng() * a.length) | 0];
    const pal = [pick(SKIN), pick(HAIR), pick(TOPS), pick(BOTT), pick(SHOE), [18, 18, 22]];
    const r1 = rng(),
      r2 = rng();
    const f = (x, k) => (x * k) % 1;
    const model = NPC_MODELS[Math.floor(f(r1, 97) * NPC_MODELS.length)];
    const m = MD[model];
    if (m.key === 'mSuit') {
      const c = SUIT[Math.floor(f(r2, 131) * SUIT.length)];
      pal[2] = pal[3] = c;
    }
    return {pal, model, scale: 0.94 + r1 * 0.1, width: 0.92 + r2 * 0.16, jcol: TOPS[Math.floor(f(r1, 8191) * TOPS.length)]};
  }
  const DEFLOOK = {pal: [SKIN[1], HAIR[1], TOPS[0], BOTT[0], SHOE[0], [18, 18, 22]], model: 0, scale: 1, width: 1, jcol: TOPS[1]};
  /* write one person into the batch buffers; returns the new vertex and index counts */
  const col = new Array(24);
  function put(it, vbase, ix, ixn) {
    const m = MD[it.model != null ? it.model : 0],
      sk = SK[m.skel],
      po = it.pose;
    sample(po, sk, PM);
    /* root: yaw about the vertical, scale, crouch squash, then moved to the feet (batch origin subtracted) */
    const sc = it.scale || 1,
      wd = it.width || 1,
      cy = Math.cos(-it.yaw),
      sy = Math.sin(-it.yaw),
      sq = 1 - 0.24 * (po.drop || 0),
      ln = po.lean || 0;
    const R = [cy * sc * wd, 0, sy * sc * wd, it.x - B.ox, 0, sc * sq, 0, it.y - B.oy, -sy * sc * wd, 0, cy * sc * wd, it.z - B.oz];
    if (ln) {
      /* lean about the feet: tilt forward by ln radians */
      const c = Math.cos(ln),
        s = Math.sin(ln);
      const y1 = R[5];
      R[6] = -s * y1 * 0 + 0;
    }
    const nb = sk.nb;
    for (let b = 0; b < nb; b++) {
      const o = b * 12;
      for (let r = 0; r < 3; r++) {
        const r0 = R[r * 4],
          r1 = R[r * 4 + 1],
          r2 = R[r * 4 + 2];
        for (let c = 0; c < 4; c++) RM[o + r * 4 + c] = r0 * PM[o + c] + r1 * PM[o + 4 + c] + r2 * PM[o + 8 + c] + (c === 3 ? R[r * 4 + 3] : 0);
      }
    }
    const pal = it.pal || DEFLOOK.pal;
    col[0] = pal[0];
    col[1] = pal[1];
    col[2] = pal[2];
    col[3] = pal[3];
    col[4] = pal[4];
    col[5] = [20, 20, 24];
    col[6] = pal[2][0] + pal[2][1] + pal[2][2] > 560 ? [200, 200, 205] : [236, 236, 238];
    col[7] = it.jcol || DEFLOOK.jcol;
    for (const k in m.fixed) col[+k] = m.fixed[k];
    const s16 = B.s16,
      i8 = B.i8,
      u8 = B.u8,
      nv = m.nv,
      P3 = m.p,
      N3 = m.n,
      bi = m.bi,
      bw = m.bw,
      slot = m.slot;
    for (let i = 0; i < nv; i++) {
      const x = P3[i * 3],
        y = P3[i * 3 + 1],
        z = P3[i * 3 + 2],
        nx0 = N3[i * 3],
        ny0 = N3[i * 3 + 1],
        nz0 = N3[i * 3 + 2];
      let wx = 0, wy = 0, wz = 0, nx = 0, ny = 0, nz = 0;
      for (let j = 0; j < 4; j++) {
        const w = bw[i * 4 + j];
        if (w === 0) continue;
        const o = bi[i * 4 + j] * 12;
        wx += w * (RM[o] * x + RM[o + 1] * y + RM[o + 2] * z + RM[o + 3]);
        wy += w * (RM[o + 4] * x + RM[o + 5] * y + RM[o + 6] * z + RM[o + 7]);
        wz += w * (RM[o + 8] * x + RM[o + 9] * y + RM[o + 10] * z + RM[o + 11]);
        nx += w * (RM[o] * nx0 + RM[o + 1] * ny0 + RM[o + 2] * nz0);
        ny += w * (RM[o + 4] * nx0 + RM[o + 5] * ny0 + RM[o + 6] * nz0);
        nz += w * (RM[o + 8] * nx0 + RM[o + 9] * ny0 + RM[o + 10] * nz0);
      }
      const v = vbase + i,
        o8 = v * 8,
        b = v * 16;
      s16[o8] = Math.round(wx * Q);
      s16[o8 + 1] = Math.round(wy * Q);
      s16[o8 + 2] = Math.round(wz * Q);
      s16[o8 + 3] = 0;
      const l = 127 / (Math.hypot(nx, ny, nz) || 1);
      i8[b + 8] = Math.round(nx * l);
      i8[b + 9] = Math.round(ny * l);
      i8[b + 10] = Math.round(nz * l);
      i8[b + 11] = CGM.rubber;
      const c = col[slot[i]] || pal[0];
      u8[b + 12] = c[0];
      u8[b + 13] = c[1];
      u8[b + 14] = c[2];
      u8[b + 15] = 255;
    }
    const mi = m.idx;
    let n = ixn;
    for (let t = 0; t < mi.length; t++) ix[n++] = mi[t] + vbase;
    return n;
  }
  /* draw a list of people: [{x,y,z,yaw,scale,width,model,pal,jcol,pose}]; everything uses the current camera as the origin */
  function draw(items) {
    if (!items.length || !init()) return 0;
    const gl = G.gl,
      e = G.P.car;
    B.ox = Math.round(R.cx / 16) * 16;
    B.oy = Math.round(R.cy / 16) * 16;
    B.oz = Math.round(R.cz / 16) * 16;
    let vn = 0,
      ixn = 0,
      n = 0;
    for (const it of items) {
      const m = MD[it.model != null ? it.model : 0];
      if (n >= MAXP || vn + m.nv > MAXV || ixn + m.ni > B.ix.length) continue;
      ixn = put(it, vn, B.ix, ixn);
      vn += m.nv;
      n++;
    }
    if (!n) return 0;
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
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.ab, 0, vn * 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.mesh.ib);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, B.ix, 0, ixn);
    M4.trs(B.uM, B.ox, B.oy, B.oz, 0, 0, 0, 1 / Q, 1 / Q, 1 / Q);
    drawCarMesh(B.mesh, B.uM, ixn, 0);
    return n;
  }
  return {
    MAXP,
    MAXV,
    NV,
    NI,
    models: MD,
    byKey,
    NPC_MODELS,
    newPose,
    drive,
    shot,
    look,
    draw,
    lerp: lerp_,
    clamp: clamp_,
    SKIN,
    HAIR,
    TOPS,
    BOTT,
    SHOE,
    DEFLOOK,
    skel: SK
  };
})();
