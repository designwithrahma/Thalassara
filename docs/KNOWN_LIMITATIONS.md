# Known limitations and outstanding scope

This is a functioning, tested improvement branch, **not completion of the entire 36-section master brief**. Review before merging. No production-readiness, complete accessibility, or real-device FPS certification is claimed.

## Implemented and exercised

- Original city, lore, all eight relic identities, five glyphs and two independent progression routes retained.
- Swimming inertia/drag-look, depth movement, keyboard F interaction, basic BVH-assisted structural collision, cave boundary access.
- Frame-synchronized door/clam sequencing, cancellation settlement, pearl/tour race fix, earned rewards surviving interruption.
- Validated local saving with matching open-door/clam/chest/seal/coral visual restoration and confirmed restart.
- Journal input isolation, shared modal focus trap/restoration, controls/settings, touch joystick/depth/action controls, reduced-motion camera transitions, measured heading/depth and recorded places.
- Restrained title/journal/interface revision, resized/tapered kelp, distance colour absorption.
- Type checking, lint, unit tests, Chromium fixture-based gameplay/browser tests and screenshots.

## Implemented but not fully verified

- General collision uses directional sweeps, not a true capsule. Walls, cave centerlines and the closed door were tested; every possible corner/rock/statue overlap was not.
- Safe return resets the camera without discoveries being lost, but its cinematic is not guaranteed collision-free.
- Cleanup was audited and StrictMode startup exercised; repeated long-session GPU/audio heap measurements were not done.
- Context loss has an explicit reload path; automatic context reconstruction is not implemented. The browser test invokes the handler, not a physical GPU reset.
- Shader errors now produce diagnostics/recovery. There is **no universal low-complexity replacement shader/material pipeline**.
- Audio sliders/mute/pause settings work at state/graph level. No subjective headphone/speaker mixing assessment was possible; existing long-running effect nodes do not retroactively rescale all sends when a slider changes.
- Browser-local camera pose validation bounds numbers but does not reject all manually edited inside-solid poses.
- Touch pointer handling was exercised through synthetic browser events/emulation. Real multi-finger phone play, browser chrome/notches and fullscreen behaviour need device testing.
- Reduced motion changes camera durations/arcs/shake and DOM motion; ambient fish, currents and water continue moving.

## Partially implemented creative/technical brief

- Existing procedural terrain/architecture/statues/caves/reef are preserved and selectively refined, **not extensively remodelled**. Faceting, simple treasure geometry, occasional intersections and repeated stone forms remain visible.
- Camera transitions are still mostly direct arcs/authored cave flights. They are not a complete collision-aware path planner and may cross solid geometry during cinematic travel/revisits.
- Reef and vault sequences wait for frame completion; treasure narrative appears while the chest begins opening rather than waiting for its lid to finish.
- The title/inspection/vault stories provide a completion experience and continued exploration, not a separately authored elaborate finale.
- Quality presets are useful but High/Ultra mostly change resolution, not distinct effect/asset tiers. Auto does not raise quality after a low-performance period.
- Lifecycle remains an incremental refactor of `World.ts`. The observable mode prioritizes consistent flags; there is not a fully extracted state-machine system covering every named substate in the brief.

## Not implemented

- External GLB assets, new baked AO/normal/roughness texture pipeline, high-detail sculpted Colossus reconstruction.
- Screen-space bloom/AO, physical water-surface refraction, zone-based progressive loading and distance LOD.
- New complete flocking/obstacle avoidance against architecture; original fish/manta/jelly behaviours remain and creatures may cross solid geometry.
- Optional exploration map, photo mode, fully configurable key bindings, dedicated mobile speed toggle and pointer-lock mode. Drag-look is the provided alternative.
- A separate downloadable in-app screenshot system or cloud save. An external review archive is generated as a delivery artifact, not stored in Git.

## Environment limitations

- Tested browser: software-rendered Linux Chromium only. Firefox, Edge, Safari, real Mobile Chrome and Mobile Safari were not tested.
- The 30–60 FPS real-device targets are unverified; the sandbox RAF samples were very slow and unstable. See PERFORMANCE.md.
- Default Playwright browser download host was blocked. An npm-distributed Chromium binary and its bundled runtime libraries made actual browser testing possible; no browser binaries are committed.
- Vercel connector was off. No Vercel project inspection, deployment or production replacement occurred. Arena previews are session-bound.
- The fixed Arena branch name prevented creation of `thalassara-v2`. Work stays on `arena/275a3eb8-thalassara`.

## Recommended review gate

Before merging for a public release: manually complete both routes on a real desktop GPU and phone; inspect cinematic travel from caves/roofed ruins; test Safari/Firefox; measure sustained frame times/memory; refine the procedural environment and fallback rendering. The current automated scene fixtures are valuable regressions, not a substitute for those checks.
