# THALASSARA V2 — stabilization delivery

## Open the experience

- Repository: https://github.com/designwithrahma/Thalassara
- Pull request: https://github.com/designwithrahma/Thalassara/pull/1
- Branch: `arena/275a3eb8-thalassara`
- Original checkpoint: `226e4e5c043388026ca645c61d98f2640eee7b8a`
- Arena production-build preview: https://5174-in29vkins2irqoudvno9c.e2b.app
- Arena development preview: https://5173-in29vkins2irqoudvno9c.e2b.app

Preview URLs were supplied by the running Arena environment, and both allowed-host responses were checked. They are session-bound, not permanent deployments. Vercel was not used. The final branch SHA is available from `git rev-parse HEAD` / the PR head; the delivery response records it after the final documentation commit.

## What is delivered

Actual source changes, not only a proposal: safer progression/camera lifecycle, frame-driven vault/clam synchronization, BVH swimming collision, position-anchored drag-look and inertia, keyboard/touch interaction, journal isolation/focus handling, validated saves and matching restored visuals, persistent preferences, recovery/confirmed restart, a restrained live-world title/interface and selective underwater rendering/kelp refinement.

Original narrative, all eight relics, five seal glyphs and independent treasure/reef rules are retained. Main has not been modified or merged. No force push, secret, browser binary, node_modules, baseline extraction or build directory is committed.

The review archive is a supplemental local delivery artifact containing tracked source/documentation/screenshots plus `dist/index.html`; GitHub remains the source of truth. The original checkpoint is recoverable from existing Git history. To inspect it without affecting this branch, use `git show 226e4e5c043388026ca645c61d98f2640eee7b8a:<path>` or `git archive`.

## Current stabilization verification

The independent follow-up audit starts at `878a2bd` and is documented in [FINAL_AUDIT.md](FINAL_AUDIT.md). It fixes modal/revisit handoffs, touch-look/blur/multitouch, audio preference routing, adaptive quality resets, swept-volume collision and solid-aware camera routing, Sun/tablet framing, chest timing, storage failure and recovery accessibility.

**Current checks: 19 unit tests and 27 browser tests passed**, including 168 camera-route pairs, five axe-scanned UI states and two production scenarios. Fresh lockfile install, types/lint/build and npm audit (0 findings) passed. Current single HTML is approximately 1.080 MB / 301 kB gzip. Readiness is **preview/review only**. The updated local artifact is `artifacts/THALASSARA-V2-polish-review.zip`; production HTML is inside it.

## Historical preceding-milestone verification

- Clean lockfile installation: pass.
- Strict TypeScript and ESLint: pass.
- Unit tests: 12 passed.
- Browser suites: 9 passed, including production smoke, actual cave sweeps, discovery reachability, progression/reload and the restart regression.
- Production build: pass; single HTML approximately 1.07 MB, 298 kB gzip.
- `npm audit`: zero reported vulnerabilities at verification.
- [Before/after and rendered views](REVIEW.md)
- [Detailed 50-scenario test matrix](TEST_REPORT.md)
- [Architecture](ARCHITECTURE.md), [audit/fix report](AUDIT.md), [credits](ASSET_CREDITS.md)

These browser tests combine real input/rendering with controlled scene fixtures. They are not a manual physical-device playthrough. Linux software Chromium was tested; Safari/Firefox/Edge/real phones were not.

## Performance — important qualification

At the plaza, the original sampled 143 calls / 234,885 triangles / 2,496 points; Low sampled 131 / 222,655 / 1,521. Short real-RAF software-render samples averaged approximately 1183 ms original and 417 ms Low with extreme stalls. Those observations do not certify sustained FPS or a stable speedup. The real-device 30–60 FPS target remains unverified. [Raw evidence and conditions](PERFORMANCE.md).

## Scope not complete

This branch does **not** finish the entire cinematic master brief. Notably: no comprehensive high-detail architectural/statue rebuild, external GLB/PBR pipeline, advanced postprocessing, universal shader fallback, complete creature obstacle avoidance, map or photo mode. Stabilization adds collision-routed camera travel for the tested structural geometry; this is not an exhaustive guarantee for all decorative/dynamic objects. Real-device performance, audio mixing, multitouch, accessibility and long-session resource profiling need further review. [Full honest status](KNOWN_LIMITATIONS.md).

## Review and merge

1. Open PR #1 and the preview; read `KNOWN_LIMITATIONS.md` before approving.
2. Test a fresh descent, F/click interaction, touch controls if available, journal/pause isolation, both progression routes, reload and restart.
3. Check the PR's remote CI separately from the passing local results. CI status is not assumed.
4. Perform real GPU/phone and additional browser checks before public release.
5. Merge the PR into `main` **only after explicit owner approval**. No automatic merge was enabled.
