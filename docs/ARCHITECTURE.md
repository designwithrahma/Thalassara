# Architecture and invariants

> Historical V2 milestone report. The later [final stabilization audit](FINAL_AUDIT.md) supersedes test counts and resolved limitations below.

## Lifecycle

`App` creates one `World` per effect and disposes it on cleanup. Build stages report percentages only when reaching real procedural preparation milestones, yielding to a frame between stages. After geometry, interaction placement, BVH construction and `compileAsync`, the render loop starts. Stage checks reject work after disposal. The title's CSS exit is the only presentation delay; it does not delay world preparation.

`World` still orchestrates the original environment modules. Navigation and save validation were extracted rather than replacing the original engine. This is an incremental refactor, not a full ECS or framework migration.

## State and input precedence

The observable `mode` gives priority to disposed/loading/intro, then overlay pause, critical sequence, inspection, tour, camera transition, then exploration/completed. React distinguishes journal and settings; both send `setOverlay(true)` to World. These underlying flags remain in the original class; a fully separate finite-state-machine library was not introduced.

| State | Allowed input |
|---|---|
| Loading/error | Recovery/reload only |
| Intro | Begin/continue |
| Camera transition / tour | Skip; tour toggle stops a tour |
| Reef/vault sequence | Skip finalizes earned reward |
| Inspection | Continue, journal, Escape; no swimming/world activation |
| Journal/settings | Focused DOM controls; no world movement, look or simulation |
| Exploration/completed | Swim, look, depth, interaction, journal, preferences, recovery |

Keys, pointer gestures, velocity and joystick axes are cleared when an overlay opens. DOM dialogs trap focus, handle Escape in capture phase and restore the previous connected control. There is no idle camera rotation.

## Camera ownership

Only one `Flight` can exist. Its promise resolves `true` on arrival or `false` on replacement, tour stop, explicit skip or disposal. Tours and critical discovery sequences have ownership tokens; after each await they check that token. Sequence failures release locks in `finally`; explicit skip applies earned visual progression before restoring input. All waiters belong to simulation time and are settled on disposal.

The door director waits on the actual frame-driven animation parameter, not a timeout. Hidden tabs and overlays stop simulation work, so neither animation nor director can overtake the other. Simulation dt is capped for numerical safety; performance measurement uses the uncapped elapsed interval.

Most cinematic paths retain authored interpolation and arcs. **They are not all navigation-routed**, unlike manual swimming. See limitations.

## Swimming and collision

Drag-look updates a short look target around the swimmer; OrbitControls remains only as an orientation/target adapter. Pan, zoom and default pointer bindings are disabled. Keyboard/touch motion accelerates toward a desired velocity and decays exponentially when released.

`Navigation` gathers static occluding/cast-shadow meshes once, builds `three-mesh-bvh` trees and broad-phase world-space boxes, then resolves movement with axis sliding and substeps no longer than 0.4 units. Rays include a 0.65-unit forward clearance. Terrain height clamps the floor; the normal city radius permits cave carve regions beyond the original boundary. Moved doors are raycast at their current transforms. This is a light sweep approximation, not a general-purpose rigid-body/capsule solver.

## Interaction and progression

All interactions use one picking path, a maximum range of 18 units, enabled-state checks and structural occlusion. Coral indices are stable because the same 208 seeded placements exist across device/quality variants. Low quality changes rendered density for nonessential creatures, never coral identity.

Relics and seals retain original IDs and lore. Counts are derived from entity flags/sets; corals increment only on first activation. Twelve corals commit pearl availability **before** starting the optional cinematic. Five seals are sufficient for vault progression regardless of reef/relic completion. Treasure completion leaves the world playable.

## Saving

`save.ts` validates unknown JSON into `SaveData` version 2. IDs are whitelisted/deduplicated; coral indices, vectors, settings and place metadata are bounded. Earned pearl/vault states are derived from validated objectives, not blindly trusted booleans. A treasure state is accepted only with five seals.

Stable poses are saved outside camera transitions, critical animations and inspections. Pending progression saves retain the preceding stable pose. Restore applies matching seal texture, relic flags, coral activations, clam lid, open door, treasure visibility and chest lid. Unknown versions/corruption fall back to a fresh expedition. Browser storage errors are nonfatal and produce one warning. Restart suppresses future writes before storage deletion to avoid visibility events recreating the old save.

Numeric pose validation does not prove a manually edited save is outside every triangle. There is no authentication or anti-cheat requirement.

## Rendering/audio/resource ownership

The existing merged geometry, instancing, seeded procedural textures, underwater caustics, marine snow, bubbles and ray shaders remain. Standard-material patches add wavelength-dependent distance absorption. Sky already provides an animated surface impression; no physical refraction framebuffer was introduced.

Quality settings control pixel ratio, shadows, rays, particle draw count and rendered fish instances. Auto reduces resolution after two three-second slow windows. Web Audio remains procedural, with persistent volume/mute settings and paused/hidden-tab handling. Context loss surfaces recovery instead of silently continuing.

World disposal releases BVHs, environment render target, scene geometries, shared material/texture sets, detail texture, renderer, controls, listeners, observer, RAF and pending waiters; AudioEngine clears the ambient and chord schedulers and closes its context. UI toast/intro timers are cleared separately by App. Long-duration GPU heap profiling has not been performed.

## Testing seams and build

`?debug` exposes World only under `import.meta.env.DEV`, allowing deterministic scene fixture tests. Production smoke explicitly verifies that it is absent. Tests advance simulation parameters directly for low-frame-rate sequencing and use real DOM/pointer/key actions for interaction assertions. They are not equivalent to a full manual device playthrough.

Vite keeps a single HTML artifact with relative base paths. No external art/font/audio files or API runtime are required. CI performs strict checks and browser regression and uploads evidence/build output; remote CI success is not assumed from the local result.
