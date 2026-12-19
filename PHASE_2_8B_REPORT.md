# Global Midnight Relay — Phase 2.8B

**Ready for player review.** The corrected starting build was copied to [qa28b/baseline](qa28b/baseline/) before editing. All 33 copied files matched their originals by SHA-256. The older qa28/fixes/baseline was left intact. No packaging, upload, publishing or final QA took place.

## Player experience

- **Music and effects.** Native Web Audio generates a slower bell and plucked-string menu theme, a gameplay arrangement with extra rhythmic parts from stages 3 and 5, and a brighter victory arrangement. Music defaults to 20% and effects to 45%. The launch sweep, hit and perfect notes, miss, failure, hint, bonus, unlock and five countdown ticks share an effects channel. The previous firework reward pitches and four-note finish are retained with softer envelopes. No external tracks or libraries are used.
- **G7.** One AudioContext and the existing game frame drive scheduling. An interaction starts audio. Muting closes the gain and cancels voices, including future notes. Replay and Home clear the transport. Manual pause and hidden tabs suspend audio. Gameplay remains paused on tab return. Timed win and final celebrations resume automatically from their previous active time.
- **Dashboard.** An opaque modal conceals the current board and blocks underlying controls. Progress shows stage, stars, rockets, perfect launches, Perfect Streak, tokens and completed cities. Achievements shows lifetime milestones. Settings holds two independent sound switches, sliders, master mute and reduced motion. Resume remains available on each tab. Home requires confirmation. The active board is preserved while its animations and timers are paused.
- **Achievements.** First Spark, World Explorer, Perfect Traveller, Midnight Genius, Time-Zone Expert and Rocket Master unlock once. New awards share a gold announcement and one fanfare on the next untimed route screen, after any bonus. Results show new awards for that journey. The lifetime panel retains previous awards.
- **Collection.** Home and results allow browsing discovered artwork, landmarks, cities, countries and facts. Undiscovered entries have generic question marks. The collection is unavailable in a journey or during pause. Play shows a discovery count alongside the normal stage clue. Progress lists only completed cities. There are no gallery images or upcoming destination names in the dashboard.
- **G2.** Play offers untimed practice on first use. How to play reopens it from Home. Practice uses a separate Sydney example and spark, with free attempts until a successful launch. It teaches recognition, when to press Launch or Space, the centre diamond, rocket and hint costs, and the three star conditions. Completion and skipping are remembered. Flat city platforms distinguish targets from raised controls. Perfect Streak replaces the misleading multiplier.
- **Persistence.** Existing relayBest and relayDiscovered values are reused. A prior discovery or qualifying saved score can establish the corresponding lifetime badge without a duplicate announcement. New data uses relayMedals, relayMilestones, relayTutorial and relaySettings. When storage is denied, progress lasts for the open page only.

## Browser verification

Headless Chrome on Windows loaded game/index.html directly over file URLs. The test scripts used DevTools input, browser state inspection and controlled timing. Journeys used generated routes, scripted spark alignment and accelerated waits. These results measure functionality, not human reaction time or difficulty.

| Area | Evidence and result |
|---|---|
| Loading and controls | Blocked a landmark, observed recovery UI, restored it and retried to 18 decoded assets. Rapid mouse activation and emulated double tap each cost one rocket. Touch pause/resume and keyboard repeat isolation passed. |
| Tutorial | First Play entered practice. A guided launch left scores, attempts, discoveries and badges untouched. Completion persisted, subsequent Play bypassed practice, and a separate Skip case survived reload. |
| Scoring and replay | Two successive six-stage runs reached 18 stars, six consecutive perfects and two correct bonuses each. The same audio context remained active. Timeout and same-stage retry restored three rockets. Paid help preserved the first-launch scoring rule. |
| Pause integrity | Spark position, timer and rockets stayed fixed with attempted actions behind the modal. Memory preview and bonus clocks froze. Puzzle, fog, spotlight and scramble retained rendered state and animation times while paused and advanced on resume. Home cancellation and confirmed exit both passed. |
| Hidden tabs | A second Chrome tab hid the game. During play the browser reported paused and audio suspended, with identical elapsed time on return. Hiding the win screen for 2 s and the finale for 1.5 s preserved both phases. After return, each had advanced less than 0.2 s including test overhead. |
| Badges | First Spark unlocked on the first success. Seeded 13 saved discoveries and won the missing city for World Explorer. Repeated award evaluation produced no duplicate. Correct early Stage 6 success earned Genius. A paid hint, retry or late launch excluded it. An expired bonus gave no token. Two correct bonuses, 18 stars and a streak of six unlocked the corresponding badges. Reload preserved all six and the settings. |
| Collection and storage | Home and results opened the collection. The number of illustrated entries equalled the discovery count. Attempts to open it while paused failed. A throwing localStorage getter still allowed play, progress, achievements and settings in memory. |
| Layout | Tested 960×640 desktop, 640×480, 375×667 portrait and 844×390 landscape. Initially the 844×390 badge list needed 7 px of scrolling. Reduced compact spacing and retested. All three dashboard tabs fit each requested size with their action buttons visible. Results with six badges, the collection, practice and play also fit sampled layouts. |
| Script errors | No uncaught browser exceptions in the completed runs. No outstanding failed regression assertion. |

### Audio evidence

[Listen to the 11.9-second browser recording](qa28b/audio-preview.wav) · 48 kHz mono PCM. A test-only tap captured the combined Web Audio buses in Chrome during menu exploration, a forced later stage, hint, launch and victory. Peak sample magnitude was about 0.096 of full scale. This file stays outside the game.

**Verified digitally.** Chrome reported a running AudioContext and initial gains of 0.20 and 0.45. Analyser nodes measured nonzero music and effects independently. Master mute measured zero on both channels, including during a scheduled finish. Both disabled, music only and effects only passed. Slider values of 32% and 58% reached their respective buses. Suspension and resumption were observed in Chrome. Source inspection confirms one scheduling path and queued voice cancellation on replay.

**Not verified by ear.** There was no physical speaker, headphone or human listening test. Loudness, musical balance and fatigue remain listening checks. Real mobile audio unlock, OS call interruptions, Safari and the live GamePix iframe remain outside this phase.

## Screenshots

The captures show separate points in the test journeys. Discovery counts therefore vary. All are browser renders of the game.

| Screen | Capture |
|---|---|
| Updated home | ![Home](qa28b/screens/home.png) |
| Interactive tutorial | ![Tutorial](qa28b/screens/tutorial.png) |
| Pause · Progress | ![Progress](qa28b/screens/progress.png) |
| Pause · Achievements | ![Achievements](qa28b/screens/achievements.png) |
| Pause · Settings | ![Settings](qa28b/screens/settings.png) |
| Landmark collection | ![Collection](qa28b/screens/collection.png) |
| Achievement notification | ![Unlock](qa28b/screens/notification.png) |
| Mobile portrait · 375×667 | ![Portrait tutorial](qa28b/screens/portrait-practice.png) |
| Mobile landscape · 844×390 | ![Landscape badges](qa28b/screens/landscape.png) |
| Minimum desktop · 640×480 | ![Compact gameplay](qa28b/screens/compact.png) |

Additional portrait views show [Progress](qa28b/screens/portrait.png) and [Collection](qa28b/screens/portrait-collection.png).

## Files and scope

| Production file | Change |
|---|---|
| game/index.html | Home and results controls, modal markup, announcement region and local script/style references. |
| game/game.js | Phase integration, clock handling, input isolation, tutorial routing, achievement events and sound cues. |
| game/visuals/effects.js | Fireworks use active elapsed time and respect reduced motion. |
| game/audio.js | New procedural score, effects, audio transport and mixing. |
| game/player.js | New dashboard, preferences, tutorial, gallery, badges and persistence. |
| game/player.css | New responsive dashboard, gallery, targets, announcement and menu styling. |

The existing seven audit corrections remain in place. Relay25/relay.js, including route selection, distractors, rocket economy, scoring and speed data, is unchanged. Stage 6 reveal schedules and Genius eligibility remain unchanged. G8 and optional P2 work were deferred. The previous broad simulation and full 56-case matrix were not repeated.

The scripts [test.mjs](qa28b/test.mjs), [extra.mjs](qa28b/extra.mjs) and [media.mjs](qa28b/media.mjs) are outside game/. They use local Chrome with isolated profiles. Running them refreshes the evidence files. The backup and all review artifacts remain outside production.
