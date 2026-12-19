# Global Midnight Relay • Option B

Open index.html locally to preview. Keep this folder beside your Phase 1 project. The demo uses the earlier starter, so preserve the newer accessibility, pause, scoring and keyboard fixes in your own branch.

## Paste into Antigravity

Read OptionB/ANTIGRAVITY.md. Integrate OptionB/visuals into my existing game, preserving Phase 1 functionality. Use the adjacent demo HTML, JS and CSS as integration examples. Copy the visuals folder beside the playable index.html. Load visuals/theme.css after existing styles and visuals/effects.js before game.js. Add the canvas with id show and the SVG image from the demo. Remove the old polygon path. Use toggleAttribute('hidden', ...) on the SVG because assigning svg.hidden can leave the map visible. Use drawRoute(stop) on reveal. Use the new PNGs instead of sprite positioning and remove screen blending. Apply brightness reduction only to silhouette rounds. Keep detective rounds hidden. Update body.dataset.phase and the timer --fuse percentage. Call celebrate(false) once on a win and celebrate(true) once on results. Preserve reduced motion. Keep canvas effects from carrying into replay. Compare the three screens to previews/ and test the entire game before packaging. Report screenshots and any remaining discrepancies.

## Asset details

- city-0 through city-5 follow Sydney, Tokyo, Kuala Lumpur, Paris, London and New York. The six PNGs are separated from the original AI-generated artwork with near-black pixels keyed out. Inspect dark edges before release.
- world.svg uses Natural Earth 1:50m physical land, public domain, rounded to 0.01 degrees. Source https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_land.zip . Local equirectangular projection with overlay coordinates x = longitude + 180, y = 90 minus latitude. Paris and London use offset markers and leader lines.
- night.jpg is AI-generated. rocket.svg, theme.css and effects.js supply local UI and animation. cover.jpg is the existing game cover.
- Screenshots are staged browser previews. Demo states and scores were set directly for layout testing. Final QA still includes full playthroughs, sound, touch hardware and the GamePix iframe.
- Further polish includes icon controls, final globe, confetti, separate results reveal and timing balance. This is a visual integration kit. Package the merged game separately.
