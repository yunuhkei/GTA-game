/* ===== events: markers, cards, the HUD (split out of 68_events.js; the build joins the files in name order) ===== */
/* ---- markers on the map: stop in one and a card offers the event ---- */
function evMarkers() {
  if (GAME.state || MENU.open || (typeof storyGuided == 'function' && storyGuided())) return;
  let near = null;
  for (const ev of EV.list) {
    const d = Math.hypot(C.x - ev.s.x, C.z - ev.s.z);
    if (d < 10 && Math.abs(C.y - ev.s.y) < 5) {
      near = ev;
      break;
    }
  }
  if (EV.dismiss && (!near || near !== EV.dismiss)) EV.dismiss = null;
  if (near && C.speed < 6 && !EV.card && EV.dismiss !== near) EV.card = evOfferCard(near, false);
  if (EV.card && EV.card.offer && !near && !EV.card.garage) EV.card = null;
  /* a garage you own: the list of every event */
  if (!EV.card && SAFE.at && SAFE.owned[SAFE.at.id] && SAFE.visit === SAFE.at.id && C.speed < 2 && EV.dismiss !== SAFE.at)
    EV.card = evListCard();
  if (EV.card && EV.card.garage && !SAFE.at) EV.card = null;
}
/* DIFFICULTY: every event is EASY, MEDIUM or HARD. In races, death races and takedowns it picks the racers' cars (easy: the slow ones, up to 160 mph; medium: 160-200 mph; hard: 200 mph and up) and how hard they drive;
   in time trials it sets the car the medal times are made for (easy: a 124 mph car can take gold; hard: you need a 200 mph car); escapes go by their stars. Easy pays less, hard pays more. */
const EV_DIFF = ['', 'EASY', 'MEDIUM', 'HARD'],
  EV_DCOL = ['#fff', '#3ddc84', '#ffc23a', '#ff4a3a'],
  EV_DTOP = [
    [0, 999],
    [0, 260],
    [255, 325],
    [320, 999]
  ],
  EV_DCAP = [72, 55, 72, 90];
const evDiff = ev => ev.diff || (ev.stars ? (ev.stars <= 2 ? 1 : ev.stars == 3 ? 2 : 3) : 2);
function evDiffNote(ev) {
  const d = evDiff(ev);
  return (
    EV_DIFF[d] +
    '  ·  ' +
    (ev.type == 'trial'
      ? ['', 'medal times for a 124 mph car', 'medal times for a 160 mph car', 'medal times for a 200 mph car'][d]
      : ev.type == 'escape'
        ? ev.stars + ' stars of police'
        : ['', 'slower cars, up to 160 mph', 'cars from 160 to 200 mph', 'the fastest cars, 200 mph and up'][d])
  );
}
function evInfo(ev) {
  const rec = EV.rec[ev.id] || {};
  if (ev.type == 'trial')
    return [
      fmtLen(ev.len) + '  ·  gold ' + evFmt(ev.gold) + '  ·  prize ' + evMoney(ev.prize),
      rec.t ? 'best ' + evFmt(rec.t) + (rec.m ? '  ·  ' + EV_MEDAL[rec.m] : '') : 'not run yet'
    ];
  if (ev.type == 'race')
    return [
      (ev.laps ? ev.laps + ' laps, ' : '') + fmtLen(ev.len) + ' against ' + ev.n + ' racers  ·  1st wins ' + evMoney(ev.prize),
      rec.m ? 'best: ' + ['', '3rd', '2nd', '1st'][rec.m] : 'not raced yet'
    ];
  if (ev.type == 'death')
    return [
      fmtLen(ev.len) + ', ' + ev.n + ' racers who ram you  ·  500 a wreck  ·  gold ' + ev.goals[2] + ' pts  ·  prize ' + evMoney(ev.prize),
      rec.w ? 'best ' + rec.w + ' pts' + (rec.m ? '  ·  ' + EV_MEDAL[rec.m] : '') : 'not raced yet'
    ];
  if (ev.type == 'rage')
    return [
      (ev.laps ? 'laps of a circuit: wreck as many racers as you can before the clock runs out  ·  ' : 'wreck the ' + ev.n + ' racers before they get away  ·  ') +
        Math.round(ev.secs) +
        ' s, +5 s a takedown  ·  bronze ' +
        ev.goals[0] +
        ' / silver ' +
        ev.goals[1] +
        ' / gold ' +
        ev.goals[2] +
        '  ·  prize ' +
        evMoney(ev.prize),
      rec.w ? 'best ' + rec.w + ' takedowns' + (rec.m ? '  ·  ' + EV_MEDAL[rec.m] : '') : 'not done yet'
    ];
  return [
    ev.stars + ' stars  ·  lose them within ' + evFmt(ev.secs).replace(/\.00$/, '') + '  ·  prize ' + evMoney(ev.prize),
    rec.done ? 'escaped ' + rec.done + 'x, best ' + evFmt(rec.t) : 'not done yet'
  ];
}
function evOfferCard(ev, fromGarage) {
  const inf = evInfo(ev);
  return {
    offer: 1,
    title:
      ({trial: 'TIME TRIAL', rage: 'TAKEDOWN', race: 'RACE', death: 'DEATH RACE'}[ev.type] || 'ESCAPE THE COPS') +
      '  ·  ' +
      EV_DIFF[evDiff(ev)],
    titleCol: EV_DCOL[evDiff(ev)],
    sub: ev.name,
    lines: [
      [evDiffNote(ev), EV_DCOL[evDiff(ev)]],
      [inf[0], '#fff'],
      [inf[1], '#9cc8ff']
    ],
    btns: [
      {label: 'START', col: '#ff7a1a', act: () => (typeof copEventBlock == 'function' && copEventBlock()) || (typeof netEvStart == 'function' ? netEvStart(ev) : evStart(ev))}, /* online: asks your friend first; (batch 138) not while the police are after you */
      {
        label: fromGarage ? 'BACK' : 'NOT NOW',
        col: '#8a94a6',
        act: () => {
          if (fromGarage) EV.card = evEventsCard();
          else {
            EV.card = null;
            EV.dismiss = ev;
          }
        }
      }
    ]
  };
}
/* the garage card: go inside, the events, or drive on */
function evListCard() {
  const nm = SAFE.at ? SAFE.at.name.toUpperCase() : 'GARAGE';
  return {
    garage: 1,
    title: nm,
    sub: 'Repaired and saved',
    lines: [['Cars are changed inside the garage.', 'rgba(233,230,220,.75)']],
    btns: [
      {label: 'ENTER GARAGE', col: '#ffad1f', act: () => garageEnter()},
      {
        label: 'EVENTS',
        col: '#8a94a6',
        act: () => {
          EV.card = evEventsCard();
        }
      },
      {
        label: 'DRIVE ON',
        col: '#8a94a6',
        act: () => {
          EV.card = null;
          EV.dismiss = SAFE.at;
        }
      }
    ]
  };
}
function evEventsCard() {
  const b = EV.list.map(ev => {
    const rec = EV.rec[ev.id] || {};
    return {
      label:
        EV_DIFF[evDiff(ev)] +
        '  ·  ' +
        ev.name.replace('Takedown: ', 'Takedown: ').replace('Death Race: ', 'Death: ') +
        (ev.type != 'escape' ? (rec.m ? '  ' + '★'.repeat(rec.m) : '') : '  ' + ev.stars + '★'),
      col: {trial: '#d9a020', rage: '#a050e0', race: '#2a9be0', death: '#e04a2a'}[ev.type] || '#d04848',
      act: () => {
        EV.card = Object.assign(evOfferCard(ev, true), {garage: 1});
      },
      small: 1
    };
  });
  b.push({
    label: 'BACK',
    col: '#8a94a6',
    act: () => {
      EV.card = evListCard();
    },
    small: 1
  });
  return {garage: 1, cols: 3, title: 'EVENTS', sub: 'your money: ' + evMoney(ECON.money), lines: [], btns: b, grid: 1};
}
/* ---- the card and the event HUD ---- */
function evHud(c, W_, H_, u) {
  const fs = (k, w) => (w || 700) + ' ' + Math.round(u * k) + 'px ' + UIF;
  c.save();
  /* the events near you are pinned on the screen: a coloured tag with the kind of event and how far it is */
  if (!EV.run && !EV.card && !GAME.state && !MENU.open && !UI.paused && !CC.on) {
    const V = R.VP,
      NM = {trial: 'TIME TRIAL', rage: 'TAKEDOWN', race: 'RACE', death: 'DEATH RACE', escape: 'ESCAPE'},
      CL = {trial: '#ffb000', rage: '#b060ff', race: '#3ddc84', death: '#ff4a3a', escape: '#4a9dff'};
    let shown = 0;
    const near = EV.list
      .map(ev => [Math.hypot(ev.s.x - C.x, ev.s.z - C.z), ev])
      .filter(q => q[0] < 11)
      .sort((a, b) => a[0] - b[0]);
    for (const [d, ev] of near) {
      if (shown >= 3) break;
      const wy = ev.s.y + 3.2,
        w = V[3] * ev.s.x + V[7] * wy + V[11] * ev.s.z + V[15];
      if (w < 1) continue;
      const nx = (V[0] * ev.s.x + V[4] * wy + V[8] * ev.s.z + V[12]) / w,
        ny = (V[1] * ev.s.x + V[5] * wy + V[9] * ev.s.z + V[13]) / w;
      if (Math.abs(nx) > 0.9) continue;
      shown++;
      const px = (nx * 0.5 + 0.5) * W_,
        py = (1 - (ny * 0.5 + 0.5)) * H_,
        col = CL[ev.type] || '#fff',
        t = (NM[ev.type] || 'EVENT') + '  ·  ' + EV_DIFF[evDiff(ev)];
      c.save();
      c.translate(px, py);
      c.font = fs(0.2, 800);
      const tw = c.measureText(t).width + u * 0.3;
      c.shadowColor = 'rgba(0,0,0,.6)';
      c.shadowBlur = 5;
      c.fillStyle = col;
      rr(c, -tw / 2, -u * 0.2, tw, u * 0.34, u * 0.08);
      c.fill();
      c.beginPath();
      c.moveTo(-u * 0.1, u * 0.13);
      c.lineTo(u * 0.1, u * 0.13);
      c.lineTo(0, u * 0.3);
      c.closePath();
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#10141a';
      c.textAlign = 'center';
      c.fillText(t, 0, u * 0.05);
      c.fillStyle = '#fff';
      c.font = fs(0.17, 700);
      c.shadowColor = 'rgba(0,0,0,.8)';
      c.shadowBlur = 4;
      c.fillText(fmtLen(d), 0, -u * 0.27);
      c.restore();
    }
  }
  /* money, under the minimap */
  if (!MENU.open) {
    const t = evMoney(ECON.money);
    c.font = dLcd(u * 0.26);
    const tw = c.measureText(t).width + u * 0.4,
      bx = UI.mm.cx - tw / 2,
      by = UI.mm.cy + UI.mm.r + u * 0.42;
    dLcdBox(c, bx, by, tw, u * 0.42, u * 0.06);
    dLcdText(c, t, UI.mm.cx, by + u * 0.31, u * 0.26, 'center');
  } /* (money on a small amber display under the map) */
  EV.btns.length = 0;
  const r = EV.run;
  if (r) {
    const ev = r.ev;
    c.textAlign = 'center';
    c.shadowColor = 'rgba(0,0,0,.75)';
    c.shadowBlur = 6;
    if (r.t < 0) {
      fxText(c, String(Math.ceil(-r.t)), W_ / 2, H_ * 0.42, u * 1.6, '#ffffff', 'center', 'rgba(255,255,255,.4)');
    } else if (r.t < 0.8) {
      fxText(c, 'GO!', W_ / 2, H_ * 0.42, u * 1.4, '#7dffb0', 'center', 'rgba(80,255,160,.6)');
    }
    /* (batch 119) the timer, the position, the lap and the checkpoint sit small in the top right corner, just left of the pause button (owner: they were big in the
       middle of the screen); the countdown and the MISSED / WRONG WAY warnings stay in the middle */
    const pb = UI.btn.find(b => b.id == 'pause'),
      hk = 0.6;
    c.save();
    c.translate(pb ? pb.x - u * 0.22 : W_ - u * 1.4, (pb ? pb.y : u * 0.3) + u * 0.42 - hk * u * 1.35);
    c.scale(hk, hk);
    c.textAlign = 'right';
    c.font = fs(0.55, 800);
    c.fillStyle = '#fff';
    if (ev.type == 'race' || ev.type == 'death') {
      c.fillText(evFmt(Math.max(0, r.t)), 0, u * 1.35);
      const pos = 1 + r.racers.filter(q => q.race && (q.race.done >= 0 || q.race.s > r.ps)).length,
        n = r.racers.filter(q => q.race).length + 1;
      c.font = fs(0.42, 900);
      c.fillStyle = pos == 1 ? '#ffd23a' : '#fff';
      c.fillText(
        'POS ' +
          pos +
          ' / ' +
          n +
          (ev.laps ? '   LAP ' + Math.min(ev.laps, 1 + Math.floor(Math.max(0, r.ps || 0) / ev.lapLen)) + ' / ' + ev.laps : ''),
        0,
        u * 1.82
      );
      evGateHud(c, r, ev, 0, u * 2.22, u);
      c.font = fs(0.27, 700);
      c.fillStyle = 'rgba(255,255,255,.8)';
      c.fillText(EV_DIFF[evDiff(ev)] + '  ·  ' + ev.name + (ev.type == 'death' ? '  ·  wrecked ' + r.wrecks : ''), 0, u * 2.52);
    } else if (ev.type == 'trial') {
      c.fillText(evFmt(Math.max(0, r.t)), 0, u * 1.35);
      evGateHud(c, r, ev, 0, u * 1.75, u);
      c.font = fs(0.27, 700);
      c.fillStyle = 'rgba(255,255,255,.8)';
      c.fillText(
        EV_DIFF[evDiff(ev)] +
          '  ·  ' +
          ev.name +
          (ev.laps ? '  ·  LAP ' + Math.min(ev.laps, 1 + Math.floor(Math.max(0, r.ps || 0) / ev.lapLen)) + ' / ' + ev.laps : '') +
          (r.best ? '  ·  best ' + evFmt(r.best) : ''),
        0,
        u * 2.05
      );
      const m = evMedal(ev, Math.max(0, r.t));
      c.font = fs(0.24, 800);
      c.fillStyle = EV_MCOL[m];
      c.fillText(m ? EV_MEDAL[m] + ' PACE' : 'NO MEDAL PACE', 0, u * 2.36);
    } else if (ev.type == 'rage') {
      const left = ev.secs + r.bonus - Math.max(0, r.t);
      c.fillStyle = left < 10 ? '#ff6a4a' : '#fff';
      c.fillText(evFmt(left), 0, u * 1.35);
      c.font = fs(0.36, 900);
      c.fillStyle = '#ffb04a';
      c.fillText('TAKEDOWNS ' + r.wrecks + ' / ' + ev.n, 0, u * 1.8);
      if (ev.laps) {
        /* endless laps: only the lap you are on */
        c.font = fs(0.24, 800);
        c.fillStyle = 'rgba(255,255,255,.9)';
        c.fillText('LAP ' + (1 + Math.floor(Math.max(0, r.ps || 0) / ev.lapLen)), 0, u * 2.4);
      }
      {
        const away = r.racers.filter(q => q.race && q.race.done >= 0).length;
        if (away) {
          c.font = fs(0.22, 700);
          c.fillStyle = 'rgba(255,255,255,.75)';
          c.fillText(away + ' GOT AWAY', 0, u * 2.12);
        }
      }
      if (r.pop > 0) {
        r.pop -= 1 / 60;
        c.font = fs(0.45, 900);
        c.fillStyle = '#7dffb0';
        c.globalAlpha = Math.min(1, r.pop);
        c.fillText('+5 s', 0, u * 0.7);
        c.globalAlpha = 1;
      }
    } else {
      const left = ev.secs - Math.max(0, r.t);
      c.fillStyle = left < 20 ? '#ff6a4a' : '#fff';
      c.fillText(evFmt(left), 0, u * 1.35);
      c.font = fs(0.24, 700);
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.fillText(EV_DIFF[evDiff(ev)] + '  ·  ' + ev.name + '  ·  lose the police before the clock runs out', 0, u * 1.7);
    }
    c.restore();
    evWarnHud(c, r, ev, W_, u);
    c.shadowBlur = 0;
  } /* QUIT EVENT lives in the pause console now */
  const k = EV.card;
  if (k && !GAME.state) {
    const nc = k.cols || 2,
      cw = Math.min(W_ * (nc > 2 ? 0.86 : 0.62), u * (nc > 2 ? 13 : 9.5)),
      nb = k.btns.length,
      rows = k.grid ? Math.ceil(nb / nc) : 1,
      rh = nc > 2 ? 0.5 : 0.62,
      ch = u * (1.35 + k.lines.length * 0.42 + (k.grid ? rows * rh : 0.8)),
      cx = W_ / 2 - cw / 2,
      cy = Math.max(u * 0.6, H_ * 0.5 - ch / 2);
    holoPanel(c, cx, cy, cw, ch, u * 0.24, 0.62);
    c.textAlign = 'left';
    c.font = dLcd(u * 0.24);
    {
      const tw = c.measureText(k.title).width + u * 0.4;
      dLcdBox(c, cx + u * 0.25, cy + u * 0.17, tw, u * 0.4, u * 0.06);
      dLcdText(c, k.title, cx + u * 0.45, cy + u * 0.45, u * 0.24);
    }
    c.fillStyle = '#fff';
    c.font = fs(0.42, 900);
    c.fillText(k.sub, cx + u * 0.35, cy + u * 0.95);
    let y = cy + u * 1.38;
    for (const [t, col] of k.lines) {
      c.fillStyle = col;
      c.font = fs(0.24, 700);
      c.fillText(t, cx + u * 0.35, y);
      y += u * 0.42;
    }
    y += u * 0.05;
    if (k.grid) {
      const bw = (cw - u * 0.7 - u * 0.2 * (nc - 1)) / nc,
        bh = u * (nc > 2 ? 0.4 : 0.5);
      k.btns.forEach((b, i) => {
        const bx = cx + u * 0.35 + (i % nc) * (bw + u * 0.2),
          by = y + Math.floor(i / nc) * u * rh;
        dKey(c, bx, by, bw, bh, u * 0.1);
        c.fillStyle = b.col;
        c.fillRect(bx + u * 0.12, by + bh * 0.25, u * 0.07, bh * 0.5);
        c.fillStyle = DASH.ink;
        c.font = fs(0.2, 700);
        c.textAlign = 'center';
        c.fillText(b.label, bx + bw / 2 + u * 0.05, by + bh * 0.66);
        c.textAlign = 'left';
        EV.btns.push({x: bx, y: by, w: bw, h: bh, act: b.act});
      });
    } else {
      const bw = (cw - u * 0.9 - u * 0.2 * (nb - 1)) / nb,
        bh = u * 0.55;
      k.btns.forEach((b, i) => {
        const bx = cx + u * 0.35 + i * (bw + u * 0.2),
          hot = i == 0;
        dKey(c, bx, y, bw, bh, u * 0.12, false, hot ? '#ffb83a' : undefined, hot ? '#d98a10' : undefined);
        c.fillStyle = hot ? '#1b1406' : DASH.ink;
        c.font = fs(0.24, 800);
        c.textAlign = 'center';
        c.fillText(b.label, bx + bw / 2, y + bh * 0.66);
        c.textAlign = 'left';
        EV.btns.push({x: bx, y, w: bw, h: bh, act: b.act});
      });
    }
  }
  c.restore();
}
function evTap(x, y) {
  for (const b of EV.btns)
    if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) {
      if (typeof sfxClick == 'function') sfxClick();
      b.act();
      return true;
    }
  return false;
}
/* (batch 118) THE RACE SAYS WHERE TO GO, in words: the checkpoint you need and how far along the road it is (FINISH for the last); a big orange MISSED CHECKPOINT /
   TURN BACK with the distance back when you went past it; a red WRONG WAY when you drive against the route. (It was 'checkpoint 2 / 33' in small type and a little
   blue arrow pointing at the gate as the crow flies.) */
function evGateHud(c, r, ev, x, y, u) {
  const g = ev.cps && ev.cps[r.cp];
  if (!g) return;
  const fs = (k, w) => (w || 700) + ' ' + Math.round(u * k) + 'px ' + UIF,
    last = r.cp == ev.cps.length - 1,
    dS = g.S != null ? g.S - (r.ps || 0) : Math.hypot(g.x - C.x, g.z - C.z);
  c.font = fs(0.32, 900);
  c.fillStyle = r.miss ? '#ffa040' : last ? '#ffd23a' : '#7dffb0';
  c.fillText((last ? 'FINISH' : 'CHECKPOINT ' + (r.cp + 1) + ' / ' + ev.cps.length) + '  ·  ' + fmtLen(Math.max(0, Math.abs(dS))) + (r.miss ? ' BACK' : ''), x, y);
}
/* the warnings in the middle of the screen: MISSED CHECKPOINT (how far back) and WRONG WAY */
function evWarnHud(c, r, ev, W_, u) {
  const g = ev.cps && ev.cps[r.cp];
  if (!g || !ev.R || !(ev.type == 'race' || ev.type == 'death' || ev.type == 'trial')) return;
  const dS = g.S != null ? g.S - (r.ps || 0) : Math.hypot(g.x - C.x, g.z - C.z);
  const fl = 0.6 + 0.4 * Math.abs(Math.sin(EV.t * 5));
  if (r.miss) {
    c.globalAlpha = fl;
    fxText(c, 'MISSED CHECKPOINT', W_ / 2, u * 2.1, u * 0.75, '#ffa040', 'center', 'rgba(255,140,40,.6)');
    c.globalAlpha = 1;
    fxText(c, 'TURN BACK  ·  follow the orange road  ·  ' + fmtLen(Math.abs(dS)), W_ / 2, u * 2.65, u * 0.3, '#ffffff', 'center', 'rgba(0,0,0,.6)');
  } else if (r.wwT > 1) {
    c.globalAlpha = fl;
    fxText(c, 'WRONG WAY', W_ / 2, u * 2.1, u * 0.8, '#ff4a3a', 'center', 'rgba(255,60,40,.6)');
    c.globalAlpha = 1;
    fxText(c, 'turn around  ·  follow the green road', W_ / 2, u * 2.65, u * 0.3, '#ffffff', 'center', 'rgba(0,0,0,.6)');
  }
}
/* ---- in the world: the start markers (a glowing ring and a tall beam), the checkpoint gates ---- */
function evFx(quad, flat, sprite, stage) {
  const r = EV.run;
  if (typeof storyGuided == 'function' && storyGuided() && !r) return;
  if (stage == 5) {
    if (!r)
      for (const ev of EV.list) {
        const d = Math.hypot(ev.s.x - C.x, ev.s.z - C.z);
        if (d > 700) continue;
        const c3 = EV_FXC[ev.type] || EV_FXC.escape;
        flat(ev.s.x, ev.s.y + 0.05, ev.s.z, 13, 13, c3[0], c3[1], c3[2], 0.22);
      }
    else if (r.ev.cps && r.t >= 0) {
      const p = r.ev.cps[r.cp];
      if (p) flat(p.x, p.y + 0.06, p.z, 9, 9, 0.3, 1, 0.6, 0.7);
    }
  } else if (stage == 4) {
    const pulse = 0.75 + 0.25 * Math.sin(EV.t * 4);
    if (!r)
      for (const ev of EV.list) {
        const d = Math.hypot(ev.s.x - C.x, ev.s.z - C.z);
        if (d > 900) continue;
        const c3 = EV_FXC[ev.type] || EV_FXC.escape;
        {
          /* a thin bright beam into the sky (220 m), a wider faint one round it, and a bright foot */
          for (let k = 0; k < 44; k++) {
            const y = ev.s.y + 5 + k * 5,
              f = 1 - k / 44;
            sprite(
              ev.s.x,
              y,
              ev.s.z,
              1.3 + d * 0.004,
              Math.min(1, c3[0] + 0.3),
              Math.min(1, c3[1] + 0.3),
              Math.min(1, c3[2] + 0.3),
              (0.22 + 0.3 * f) * pulse
            );
            if (k % 4 == 0) sprite(ev.s.x, y, ev.s.z, 4 + d * 0.01, c3[0], c3[1], c3[2], 0.1 * f);
          }
          sprite(ev.s.x, ev.s.y + 1.2, ev.s.z, 3.2, c3[0], c3[1], c3[2], 0.4);
        }
      }
    else if (r.ev.cps) {
      /* (batch 118) only the gate you need (the one after it, faint, was one more light on the road to read), bigger dots; orange while it is a missed one */
      for (let q = r.cp; q < Math.min(r.cp + 1, r.ev.cps.length); q++) {
        const p = r.ev.cps[q],
          last = q == r.ev.cps.length - 1,
          w = Math.max(9, (ROADS[navSnap(p.x, p.z, 40)?.ri] || {hw: 9}).hw + 2.5),
          d = Math.hypot(p.x - C.x, p.z - C.z),
          al = Math.max(0.75, pulse);
        for (const sd of [-1, 1])
          for (let k = 0; k < 7; k++)
            sprite(
              p.x + p.nx * w * sd,
              p.y + 1 + k * 1.4,
              p.z + p.nz * w * sd,
              1.5 + d * 0.008,
              last ? 1 : r.miss ? 1 : 0.3,
              last ? 0.85 : r.miss ? 0.5 : 1,
              last ? 0.3 : r.miss ? 0.12 : 0.6,
              al
            );
        /* the gate is an arch: a bar of light across the road on top of the two pillars */
        for (let k = -6; k <= 6; k++)
          sprite(
            p.x + (p.nx * w * k) / 6,
            p.y + 9.6,
            p.z + (p.nz * w * k) / 6,
            1.4 + d * 0.008,
            last ? 1 : r.miss ? 1 : 0.3,
            last ? 0.85 : r.miss ? 0.5 : 1,
            last ? 0.3 : r.miss ? 0.12 : 0.6,
            al
          );
      }
    }
  }
}
/* the ghost of your best run (the same car only), drawn see-through */
const _gm = new Float32Array(16);
function evGhostDraw() {
  const r = EV.run;
  if (!r || r.ev.type != 'trial' || r.t < 0 || !CARM.body) return;
  const g = (EV.rec[r.ev.id] || {}).ghost;
  if (!g || g.car !== CARM.def.id || !g.s.length) return;
  const f = r.t * 10,
    i = Math.min(Math.floor(f), g.s.length / 4 - 2);
  if (i < 0) return;
  const a = f - i,
    o = i * 4,
    x = lerp(g.s[o], g.s[o + 4], a),
    y = lerp(g.s[o + 1], g.s[o + 5], a),
    z = lerp(g.s[o + 2], g.s[o + 6], a),
    yaw = g.s[o + 3] + angd(g.s[o + 7], g.s[o + 3]) * a;
  if (Math.hypot(x - C.x, z - C.z) < 2.5) return;
  const gl = G.gl,
    P = G.P.car,
    S = 1 / 8192;
  gl.useProgram(P.p);
  setEnvU(P);
  gl.uniformMatrix4fv(P.u.uVP, false, R.VP);
  gl.uniform4fv(P.u.uMat, CARM.mat);
  gl.uniform1f(P.u.uGl, 0);
  carPaintU(P, CARM.paint, CARM.paint2, CARM.fin, CARM.seam);
  attrs(3);
  gl.uniform3f(P.u.uBr, 0, y, 0);
  gl.uniform1f(P.u.uAlpha, 0.3);
  gl.uniform3f(P.u.uWh, 0, 1, 0);
  gl.uniform4f(P.u.uArch, 0, 0, 0, 0);
  gl.uniform4f(P.u.uDm, 0, 0, 0, 0);
  gl.uniform4f(P.u.uCr, 0, 0, 0, 0);
  gl.uniform1f(P.u.uZc, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  M4.trs(_gm, x, y, z, -yaw, 0, 0, S, S, S);
  drawCarMesh(CARM.body, _gm, CARM.body.gf);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
}
function evBeep(f, d) {
  if (!AU.ready) return;
  const x = AU.ctx,
    t = x.currentTime,
    o = x.createOscillator(),
    g = x.createGain();
  o.frequency.value = f;
  o.type = 'square';
  g.gain.setValueAtTime(0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g);
  g.connect(AU.master);
  o.start(t);
  o.stop(t + d + 0.02);
}
/* the map: a chequered flag (trials) or a siren (escapes) at each start */
/* (batch 127) THE WHOLE ROUTE ON THE MAP during a race (or a trial, a takedown): the part still to drive bright in the event's colour, the part behind you dim,
   the checkpoints numbered (the next one pulsing), a green start and a chequered finish; a lap race shows one lap. Line widths stay the same on screen at every zoom (sc). */
function evMapRoute(c, wpx, wpz, sc) {
  const r = EV.run;
  if (!r || !r.ev || !r.ev.R || r.ev.type == 'escape') return;
  const ev = r.ev,
    R = ev.R,
    p = R.pts,
    lapEnd = R.laps && R.lapLen ? R.lapLen : R.len,
    col = {trial: '#ffb000', rage: '#b070ff', race: '#3fb0ff', death: '#ff5a3a'}[ev.type] || '#ffb000',
    ps = R.laps && R.lapLen ? (r.ps || 0) % R.lapLen : r.ps || 0;
  const path = (s0, s1) => {
    c.beginPath();
    let on = false;
    for (let i = 0; i < R.n; i++) {
      const s = R.S[i];
      if (s > lapEnd + 1) break;
      if (s < s0 - 4 || s > s1 + 4) continue;
      const x = wpx(p[i * 3]),
        z = wpz(p[i * 3 + 2]);
      if (!on) {
        c.moveTo(x, z);
        on = true;
      } else c.lineTo(x, z);
    }
  };
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  path(0, lapEnd);
  c.strokeStyle = 'rgba(0,0,0,.75)';
  c.lineWidth = 7 * sc;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.35)';
  c.lineWidth = 3.4 * sc;
  c.stroke();
  path(R.laps ? 0 : ps, lapEnd);
  c.strokeStyle = col;
  c.lineWidth = 3.4 * sc;
  c.stroke();
  /* checkpoints (of the first lap) */
  c.textAlign = 'center';
  c.font = '800 ' + Math.round(9 * sc) + 'px ' + UIF;
  for (let k = 0; k < ev.cps.length; k++) {
    const q = ev.cps[k];
    if (R.laps && q.S > lapEnd + 1) break;
    const done = !R.laps && k < r.cp,
      next = R.laps ? q.S >= ps && (k == 0 || ev.cps[k - 1].S < ps) : k == r.cp,
      x = wpx(q.x),
      z = wpz(q.z),
      rr = (next ? 7 + 1.5 * Math.sin(C.t * 6) : 5.5) * sc;
    c.beginPath();
    c.arc(x, z, rr, 0, TAU);
    c.fillStyle = done ? 'rgba(120,130,140,.85)' : next ? '#ffffff' : col;
    c.fill();
    c.lineWidth = 1.5 * sc;
    c.strokeStyle = '#071018';
    c.stroke();
    if (!done) {
      c.fillStyle = next ? '#071018' : '#ffffff';
      c.fillText(String(k + 1), x, z + 3.2 * sc);
    }
  }
  /* start and finish */
  const flag = (x, z, fin) => {
    const s = 6 * sc;
    c.save();
    c.translate(x, z);
    c.strokeStyle = '#071018';
    c.lineWidth = 1.5 * sc;
    if (fin) {
      for (let a = 0; a < 3; a++)
        for (let b = 0; b < 3; b++) {
          c.fillStyle = (a + b) & 1 ? '#111' : '#fff';
          c.fillRect(-s + (a * 2 * s) / 3, -s + (b * 2 * s) / 3, (2 * s) / 3, (2 * s) / 3);
        }
      c.strokeRect(-s, -s, 2 * s, 2 * s);
    } else {
      c.beginPath();
      c.arc(0, 0, s * 0.9, 0, TAU);
      c.fillStyle = '#3cf08c';
      c.fill();
      c.stroke();
    }
    c.restore();
  };
  flag(wpx(p[0]), wpz(p[2]), false);
  if (!R.laps) flag(wpx(p[R.n * 3 - 3]), wpz(p[R.n * 3 - 1]), true);
  c.restore();
}
/* the box round a route, for fitting the map to it */
function evRouteBox(R) {
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  const lapEnd = R.laps && R.lapLen ? R.lapLen : R.len;
  for (let i = 0; i < R.n && R.S[i] <= lapEnd + 1; i++) {
    x0 = Math.min(x0, R.pts[i * 3]);
    x1 = Math.max(x1, R.pts[i * 3]);
    z0 = Math.min(z0, R.pts[i * 3 + 2]);
    z1 = Math.max(z1, R.pts[i * 3 + 2]);
  }
  return [x0, x1, z0, z1];
}
function evMapIcons(ctx, px, pz, r) {
  if (typeof storyMapIcons == 'function') storyMapIcons(ctx, px, pz, r);
  if (typeof storyGuided == 'function' && storyGuided()) return;
  for (const ev of EV.list) {
    const x = px(ev.s.x),
      z = pz(ev.s.z);
    ctx.fillStyle = {trial: '#ffb000', rage: '#a050e0', race: '#2a9be0', death: '#e04a2a'}[ev.type] || '#e03030';
    ctx.beginPath();
    ctx.arc(x, z, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(x - r * 0.45, z - r * 0.45, r * 0.45, r * 0.45);
    ctx.fillRect(x, z, r * 0.45, r * 0.45);
  }
  const run = EV.run;
  if (run && run.ev.cps) {
    const p = run.ev.cps[run.cp];
    if (p) {
      ctx.strokeStyle = '#4dffa0';
      ctx.lineWidth = Math.max(2, r * 0.4);
      ctx.beginPath();
      ctx.arc(px(p.x), pz(p.z), r * 1.3, 0, TAU);
      ctx.stroke();
    }
  }
}
