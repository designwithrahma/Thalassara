# THALASSARA V2 — final stabilization audit

**Audit date:** 2026-12-04 (requested session date). **Readiness: preview/review only, not production-certified.**

This audit changes the existing V2, not its narrative or art direction. No production deployment or merge was performed. The earlier reports describe the preceding milestone; this document and `evidence/polish-*` take precedence for stabilization results.

## Scope, checkpoint and source of truth

- Repository: `designwithrahma/Thalassara`; audit baseline `878a2bde5b2a449aaaf2d7357094f959461b702e`.
- Status/history/remote were inspected and fetched before changes. Recoverable baseline archive: `artifacts/polish/starting-checkpoint.tar.gz` (local delivery); the same source remains in Git history.
- Arena fixes the session branch to `arena/275a3eb8-thalassara`. It was not possible to create/switch to the requested `thalassara-v2-polish`. Existing PR [#1](https://github.com/designwithrahma/Thalassara/pull/1) targets `main`; there was no separate V2 integration branch in the inspected remote history. This deviation was disclosed. No branch deletion, force push or merge.
- Implementation commits: `1aa0a7b` (input/modal/audio/collision/cinematic stabilization), `4ed1a14` (Sun seal, graphics recovery and regressions), `a94edaa` (capability-aware shader preparation). Documentation/evidence follow separately. Later verification fixes: `4ee4e23` / `09c2684` add CI diagnostic reporting/classification and current actions; `57462a8` raises journal section-count contrast after CI measured 4.48:1.
- Original eight relics, five glyphs, authored lore and deliberate descent story in `content.ts` remain unchanged. Reef and vault prerequisites remain independent.

## Audit and reproduction method

Reviewed source/configuration for World construction/build/frame loop/input/picking/sequences/save/restore/disposal; navigation; procedural scene builders/materials/shaders/creatures; Web Audio routing; React overlays/touch controls; Vite, lockfile, browser configuration and CI. Targeted baseline checks reproduced six issues before fixes. Source findings were then tested through additional unit/browser regressions, screenshots and direct scene checks rather than accepted from older completion claims.

The first six targeted baseline tests failed; all now pass. Later runs found an inaccessible journal scroll region, genuine low-contrast hints, an edge-on tablet and the Sun inspection endpoint inside the rock bank. The expanded 168-route matrix initially failed all twelve Sun destinations; the corrected authored inspection offset passes all 168 checks.

Some failed development runs were test-harness corrections rather than application defects: the new asynchronous chest needed fire-and-advance instead of awaiting it while RAF was frozen; touch tests needed a touch-capable context, not just a small viewport; the production test initially used a nonexistent tablet title. Axe initially sampled journal fade-in opacity; after waiting for the animation it still found genuine 3.35:1 / 3.92:1 contrast failures, which were fixed. These were not resolved by disabling accessibility rules or weakening assertions.

## Defect register — fixed

P0 = catastrophic/data loss/security; P1 = major control/progression failure; P2 = usability/visual/reliability; P3 = minor. Severity is impact-based, not a claim that every issue affects every device.

| ID | Severity | Reproduction / observed failure | Root cause | Fix | Verification / status |
|---|---|---|---|---|---|
| POL-01 | P1 | Discover a relic, close its story, open journal, press Revisit: journal closed but no story opened | React overlay effect ran after the callback; World still rejected focus while paused | Synchronous overlay handoff before revisit; one mutually exclusive panel state | Journal Revisit browser regression; production UI revisit; **fixed** |
| POL-02 | P1 | Press J during a relic story: two modal dialogs existed | Independent journal/reveal booleans and inconsistent opening paths | Central panel opening dismisses the story and cancels its inspection flight before pausing; inert background | Exactly one dialog regression and focus containment; **fixed** |
| POL-03 | P1 | Touch drag with valid client coordinates but zero movementX/Y did not turn the camera | Touch-look depended on mouse-relative motion fields | Track owner pointer client-coordinate deltas; retain drag history so returning to the origin cannot become a tap | Zero-movementX regression, real mouse drag and drag suppression; **fixed** |
| POL-04 | P1 | Lose window focus while swimming/dragging: joystick, pointer ownership and down state remained active | Blur only cleared keyboard keys | Shared input reset on blur/visibility/modal/sequence handoff; component resets and unmount cleanup | Assert all axes/ownership reset; **fixed** |
| POL-05 | P2 | Hold joystick and ascend with separate pointers, release only one: old handlers could zero unrelated axes | Depth and stick each emitted an entire replacement vector | Independent stick axes and depth-pointer map; correct cancel/lost-capture handling; keyboard depth activation | Simultaneous pointer regression plus touch emulation; **fixed** |
| POL-06 | P2 | After Auto lowers DPR, change only volume: DPR jumped back to its initial value | Every applySettings recomputed resolution | Reinitialize adaptation only when quality actually changes (or during construction) | Force adapted DPR .75, change volume, assert unchanged; **fixed** |
| POL-07 | P2 | Pause left AudioContext running; ambient reverb bypassed ambient level; active effect sends were not uniformly rescaled | Master gain used for pause, combined wet buses and per-note preference multiplication | Suspend/resume context for pause/visibility, separate ambient/effects wet/dry buses, live bus gains | Context suspended/running and gain-ramp checks; **fixed at graph/state level**; listening remains unverified |
| POL-08 | P2 | Change mute through settings, then keyboard/HUD could disagree with checkbox | Separate React mute and settings states | Settings is the single preference source; ref avoids stale shortcut closures | Cross-control mute regression; **fixed** |
| POL-09 | P1 | Centre-line collision rays could miss camera-grazing corners; cinematic arcs did not check intervening solids | Directional probes and direct interpolation without camera volume | Swept sphere/capsule-vs-BVH triangles, world AABB broad phase, axis sliding; on-demand visibility routing for every flight; validate optional arc segments | Corner/slide/route unit regressions, both cave routes, closed door, 8 tour legs, 168 cross-location routes; **fixed for tested paths**, not a proof of all possible geometry |
| POL-10 | P2 | Sun seal inspection destination was enclosed by the rear church rock bank; new route matrix correctly refused it | Authored 4.2-unit offset landed in obstructed space | Inspect the unchanged glyph from the nearby clear gap; share symbol framing between anchors and actual inspection | 168 routes: 12 Sun failures before, zero after; normal gameplay progression passes without route warnings; **fixed** |
| POL-11 | P2 | Treasure story appeared while chest lid had only begun moving; skipping could leave an intermediate visual state | Narrative was not awaiting lid animation | Await frame-driven lid completion; explicit opening state and skip settlement | Full progression, no early dialog, skip yields lid -1.35 / chestT 1 / unlocked input; **fixed** |
| POL-12 | P2 | Numeric-valid but out-of-world saved view restored outside safe water; denied restart could silently reload the same save | Pose bounds alone; removeItem failure swallowed | Validate restored view against floor/world/collision surface clearance, preserve rewards and recover home; report failed erase instead of reloading | Out-of-world pose retains one relic; quota warning; denied erase keeps current session; corrupted-save/restart regressions; **fixed for tested cases** |
| POL-13 | P2 | Empty journal records scrolled by mouse but were not keyboard-focusable; hint text measured below 4.5:1 | No focusable scroll region; low-alpha text | Named tab-focusable records/story regions; increase only failing journal text contrast | Axe selected WCAG A/AA rules: zero violations across 5 tested states; **fixed in scanned states** |
| POL-14 | P2 | Oracle’s Tablet appeared as a thin vertical line during inspection | Its front plane was perpendicular to the inspection direction and continued spinning | Face the inscribed plane toward inspection water and hold orientation while its story is open | Dot product > .95, stable rotation regression, rendered readable tablet; **fixed** |
| POL-15 | P2 | Unsupported parallel shader extension produced startup warnings | compileAsync queried an optional unavailable extension | Feature detection chooses synchronous compile when unavailable; explicit info diagnostic, existing shader-error recovery retained | Normal desktop/progression now require zero console errors **and unexpected application warnings**; screenshot driver readback stalls are retained separately; **fixed**, no console filtering |
| POL-16 | P2 | Graphics recovery had no dedicated focus containment; fullscreen denial disappeared silently | Error panel did not use shared dialog semantics; swallowed fullscreen promise | Focus-contained reload-only recovery; inert/hide unrelated controls; report fullscreen denial | Context-loss handler/reload control/disposal regression; fullscreen rejection UI implemented, native fullscreen device test unavailable; **fixed/hardened** |

Additional hardening: safe-water return falls back to an explicit recovery reposition if a path cannot be found; journal cannot reveal an undiscovered relic via its public helper; moved vault collider bounds are refreshed; paused/hidden audio scheduling is stopped; AudioContext construction failure allows silent continuation; reduced-motion preference also controls DOM transitions; disposed development inspectors no longer retain the World. These are not all claimed as separately baseline-reproduced defects.

## Independent CI findings and resolution

GitHub CI initially rejected Chromium's `GL Driver Message … GPU stall due to ReadPixels` screenshot diagnostics as application warnings. These were not silently filtered or suppressed: `consoleAudit.ts` now records the exact narrow driver diagnostic verbatim to the transcript and structured test annotations. All console errors and every other warning remain fatal in the audited desktop/progression suites. Two unit tests guard that classification. The driver stalls remain performance evidence and part of the preview-only readiness decision.

The next independent run caught one remaining genuine journal contrast failure: section counts at 4.48:1 versus the required 4.5:1. `57462a8` increases their contrast margin; no axe rule was disabled. CI actions were updated from deprecated Node20-based v4 releases to the inspected current v7 releases. GitHub annotation reporting makes future failures readable through checks even when redirected log storage is inaccessible from this sandbox.

The final **push CI run [47470704760](https://github.com/designwithrahma/Thalassara/actions/runs/47470704760) passed** on `57462a8c2837a573d0348819d74422a3b6aa25c5`: install/check/browser/artifact steps all succeeded. [Run metadata](evidence/polish-ci-run.json), [successful summary annotation](evidence/polish-ci-annotations.json), [initial driver failure](evidence/polish-ci-initial-driver-failure.json), [contrast failure](evidence/polish-ci-contrast-failure.json). Documentation-only follow-up commits do not change the verified runtime or test logic.

## Final verification

Verified implementation: `57462a8` and preceding commits. Documentation-only follow-up does not change runtime.

| Gate | Result |
|---|---|
| Lockfile install | `npm ci` passed; 219 audited packages |
| TypeScript / lint | `npm run typecheck`, `npm run lint`: pass |
| Unit tests | **19 passed**, 4 files (save, volume collision, camera routing, diagnostic classification) |
| Browser tests | **27 passed**, 1 worker, **7.4 minutes** sandbox; independent GitHub CI **27 passed / 4.3 minutes**, complete job 4m53s |
| Selected axe rules | Zero violations in title, HUD, journal, settings, relic story; WCAG2 A/AA + WCAG2.1 AA tags |
| Gameplay | All 8 relics, all 5 seals, 12 unique coral activations, repeat protection, clam/pearl, door, chest, continued exploration, complete reload |
| Interruption | Tour/reef race, cancellation promises, earned reward retention, chest skip, overlay/input isolation |
| Geometry | Both actual cave centerlines; closed door blocks / open door passes; 13 discovery reachability checks; 168 routed inspection/home pairs from 12 starting views |
| Production | Built single HTML loads/descends/pauses without debug hook; separately restored complete fixture uses real journal/revisit/settings UI, no debug access or console errors |
| Build | Single HTML ~1.080 MB / ~301 kB gzip (exact size/hash in delivery manifest) |
| Security | `npm audit`: **0 reported vulnerabilities**; not an independent penetration test |
| Preview | Dev 5173 and built output 5174; session-bound, not deployment |

Final logs/raw results: [browser JSON](evidence/polish-browser-results.json), [browser transcript](evidence/polish-browser.txt), [check log](evidence/polish-check.txt), [baseline regressions](evidence/polish-baseline.txt), [quality/CPU measurements](evidence/polish-measurements.json), [actual RAF/CPU comparison](evidence/polish-live-performance.json), [npm audit](evidence/polish-npm-audit.json).

### Exact browser and sizes

Linux x86_64 Headless Chromium **158.0.8127.0**, Playwright **1.65.2**, ANGLE Vulkan **SwiftShader**, device scale factor **1**, default **960×600**. Tests use `/tmp/chromium` and `/tmp/al2023/lib` in this restricted sandbox; normal CI installs Playwright Chromium. Touch context: `isMobile:true, hasTouch:true`, **390×844**. No physical phone.

Responsive checks (15 sizes): **320×568, 360×640, 360×800, 375×667, 390×844, 414×896, 430×932, 768×1024, 820×1180, 1024×768, 1280×720, 1366×768, 1440×900, 1920×1080, 2560×1080**. These verify no horizontal document overflow and operable settings at each size, not pixel-perfect review of every story/state at every size.

Browser tests actually render WebGL, use mouse/keyboard/DOM pointer events, and inspect UI/console. For determinism on very slow SwiftShader, most dev tests freeze RAF between screenshots and explicitly advance director/door/lid frames or stage known poses. Production tests have no `__world` hook. Full progression uses direct development scene fixtures for collection; it is **not a claim of a complete unaided keyboard-only manual playthrough**, nor an entire production playthrough earned without fixtures.

## Performance and visual inspection

At fixed plaza after shadow preparation, Auto/Medium/High/Ultra at DPR1: **143 calls / 234,885 triangles / 2,496 points**; Low DPR .7: **131 / 222,655 / 1,521**. High/Ultra are capped by DPR1, so distinct high-DPI costs were not measured. Content counts are unchanged from the previous milestone. Low disables shafts/shadows; all presets preserve interactions.

Live-scene navigation micro-sample: 2,000 identical unobstructed moves, baseline 878a2bd **72.2 ms total**, new volume sweep **32.9 ms total**. This is a narrow CPU observation, not a whole-game speedup. Final separate 500-call run averaged **.0308 ms/resolve**. Eight plaza route plans took approximately **.2–4.1 ms**; the 168-pair stress matrix had a **62.4 ms** worst single plan in the final sample (earlier valid-route runs reached 72.3 ms). Routing can cause a brief main-thread hitch; it is on-demand rather than per-frame.

Actual running-world Low RAF sample: 4 warm-up intervals discarded, 24 retained; **mean 465.95 ms, median 16.7 ms, p95 2866.6 ms**, extreme software-render/compositor stalls. The sandbox does **not** meet the 30–60 FPS target. Prior milestone 12-interval Low mean was 416.66 ms under the same broad environment, but different short samples/variance prohibit an improvement or regression ratio. Command submission timing is not used as FPS. See [performance report](PERFORMANCE.md).

Reviewed actual screenshots for title/descent, city landmarks, both reefs, grotto, relic/seal/pearl, vault/chest, complete reload, journal/settings/mobile. Fixed the edge-on tablet; preserved the original low-poly city, cool abyss palette, warm discovery cues and authored procedural creatures. Known faceting, simplified treasure forms and creature/architecture intersections are not disguised as final photorealistic polish.

## Evidence gallery — actual captures

All requested 16 states are supplied; most use Low, 960×600 with controlled simulation; mobile is 390×844. [Gallery](REVIEW.md). Screenshots are real WebGL renders, not generated artwork. Accelerated fixtures can show multiple toast messages that would expire during normal wall-clock travel.

| Requested state | Capture |
|---|---|
| Title | [Title](screenshots/after-title.jpg) |
| Descent | [Descent](screenshots/after-descent.jpg) |
| Plaza | [Plaza](screenshots/after-plaza.jpg) |
| Temple | [Temple](screenshots/after-temple.jpg) |
| Colossus | [Colossus](screenshots/after-colossus.jpg) |
| Reef | [Southeast reef](screenshots/after-reef.jpg) |
| Relic | [Readable tablet](screenshots/after-relic.jpg) |
| Seal | [Seal](screenshots/after-seal.jpg) |
| Cave | [Grotto interior](screenshots/after-cave-interior.jpg) |
| Pearl | [Pearl awakening](screenshots/after-pearl.jpg) |
| Vault | [Vault](screenshots/after-vault.jpg) |
| Treasure | [Treasure narrative](screenshots/after-treasure.jpg) |
| Journal | [Journal](screenshots/after-journal.jpg) |
| Settings | [Settings](screenshots/after-settings.jpg) |
| Mobile | [Touch HUD](screenshots/after-mobile.jpg) |
| Completion | [Completed, continued exploration](screenshots/after-completion.jpg) |

## Outstanding issues / explicit release blockers

No P0 was reproduced. Tested control/progression P1 findings above are fixed, but that does not establish that all P1 defects have been found.

| ID | Priority / status | Remaining work / evidence boundary |
|---|---|---|
| OPEN-01 | Release verification blocker | Real desktop GPU, laptop and phone sustained performance/thermal/memory testing unavailable. Software renderer exhibits severe stalls. No public-release FPS certification. |
| OPEN-02 | Release verification blocker | Safari, Firefox, Edge, Mobile Safari/Chrome physical devices, native multitouch, audio output and fullscreen not tested. Emulation cannot replace these. |
| OPEN-03 | P2 known visual/behaviour limitation | Procedural fish/mantas/jellies lack comprehensive structural obstacle avoidance and may intersect architecture. No arbitrary creature replacement, hiding, or unverified flocking rewrite was introduced in stabilization. |
| OPEN-04 | P2 robustness limitation | Camera routing covers tested static structural meshes and dynamic door, not all decorative/transparent/creature geometry. No general point-in-closed-polyhedron test for every manually forged inside-solid save. Swept volume tests stop crossings from valid water, not arbitrary external state injection. Safe return is provided. |
| OPEN-05 | P2 fallback limitation | Context loss uses explicit reload, not automatic reconstruction. Shader diagnostics/recovery and sync warmup exist, but no universal alternate low-complexity water renderer for unsupported shader hardware. Handler simulation is not a physical GPU reset. |
| OPEN-06 | P2 usability/performance | Auto only reduces quality; High/Ultra mostly differ in resolution. Worst observed route planning exceeded a frame budget. Consider cached/worker planning only after target-device profiling. |
| OPEN-07 | Accessibility verification gap | Axe/focus/keyboard/reduced-motion checks do not certify WCAG compliance or nonvisual 3D navigation. Screen reader, switch input, high zoom, colour-vision and physical reduced-motion review remain. Ambient water/creature movement remains. |
| OPEN-08 | Long-session verification gap | Resource disposal/flight/audio settlement tested; repeated long-duration GPU/JS/audio heap stability not certified. Audio buses verified programmatically, not subjectively mixed with speakers/headphones. |
| OPEN-09 | Deployment/process constraint | Vercel is off; no Vercel inspection/deployment and no production overwrite. Arena branch/PR target differs from requested naming because branch is fixed and no V2 integration branch was available. |

## Review instructions

1. `npm ci && npm run check`; serve `npm run preview -- --host 0.0.0.0 --port 5174`.
2. In another terminal, `npx playwright install chromium` then `npm run test:e2e` (dev server is started/reused on 5173). In this sandbox use `CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023/lib npm run test:e2e`.
3. Start a fresh expedition; test WASD/depth/look/F, open a found relic through journal, press J while in its story, test pause/mute/Auto changes.
4. Complete both independent routes manually on actual target devices. Inspect Sun framing, cave entry/exit, vault wait, chest completion, skipped/reloaded rewards and continued movement.
5. Compare gallery to live build, measure real frame times/memory, and complete cross-browser/accessibility/audio checks before approving a public release. PR remains open for review, not auto-merged.
