# RelayAudio integration

The supplied MP3s are now the only background music. The original 36 production files were copied to [baseline](baseline/) and checked by SHA-256 before editing. All four MP3s in game/assets/music match the supplied files. No packaging or publishing was performed.

## Implementation

- game/audio.js replaces the procedural score with a single music controller. The existing effects channel retains the launch, firework, hint, reward, bonus and countdown sounds. The game uses relative local paths. On HTTP, the music bus plays decoded Web Audio buffers. File previews use local audio elements directly, following the same bus levels. A failed fetch or decode also falls back to media elements.
- game/game.js signals state changes to that controller. game/player.js defaults new music preferences to 15%. Stored settings take precedence. Effects still default to 45%.
- Magic continues through Home, the guide, stages 1–5 and all landmark cards. Tutorial accompanies guided practice. Midnight starts with the Stage 6 challenge and continues through failure and retries. The Stage 5 card prepares Midnight. Bonus questions and feedback retain the current music at 44% of the selected music level.
- Loop changes use a 300 ms crossfade. Same-track changes keep the playhead. Rapid changes invalidate stale requests. The five-second final countdown fades Magic to zero, then Victory plays once with the existing celebration and ends in silence. Home and replay interrupt Victory and restart Magic.

## Evidence

Local Chrome tests used a fresh profile, simulated touch at 375×667, direct file preview with the network disabled, and a separate loopback HTTP run. Inputs, playheads, media events, AudioContext state, gains and analyser output were monitored. Stage answers and some timings were controlled in the browser to reach specific states. The countdown and Victory played in real time.

| Test | Result |
|---|---|
| First gesture, including Sound, first-run levels and saved preference | Passed. Muted reload stayed silent. A saved 34% setting survived reload. |
| Tutorial skip and completion, collection and guide | Passed. Magic resumed after practice and continued into play. |
| Stages 1–5, memory preview, wins and discovery | Passed. No extra track starts during same-track transitions. |
| Stage 6 failure, retry, bonus, feedback and landmark card | Passed. Midnight continued through retry and ducked under the bonus. Magic returned on the card. |
| Manual pause, real Chrome tab switch and resume | Passed. Context time and file media playhead froze. Gameplay remained paused on return until Resume. |
| Mute, independent channels and effects | Passed. Both gains went to zero on mute, file elements muted, and independent channel switches preserved the other channel. The hint produced a measurable effects signal. |
| Rapid navigation, denied play, delayed response and rejected fetch | Passed. After 12 rapid tutorial transitions only Magic remained active. Late Tutorial was ignored. Rejected fetch fell back to a local element. Playback denial left the game usable. |
| Countdown, one-shot Victory, natural end, early exit and replay | Passed. The 8.45 s cue fired once, then silence. Returning Home or replaying started fresh Magic. |
| Crossfade | Both file elements had nonzero gain for nine sampled frames spanning 260 ms within the programmed 300 ms envelope. Combined level remained 15%. Only one loop continued after the fade. |
| Loop checks | All three file elements crossed their end points and continued. I listened to the decoded Web Audio loop clips below and heard no obvious click or gap. |

Four-second stereo renders from Chrome OfflineAudioContext, with the loop point at two seconds: [Magic](magic-loop.wav), [Tutorial](tutorial-loop.wav), [Midnight](midnight-loop.wav). These are review files only. They do not measure device speaker output.

The final browser runs reported no uncaught errors. Early test probes counted a resume event as a start or sampled before decoding or effects rendering finished. The corrected checks use playhead continuity, actual source starts and a rendering interval. Test scripts are [file preview](check.mjs), [HTTP](http.mjs), [fades](fades.mjs) and [loop renders](loops.mjs).

Physical phone playback, mobile browser autoplay policies and live GamePix embedding remain unverified. The mobile tests used Chrome touch emulation. No external music service, CDN, SDK or runtime dependency was added.
