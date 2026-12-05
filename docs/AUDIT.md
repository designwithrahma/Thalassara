# Source audit and corrective work

> Historical V2 milestone report. The later [final stabilization audit](FINAL_AUDIT.md) supersedes test counts and resolved limitations below.

Date: 2026-12-04. Repository verified with `git remote -v` and `gh repo view`: `designwithrahma/Thalassara`, default branch `main`. `git fetch origin` completed. Both original HEAD and fetched `origin/main` were `226e4e5c043388026ca645c61d98f2640eee7b8a`; the worktree was clean. One original upload commit was present. No changes were merged from another branch or existing work overwritten.

Arena mandates `arena/275a3eb8-thalassara`; creating/switching to the requested `thalassara-v2` was not permitted. The original commit remains the recoverable source checkpoint. `main` has not been pushed to or rewritten.

## Original implementation

Approximately 6,400 lines, React 19, TypeScript, Three.js r187, Vite 7, Tailwind 4, single-file build. Procedural architecture already included damaged temple columns, distinct hall/church silhouettes, statues, merged stone batches, cave shells, five coral varieties, fish instancing, manta/jelly animation, textured materials, sunlight caustics, particles and Web Audio. Those systems were not replaced with placeholders.

Original `npm ci`, strict TypeScript and build succeeded. Original HTML: 975,858 bytes (975.86 kB), gzip approximately 268.81 kB. The app was run and baseline title/plaza screenshots captured. Lack of TypeScript errors did not prove progression correctness.

## Findings addressed

| Finding | Change | Evidence |
|---|---|---|
| Pearl token allocated before `stopTour()` invalidated it | Stop old tour before owning new sequence; commit earned reward before optional camera work | Tour/12-coral regression; cancellation and reload tests |
| Control locks vulnerable to errors/cancellation | Boolean completion result for flights, settled replacement/disposal, sequence guards, catch/finally cleanup, skip finalization | Controlled interruption tests |
| Vault waited 7.4 real seconds while animation used capped deltas | Frame-driven predicate waits on `doorT >= 1` | Vault remains locked at intermediate frames, enters after door completion |
| Clam completion also depended on wall clock | Frame predicate on `clamT` | Twelve-coral sequence and interruption tests |
| Wait timers/intervals and recursive pearl retry timers | Simulation-owned predicate waiters, no polling intervals | Source audit; disposal resolves pending waits |
| Fixed target radius 84 cut off cave chambers | Swimmer-based boundary with world-space cave exceptions | Real cave sweeps: grotto and open vault paths unobstructed |
| No structural swimming collision | AABB broad phase + BVH triangle sweeps, 0.4-unit movement substeps, axis sliding and floor restriction | Wall unit tests; real closed door blocks route |
| Orbit pan/zoom/auto-rotation conflicted with swimming | Position-anchored drag-look, damped swimming velocity; removed pan/zoom and idle turn | Keyboard/drag browser tests |
| Journal left active keys/world controls running | Clear keys, pointers, velocity and touch axes on overlays; pause simulation | Overlay isolation regression |
| Right button could enter click handler | Validate primary button and pointer ID, reject multitouch/drag-return; capture/cancel handling | Right-click, drag and touch tests |
| No keyboard interaction | Central aim + F with same occlusion/proximity checks | Actual aimed amphora discovery test |
| All-purpose relic hit spheres intercepted the Wave glyph | Reduced relic proxy radius; retained generous mobile scaling | All 13 discoveries checked through collision-reachable rays |
| No persistence | Versioned validated local save, stable cross-device coral IDs, visual restoration | Unit validation; full discovered-state browser reload |
| Restart immediately resurrected deleted saves during reload | Disable writes before clearing storage/reload | Test initially reproduced failure, then passed after fix |
| Adaptive FPS used simulation-clamped dt (misreported low frame rates) | Sample real elapsed intervals, with sustained-window downshift | Source correction; software-render evidence documented separately |
| Partial cleanup | Dispose scene geometry/materials/textures, PMREM target, BVHs, audio chord timer, RAF/listeners/observers; clear UI timers | Source audit; React StrictMode exercised by browser startup |
| Compile failures silently ignored | Shader error diagnostics and explicit recovery message | Error-path source audit; normal browser shaders compile without console errors |
| Context loss/unsupported WebGL could leave blank scene | Recovery overlay, saved discoveries, reload path | Simulated context event and production smoke |
| External font requests failed in restricted preview | Removed font network dependency; use system serif/sans families | Production load has no failed external resources |
| Preview host rejected by Vite | Restrict allowlist to Arena `.e2b.app` suffix | Actual preview-host HTTP 200 |

## Art/UI changes actually made

The title now reveals the live city behind an editorial story-led composition, with subdued gold accents, legible system typography and genuine build-stage progress. Excessive card roundness, gradients and blur were reduced. The journal is a field record rather than a tile dashboard. New preferences, safe recovery, focus containment, restart confirmation and touch swimming were added. Measured heading/depth and recorded places now appear in the HUD/journal. Oversized kelp that obstructed the opening view was tapered, narrowed, shortened and recoloured. Underwater standard materials now attenuate warmer wavelengths with distance.

This is refinement of the existing world, not a claim of a complete high-detail reconstruction. See limitations for missing cinematic navigation routing, richer assets, advanced creature avoidance and shader fallback.

## Security/repository hygiene

`npm audit` and `npm audit --omit=dev`: zero reported vulnerabilities at verification. No credentials, model downloads, tracking, remote asset requests or new backend. All dependencies use the committed lockfile. Generated builds, browser binaries, node_modules, temporary baseline extraction, test artifacts and Python tooling are ignored. Small rendered JPEG evidence is intentionally tracked in `docs/screenshots`.

External skill repository listings were inspected using GitHub API. The actual `anthropics/skills` frontend-design guidance was read and applied manually (subject-led composition, restrained motion, deliberate typography). No external skill scripts were installed or executed. Three.js implementation uses the installed r187 modules and bundled typings/source; no version-ambiguous CDN examples were added.
