'use strict';
/* ===== (batch 109) THE OWNER'S SAVE, carried over to this page (also the GitHub Pages copy, batch 128) =====
   The owner's progress lived in the cloud save of the old artifact page, which this page cannot read (each page has its own database). Their exported save
   (assets/save/save0.json: every racer.* key; batch 128 refreshed it from the cloud save of 2026-12-11 20:48 UTC: story chapter 4 step 3, four cars, $36,669, garages, upgrades, event records, tokens) is embedded by build.py
   and written into browser storage ONCE, the first time the game opens in a browser, before anything reads the save. 'racer.save0' marks it done, so later progress is never
   overwritten. The tests (window.__testK1 / __noAudio) and ?nosave0=1 skip it. */
const SAVE0 = {
  /*SAVE0*/
};
(function () {
  try {
    if (window.__testK1 || window.__noAudio || /(^|&)nosave0=1(&|$)/.test(location.search.slice(1))) return;
    const ls = window.localStorage;
    if (!ls || ls.getItem('racer.save0') == 'v1' || !Object.keys(SAVE0).length) return;
    for (const k in SAVE0) if (k.indexOf('racer.') == 0 && typeof SAVE0[k] == 'string') ls.setItem(k, SAVE0[k]);
    ls.setItem('racer.save0', 'v1');
  } catch (e) {}
})();
