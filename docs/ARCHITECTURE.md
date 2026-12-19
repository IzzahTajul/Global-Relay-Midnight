# Runtime architecture

index.html owns a single responsive play area. style.css adapts the flex layout to viewport height. game.js loads after the DOM. No package manager or remote assets.

- cities holds the ordered city name, landmark, projected x/y, New Year fact and clue. Coordinates follow a 360 by 180 equirectangular view. Coastlines are schematic.
- show switches visible panels. begin creates four unique choices. drawRail and launch share the visible spark position. retry preserves choices. reveal builds the route. finish stores progress.
- requestAnimationFrame advances elapsed seconds. Pausing preserves the active clock. Hidden gameplay enters manual pause. Web Audio synthesises short tones after Play.
- localStorage keys relayBest and relayTrips are optional. In restricted frames progress lasts for the session.
- assets/cities.png is a 1024×1536 sheet of six 512×512 cells in route order, row by row. CSS screen blending removes black visually. Preserve grid order and padding when replacing art.
- assets/cover.jpg is the title illustration. art/RelayCover.jpg is its listing copy. art/RelayIcon.jpg is the store icon. art/gameplay.png is the target composition. Images were AI-generated for this project. Keep jam disclosure records.

For iteration, separate effects from scoring. Freeze input on win. Animate only the current arc. Pause effect timers when hidden. Use a single source of truth for time and never award stars from animation callbacks.
