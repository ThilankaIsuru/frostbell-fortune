# Frostbell Fortune v2: handover report

## 1. Research sources

**Stake Engine documentation.** This was read live on 11 Dec 2026. The `stake-engine.com/docs` pages render client-side, so they were read in a browser.
- Approval guidelines: [general requirements](https://stake-engine.com/docs/approval-guidelines), [submission checklist](https://stake-engine.com/docs/approval-guidelines/submission-checklist), [front-end communication](https://stake-engine.com/docs/approval-guidelines/front-end-communication), [RGS communication](https://stake-engine.com/docs/approval-guidelines/rgs-communication), [math verification](https://stake-engine.com/docs/approval-guidelines/math-verification), [game replay](https://stake-engine.com/docs/approval-guidelines/game-replay-requirements), [jurisdiction requirements](https://stake-engine.com/docs/approval-guidelines/jurisdiction-requirements), [general disclaimer](https://stake-engine.com/docs/approval-guidelines/general-disclaimer), [game tiles](https://stake-engine.com/docs/approval-guidelines/game-tile-requirements)
- RGS: [RGS overview and currencies](https://stake-engine.com/docs/rgs), [wallet endpoints](https://stake-engine.com/docs/rgs/wallet)
- Math format: [what files are required](https://stakeengine.github.io/docs/faq/math/what-files-are-required), [0.5% RTP variation rule](https://stakeengine.github.io/docs/faq/math/rtp-variation-side-bets)

**Reference games**
- The three gameplay recordings you supplied (Gates of Olympus 1000, 24 s; Ganja Snail, 39 s; Le Bandit, 49 s). I analysed them at 2 fps contact sheets plus 30 fps board-motion energy and audio onset timing. The script is `tools/reference_timing.py`, and the numbers are below.
- Ganja Snail's official Stake game page (Donut Gaming). For Gates of Olympus 1000 (Pragmatic Play) and Le Bandit (Hacksaw Gaming) I could not retrieve the providers' own pages from this environment. Feature facts were taken from published reviews and cross-checked against your recordings.

## 2. Reference analysis: the same moments compared

| Moment | Gates of Olympus 1000 | Le Bandit | Ganja Snail | Frostbell v2 decision |
|---|---|---|---|---|
| Idle board | Gem symbols on a purple glass panel inside a heavy gold frame; Zeus beside the board; buy and ante panels on the left | Flat cartoon tiles, a wooden frame, the mascot at the right, a slim control bar | Cartoon board, the mascot overlapping the frame | Gilded 3D brass frame on frosted night glass, a 3D Frostbell hero to the right, feature cards on the left, a slim glass control bar, an idle banner cycling the rules |
| Spin / losing spin | The whole board drops out (about 0.5 s), then columns drop in left to right (about 0.7 s); landing clicks about 130 ms apart | Drop-out and drop-in, 1.0–1.5 s per spin | Blurred reel strips, about 2.2 s, stopping left to right | Board falls out (0.3 s), columns drop with gravity at 0.11 s stagger, landing squash, a landing sound per column; about 1.25 s normal, about 0.65 s turbo |
| First win | Cells framed, the amount at the cluster's centre, a TUMBLE WIN banner | Amount at the cluster's centre, symbols burst into smoke | Cluster outline | Coloured glow tile plus pulse on the winners, amount at each cluster's centre, banner and WIN count-up, sparkle and snow burst |
| Consecutive cascades | Survivors fall, the refill drops, the banner accumulates | Same, 0.4–0.7 s per tumble | Same | Survivors fall within their columns, the refill drops; the win chime rises in pitch with each tumble |
| Multiplier collection | Orbs stay on the board, then fly to the banner: `$1.80 × 4` → `$7.20` | n/a (golden squares) | Multiplier tags on cells | Each ornament pulses and trails to the banner (in free spins, to the 3D multiplier ornament); the banner shows `×3 + ×5`, then `raw × N`, then the result |
| Free-spin entry | Banner plus a transition | Scatter celebration, then the bonus | Anticipation: remaining reels glow green and slow down | Anticipation glow and riser once 3 sleighs (2 in free spins) are showing; sleigh celebration, scatter award, then a 3D FREE SPINS title with the count, a rules line and a tap to start; aurora sky and purple board mood |
| Return to base | Total-win summary | Summary | Summary | 3D YOU WON outro with a count-up, then the big-win tier if earned, then a crossfade back to the base music and mood |
| Materials and depth | Rendered gems with strong specular highlights | Flat 2D | Flat 2D | Real-time PBR: brass, gold, glass, velvet, knit, clearcoat candy; environment reflections and bloom |
| Readability | Large win numerals, banner at the top of the board | Large amounts at the cluster centre | Large WIN under the board | All three: cluster labels, top banner and a bottom WIN; turbo keeps a minimum on-screen hold |

## 3. Design decisions

**Revision 2 (after client review).** The first pass was photoreal-ish and dark. The references are bright, saturated, cartoon-illustrated games, and the art direction was rebuilt around them:
- **Stylised real-time 3D.** Cel-shading ramps, colour rims, glossy painted glints, and screen-constant ink outlines (`web/src/scene/ink.js`) on every model. This gives the illustrated look of Le Bandit and Ganja Snail with real 3D motion.
- **Symbols.** The low pays are chunky snow-capped royals: 10 (orange), J (green), Q (pink), K (blue), A (gold), each with a festive topper. The high pays are a red gift, a snow globe, the gold Frostbell and the Golden Star. The scatter is a sleigh medallion with a readable SCATTER ribbon. The ornaments are glossy outlined baubles with bold values. Symbols fill their cells on a tiled board, and drops stretch then squash on landing.
- **Mascot.** Bjorn is an original rigged polar-bear bell-ringer in a beanie, sweater and scarf, holding a brass hand bell (`web/src/scene/mascot.js`). He has authored idle (breathing, sway, blinking, glances), cheer, ring, big-win jump, surprise and anticipation-lean motions, each tied to game events. His expression is a confident adult smirk, in line with Engine's rule against child-appealing characters.
- **World.** An illustrated twilight Christmas street: outlined colourful cottages with lit windows and wreaths, three rows of animated string lights, a lit Christmas tree, lamp posts, a clock tower, a painted moon, aurora, snowbanks and two layers of snowfall. Free spins shift the sky and board to purple.
- **Logo and UI.** An outlined icy FROSTBELL title with snow caps and a red FORTUNE ribbon flanked by bells. The HUD uses the chunky Lilita One face (OFL) with thick ink strokes, a floating rounded control panel, a large outlined spin button, a wooden sign for the tumble banner, and red and blue feature signboards with 3D symbol renders.


- **Real-time 3D (Three.js), not a framework migration to Pixi/Svelte.** The brief requires modelled 3D hero assets with authored motion. Real-time PBR delivers that on every symbol without shipping frame sequences, and the bundle is 0.75 MB of JS. The HUD stays in DOM for crisp text, accessibility and social-mode wording. There are two graphics tiers: on low, there is no MSAA, DPR is capped at 1.5, and there are fewer trees and snow particles. `?quality=` overrides the automatic choice.
- **Original identity.** "Frostbell Fortune", a midnight Alpine village under an aurora. There are no characters, which follows Engine's rule on child-appealing content; the hero is the brass Frostbell.
- **Symbol hierarchy.** Low symbols (holly, mitten, candy cane, stocking, gingerbread heart) are textile and confection materials. High symbols (gift, snow globe, Frostbell, golden star) are metals and glass. The sleigh scatter sits on a lit red medallion, and the ornaments are coloured glass by value tier (emerald → sapphire → amethyst → ruby → gold).
- **Audio.** Original jazz-waltz-style score in D (base) and a driving variant up a fourth (free spins), with distinct cues: landing thud plus glock; sleigh jingle for scatters; glass clink for ornaments; pitched win chimes per tumble; rising glass pings per ornament collected; a deep bell and choir when the multiplier applies; fanfares for the feature.

## 4. What changed from the supplied ZIP

| Area | Supplied | v2 |
|---|---|---|
| Symbols | Emoji and screenshot-derived PNG tiles | Stylised outlined 3D set (5 royals, 4 high pays, scatter, 6 ornament tiers) plus the Bjorn mascot, all exported as .glb |
| Board and motion | CSS-translated divs | 3D board with gravity drops, squash, anticipation, highlight, burst particles, collapse and refill |
| World | One background JPG | Procedural 3D village, forest, mountains, aurora sky shader, two snow layers, free-spin mood shift |
| Audio | A few oscillator beeps | Offline-synthesised score plus 36 cues (`audio/synth.py`) |
| UI | Single control row | Responsive HUD (desktop, portrait, landscape phone, Popout S/L), feature cards with 3D renders, paytable with 3D icons, autoplay with stop conditions, settings (volumes, reduced motion, graphics tier, fullscreen) |
| Platform | Lowercase-only mode matching; turbo, buy and spacebar flags only | Case-insensitive mode mapping from `gameModes`, per-mode `maxBet`, every documented jurisdiction flag, `/bet/event` free-spin checkpoints, ERR_ACT and 423 handling, no blind resend of `/wallet/play`, retried `/wallet/end-round`, Engine currency table |
| Math | 3 × 100k books, exact 96.000% | Same rules, same 300k books (byte-identical), plus 20k conditional base trigger books, retargeted to 96.20% |

## 5. Mathematics: verification and the discrepancies resolved

- **Verified against the files.** The rules in `model.js`, the README and the brief agree. The supplied verifier passed all 300,000 books. The new independent verifier (`tests/verify_math.py`) reconstructs every one of the 320,000 published books from their boards and refills. It checks every event, CSV row and weight, confirms that the cap is reached in each mode, and confirms that books 1–100,000 of every mode are **byte-identical** to the supplied ZIP.
- **Discrepancy 1: the RTP band.** Engine's critical test is 96.0%–96.7%. The supplied exact 96.000% sat on the boundary, so I retargeted it to **96.20%**. Only the selection weights change; set `targetPercent` in `math/config.json` and rebuild to choose another value.
- **Discrepancy 2: thin base-game features.** Only 115 of the 100k base books contained free spins, and the base game had no outcome at all between 1,000× and 5,000×. I added 20,000 base books drawn from the same generator conditioned on a trigger, weighted by the measured trigger probability (method in `docs/MATH.md`). The base game now has real outcomes up to about 2,300×.
- **Disclosed, not in your brief.** 4+ base sleighs also award 3× the bet. This is shown in the rules and the paytable.
- **Disclosed, not changed.** In each mode the 5,000× cap comes from one constructed, rule-valid book (id 100000). Natural books stop near 2,500×, so a 3,000×–5,000× band is empty in every mode. Engine lists this kind of gap as a reviewer consideration rather than a blocking test. The fix would be a C port of the generator to sample the natural tail; that is not done.
- **Exact versus simulated RTP** (simulation = 1,000,000 weighted draws of the published books per mode, which is how the RGS selects outcomes):

| Mode | Books | Exact weighted RTP | Simulated RTP | Std. error | Volatility (SD per mode cost) |
|---|---:|---:|---:|---:|---:|
| Base (1×) | 120,000 | 96.19999998% | 95.060% | ±1.475 pp | 14.75 |
| Winter Sleigh (125×) | 100,000 | 96.20000000% | 96.112% | ±0.097 pp | 0.969 |
| Aurora Sleigh (250×) | 100,000 | 96.20000000% | 96.100% | ±0.077 pp | 0.771 |

  The base simulation sits 0.77 standard errors below the exact value. That is expected: a 14.75-SD game needs far more than a million rounds to converge. All of Engine's critical and non-critical risk limits pass (table in `docs/MATH.md`). The paytable, symbol and ornament probabilities, bonus frequency (1 in 1,154 base spins), retrigger rates, multiplier distributions, win-range table and max-win probability (1 in 140,878 base; 1 in 42,288 Winter; 1 in 33,514 Aurora) are all in `docs/MATH.md`, generated from `math/report.json`.

## 6. Asset provenance

| Asset | Source |
|---|---|
| All 3D models (symbols, ornaments, Bjorn mascot, frame, garland, 3D titles) | Procedural code in `web/src/scene/models.js`, `mascot.js` and `ink.js` (lathe, extrusion, swept tubes, primitives, toon ramps, ink hulls); `art/models/*.glb` exported by `tools/export_models.mjs` |
| Textures (knit, candy stripe, wrapping paper, fur, cookie, wood, frost, win tiles, value labels) | Drawn on canvas at runtime by `web/src/scene/materials.js` and `board.js` |
| World (sky, aurora, stars, moon, mountains, forest, village, snow) | `web/src/scene/background.js` (shaders and procedural geometry) |
| Music and sound effects | `audio/synth.py` (FM bells, Karplus-Strong, formant choir, filtered noise, synthetic-IR reverb); melodies generated from original progressions with a fixed seed |
| Fonts | Lilita One, Cinzel and Barlow Condensed (SIL Open Font License) via @fontsource, bundled locally; 3D title glyphs extracted from Lilita One by `tools/make_glyphs.mjs` |
| Libraries | three.js r187 (MIT), esbuild (MIT), opentype.js (MIT), playwright-core (Apache-2.0, tests only) |
| Spinfolio studio logo (loading screen) | Supplied by the client (`web/public/brand/spinfolio-logo.png`, trimmed and resized from the supplied PNG) |
| Media for the tile editor | Rendered from the game scene by `tools/render_media.mjs` |
| From the supplied ZIP | Math rules, generator and the 300,000 original books (reused unchanged). No supplied images, emoji or screenshot tiles are used. No paid assets. |

## 7. Test evidence (final v2 build, 12 Dec 2026)

- `tests/verify_math.py`: **all math checks passed**. All 320,000 books were reconstructed, the RTP band and cap confirmed, and books 1–100,000 of each mode are byte-identical to the supplied ZIP (`tests/out/verify_math.log`). The math is unchanged in v2.
- `tests/engine_flow.mjs` (production Studio build against a mock RGS; no real network or money): **16/16 passed** on the restyled build (`tests/out/engine_flow.log`). Covers:
  - **Wallet and bets:** RGS-driven bet levels and balance; insufficient balance sends no play; JPY and BTC formatting.
  - **Double-spend protection:** a zero-latency burst of 20 clicks plus 20 Space presses during each of 3 rounds gives exactly one play per round, no play while a round is open, and one settlement per win.
  - **Autoplay and turbo:** confirmed autoplay start; stopping after the current round.
  - **Interrupted rounds:** a refresh mid-feature resumes and settles once; a failed end-round is retried and credited once.
  - **Feature buy:** the confirmation shows the real cost, and the RGS mode name is used.
  - **Jurisdiction:** every flag tested, including minimum round duration.
  - **Error handling:** an invalid `rgs_url` shows an error.
  - **Replay:** base, bought feature and missing event, with no wallet calls.
  - **Social mode:** no restricted phrase in any text.
  - **Layouts:** 1600×900, 1024×576, 390×844, 844×390, 800×450 and 400×225, with screenshots in `tests/out/`.
- After a final cosmetic change (centring the free-spin multiplier label), these were re-run on the shipped build and passed: the spam, refresh and feature-buy integration tests, and the full `tests/practice_flow.mjs` (**5/5**). The practice suite covers exact per-round wallet arithmetic under input bursts, resume after refresh, demo-route isolation, feature buy and reduced motion.
- Visual review: screenshots of idle, cascade, multiplier, free-spin entry, feature play, the YOU WON outro, big win, portrait, popout and landscape phone were inspected after each art change.

## 8. Remaining limitations

- **Not run on a real Studio account.** Nothing was uploaded and no real money was used. Bet-level template assignment, real-RGS behaviour and Studio's own critical-test tool still need to be confirmed in your account.
- **Software rendering only.** All visual tests ran in headless Chrome with software WebGL. Real-device performance (older Android, iOS Safari) and gapless MP3 looping on Safari have not been measured. The automatic quality tier is a heuristic.
- **Win-range gap.** The 3,000×–5,000× band is empty, and the cap comes from one constructed book per mode (section 5).
- **English only.** Other `lang` values fall back to English, which Engine permits.
- **Resume granularity.** Resume restarts from the last recorded free spin, or from the start for base rounds. Display totals are rebuilt from the events, so they are always correct.
- **Subjective quality.** Engine reviewers score subjectively. The art is procedural stylised 3D, not hand-sculpted or hand-painted. The mascot is a primitive-built rig with authored procedural motion, not a keyframed skeletal character by an animator.
