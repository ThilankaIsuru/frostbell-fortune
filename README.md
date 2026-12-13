# Frostbell Fortune — Stake Engine slot (v5.4)

**[Play Frostbell Fortune in Engine Studio](https://studio.engine.io/share/light/frostbell-fortune/4/6)**

![Frostbell Fortune’s six reels, Christmas village and bell-ringing bear](tests/out/settled.jpg)

## Gameplay

| Winning symbols | Multiplier collection |
| :---: | :---: |
| [![Matching gifts light up before the cascade](tests/out/highlight.jpg)](tests/out/highlight.jpg) | [![A ×2 ornament doubles a 1.90 FUN win](tests/out/factor.jpg)](tests/out/factor.jpg) |

| 5× Bonus Chance active | Bonus modes |
| :---: | :---: |
| [![The game board with the ante bet enabled](tests/out/ante-active.jpg)](tests/out/ante-active.jpg) | [![The ante option and four free spin packages](tests/out/ante-shop.jpg)](tests/out/ante-shop.jpg) |

<details>
<summary>Mobile gameplay</summary>

<p align="center">
  <a href="tests/out/portrait.jpg"><img src="tests/out/portrait.jpg" width="280" alt="Reels and controls in portrait orientation"></a>
</p>

</details>

## Version 5.4 — Buy Bonus layout

If both v5.3 folders are already installed, replace only the frontend. For earlier builds or a new installation, use both folders from this package. The 13 math files match v5.3. The menu reserves space for the balance and bet controls. Only the offers scroll on small screens.

A Christmas cascade slot in a stylised, ink-outlined 3D cartoon style with an animated mascot (Bjorn the bell-ringer): a 6×5 board, 8+ anywhere wins, tumbles, glass-ornament multipliers, free spins with a running multiplier, four feature buys, and a 5,000× cap. The game is rendered in real-time 3D (Three.js). The opening screen uses the supplied Spinfolio WebP. Read docs/REPORT.md before Studio testing.

## Version 5.3 — paired release

**Update both Studio folders for V5.3.** The instructions about frontend-only updates in older release notes apply only to those releases. Add mode `ante` with cost multiplier 2. Use all 13 files in dist/studio/math. The original five mode pairs are unchanged.

Open Buy Bonus → 5× Bonus Chance → Activate. Activating costs nothing. Manual spins now cost twice the base amount. The main bar shows the total price and 5× ON. The shop shows the base amount used for the paytable and fixed-price features. Reopen the shop to turn it off. Refreshing, selecting a paid feature or exceeding the allowed mode limit resets the option. Autoplay is unavailable while active. No fixed number of rounds guarantees a trigger.

The free-spin entry rate changes from about 1 in 1,154 to 1 in 231 per spin. The 5× boost and Comet Rush's starting ×5 multiplier are separate features. See docs/MATH.md and math/report.json for the complete weighted distribution and simulation data. The rare payout gap described in docs/REPORT.md still needs Studio review. No live approval has been obtained.

Run `python math/build.py` for a full rebuild. To regenerate only ante using an existing math/publish folder, run `python math/build.py 1000000 --ante-only`. Verify with `python tests/verify_math.py`. Use `node tests/engine_flow.mjs "Ante activation"` for the new mock wallet check and `node tests/ante-preview.mjs` to reproduce the screenshots.

## Version 5.2

Idle music now starts on entry whether the base track decoded before or after the loader. Browsers that block autoplay may need a tap on the background first. Saved mute and volume settings are respected. The V5 and V5.1 math files are unchanged. Only the frontend needs updating for projects using those same eleven files.

Run `node tests/idle.mjs` with CHROMIUM set to a browser executable. Set TAP=1 for delayed music loading and a tap on the game background. The tests use a local mock wallet and a Web Audio analyser without WebGL rasterization. See tests/logic/idle.log and tap.log. Older test logs document earlier revisions.

## Version 5.1

Open the three-dot menu → Game info → Paytable to see the matching rule. The rotating idle sign has been removed. Live tumble totals, feature messages and win announcements still appear. Manual spins use one short mechanical cue after local checks, without the previous menu click. Auto and free spins use a slightly quieter version. Sound settings still apply.

For a Studio project already running the exact V5 math, update the frontend only. For a fresh project, upload the two matching folders as described below. The 11 files in dist/studio/math match V5 byte for byte. No live publishing or approval was performed.

Run `python audio/synth.py spin` to regenerate the cue. After rebuilding, run `node tests/feedback.mjs` with CHROMIUM set to your browser executable. The test uses a mock Studio wallet and omits WebGL drawing to exercise UI and audio. The other logs and older gameplay captures document the V5 baseline.

## Version 5
Use the frontend and math together. V4 does not include the new FLURRY or COMET modes. Check the Game Modes configuration for BASE 1×, FLURRY 25×, COMET 100×, BONUS 125× and AURORA 250×. Keep the math keys in index.json unchanged. The launch adapter recognizes matching names irrespective of case. Studio approval remains pending.

## First look
Open Buy Bonus in the bottom bar. Change the base amount in the shop and inspect the four prices. Every purchase is a single feature with a separate confirmation. The color meters show the standard deviation relative to feature price, normalized to a visual scale from 0 to 2. The numeric value is in multiples of that price. The same trigger and retrigger rules apply across the free spins.


Open the standalone file in dist/practice and use the menu's Multiplier demo to see a two-ornament spin. To repeat a cascade with the same board as the supplied comparison, append `?demo=3` to the file URL. The desktop view also shows Bjorn’s bell sending light toward the ornament. Effects are intentionally lighter when Reduced Motion is enabled. Sound may need a user gesture.

## What to upload to Stake Engine Studio

| Studio slot | Folder | Contents |
|---|---|---|
| **Front version** | `dist/studio/frontend/` | `index.html` at the root plus `assets/` (JS, CSS, fonts, audio). All paths are relative; nothing loads from another host. |
| **Math version** | `dist/studio/math/` | `index.json`, `base.jsonl.zst` / `base.csv`, `bonus.jsonl.zst` / `bonus.csv`, `aurora.jsonl.zst` / `aurora.csv`, `flurry.jsonl.zst` / `flurry.csv`, `comet.jsonl.zst` / `comet.csv`, `ante.jsonl.zst` / `ante.csv` |
| Media (tile editor) | `media/` | `background-1920x1080.png` (environment), `foreground-1200x1200.png` (transparent hero), and finished `tile-3x4` and `cover-16x9` compositions |

Upload the **contents** of each folder, not the folder itself. Publish math and front versions, then test in the Studio play modal: normal and social mode, replay, Popout S/L and mobile. Review event IDs for each mode are in `math/review-events.json`.

## Practice edition and client demo route

`dist/practice/Frostbell-Fortune.html` is a single self-contained file. Open it in Chrome, Edge, Safari or Firefox. It uses virtual credit only (FUN, 10,000 to start) and draws rounds from the published books with the published weights.

* **Demo route (repeatable):** `Frostbell-Fortune.html?demo=tour` plays a scripted tour of fixed event IDs: loss, first win, cascade with a multiplier, four-sleigh trigger, retrigger, Winter Sleigh, Aurora Sleigh and the 5,000× maximum win. `?demo=N` plays step N alone (1–8). Demo rounds are labelled on screen and never change the balance. Menu → Multiplier demo plays base event 83 (×2 + ×8). Use ?demo=9 to jump directly to it. The full tour is also in the menu.
* `?quality=low|high` forces a graphics tier, and `?testspeed=N` speeds up practice animation for tests.
* The menu has **Reset practice balance**. Refreshing mid-round resumes the unfinished round.

## Rebuild the frontend only

From the project root, run `npm ci --prefix web` and `node tools/build.mjs`. The builder will copy the packaged math to the working folder if needed. No math generation or artwork export is needed for a frontend edit. The practice demo works offline in a WebGL 2 browser. Keep the tab in the foreground during loading.

## Full regeneration

Requirements: Node 18+ (tested on Node 22), Python 3.10+ with `numpy scipy zstandard`, `ffmpeg` with libmp3lame, and Chrome or Chromium for the tests and renders (`CHROMIUM=/path/to/chrome`).

```sh
cd web && npm ci && cd ..                  # three, esbuild, fonts, opentype.js, playwright-core
node tools/make_glyphs.mjs                 # 3D title glyph outlines from the OFL Cinzel font
python audio/synth.py                      # music + sound effects -> web/public/audio/*.mp3
python math/build.py                       # books, weights, report.json, lookup.json  (~5 min)
python tests/verify_math.py   # independent check of every book (omit the optional original-book comparison for V5)
python tools/math_doc.py                   # docs/MATH.md
node tools/build.mjs                       # dist/studio/frontend, dist/studio/math, dist/practice
node tests/engine_flow.mjs                 # Stake RGS integration tests (mock wallet, no real money)
node tests/practice_flow.mjs               # practice-edition tests
node tools/export_models.mjs               # art/models/*.glb (editable 3D models)
node tools/render_media.mjs                # media/*.png
```

Build `web/dev/export.bundle.js` and `web/dev/art.bundle.js` first with `npx esbuild web/dev/<name>.js --bundle --loader:.json=json --outfile=web/dev/<name>.bundle.js`. Built copies are included.

## Notes on this archive

* To keep the archive small, the published books ship once, in `dist/studio/math/`. `math/build.py` writes the same files to `math/publish/`, and `tools/build.mjs` copies them to `dist/studio/math/`. The verifier also accepts the bundled math directly.
* `audio/wav/` (uncompressed masters) is regenerated by `python audio/synth.py`; only the MP3s used by the game are included.
* `web/node_modules/` is not included; run `npm ci` in `web/`.
* `math/model.original.js` is the supplied generator, kept for provenance. `math/model.js` reproduces it exactly for IDs 1–100,000.

## Layout

```
math/        config.json · model.js (shared round generator) · generate.cjs · build.py · report.json · review-events.json · lookup.json · publish/
web/src/     main.js (round lifecycle) · core/ (platform, money, audio, anim, strings) · scene/ (renderer, models, materials, board, background, fx, stage)
             game/sequencer.js (event presentation) · ui/ (hud, rules, icons, styles.css)
art/models/  editable .glb exports of every model (source of truth: web/src/scene/models.js)
audio/       synth.py (source of all sound) · wav/ masters
media/       Studio tile inputs and compositions
tests/       verify_math.py · engine_flow.mjs · practice_flow.mjs · motion.mjs · out/ (selected frames) · logic/ (results)
tools/       build, capture, media/model export, math documentation
docs/        MATH.md · REPORT.md
```

## Platform behaviour

* Launch parameters are `sessionID`, `rgs_url` (a bare host; https is added), `lang`, `currency`, `device`, `social` and `demo`. Replay uses `replay=true`, `game`, `version`, `mode`, `event`, `rgs_url` and optional `amount`, `currency`, `lang`, `social`.
* Outcomes and balances come only from the RGS. `/wallet/play` is sent once per round under a single lock. `/wallet/end-round` is sent only when `round.active` is true, and is retried on transient failure. A failed play request is never resent blind: the game re-authenticates and resumes any round the RGS reports.
* An unfinished round returned by `/wallet/authenticate` is resumed with its own bet amount. Free-spin progress is recorded with `/bet/event` (`fs<N>`), so a resume skips straight to that spin.
* The frontend handles the following jurisdiction settings — verify these in Studio before submission. `socialCasino`, `disabledTurbo`, `disabledAutoplay`, `disabledSlamstop`, `disabledSpacebar`, `disabledBuyFeature`, `disabledFullscreen`, `displayRTP`, `displayNetPosition`, `displaySessionTimer` and `minimumRoundDuration`. `disabledSuperTurbo` has nothing to act on.
* Social mode uses a separate wording set (`web/src/core/strings.js`). The test suite scans the running game's text for every restricted phrase in Engine's list.
