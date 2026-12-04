# Changelog

## 2.0.0 review branch — 2026-12-04

### Gameplay and lifecycle
- Fix pearl awakening's active-tour token race; earned rewards survive cinematic interruption.
- Replace vault/clam real-time waits with actual animation completion predicates.
- Settle cancelled/replaced/disposed flights and release critical locks after sequence errors.
- Replace cave-breaking global target clamp with swimmer boundary exceptions for the real tunnel layout.
- Add BVH-assisted structural swimming collision, substeps and sliding.
- Add position-anchored drag-look, swimming inertia, keyboard F interaction and 18-unit interaction range.
- Reject non-primary, drag-return, cancelled and multi-pointer discovery gestures.
- Stop background movement and simulation under blocking overlays; remove idle rotation.
- Fix Tablet proxy masking the Wave seal.

### Persistence and interface
- Add validated version-2 local saves with stable coral IDs and matching restored visual state.
- Save discovery progress, places, safe stable pose, graphics/audio/motion/sensitivity settings.
- Add continue expedition, confirmed restart and safe return; prevent deleted saves resurrecting during reload.
- Revise title, HUD, journal and inspection surfaces; preserve original lore.
- Add focus containment/restoration, touch swimming/depth/action controls, pause/settings and conditional fullscreen.
- Show scene-derived compass heading/depth and recorded locations.
- Remove viewport zoom restriction and external font dependency.

### Rendering/audio
- Refine oversized kelp silhouette/palette and protect the opening view.
- Add wavelength-dependent distance absorption to underwater materials.
- Add graphics resolution presets, low particle/fish budget, and real-frame-time adaptive downshift hysteresis.
- Add persistent audio mix controls and paused audio state; clear recurring chord timer on disposal.
- Release environment target, materials/textures, BVHs, event listeners and pending waiters.
- Surface shader/context failures with diagnostics and reload recovery.

### Engineering
- Preserve single-file Vite static build; relative base paths and Arena host allowlist.
- Add TypeScript/lint/unit/browser scripts and CI workflow.
- Add save, collision, progression, cancellation, reachability, resize/touch and production regressions.
- Record actual screenshots, workload/timing observations and remaining scope in documentation.

This is an incremental review release, not completion of all cinematic/environmental goals. See `docs/KNOWN_LIMITATIONS.md`.
