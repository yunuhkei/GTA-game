'use strict';
/* (batch 130) UPDATES ON THE WEB LINK: on GitHub Pages a phone (above all a home-screen app) keeps an old copy of the page. build.py stamps each build with a version
   (RACER_VER) and writes version.txt beside the page; on github.io the page asks for version.txt (never cached) and, if a newer build is out, reloads itself at
   ?v=<version>, a new address the phone has never cached. Only in the first 20 s (never in the middle of a drive), and never twice for the same version. */
const RACER_VER = '__RACER_VER__';
(function () {
  try {
    if (!/github\.io$/.test(location.hostname) || typeof fetch != 'function') return;
    fetch('version.txt?t=' + Date.now(), {cache: 'no-store'})
      .then(r => (r.ok ? r.text() : ''))
      .then(v => {
        v = (v || '').trim();
        if (!/^[0-9a-f]{6,40}$/.test(v) || v == RACER_VER || performance.now() > 20000) return;
        if (new RegExp('[?&]v=' + v + '(&|$)').test(location.search)) return;
        location.replace(location.pathname + '?v=' + v);
      })
      .catch(() => {});
  } catch (e) {}
})();
