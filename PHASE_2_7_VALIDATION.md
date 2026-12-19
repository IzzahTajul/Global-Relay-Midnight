# Phase 2.7 validation | Global Midnight Relay

19 December 2026 • Local Windows build • Review before Phase 3

**56 of 56 controlled Stage 6 browser cases passed.** The matrix exercises the running game with test-controlled time, cities and launch positions. Human recognition difficulty remains unmeasured.

## Build assessment

The playable entry is game/index.html. It loads style.css, visuals/theme.css, visuals/effects.js, Relay25/relay.js and game.js. The 14 square PNGs in Relay25/art are runtime assets. Root art and OptionB contain references and earlier work. README and docs describe the older fixed route. Both ANTIGRAVITY guides describe integration steps already superseded by the active build.

No labelled Phase 2.6 backup was found in the workspace. The adjacent GlobalMidnightRelay.zip two levels above lacks Relay25/relay.js. Its contents do not establish a Phase 2.6 backup. It was left untouched. qa27/baseline is a separate copy of the incoming Phase 2.7 game before edits.

The other three reported tasks were present. The generator selects four variants with no immediate repeat, stores focal paths and vertical bounds for all cities and builds tile orders. The renderer and Midnight Genius scoring and results badge were connected. The current six modes, three rockets, first-launch and precision scoring, combo, two bonus stops, fact cards, progressive route, celebration and six results cards remain in place. Source review found route drawing limited to visited stops.

## Stage 6 matrix

Each Pass covers one forced browser fixture. A dagger marks a city that cannot finish a normal route. The five cities at UTC+8 or earlier in the midnight sequence lack five other cities with an equal or higher offset. The other nine can finish naturally. Chronology is unchanged.

| City and landmark | Puzzle Reveal | Midnight Fog | Moving Spotlight | Scrambled Landmark |
|---|---|---|---|---|
| Sydney † · Sydney Opera House | Pass | Pass | Pass | Pass |
| Tokyo † · Tokyo Tower | Pass | Pass | Pass | Pass |
| Kuala Lumpur † · Petronas Twin Towers | Pass | Pass | Pass | Pass |
| Paris · Eiffel Tower | Pass | Pass | Pass | Pass |
| London · Tower Bridge | Pass | Pass | Pass | Pass |
| New York · Empire State Building | Pass | Pass | Pass | Pass |
| Dubai · Burj Khalifa | Pass | Pass | Pass | Pass |
| Singapore † · Marina Bay Sands | Pass | Pass | Pass | Pass |
| Toronto · CN Tower | Pass | Pass | Pass | Pass |
| San Francisco · Golden Gate Bridge | Pass | Pass | Pass | Pass |
| Pisa · Leaning Tower of Pisa | Pass | Pass | Pass | Pass |
| Amman · Roman Theatre | Pass | Pass | Pass | Pass |
| Cairo · Cairo Tower | Pass | Pass | Pass | Pass |
| Shanghai † · Oriental Pearl Tower | Pass | Pass | Pass | Pass |

## Defects and changes

- **game/game.js** — Puzzle opacity and scramble movement could continue 320 ms and 280 ms past the reveal deadline. Fog could retain a top crop. All four now switch to the intact image at three seconds. Stage 6 uses a consistent 1× scale to avoid clipping tall artwork in the play area.
- **game/game.js** — Resume lost the variant title. It now restores the selected name. Launch, hint and play pause now sample the clock before acting, closing the stale-frame window at timeout and at the Genius cutoff.
- **game/Relay25/relay.js** — The Paris fog bounds extended to 100% despite the visible base ending near 82%, leaving only a stray mark at the start. Corrected to 82.2%. Puzzle orders could open three transparent cells. Alpha sampling every fourth pixel confirmed visible artwork in all four central tiles on every image. One randomly chosen central tile now opens in the first group.
- Added this report, the baseline, qa27/test.mjs, qa27/browser.js, qa27/sim.cjs and qa27/screens/*.png outside the playable build. No runtime dependencies or asset changes.

## Browser evidence

Headless Chrome 159 opened game/index.html over file:// using Node and the Chrome DevTools Protocol. All 14 local images decoded at 512 × 512. Run **node qa27/test.mjs** from the project root on Windows with Chrome installed at the path in the script. It refreshes the screenshots.

**Controlled browser tests.** The harness supplies each city, its clues and four choices, reuses the production puzzle generator and drives the actual rendering and action handlers. It replaces performance.now for boundary tests and blocks localStorage on reload. Assertions inspect DOM state, styles and game variables at sampled instants.

- At 10 through 4 seconds remaining the 4×4 puzzle opened 3, 4, 5, 6, 8, 10 and 13 cells. Fog moved upward and brightened. The growing circular window followed interpolated focal coordinates. The 3×3 scramble occupied nine distinct slots with nine distinct source positions and nondecreasing solved counts. Reconstruction is automatic. At 3 seconds the unmasked original was visible in every case.
- Three wrong launches exhausted the rockets. The first two advanced clues without resetting elapsed time. A paid hint removed one incorrect choice and cost one rocket even on repeat activation. A crossed slot cost nothing. Retry reset time and rockets on the same stage. Manual pause preserved elapsed time over a simulated 12 seconds and restored the title.
- A correct first launch at exactly 6 seconds remaining earned Genius. At 5.999 seconds, after a miss, after a paid hint or on retry it did not. At 10 seconds elapsed, timeout won over input. All four slots were reachable in the last three seconds at 60 simulated samples per second. A full bounce takes 6 / 2.1 ≈ 2.86 seconds, shorter than both the final reveal window and the four-second Genius window.
- A generated six-stop journey with controlled launches completed all modes, memory preview, two bonuses, maps, finale and results with 18 stars, a six-perfect streak, two tokens, six cards and Midnight Genius. Replay cleared run progress. The discovery count includes the forced cases. No active celebration frame remained after replay.
- Checked Stage 6 layout at 640×480, 390×844, 844×390 and 960×640. The sampled launch, hint, rail and art rectangles fit the viewports. Mobile dimensions are emulated.

## Separate logic simulation

**node qa27/sim.cjs** ran 10,000 generated journeys. All had six unique chronologically sorted cities, four distinct choices including the target, two distinct bonus stops within stages 3–6, no consecutive variant repeat, complete puzzle orders and valid scramble permutations. Every scramble started with zero solved cells, preserved solved cells and reached identity. Nine distinct final cities occurred. This simulation does not test rendering.

## Real-time Chrome run

With the browser clock restored, emulated touch started play in portrait. A forced Stage 6 timed out without input and Space retried with three rockets. A new random route ran in real time at 640×480 through Sydney, Kuala Lumpur, Singapore, Paris, Toronto and San Francisco. Automation clicked when the actual moving spark reached the target and answered both bonuses. Results were 18/18, two tokens, six stage records and Genius. Chrome reported no uncaught runtime exceptions on the completed run.

Chrome lifecycle freezing triggered the hidden-page pause. An earlier automation run stalled because the headless page stayed hidden after reactivation. The completed run placed that check last. Manual resume passed separately. Returning from a physical tab switch remains unverified.

## Screenshot evidence

Chrome captures at 960×640 with 6.6 seconds left, displayed as 0:07. Kuala Lumpur, the score and answer choices were staged for comparison. These are live game controls.

### Puzzle Reveal
![Puzzle Reveal](qa27/screens/puzzle.png)

### Midnight Fog
![Midnight Fog](qa27/screens/fog.png)

### Moving Spotlight
![Moving Spotlight](qa27/screens/spotlight.png)

### Scrambled Landmark
![Scrambled Landmark](qa27/screens/scrambled.png)

## Readiness and outstanding checks

**Ready for Phase 3 review.** No remaining blocker surfaced in the tested Stage 6 paths. The incoming backup provenance remains unresolved. Physical devices, other engines, real tab return, GamePix embedding, audio, extended memory profiling and recognition with players remain unverified. Repeated attempts and replay showed no accumulating gameplay timers or continuing celebration after replay. That observation is limited to these runs. No Phase 3 QA, packaging or publishing was performed.
