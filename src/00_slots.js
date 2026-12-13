'use strict';
/* ===== (batch 137) FIVE SAVE SLOTS =====
   Each slot is a whole playthrough: the story, cars, money, garages, upgrades and looks, event records, tokens, difficulty and its own statistics (SLOT_KEYS).
   Settings stay shared by every slot (sound, music, graphics, sky, units, lane assist, arrows, handling, your online name).
   THE ACTIVE SLOT IS PLAYED FROM THE NORMAL KEYS ('racer.story', 'racer.money' ...), so nothing else in the game changed. The other slots are kept whole in
   'racer.slot.<n>' ({k: {key: value}, t: last played}). 'racer.slot' says which slot is active (1 to 5; a save from before slots is slot 1, untouched).
   SWITCHING (load / new game / delete the slot you are in) is done before the page reloads, in an order that cannot lose a save if the page is closed half way:
     1 the active slot is copied whole into its 'racer.slot.<n>'   2 'racer.slotGo' = the slot to go to
     3 the normal keys are cleared and the target slot written into them   4 'racer.slot' = target   5 the target's copy and 'racer.slotGo' are removed
   A page that opens with 'racer.slotGo' still set finishes steps 3-5 (step 1 was already complete). While a switch runs the game's own saves are held
   (SLOT.lock), so the old game cannot write itself into the new slot as the page goes away. */
const SLOT_N = 5;
const SLOT_KEYS = ['racer.story', 'racer.cars', 'racer.money', 'racer.save', 'racer.events', 'racer.upg', 'racer.style', 'racer.tokens', 'racer.diff', 'racer.reset', 'racer.stats'];
const SLOT = {cur: 1, lock: false, own: false, ui: null, ask: null};
try {
  const SP = Storage.prototype,
    si = SP.setItem,
    ri = SP.removeItem;
  SP.setItem = function (k, v) {
    if (SLOT.lock && !SLOT.own && this === window.localStorage && SLOT_KEYS.indexOf(String(k)) >= 0) return;
    return si.call(this, k, v);
  };
  SP.removeItem = function (k) {
    if (SLOT.lock && !SLOT.own && this === window.localStorage && SLOT_KEYS.indexOf(String(k)) >= 0) return;
    return ri.call(this, k);
  };
} catch (e) {}
function slotLS() {
  try {
    return window.localStorage || null;
  } catch (e) {
    return null;
  }
}
function slotW(fn) {
  /* the slot code's own writes go through the hold */ SLOT.own = true;
  try {
    return fn();
  } finally {
    SLOT.own = false;
  }
}
function slotLive() {
  const ls = slotLS(),
    k = {};
  if (!ls) return k;
  for (const n of SLOT_KEYS) {
    const v = ls.getItem(n);
    if (v != null) k[n] = v;
  }
  return k;
}
function slotRead(n) {
  const ls = slotLS();
  if (!ls) return null;
  try {
    const j = JSON.parse(ls.getItem('racer.slot.' + n) || 'null');
    return j && j.k && typeof j.k == 'object' ? j : null;
  } catch (e) {
    return null;
  }
}
/* steps 3-5: the normal keys become slot n (an empty slot: a new game) */
function slotEnter(n) {
  const ls = slotLS();
  if (!ls) return;
  const j = slotRead(n);
  slotW(() => {
    for (const k of SLOT_KEYS) ls.removeItem(k);
    if (j) for (const k in j.k) if (SLOT_KEYS.indexOf(k) >= 0 && typeof j.k[k] == 'string') ls.setItem(k, j.k[k]);
    ls.setItem('racer.slot', String(n));
    ls.removeItem('racer.slot.' + n);
    ls.removeItem('racer.slotGo');
  });
  SLOT.cur = n;
}
/* step 1: the active slot copied whole */
function slotStash() {
  const ls = slotLS();
  if (!ls) return false;
  try {
    slotW(() => ls.setItem('racer.slot.' + SLOT.cur, JSON.stringify({k: slotLive(), t: Date.now()})));
    return true;
  } catch (e) {
    return false; /* storage full: nothing is switched */
  }
}
(function slotBoot() {
  const ls = slotLS();
  if (!ls) return;
  try {
    const go = +ls.getItem('racer.slotGo');
    if (go >= 1 && go <= SLOT_N) slotEnter(go); /* a switch the page closed in the middle of: finished */
    const c = +ls.getItem('racer.slot');
    if (c >= 1 && c <= SLOT_N) SLOT.cur = c;
    else ls.setItem('racer.slot', '1'); /* the save from before slots is slot 1 */
    if (ls.getItem('racer.slot.' + SLOT.cur)) ls.removeItem('racer.slot.' + SLOT.cur); /* never two copies of the slot in play */
  } catch (e) {}
})();
/* ---- what a slot holds, for the list ---- */
function slotInfo(n) {
  const live = n == SLOT.cur,
    j = live ? {k: slotLive(), t: Date.now()} : slotRead(n);
  if (!j || !Object.keys(j.k).length) return {n, empty: true, live};
  const P = s => {
    try {
      return JSON.parse(s || 'null');
    } catch (e) {
      return null;
    }
  };
  const st = P(j.k['racer.story']) || {},
    cars = P(j.k['racer.cars']) || {},
    sts = P(j.k['racer.stats']) || {};
  const ch = st.ch || 1,
    CH = typeof STORY_CH != 'undefined' ? STORY_CH : {};
  const money = parseFloat(j.k['racer.money']);
  return {
    n,
    live,
    empty: false,
    t: j.t || 0,
    ch,
    step: st.step | 0,
    chName: (CH[ch] && CH[ch].name) || '',
    done: !!st.done,
    started: !!j.k['racer.story'],
    money: isFinite(money) ? money : 5000,
    cars: cars.owned ? Object.keys(cars.owned).filter(k => cars.owned[k]).length : 1,
    play: sts.play || 0
  };
}
/* ---- the actions (each one reloads the page into the slot) ---- */
function slotSaveNow() {
  /* the game in play writes what it has not saved yet (where you are in the story, the car you are in) */
  try {
    if (typeof STORY != 'undefined' && STORY.on && typeof storySave == 'function' && typeof C != 'undefined') {
      if (!STORY.dlg && !(typeof EV != 'undefined' && EV.run)) STORY.pos = {x: C.x, z: C.z, y: C.y, yaw: C.yaw};
      storySave();
    }
    if (typeof carSave == 'function' && !(typeof STORY != 'undefined' && STORY.on)) carSave();
    if (typeof ECON != 'undefined') ECON.save();
    statSave();
  } catch (e) {}
}
function slotReload() {
  SLOT.lock = true; /* the old game's saves are held from here on */
  try {
    if (typeof NET != 'undefined' && NET.conn) NET.conn.close();
  } catch (e) {}
  const u = location.pathname + location.search.replace(/([?&])(go|story)=[^&]*/g, '$1').replace(/[?&]+$/, '');
  setTimeout(() => location.replace(u || location.pathname), 60);
}
function slotSwitch(n) {
  const ls = slotLS();
  if (!ls || n == SLOT.cur || n < 1 || n > SLOT_N) return false;
  slotSaveNow();
  if (!slotStash()) {
    slotMsg('Not enough storage to switch saves. Delete a save first.');
    return false;
  }
  SLOT.lock = true;
  slotW(() => ls.setItem('racer.slotGo', String(n)));
  slotEnter(n);
  slotReload();
  return true;
}
function slotNewGame(n) {
  /* a new game in slot n: its old save (if any) is gone */
  const ls = slotLS();
  if (!ls) return false;
  if (n == SLOT.cur) {
    SLOT.lock = true;
    slotW(() => {
      for (const k of SLOT_KEYS) ls.removeItem(k);
    });
    slotReload();
    return true;
  }
  slotW(() => ls.removeItem('racer.slot.' + n));
  return slotSwitch(n);
}
function slotDelete(n) {
  const ls = slotLS();
  if (!ls) return false;
  if (n == SLOT.cur) return slotNewGame(n); /* the slot you are playing: it starts over */
  slotW(() => ls.removeItem('racer.slot.' + n));
  slotUiSync();
  return true;
}
function slotCopyTo(n) {
  /* OVERWRITE: this game copied into slot n (what was there is gone); you keep playing this slot */
  const ls = slotLS();
  if (!ls || n == SLOT.cur) return false;
  slotSaveNow();
  try {
    slotW(() => ls.setItem('racer.slot.' + n, JSON.stringify({k: slotLive(), t: Date.now()})));
  } catch (e) {
    slotMsg('Not enough storage to copy this save.');
    return false;
  }
  slotUiSync();
  slotMsg('Copied into save ' + n + '.');
  return true;
}
/* ---- statistics, kept per slot ('racer.stats') ---- */
const STAT = {play: 0, km: 0, wins: 0, tds: 0, busts: 0, escapes: 0, best: 0, dirty: false, t: 0};
function statLoad() {
  try {
    const j = JSON.parse(localStorage.getItem('racer.stats') || 'null');
    if (j) for (const k of ['play', 'km', 'wins', 'tds', 'busts', 'escapes', 'best']) if (isFinite(j[k])) STAT[k] = +j[k];
  } catch (e) {}
}
function statSave() {
  if (!STAT.dirty) return;
  STAT.dirty = false;
  try {
    localStorage.setItem(
      'racer.stats',
      JSON.stringify({play: Math.round(STAT.play), km: Math.round(STAT.km * 1000) / 1000, wins: STAT.wins, tds: STAT.tds, busts: STAT.busts, escapes: STAT.escapes, best: Math.round(STAT.best)})
    );
  } catch (e) {}
}
function statAdd(k, v) {
  STAT[k] = (STAT[k] || 0) + (v == null ? 1 : v);
  STAT.dirty = true;
  if (k != 'play' && k != 'km') statSave();
}
/* called every frame while you drive: time played, distance, top speed; written every 10 s */
function statTick(dt, spd) {
  if (!(dt > 0) || dt > 0.5) return;
  STAT.play += dt;
  STAT.km += (Math.max(0, spd) * dt) / 1000;
  if (spd > STAT.best) STAT.best = spd;
  STAT.dirty = true;
  STAT.t += dt;
  if (STAT.t > 10) {
    STAT.t = 0;
    statSave();
  }
}
statLoad();
try {
  window.addEventListener('pagehide', () => {
    if (!SLOT.lock) statSave();
  });
} catch (e) {}
/* ---- the SAVES panel (pause menu, and the start screen) ---- */
function slotAgo(t) {
  if (!t) return '';
  const d = new Date(t);
  return d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'}) + ' ' + d.toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'});
}
function slotHrs(s) {
  s = Math.round(s / 60);
  return s < 60 ? s + ' min' : Math.floor(s / 60) + ' h ' + (s % 60) + ' min';
}
function slotMsg(t) {
  const d = SLOT.ui && SLOT.ui.querySelector('#slotst');
  if (d) d.textContent = t || '';
}
function slotUiOpen() {
  let d = SLOT.ui;
  if (!d) {
    const F = typeof UIF != 'undefined' ? UIF.replace(/"/g, "'") : "'Barlow Condensed',sans-serif";
    d = SLOT.ui = document.createElement('div');
    d.id = 'slotui';
    d.innerHTML =
      '<style>#slotui{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(4,6,10,.7);font-family:' +
      F +
      ';color:#e8eef5}#slotui .p{width:min(96vw,640px);max-height:96vh;overflow:auto;background:rgba(14,18,26,.96);border:1px solid rgba(255,160,80,.4);border-radius:12px;padding:8px 12px;box-sizing:border-box}' +
      '#slotui h2{margin:2px 0 4px;font-size:22px;letter-spacing:3px;color:#ffb347}#slotui .row{display:flex;gap:8px;align-items:center;padding:4px 0;border-top:1px solid rgba(255,255,255,.08)}' +
      '#slotui .n{flex:0 0 34px;font-size:26px;font-weight:800;text-align:center;color:#ffb347}#slotui .i{flex:1;min-width:0;font-size:15px;line-height:1.25}#slotui .i b{font-size:17px;letter-spacing:1px}' +
      '#slotui .i span{opacity:.72;font-size:13px}#slotui .row.on{background:rgba(255,160,60,.1);border-radius:8px}#slotui .bt{display:flex;gap:6px;flex:0 0 auto}' +
      '#slotui button{font:inherit;font-weight:700;font-size:15px;letter-spacing:1px;padding:7px 10px;border-radius:7px;border:0;color:#111;background:#ff7a1a;min-width:64px}' +
      '#slotui button.g{background:#8a94a6}#slotui button.r{background:#e2544a;color:#fff}#slotui .s{min-height:18px;margin:4px 0;font-size:14px;color:#cfe9f5}' +
      '#slotui .q{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.6)}#slotui .q .p{width:min(90vw,420px);text-align:center;font-size:17px;line-height:1.35}' +
      '#slotui .q .bt{justify-content:center;margin-top:10px}</style>' +
      '<div class="p"><h2>SAVES</h2><div id="slotls"></div><div class="s" id="slotst"></div><div class="bt"><button id="slotclose" class="g" style="flex:1">CLOSE</button></div></div>' +
      '<div class="q" id="slotq"><div class="p"><div id="slotqt"></div><div class="bt"><button id="slotyes" class="r">YES</button><button id="slotno" class="g">NO</button></div></div></div>';
    document.body.appendChild(d);
    d.querySelector('#slotclose').onclick = () => slotUiClose();
    d.querySelector('#slotno').onclick = () => slotAsk(null);
    d.querySelector('#slotyes').onclick = () => {
      const f = SLOT.ask;
      slotAsk(null);
      if (f) f();
    };
    d.querySelector('#slotls').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const n = +b.dataset.n,
        a = b.dataset.a,
        inf = slotInfo(n),
        busy = slotBusy();
      if (a == 'load')
        slotAsk(
          'Load save ' + n + '?' + (busy ? '<br><span style="opacity:.75">' + busy + '</span>' : '') + '<br><span style="opacity:.75">Save ' + SLOT.cur + ' is kept as it is.</span>',
          () => slotSwitch(n)
        );
      else if (a == 'new')
        slotAsk(
          inf.empty
            ? 'Start a new game in save ' + n + '?' + (busy ? '<br><span style="opacity:.75">' + busy + '</span>' : '')
            : '<b>Start over in save ' + n + '?</b><br>Everything in it (story, cars, money, upgrades) is <b>deleted for good</b>.',
          () => slotNewGame(n)
        );
      else if (a == 'copy')
        slotAsk(
          inf.empty
            ? 'Copy this game into save ' + n + '?'
            : '<b>Overwrite save ' + n + '?</b><br>It is replaced by a copy of this game (save ' + SLOT.cur + '). What is in it now is <b>deleted for good</b>.',
          () => slotCopyTo(n)
        );
      else if (a == 'del')
        slotAsk(
          '<b>Delete save ' + n + '?</b><br>Its story, cars, money and upgrades are <b>gone for good</b>.' + (n == SLOT.cur ? '<br>You are playing it: it starts over as a new game.' : ''),
          () => slotDelete(n)
        );
    });
    for (const ev of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'wheel'])
      d.addEventListener(ev, e => e.stopPropagation()); /* taps in the panel are not driving */
  }
  d.style.display = 'flex';
  SLOT.open = true;
  slotAsk(null);
  slotMsg('');
  slotUiSync();
}
function slotBusy() {
  const b = [];
  if (typeof EV != 'undefined' && EV.run) b.push('The event you are in ends (no reward).');
  if (typeof NET != 'undefined' && NET.on) b.push('You leave online play.');
  return b.join(' ');
}
function slotAsk(html, f) {
  const d = SLOT.ui;
  if (!d) return;
  SLOT.ask = f || null;
  d.querySelector('#slotq').style.display = html ? 'flex' : 'none';
  if (html) d.querySelector('#slotqt').innerHTML = html;
}
function slotUiClose() {
  if (SLOT.ui) SLOT.ui.style.display = 'none';
  SLOT.open = false;
}
function slotUiSync() {
  const d = SLOT.ui;
  if (!d) return;
  let h = '';
  for (let n = 1; n <= SLOT_N; n++) {
    const s = slotInfo(n);
    let info, bt;
    if (s.empty && s.live) {
      info = '<b>NEW GAME</b><br><span><b style="color:#ffb347">PLAYING</b></span>';
      bt = '';
    } else if (s.empty) {
      info = '<b>EMPTY</b><br><span>No game saved here</span>';
      bt = '<button data-a="new" data-n="' + n + '">NEW GAME</button><button class="g" data-a="copy" data-n="' + n + '">COPY HERE</button>';
    } else {
      const story = !s.started ? 'Story not started' : s.done ? 'Story complete' : 'Chapter ' + s.ch + (s.chName ? ': ' + s.chName : '');
      info =
        '<b>' +
        story.toUpperCase() +
        '</b><br><span>$' +
        Math.round(s.money).toLocaleString('en-US') +
        ' · ' +
        s.cars +
        (s.cars == 1 ? ' car' : ' cars') +
        (s.play > 60 ? ' · ' + slotHrs(s.play) + ' played' : '') +
        (s.live ? ' · <b style="color:#ffb347">PLAYING</b>' : s.t ? ' · ' + slotAgo(s.t) : '') +
        '</span>';
      bt = s.live
        ? '<button class="r" data-a="del" data-n="' + n + '">DELETE</button>'
        : '<button data-a="load" data-n="' + n + '">LOAD</button><button class="g" data-a="copy" data-n="' + n + '">OVERWRITE</button><button class="r" data-a="del" data-n="' + n + '">DELETE</button>';
    }
    h += '<div class="row' + (s.live ? ' on' : '') + '"><div class="n">' + n + '</div><div class="i">' + info + '</div><div class="bt">' + bt + '</div></div>';
  }
  d.querySelector('#slotls').innerHTML = h;
}
