# Paste this into the Codex agent in Antigravity

Back up the latest working game. Copy the four MP3s from RelayAudio/music into game/assets/music. Integrate them as the sole music source, disabling the old procedural music scheduler. Preserve sound effects, fireworks, music and effects controls, saved preferences, pause, and all game rules. Use relative local paths.

- Loop magic.mp3 on Home, stages 1–5 and every landmark discovery including stage 6. Continue the same playhead through transitions using the same track. For bonuses keep the current music at reduced gain.
- Loop tutorial.mp3 during guided practice. Resume Magic on Skip or completion.
- Loop midnight.mp3 during the Stage 6 challenge and retries. Return to Magic for its landmark card.
- Fade music under the final countdown. At zero play victory.mp3 once alongside fireworks. Let the cue finish on results, then silence. Stop on Home or Replay and restart Magic.
- Unlock audio on the first user gesture, including sound controls. If music is blocked, gameplay must remain usable. Use the existing music bus, start at 15% for new players, honour stored settings. Crossfade different loops over 300 ms. Cancel stale pending starts and fades after rapid navigation. Freeze and resume from the same position on pause and visibility changes. Mute immediately.
- Use local audio elements for file previews if fetch fails. Check loop boundaries by ear, repeated navigation, offline startup, muted reload, phone playback and victory triggering once. Report verified results. Keep this brief outside the upload ZIP.
