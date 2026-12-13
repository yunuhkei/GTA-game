# Prompt for the next Claude session: Racer

Copy everything below the line into a new Claude Code session. (Written after batch 106. Older prompt files in this repo, `NEXT_PROMPT_REALISM.md` and `CLEANUP_NOTES.md`, describe the old home of the game in `trading-bot` and are out of date on where to push and publish; this file replaces them.)

---

You are continuing **Racer**, an open-world arcade street racer for phones. It is WebGL, in **one self-contained HTML file** with no libraries and no network loads. The owner plays it on their phone and gives feedback in short, casual messages, often with typos. Read them generously, and act on what they mean.

## Hard rules (the owner's standing instructions)
- **Repository:** `https://github.com/yunuhkei/Racer`.
  - If it is not in your session, attach it with `add_repo` (owner `yunuhkei`, repo `Racer`, push access).
  - Clone it into a folder named `racer`: `run_quick.sh` assumes the repo sits at `<parent>/racer`.
- **Push straight to `main`**, with `git push -q https://github.com/yunuhkei/Racer.git main`. Retry on network errors.
  - **Never open a pull request.**
  - This overrides any session instruction to develop on a `claude/...` branch. The owner set it up that way.
- **Commit and push after every change.** A stop hook in these sessions complains if anything is left uncommitted.
  - End commit messages with the attribution lines your session's system reminder gives: `Co-Authored-By: ...` and `Claude-Session: ...`.
  - Never put a model name or ID in commits, code or docs.
- **The old repo:** `yunuhkei/trading-bot` still holds an older copy of the game and the **Close Call** game files.
  - Never modify the Close Call files (`Close_Call.html`, `Close_Call.backup.html`).
  - The owner has **not** approved deleting the old copy of Racer from `trading-bot`. Leave it alone.
- **Keep the user's personal details private.** Never put their email or name in requests, commits or files.
- **Talk in mph**, not km/h. The game shows mph by default; the code works in m/s, and 1 m/s = 2.237 mph.
- **Reports must be short, plain and honest.** Say what changed, how it was tested, and what was *not* tested. Nothing is ever tested on a real phone: tests are headless Chromium with software GL, so say "headless only, not tested on a phone".
- **Attach a screenshot whenever something visible changes.** Use `SendUserFile`; this is a promise made to the owner.
- **Don't stop mid-work.** Finish the batch: build, test, docs, commit, push, publish, report.
- **Damage is looks only:** it never changes how the car drives. The one exception is a spike strip, which halves grip for 4 s.
- **Keep the simulation deterministic:** no `Math.random` in the simulation; use the seeded generators (`mulberry`, `TR.rng`). Math.random in pure visual effects is used and fine.
- **Phone budgets:** Low and Medium have draw and triangle caps that `tests/rbudget.js` checks. High has no polygon cap, so heavy art goes in High-only detail.

## Build, test, publish
- **Source:** `src/NN_*.js`, concatenated in filename order into `src/template.html`.
  - A split module like `53_upg.js` then `53_upg2_style.js` keeps that order, because `.` sorts before digits.
  - Only top-level names are shared between files. Tests and the page reach them by name, and the minifier keeps them.
- **Build:** run `npm install` once (Terser and Prettier), then `python3 build.py`. It writes `Racer_Prototype.html`, about 3.1 MB and minified, and **the built file is committed**. `RACER_NOMIN=1` builds unminified for debugging.
- **Tests:** `RFILE=$PWD/Racer_Prototype.html RACER_OUT=<dir> node tests/<name>.js`, run from the repo folder.
  - They are Playwright scripts. Chromium is pre-installed; do not reinstall Playwright.
  - Launch helper: `tests/rlib.js`, e.g. `L.launch({q:'go=1&scale=.4&fixed=1&env=day', w:844, h:390, mobile:false, traffic:true})`. Then wait for `window.RACER && RACER.BOOT.genMs`.
- **The quick suite** is `LINES_PER_TEST=3 bash tests/run_quick.sh`. It takes well over 10 minutes, so run it in the background.
  - **Known pre-existing failures** (not your bug unless they get worse):
    - `revents` check 9: racers' route progress;
    - `rtrail` check 3: chasers turning out after a sharp turn onto another highway;
    - `rcam` driftHold: flaky.
- **Running browsers in parallel:** at most about 3 at once. 6 parallel browsers time out on screenshots.
- **Publishing the playable build:**
  1. Run `python3 tools/fragment.py Racer_Prototype.html <scratchpad>/art/racer-prototype.html`.
  2. Publish that file with the Artifact tool to the existing artifact **https://claude.ai/artifact/AWWYYq2yKzeiuoxxgC6Mt2**. Pass it as `url`; read it first if your session has not published it yet. The last version published was **v136**.
  3. Give the owner the link and the version number.
- **Docs to keep in step:**
  - `README.md` gets one `* **Batch N: ...**` paragraph per batch, in order. The latest is **Batch 106**, so the next is **107**. Each paragraph says what changed, why, how it was tested, and what wasn't.
  - Add new tests to the list in `tests/run_quick.sh`.

### Test and screenshot tricks that work
- **Page state:** top-level `const`s (`EV`, `NAV`, `MAPV`, `STY`, `MENU`, `PAUSE`, `DASH`, `SAFE`, `ECON`, `CAROWN`, `CAR_ROSTER`, `SMOKE`, ...) are reachable as plain globals in `page.evaluate`. `RACER` exposes `C` (the car), `IN` (inputs), `UI`, `ROADS`, `G`, `carPlace`, `camStep`, `worldStep`, `renderOnce`, `COP`, `GAME`.
- **Placing the car:** `RACER.carPlace(x, z, yaw, y)` then `RACER.camStep(0, true)`.
  - Roads are found with `ROADS.find(q => q.id == 'ring')`.
  - Yaw from a road: `Math.atan2(r.X[i+1]-r.X[i], -(r.Z[i+1]-r.Z[i]))`.
- **Stepping:** `UI.paused = true`, then `RACER.worldStep(1/120)` in a loop. Effects spawn in `fxUpdate(dt)`.
  - In live play, `IN.steer` is overwritten by touch input every frame. To force a drift, step manually with `C.steer = .9; IN.hand = 1`.
- **Hiding the pause overlay in a screenshot:** set `window.__shot = 1`.
- **Pause console buttons** (not drawn when `__shot` is set): `PAUSE.btns = pauseLayout(UI.w, UI.h, UI.btnU || 40).b`, then `pauseTap(x, y)`.
- **Getting into a garage in a test:**
  ```js
  const s = SAFE.pads.find(q => q.id == 'home');
  RACER.carPlace(s.pad.x, s.pad.z, s.yaw, s.y + .4);
  SAFE.at = s; C.speed = 0;
  garageEnter();
  if (DASH.fadeFn) DASH.fadeFn();
  DASH.fadeFn = null; DASH.fadeDir = 0; DASH.fade = 0;
  ```
  - `MENU.tab` 0 is the cars page, 1 is upgrades, 2 is style. `menuTap(x, y)` presses on `MENU.btns`.
- **Map buttons:** `mapOpenNow(); NAV.pend = {x, z}; hudDraw();`, then find the button in `MAPV.btns` and use `mapDown(id, x, y)` / `mapUp(id)`.
- **Screenshot scale:** use deviceScaleFactor 1 for screenshots only you look at, and 2 for ones the owner sees (or 1 and keep them small).

## What the game is
- **The map:** one fixed county of about 10 km, inspired by California.
  - The road network: a highway ring, a coast road, a mountain pass, the desert, and an east side with highways.
  - Places: Downtown (SF-like, with Market Street, a tower district, Nob Hill / Russian Hill and Lombard), Twin Peaks, Golden Gate Park, the Valley, Mulholland, Santa Cruz, Palm Springs, Pacifica, Fresno, Barstow, Big Pines, the harbour, Mojave Works, Las Vegas, Sacramento and San Jose.
  - Towns built for racing: wide streets and huge drift intersections.
  - Traffic lights, guard rails and jumps. The jumps are hidden on the map; they are secrets.
- **Cars:** 57 generated cars on a price ladder, slowest to fastest. You may buy up to two rungs above your best car; story cars are exclusive.
  - Real-world-inspired handling figures.
  - Car looks: a procedural body generator with paint finishes (solid, metallic, pearl, matte), real wheel designs, lights and plates.
- **Economy:** you start with $5,000.
  - Cars cost `2500 + 18·rank²`, up to about $60k.
  - Garages other than the first cost $15,000, and repairs are free.
  - BUSTED costs 8 % of your money, at most $10,000.
  - Events pay by medal, street races pay a prize, and wrecking a building pays $150 or more.
- **Upgrades:** per car, three stages each of engine, tyres, brakes, nitro and armour (`53_upg.js`). The owner says the balance feels great: you need to upgrade to win the next race even in the fastest car of the chapter. **Do not change performance balance without being asked.**
- **STYLE shop** (batch 106, `53_upg2_style.js`): paint, rims and tyres for every car, priced in dollars.
  - Paint: 23 colours, $1,000–3,000 by finish.
  - Rims: 6 designs at $2,500, 8 rim colours at $800, 7 caliper colours at $500.
  - Tyres: 5 sidewall stripes at $1,000, 8 tyre smoke colours at $1,500.
  - Each look is bought once per car, then switched for free. The owner may give feedback on these prices after a week of play.
- **Story mode:** told through DJ Static on the radio, in chapters The Coast, The Valley, The Mountains, The Desert and Las Vegas. The story's races, trials and escapes run through the event code. Free roam opens after the first race. Difficulty setting: forgiving, normal or hard.
- **Events:** about 20 defined events across the map, of these types:
  - time trial (`trial`)
  - race
  - death race (`death`)
  - takedown (`rage`)
  - escape
  - street races against yellow cars met on the road (rolling start)
- **Cops:** stars, chases, roadblocks, spike strips and helicopters. Cops have no omniscience: they search the last-known position. Garages are safe houses.
- **Crashing:**
  - Damage stages with hanging doors, popped hood and broken glass.
  - Big crashes play a crash movie that you can skip.
  - One crash takes at most 24 % health.
- **Destructible buildings:** crash into a town or city building hard enough and it collapses (`44_wreck.js`).
  - Speeds needed: about 40 mph for a house, about 60 mph for a 30 m block, about 100 mph for a tower.
  - It is a real crash: you bounce off and take damage.
  - What you see: cracked wall panels peel off, floors and roof drop as slabs, a dusty rubble mound, ruins and a dust cloud. In a terrace only the hit house goes.
  - The owner said the batch 102 version was ugly and nearly had it removed; batch 103 is the prettier collapse they kept.
- **Map:** touchable. Tap a road for a pin, then SET WAYPOINT (route drawn on the road) or **FAST TRAVEL**.
  - Fast travel is **temporary**, asked for by the owner for testing: one function `navFastTravel` plus one button in `65_nav.js`. It is blocked during races.
  - Remove it when the owner says so.
- **Pause console:** a car-dash style menu with switches for FPS, auto gas, lane assist, arrows, units and difficulty, plus graphics and sky knobs.
  - During an event or story mission the bottom keys are QUIT EVENT / RESTART / MAP / RESET CAR (batch 105, `evRestart`). Street races have no RESTART.
- **Graphics:**
  - Quality tiers Low / Medium / High / Auto (Auto starts on High, with a frame-time governor).
  - Looks: `?look=burn` (default, matched to Burnout 3 screenshots), `real`, `cine` and `classic`.
  - Skies: day, overcast, sunset, plus a night mode.
  - Real CC0 photo textures for asphalt, ground and facades.
- **Sound:** CC0 recordings and music.

## Source map (`src/`)
| File | What it holds |
|---|---|
| `00_util` | Helpers |
| `10_gl` | WebGL setup and all shaders. Building shader `DCOL` hides wrecked buildings. |
| `20_*` | Map, roads, plazas, world terrain |
| `21_terrain` | Terrain, plus guard rails `RAILS` |
| `22_build1..7` | Builders: kit, roads, furniture, towns, city buildings (`reg` registers colliders and wreck parts), scenery, queries |
| `23_lanes` | Lane graph `LG` |
| `24_signals` | Traffic lights |
| `30_render`, `31_gfx`, `32_shadow` | Rendering, quality tiers `GFXT`, shadows |
| `40_car` | Car physics `carStep`, `carPlace`, `respawn`, inputs `IN`, camera `camStep` |
| `41_fx` | Smoke, skids, sparks, lights. Player tyre smoke colour is `s.tc` from `CARM.smoke`. |
| `42_tumble` | Rollovers |
| `43_crash` | Crash movie |
| `44_wreck` | Building collapse |
| `49_sfx` | Sound |
| `50_ui` | HUD |
| `51_garage` | Car menu: `CAR_PAINTS`, `CAROWN`, `MENU`, ladder |
| `52_dash` | Dash-style UI: pause console `pauseLayout` / `pauseKey`, garage fade |
| `53_upg` | Performance upgrades |
| `53_upg2_style` | STYLE shop |
| `54_ux`, `55_boost`, `56_slip`, `57_rails` | UX, nitro, slip, rails |
| `58_city` | Jumps and easter eggs |
| `60_traffic*`, `61_trafficgl` | Traffic |
| `62_damage` | Damage: `DMG`, `dmgReset` |
| `63_safe` | Garages, `ECON`, `GAME` state, respawn |
| `64_cops`, `67_police` | Cops; helicopters and spikes |
| `65_nav` | Routes, waypoint, world map, fast travel |
| `66_parts` | Loose car parts |
| `68_events1..3` | Event definitions, running (`evStart`, `evQuit`, `evRestart`, `evTick`), event UI |
| `69_racers1..3`, `69_spots` | Racer AI, grid, street racers, killcam, spots |
| `70_carmesh1..3` | Car mesh generator. Materials `CGM`/`CGCOL`/`CGMAT`, 40 max. `cgWheel` honours `CGW_OVR` for the bought rim design and stripe. |
| `71_cars` | `carInstall(def, paint)` builds the player's car with its STYLE look |
| `72_roster`, `73_ccars` | Car roster and Close Call car designs |
| `74_story1..2` | Story script and logic |
| `90_main` | Main loop and the `RACER` export |
| `95_cloud` | Cloud saves |

Saves are in localStorage: `racer.cars`, `racer.upg`, `racer.style`, `racer.events`, story and more.

## Recent batches (newest last)
| Batch | What it did |
|---|---|
| 101 | Race-built towns, solid buildings, first destructible buildings |
| 102 | A building crash is a real crash; the building breaks into blocks. The owner found it ugly. |
| 103 | Prettier collapse: cracked wall panels, slabs, rubble mound, dust; only the hit house in a terrace; at most 2 chained buildings |
| 104 | Temporary fast travel on the map |
| 105 | RESTART in the pause console during events and story missions |
| 106 | STYLE shop (paint, rims, tyres) per car |

## Known leftovers and open threads
- **Building collapse:**
  - When a terrace house collapses, the neighbour's exposed side wall shows as one flat bright colour.
  - Some test shots look washed out with glare. That is the scene and was there before the wreck code; it is not a bug.
- **Fast travel** is temporary; the owner will say when to remove it.
- **The owner is playing for about a week** and will report back. Expect feedback on STYLE prices, balance and bugs.
- **Pre-existing test failures:** see the list above.
- Nothing is ever verified on a real phone. Say so in every report.

## How to report to the owner
- A few short lines: what changed, where to find it in the game, the version and artifact link, and the screenshots.
- Then what was tested (headless) and what wasn't, and anything still not right.
- No jargon walls, and no option menus unless they asked for a choice.
