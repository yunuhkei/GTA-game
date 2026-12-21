# GTA-style game

An open city sandbox built on the Racer driving and physics. Walk the city, carjack traffic, fight, and run from the cops.

- Play: `index.html` forwards to `Racer_Prototype.html` (one self-contained page; big files load from `assets/`).
- Build: `npm install` once, then `python3 build.py`. Tests: `node tests/rgta.js` plus the other `tests/*.js`.
- People: `src/97_char.js` (jointed human model, animation, one-draw-call batching). On foot: `src/98_foot.js` (movement, camera, controls, pedestrians, carjack, help screen).
- Controls: touch has a walk stick on the left, swipe to look on the right, and buttons for jump, sprint, crouch, punch and enter/exit. Keyboard: W A S D, Shift sprint, Space jump, C crouch, X enter or exit car, V punch, mouse to look. Keys can be changed in Pause, then HELP.

## People model
The person mesh is built in Blender (free, run headless): `tools/blender/human.py` writes `src/96_humdata.js`.
Rebuild it with `pip install bpy` then `python -I tools/blender/human.py src/96_humdata.js`. The game skins it smoothly on the CPU (two bones per vertex), so every joint bends like skin.
