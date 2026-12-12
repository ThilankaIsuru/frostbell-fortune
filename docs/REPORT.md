# Frostbell Fortune v5.3

The new manual ante mode uses 120,000 outcomes, reusing the base event sequences with different selection weights. The total for six modes is 640,000 entries. Activation is free. A 2× price per manual spin and a 5× increase to free-spin entry probability are the design settings. The theoretical return is 96.20% of the total price. All values are subject to Studio review. See README.md for current upload instructions and tests/logic/ante.log for mock wallet coverage. Older test logs document earlier builds.

## Earlier releases
# Frostbell Fortune v5.1

The rule sign moved to the paytable. Manual spin presses now play one mechanical sound. See tests/logic/feedback.log for focused checks in both editions. The following covers the underlying V5 release.
## Review build • 12 December 2026

The release retains V4’s black Spinfolio loader, six reels, controls, symbol designs, original soundtrack and three previous outcome tables. After the loader, the symbols arrive in a wave and Bjorn greets the player. A new twilight sky, moving clock hands, drifting chimney smoke and falling snow give the village motion between rounds.

### What to try

1. Open the practice HTML in a WebGL 2 browser. The logo appears on black with a moving highlight and a progress bar with a percentage tied to startup milestones. The scene opens automatically. Click or tap to enable sound where the browser requires it.
2. Open Menu → Multiplier demo. Base event 83 awards 0.25 times the bet. The ornaments add to 10 (2 + 8), producing 2.50 at a one-credit bet. The demo leaves the balance unchanged.
3. Menu → Feature tour shows eight examples from the supplied books. For a focused cascade, append ?demo=3 to the practice URL. Event 27 pays 1.50 plus 0.40, then applies ×2 for 3.80 at a one-credit bet.
4. Try Snow Flurry, Comet Rush, Winter Sleigh and Aurora Sleigh in practice. Confirm the cost. Watch the meter accumulate on winning spins. Check motion reduction in Settings. The demo shortcuts only work in the practice edition.

### Changes in V5

The left end of the bar opens Bonus Modes. The shop uses live prices and a second confirmation. The layout places the title above Bjorn and moves the clock tower to the left. Bjorn alternates greetings and bell dances. The title catches light, the board shimmers, and all ten symbol types can animate at rest. Reduced outlines, corrected bell normals, a shorter box ribbon, and a dedicated square render area for symbol previews address visible artifacts. Short screens and portrait layouts reserve space for the multiplier.

### Motion decisions

The three supplied recordings informed timing and focus. In Ganja Snail around 24–26 seconds the matching letters separate from a quieter field. In Le Bandit around 13–14 seconds the amount stays visible before the next refill. In Gates of Olympus around 8–14 seconds the winning groups clear in stages before the multiplier resolves. No reference frames, characters, audio or game assets were imported.

### What changed on screen

- The royals now tilt, jump and rotate independently, with separately moving toppers. The present opens wider, the bell swings and stars turn. Symbols pitch forward as reels clear, rotate on arrival and rebound after landing.
- Winners rise above a darkened board. Gold frames trace their positions. Snow and ice fragments disperse from each cleared cell. The remaining symbols fall into place before another highlight starts.
- Bjorn crouches, follows the reels, reaches toward a win and swings his bell on collection. A trail from the bell leads to the ornament in landscape. His scarf, pompom and expression respond to the motion.
- A purple and gold token follows the ornament to the banner or bonus bank. The central medallion shows the accumulated factor, then the awarded amount. A snowflake, fireworks and light rays surround the result. The round event controls settlement and the existing cap.
- Reduced Motion suppresses the new overlay effects, character actions, welcome wave and button animations. The game continues to display essential win text.
- The 3D scene uses Three.js. The camera-aligned ice, light and fireworks layer uses Canvas 2D. CSS and DOM elements handle labels, the loading bar and control highlights. Native models and shader code remain editable.

### Verification

The independent Python verifier reconstructed every event and checked the payouts and weighted distribution in all 520,000 published books. The three earlier mode pairs are unchanged. The new shop requires the V5 index and two additional mode pairs.

| Mode | Books | Weighted RTP | Price |
|---|---:|---:|---:|
| Base | 120,000 | 96.2000% | 1× |
| Snow Flurry | 100,000 | 96.2000% | 25× |
| Comet Rush | 100,000 | 96.2000% | 100× |
| Winter Sleigh | 100,000 | 96.2000% | 125× |
| Aurora Sleigh | 100,000 | 96.2000% | 250× |

See MATH.md for the paytable, frequency and volatility analysis. The existing distribution has a gap around 3,000×–5,000× and one constructed, rule-valid 5,000× event per mode. Retain this disclosure during math review.

The mock wallet and practice suites write logs to tests/logic in this archive. These runs used LOGIC_ONLY=1 in Chromium to skip WebGL draw calls while exercising scene updates, controls and wallet logic. The suites ran across V5 revisions during visual tuning. Run both browser scripts without LOGIC_ONLY for full rendering. Set CHROMIUM to your local Chromium or Chrome executable.

The separate tests/motion.mjs run uses a stepped presentation clock and renders selected WebGL frames from the practice edition. It exercises the cascade in event 27, checks the final amount and unchanged balance and tests effect cleanup after switching to portrait. The captures in tests/out are actual game frames. This does not measure frame rate or device compatibility.

### Studio handoff

Use dist/studio/frontend and dist/studio/math as separate upload roots. SHA256SUMS.txt sits outside both roots. The standalone practice HTML is for local review only. The regenerated Studio artwork is in media/. V2-HISTORY.md records the supplied baseline and its earlier test claims.

Before release, use [Engine's submission checklist](https://stake-engine.com/docs/approval-guidelines/submission-checklist). Run Studio's math critical tests, confirm the bet-level template, verify wallet settlement and active-round recovery, and test [replays](https://stake-engine.com/docs/approval-guidelines/game-replay-requirements) across all five modes. Check social mode, currency, every jurisdiction flag, portrait and landscape touch targets, both popouts, and audio on iOS Safari and Android. Review tile assets, branding rights, the payout range and English-only text. No live session, publication, or platform approval was performed.

### Local results

The original 18 mock Engine checks and 6 practice checks passed across the V5 revisions. A separate 19th Engine check covered both new purchases, price updates, consent and settlement. The social wording check also ran with the shop open. tests/layout.mjs checked control visibility, button hit targets and shop width at 11 viewport sizes on the final build. The last narrow-screen CSS adjustment followed the WebGL captures. The standalone HTML and Studio frontend in this archive match the separate downloads.

## v5.4 menu checks

Chromium layout checks covered 14 viewport sizes including 1420×827 and 1136×662. See tests/logic/shop-layout.log for overflow and button checks. The math files match v5.3 byte for byte. Studio testing is still required.
