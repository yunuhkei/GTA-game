/* ===== the kill cam (split out of 69_racers.js; the build joins the files in name order) ===== */
/* ===== KILL CAM: when you wreck a racer the game drops into slow motion for a moment and the camera cuts to the wreck; the takedown fills a third of the nitro tank at once ===== */
const KC = {t: 0, c: null, cam: [0, 0, 0]};
function killCamStart(c) {
  if (CC.on || KC.t > 0 || TUM.on || (typeof NET != 'undefined' && NET.on)) return; /* (batch 132) no kill cam online: the world must not slow down while your friend's runs on */
  const sp = Math.hypot(C.vx, C.vz) || 1,
    dx = C.vx / sp,
    dz = C.vz / sp,
    sd = (c.x - C.x) * -dz + (c.z - C.z) * dx > 0 ? 1 : -1;
  KC.t = 1.4;
  KC.c = c;
  const x = c.x + dx * 10 + -dz * sd * 5,
    z = c.z + dz * 10 + dx * sd * 5;
  KC.cam[0] = x;
  KC.cam[2] = z;
  KC.cam[1] = Math.max(groundAt(x, z, c.y + 3) + 1.4, c.y + 1.8);
}
function killCamFrame(sec) {
  if (KC.t > 0) {
    KC.t -= sec;
    if (!KC.c || !KC.c.alive || CC.on) KC.t = 0;
  }
}
function killCam() {
  const c = KC.c,
    a = trAlpha();
  CAM.x = KC.cam[0];
  CAM.y = KC.cam[1];
  CAM.z = KC.cam[2];
  CAM.tx = lerp(c.px, c.x, a);
  CAM.ty = lerp(c.py, c.y, a) + 0.7;
  CAM.tz = lerp(c.pz, c.z, a);
  CAM.fov = 0.8;
}
function killCamHud(c, W_, H_, u) {
  if (!(KC.t > 0)) return;
  const k = Math.min(1, (1.4 - KC.t) * 5) * Math.min(1, KC.t * 3);
  c.save();
  c.globalAlpha = k;
  c.fillStyle = '#000';
  c.fillRect(0, 0, W_, H_ * 0.09);
  c.fillRect(0, H_ * 0.91, W_, H_ * 0.09);
  fxText(c, 'TAKEDOWN!', W_ * 0.5, H_ * 0.66, u * 0.95, '#ffb000', 'center', 'rgba(255,120,20,.8)');
  c.restore();
}
