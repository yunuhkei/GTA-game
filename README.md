# GTA-style game

An open city sandbox built on the Racer driving and physics. Walk the city, carjack traffic, fight, and run from the cops.

- Play: `index.html` forwards to `Racer_Prototype.html` (one self-contained page; big files load from `assets/`).
- Build: `npm install` once, then `python3 build.py`. Tests: `node tests/rgta.js` plus the other `tests/*.js`.
- People: `src/97_char.js` (jointed human model, animation, one-draw-call batching). On foot: `src/98_foot.js` (movement, camera, controls, pedestrians, carjack, help screen).
- Controls: touch has a walk stick on the left, swipe to look on the right, and buttons for jump, sprint, crouch, punch and enter/exit. Keyboard: W A S D, Shift sprint, Space jump, C crouch, X enter or exit car, V punch, mouse to look. Keys can be changed in Pause, then HELP.

## People
People are real animated characters: free CC0 models by Quaternius (public domain, commercial use allowed, credit appreciated).
`tools/blender/bake_chars.py` (run with the free Blender `bpy` module) bakes the models and their walk, run, idle, jump, punch and death clips into `src/96_npcdata.js`.
The game skins them itself on the CPU (4 bones per vertex), so the whole crowd is one draw call. To rebuild the data:
`pip install bpy`, then `python -I tools/blender/bake_chars.py "<folder with the Quaternius FBX files>" src/96_npcdata.js`.
