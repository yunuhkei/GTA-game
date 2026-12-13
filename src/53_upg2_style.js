'use strict';
/* ===== STYLE: paint, rims and tyres bought in a garage, for every car (the owner asked for looks to spend money on; the performance UPGRADES stay as they are) =====
   Everything is bought once per car and then switched for free. The factory look (the first chip of every row) is always yours.
   PAINT     the colours of CAR_PAINTS (51_garage.js), priced by finish: solid, metallic, pearl, matte. The paint chosen is still CAROWN.color (so old saves keep theirs:
             the paint a car wore before this page existed counts as bought).
   RIMS      the design (it replaces the car's own wheel, a Close Call car gets the full detail wheel), the rim colour, the brake caliper colour
   TYRES     a coloured stripe round the sidewall, the colour of the tyre smoke when you drift or spin up
   Saved per car in localStorage 'racer.style' ({own: {carId: {cat: {k: 1}}}, sel: {carId: {cat: k}}}). carInstall (71_cars.js) asks styleOf(id) for the look it builds.
   In a garage the car menu has a STYLE key next to UPGRADES; tapping a chip shows it on the car, BUY pays for it (or USE puts on one you own), leaving the page takes
   back a look you did not buy. */
const STY_PAINT_PRICE = [1000, 1750, 3000, 2250]; /* by finish: solid, metallic, pearl, matte */
const STY_CAT = [
  {k: 'p', tab: 0, name: 'PAINT'},
  {
    k: 'w',
    tab: 1,
    name: 'DESIGN',
    price: 2500,
    items: [null, ['spoke', 5, 'FIVE SPOKE'], ['spoke', 7, 'SEVEN SPOKE'], ['split', 5, 'SPLIT SPOKE'], ['mesh', 8, 'MESH'], ['turbine', 9, 'TURBINE'], ['disc', 6, 'DISC']]
  },
  {
    k: 'r',
    tab: 1,
    name: 'RIM COLOUR',
    price: 800,
    items: [null, [206, 210, 216, 'SILVER'], [24, 24, 26, 'GLOSS BLACK'], [72, 76, 82, 'GUNMETAL'], [200, 162, 70, 'GOLD'], [142, 98, 58, 'BRONZE'], [236, 236, 236, 'WHITE'], [190, 22, 26, 'RED'], [34, 74, 172, 'BLUE']]
  },
  {
    k: 'c',
    tab: 1,
    name: 'CALIPERS',
    price: 500,
    items: [null, [205, 28, 28, 'RED'], [240, 190, 22, 'YELLOW'], [32, 92, 200, 'BLUE'], [40, 170, 70, 'GREEN'], [26, 26, 28, 'BLACK'], [240, 112, 22, 'ORANGE'], [182, 186, 192, 'SILVER']]
  },
  {
    k: 't',
    tab: 2,
    name: 'SIDEWALL STRIPE',
    price: 1000,
    items: [null, [236, 236, 230, 'WHITE'], [204, 26, 30, 'RED'], [242, 198, 32, 'YELLOW'], [42, 112, 222, 'BLUE'], [44, 182, 84, 'GREEN']]
  },
  {
    k: 's',
    tab: 2,
    name: 'TYRE SMOKE',
    price: 1500,
    items: [null, [30, 30, 33, 'BLACK'], [230, 40, 32, 'RED'], [52, 116, 255, 'BLUE'], [64, 230, 92, 'GREEN'], [154, 64, 242, 'PURPLE'], [255, 216, 52, 'YELLOW'], [255, 104, 190, 'PINK'], [255, 140, 38, 'ORANGE']]
  }
];
const STY_TABS = ['PAINT', 'RIMS', 'TYRES'];
const STY = {own: {}, sel: {}, key: 'racer.style', ld: 0, prev: null, tab: 0, pick: null};
function styLoad() {
  if (STY.ld) return;
  STY.ld = 1;
  try {
    const j = JSON.parse(localStorage.getItem(STY.key) || 'null');
    if (j && typeof j == 'object') {
      if (j.own) STY.own = j.own;
      if (j.sel) STY.sel = j.sel;
    }
  } catch (e) {}
}
function stySave() {
  try {
    localStorage.setItem(STY.key, JSON.stringify({own: STY.own, sel: STY.sel}));
  } catch (e) {}
}
const styCat = k => STY_CAT.find(q => q.k == k);
function styPrice(k, i) {
  if (!i) return 0;
  if (k == 'p') return STY_PAINT_PRICE[CAR_PAINTS[i].fin | 0] || 1000;
  return styCat(k).price;
}
/* the factory chip is always yours; so is the paint a car already wears */
function styOwned(id, k, i) {
  styLoad();
  if (!i) return true;
  if (k == 'p' && (CAROWN.color[id] | 0) == i) return true;
  const o = STY.own[id];
  return !!(o && o[k] && o[k][i]);
}
const styCur = (id, k) => (k == 'p' ? CAROWN.color[id] | 0 : ((STY.sel[id] || {})[k] | 0));
/* the look carInstall builds: what the car wears, or the chip being tried on in the garage */
function styleOf(id) {
  styLoad();
  const P = STY.prev && STY.prev.id == id ? STY.prev : null,
    g = k => {
      const c = styCat(k),
        i = P && P.k == k ? P.i : styCur(id, k);
      return c.items[i] || null;
    };
  return {w: g('w'), r: g('r'), c: g('c'), t: g('t'), s: g('s')};
}
/* the paint carInstall gets, with a paint being tried on */
function styPaint(mi) {
  const id = CAR_ROSTER[mi].id;
  if (STY.prev && STY.prev.id == id && STY.prev.k == 'p') return STY.prev.i ? CAR_PAINTS[STY.prev.i] : null;
  return carPaintOf(mi);
}
function styReinstall() {
  carInstall(CAR_ROSTER[MENU.i], styPaint(MENU.i));
  CARM.idx = MENU.i;
}
/* put on a look the car owns (it is saved) */
function styEquip(id, k, i) {
  if (k == 'p') {
    const was = CAROWN.color[id] | 0;
    if (was) ((STY.own[id] || (STY.own[id] = {})).p || (STY.own[id].p = {}))[was] = 1; /* keep the old paint: it was bought (or it was free before) */
    CAROWN.color[id] = i;
    carSave();
  } else (STY.sel[id] || (STY.sel[id] = {}))[k] = i;
  stySave();
}
function styBuy(id, k, i) {
  if (styOwned(id, k, i)) {
    styEquip(id, k, i);
    return 'OK';
  }
  const p = styPrice(k, i);
  if (ECON.money < p) return 'NEED ' + evMoney(p);
  ECON.add(-p);
  const o = STY.own[id] || (STY.own[id] = {});
  (o[k] || (o[k] = {}))[i] = 1;
  styEquip(id, k, i);
  return 'OK';
}
/* a chip tapped: try it on (owned ones are put on at once) */
function styTap(k, i) {
  const d = CAR_ROSTER[MENU.i];
  STY.pick = {k, i};
  if (styOwned(d.id, k, i)) {
    styEquip(d.id, k, i);
    STY.prev = null;
  } else STY.prev = {id: d.id, k, i};
  styReinstall();
}
function styBuyTap() {
  const d = CAROWN && CAR_ROSTER[MENU.i],
    P = STY.pick;
  if (!P) return;
  if (!carOwned(MENU.i)) {
    safeToast('BUY THIS CAR FIRST', 2);
    return;
  }
  const r = styBuy(d.id, P.k, P.i);
  if (r == 'OK') {
    STY.prev = null;
    styReinstall();
    safeToast(styName(P.k, P.i) + (P.i ? '  BOUGHT' : '  ON'), 2);
  } else safeToast(r + '  (YOU HAVE ' + evMoney(ECON.money) + ')', 2.4);
}
/* leaving the page (or the menu) takes off a look that was only being tried on */
function styPrevClear() {
  if (!STY.prev) return;
  STY.prev = null;
  if (MENU.open) styReinstall();
}
function styName(k, i) {
  if (!i) return 'FACTORY';
  if (k == 'p') return CAR_FIN_NAME[CAR_PAINTS[i].fin | 0] + ' PAINT';
  const it = styCat(k).items[i];
  return it[it.length - 1] + (k == 'w' ? ' RIMS' : k == 'r' ? ' RIMS' : k == 'c' ? ' CALIPERS' : k == 't' ? ' STRIPE' : ' SMOKE');
}
/* ---------- the STYLE page of the car menu ---------- */
function styLayout(W_, H_, u) {
  const b = [],
    m = u * 0.3,
    pw = Math.min(W_ * 0.5, u * 8.8),
    px = W_ - pw - m,
    py = m,
    ph = H_ - m * 2,
    x0 = px + m,
    iw = pw - m * 2,
    add = (id, x, y, w, h, act, ex) => b.push(Object.assign({id, x, y, w, h, act}, ex || {}));
  const L = {px, py, pw, ph, m, x0, iw, b, rows: []};
  /* the three tabs */
  const ty = py + u * 0.95,
    tw = (iw - m * 2) / 3;
  STY_TABS.forEach((t, j) =>
    add('tab' + j, x0 + j * (tw + m), ty, tw, u * 0.46, () => {
      styPrevClear();
      STY.tab = j;
      STY.pick = null;
    }, {tab: j})
  );
  let y = ty + u * 0.72;
  const bot = py + ph - m - u * 0.5 - u * 0.62 - u * 0.5,
    cats = STY_CAT.filter(c => c.tab == STY.tab);
  const cs = Math.min(u * 0.44, (iw + u * 0.08) / 9 - u * 0.08),
    gap = u * 0.1;
  for (const c of cats) {
    const n = c.k == 'p' ? CAR_PAINTS.length : c.items.length,
      per = Math.max(1, Math.floor((iw + gap) / (cs + gap))),
      rows = Math.ceil(n / per);
    L.rows.push({c, y});
    y += u * 0.3;
    for (let i = 0; i < n; i++) {
      const cx = x0 + (i % per) * (cs + gap),
        cy = y + ((i / per) | 0) * (cs + gap);
      add(c.k + '_' + i, cx, cy, cs, cs, () => styTap(c.k, i), {chip: c.k, ci: i});
    }
    y += rows * (cs + gap) + u * 0.12;
  }
  L.info = Math.min(y + u * 0.1, bot + u * 0.3);
  const by = py + ph - m - u * 0.5,
    kw = (iw - m * 2) / 3;
  add('buy', x0, by - u * 0.62, iw, u * 0.52, () => styBuyTap());
  add('cars', x0, by, kw, u * 0.5, () => {
    styPrevClear();
    MENU.tab = 0;
  });
  add('upg', x0 + kw + m, by, kw, u * 0.5, () => {
    styPrevClear();
    MENU.tab = 1;
  });
  add('close', x0 + (kw + m) * 2, by, kw, u * 0.5, () => {
    styPrevClear();
    menuClose();
  });
  return L;
}
/* the colour a chip is drawn in (and the design chips a little wheel) */
function styChipCol(d, k, i) {
  if (k == 'p') {
    const pc = CAR_PAINTS[i] || d.paint;
    return pc;
  }
  const it = styCat(k).items[i];
  if (!it)
    return k == 'r' ? d.rim || [190, 194, 200] : k == 'c' ? d.caliper || [205, 28, 28] : k == 's' ? [228, 230, 234] : k == 't' ? [20, 20, 22] : [150, 152, 158];
  return it;
}
function styDraw(c, W_, H_, u) {
  const L = styLayout(W_, H_, u),
    d = CAR_ROSTER[MENU.i],
    own = carOwned(MENU.i);
  MENU.btns = L.b;
  c.save();
  holoPanel(c, L.px, L.py, L.pw, L.ph, u * 0.24, 0.62);
  if (MENU.garage) {
    c.font = dLcd(u * 0.3);
    const gt = MENU.garage.toUpperCase(),
      gw = c.measureText(gt).width + u * 0.6;
    dLcdBox(c, u * 0.3, u * 0.3, gw, u * 0.55, u * 0.08);
    dLcdText(c, gt, u * 0.6, u * 0.3 + u * 0.39, u * 0.3);
    c.font = dLcd(u * 0.26);
    const mt = evMoney(ECON.money),
      mw = c.measureText(mt).width + u * 0.5;
    dLcdBox(c, u * 0.3, u * 0.95, mw, u * 0.46, u * 0.07);
    dLcdText(c, mt, u * 0.55, u * 0.95 + u * 0.33, u * 0.26);
  }
  c.textAlign = 'left';
  c.fillStyle = '#fff';
  c.font = dFont(u * 0.44, 700);
  {
    const wmax = L.iw - u * 1.6,
      wn = c.measureText(d.name).width;
    if (wn > wmax) c.font = dFont((u * 0.44 * wmax) / wn, 700);
  }
  c.fillText(d.name, L.x0, L.py + u * 0.6);
  c.textAlign = 'right';
  dLcdText(c, 'STYLE', L.px + L.pw - L.m, L.py + u * 0.55, u * 0.24, 'right');
  const press = id => DASH.press[id] && performance.now() - DASH.press[id] < 160;
  for (const bt of L.b) {
    if (bt.tab != null) {
      const on = STY.tab == bt.tab;
      c.fillStyle = on ? DASH.amber : 'rgba(255,255,255,.14)';
      rr(c, bt.x, bt.y, bt.w, bt.h, u * 0.1);
      c.fill();
      c.fillStyle = on ? '#1b1406' : '#fff';
      c.font = dFont(u * 0.21, 800);
      c.textAlign = 'center';
      c.fillText(STY_TABS[bt.tab], bt.x + bt.w / 2, bt.y + bt.h * 0.68);
    } else if (bt.chip) {
      const k = bt.chip,
        i = bt.ci,
        col = styChipCol(d, k, i),
        cur = styCur(d.id, k) == i,
        pk = STY.pick && STY.pick.k == k && STY.pick.i == i,
        has = styOwned(d.id, k, i),
        cx = bt.x + bt.w / 2,
        cy = bt.y + bt.h / 2,
        r = bt.w / 2;
      c.fillStyle = 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')';
      c.beginPath();
      c.arc(cx, cy, r * 0.86, 0, TAU);
      c.fill();
      if (k == 'p' && i && CAR_PAINTS[i].p2) {
        /* a pearl shows its second colour as a crescent */ const q = CAR_PAINTS[i].p2;
        c.fillStyle = 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',.8)';
        c.beginPath();
        c.arc(cx, cy, r * 0.86, -0.4, 1.6);
        c.arc(cx + r * 0.25, cy - r * 0.1, r * 0.62, 1.6, -0.4, true);
        c.fill();
      }
      if (k == 'w') {
        /* a little wheel: the spokes of the design */ const it = styCat('w').items[i],
          n = it ? (it[0] == 'disc' ? 0 : it[0] == 'mesh' ? 12 : it[1]) : 5;
        c.fillStyle = '#16171a';
        c.beginPath();
        c.arc(cx, cy, r * 0.66, 0, TAU);
        c.fill();
        c.strokeStyle = '#d4d7dc';
        c.lineWidth = Math.max(1, r * (it && it[0] == 'turbine' ? 0.12 : 0.16));
        if (it && it[0] == 'disc') {
          c.fillStyle = '#c4c7cc';
          c.beginPath();
          c.arc(cx, cy, r * 0.6, 0, TAU);
          c.fill();
        }
        for (let s = 0; s < n; s++) {
          const a = (s / n) * TAU,
            tw = it && it[0] == 'turbine' ? 0.5 : 0;
          c.beginPath();
          c.moveTo(cx + Math.cos(a) * r * 0.14, cy + Math.sin(a) * r * 0.14);
          c.lineTo(cx + Math.cos(a + tw) * r * 0.62, cy + Math.sin(a + tw) * r * 0.62);
          c.stroke();
        }
      }
      if (k == 't' && !i) {
        /* no stripe: a plain black tyre with a line through */ c.strokeStyle = 'rgba(255,255,255,.5)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(cx - r * 0.5, cy + r * 0.5);
        c.lineTo(cx + r * 0.5, cy - r * 0.5);
        c.stroke();
      }
      if (k == 't' && i) {
        c.fillStyle = '#141416';
        c.beginPath();
        c.arc(cx, cy, r * 0.58, 0, TAU);
        c.fill();
      }
      c.lineWidth = cur || pk ? 2.5 : 1;
      c.strokeStyle = pk ? DASH.amber : cur ? '#fff' : 'rgba(255,255,255,.3)';
      c.beginPath();
      c.arc(cx, cy, r, 0, TAU);
      c.stroke();
      if (!has) {
        /* not bought yet: a small price tag dot */ c.fillStyle = '#ffb83a';
        c.beginPath();
        c.arc(bt.x + bt.w - r * 0.18, bt.y + r * 0.18, r * 0.2, 0, TAU);
        c.fill();
      }
    }
  }
  /* the row names */
  c.textAlign = 'left';
  for (const R of L.rows) {
    c.fillStyle = 'rgba(255,255,255,.6)';
    c.font = dFont(u * 0.18, 700);
    const sel = styCur(d.id, R.c.k);
    c.fillText(R.c.name + '  ·  ' + styName(R.c.k, sel), L.x0, R.y + u * 0.2);
  }
  /* what the picked chip is and what it costs */
  const P = STY.pick,
    bb = L.b.find(q => q.id == 'buy');
  let lbl = 'TAP A CHIP TO TRY IT ON',
    can = false,
    ink = '#8f8c84';
  if (P) {
    const has = styOwned(d.id, P.k, P.i),
      on = styCur(d.id, P.k) == P.i,
      p = styPrice(P.k, P.i);
    if (!own) lbl = 'BUY THIS CAR FIRST';
    else if (on) {
      lbl = styName(P.k, P.i) + '  ·  ON YOUR CAR';
      ink = '#5dff7a';
    } else if (has) {
      lbl = 'USE ' + styName(P.k, P.i);
      can = true;
    } else {
      lbl = 'BUY ' + styName(P.k, P.i) + '  ·  ' + evMoney(p);
      can = ECON.money >= p;
      if (!can) lbl += '  (YOU HAVE ' + evMoney(ECON.money) + ')';
    }
  }
  {
    const dd = dKey(c, bb.x, bb.y, bb.w, bb.h, u * 0.1, press('buy'), can ? '#ffb83a' : '#34363a', can ? '#d98a10' : '#202226');
    c.textAlign = 'center';
    c.fillStyle = can ? '#1b1406' : ink;
    let fs = u * 0.2;
    c.font = dFont(fs, 700);
    const tw = c.measureText(lbl).width;
    if (tw > bb.w * 0.94) c.font = dFont((fs * bb.w * 0.94) / tw, 700);
    c.fillText(lbl, bb.x + bb.w / 2, bb.y + bb.h * 0.64 + dd);
  }
  for (const id of ['cars', 'upg', 'close']) {
    const bt = L.b.find(q => q.id == id),
      dd = dKey(c, bt.x, bt.y, bt.w, bt.h, u * 0.12, press(id));
    c.textAlign = 'center';
    c.fillStyle = DASH.ink;
    c.font = dFont(u * 0.22, 700);
    c.fillText(id == 'cars' ? 'CARS' : id == 'upg' ? 'UPGRADES' : 'BACK', bt.x + bt.w / 2, bt.y + bt.h * 0.66 + dd);
  }
  c.restore();
}
