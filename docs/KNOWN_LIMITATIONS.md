# Known limitations and outstanding verification

**Current status: ready for preview/review only, not production-certified.** The [final stabilization audit](FINAL_AUDIT.md) is the authoritative bug register and evidence report. Passing automated fixtures does not prove every defect has been found.

## Stabilization now exercised

- Original city, lore, eight relics, five seals and independent coral/pearl vs vault/chest routes preserved.
- Journal/story/settings handoffs, keyboard focus/input isolation and single-source mute preference.
- Touch-look without mouse-relative motion fields; focus-loss reset; independent joystick/depth pointer ownership.
- Swept camera-volume structural collision, cave boundaries, dynamic vault collider and collision-routed transitions.
- Eight tour legs and 168 camera route pairs from twelve starting views; closed/open door, all thirteen discovery inspection rays.
- Frame-complete chest narrative/skip settlement, earned reward retention, complete reload restoration, continued exploration.
- Storage quota/denied erase/out-of-world pose recovery; readable tablet and Sun framing.
- Live audio bus configuration and pause/resume; capability-aware shader warmup; explicit focus-contained graphics recovery.
- **19 unit and 27 browser tests passed**. Axe selected WCAG A/AA rules found no violations in five scanned UI states. Fifteen viewport sizes received overflow/settings interaction checks.

These checks use software Chromium and controlled scene fixtures; see the audit for the distinction between actual inputs, staged poses, frame-driven progression and production smoke/restore tests.

## Known remaining limitations

- **Target-device performance is unverified.** Actual sandbox Low RAF intervals have severe stalls (24-frame mean ~466 ms, p95 ~2867 ms). This environment does not meet the 30–60 FPS target. It is not representative enough to certify a real GPU or phone. Route planning is on demand but the 168-pair test observed one plan 62.4 ms in the final sample (earlier valid-route runs reached 72.3 ms).
- **Physical devices / cross-browser:** only Linux Chromium/SwiftShader was tested. Safari, Firefox, Edge, real Mobile Chrome/Safari, multi-finger device use, notches/browser chrome, fullscreen permission transitions and thermal/battery behaviour remain unverified.
- **Creatures:** original procedural fish/manta/jelly behaviours lack comprehensive architecture avoidance and may intersect solids. No creatures were hidden to mask this.
- **Collision/routing:** swept volume checks cover registered structural meshes and the moving vault door, not every decorative/transparent/creature object. Tested routes are collision checked; arbitrary manually forged inside-solid poses are not completely classified by a general closed-volume test. The planner can refuse an unrouteable transition and safe return provides recovery; arbitrary geometry/path combinations are not exhaustively proven.
- **Audio:** mix graph, live gains and pause/suspend verified programmatically. No subjective listening/mixing or physical autoplay/device interruption assessment was possible. Procedural sound and water ambience remain the original foundation.
- **Lifecycle:** disposal removes canvas/listeners, settles flights/waits and closes audio; these paths are tested. Sustained repeated-session JS/GPU/audio heap trends have not been measured.
- **Graphics fallback:** context loss has a reload recovery path, not automatic reconstruction. The handler was simulated, not a physical GPU reset. Unsupported parallel compilation uses synchronous warmup. Failed water shaders report diagnostics/recovery, but no universal replacement low-complexity shader pipeline exists.
- **Accessibility:** DOM axe/focus/keyboard/reduced-motion checks are not WCAG certification or proof of nonvisual 3D playability. Screen reader, switch input, high zoom and colour-vision testing remain. Reduced motion changes camera arcs/duration/shake and DOM transitions; ambient water/creature motion continues.
- **Quality tiers:** Low reduces particles/fish, shadows/shafts and DPR. Medium/High/Ultra mostly differ in resolution; High/Ultra were capped by DPR1 in this sandbox. Auto lowers quality but does not restore it upward.
- **Visual scope:** original low-poly procedural architecture/statues/caves/reef remain, with faceting, simplified treasure geometry, repeated forms and occasional intersections. This audit is stabilization, not an arbitrary world remodel or photorealistic replacement. No elaborate separately authored finale, GLB/PBR pipeline, screen-space bloom/AO or physical water surface was added.
- Optional map/photo mode, configurable key bindings, mobile speed toggle, pointer lock, cloud save and zone-based progressive loading/LOD remain outside the implemented scope. Drag-look is the provided alternative to pointer lock.

## Process/deployment constraints

- Vercel is off. No project inspection, deployment or production replacement occurred; Arena previews are session-bound.
- Arena fixed branch `arena/275a3eb8-thalassara`, preventing creation of requested `thalassara-v2-polish`. Existing PR #1 remains open to `main`; no separate V2 integration branch was available and no merge was performed.
- Default Playwright download host was blocked in this sandbox. npm-distributed Chromium plus runtime libraries enabled real rendering. Browser binaries, node_modules and build output are not committed; the local review archive includes the actual production HTML.

## Release gate

Manually finish both routes on real desktop and phone hardware, inspect transitions from cave/ruin states, measure sustained frame time/memory, test browser/audio/fullscreen failure modes and complete assistive-technology review. Resolve any target-device P0/P1 findings before declaring a public production release.
