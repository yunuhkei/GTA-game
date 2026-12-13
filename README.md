# GTA-style game

An open city sandbox built on the Racer driving and physics. Get out of the car, walk, carjack traffic, punch pedestrians for cash and run from the cops.

- Play: `index.html` forwards to `Racer_Prototype.html` (one self-contained page; big files load from `assets/`).
- Build: `npm install` once, then `python3 build.py`. Tests: `node tests/rgta.js` (and the other `tests/*.js`).
- On-foot code: `src/97_gta.js`. Keys: X enter/exit car, V punch, W/S walk, A/D turn, Shift run, Space jump. Touch buttons are on screen.
