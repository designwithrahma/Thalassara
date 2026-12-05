# Actual performance observations

Date: 2026-12-04. These are **sandbox observations, not desktop/mobile certification**.

## Environment

- Linux x86_64 sandbox, 2 logical CPUs, reported Intel Xeon @ 2.60 GHz, KVM.
- Headless Chromium 158.0.8127.0, Playwright; 960 × 600, device scale factor 1.
- ANGLE Vulkan SwiftShader (software renderer), **not a physical GPU**.
- Original build recreated from checkpoint `226e4e5c043388026ca645c61d98f2640eee7b8a`; V2 served by Vite.
- Fixed plaza camera `(0,15,58)`, looking at `(0,4,-8)`.
- Short, isolated samples; not a sustained exploration benchmark.

## Rendering workload

Single camera view, after initial shadow preparation:

| Metric | Original | V2 Low | V2 Medium |
|---|---:|---:|---:|
| Draw calls | 143 | 131 | 143 |
| Triangles | 234,885 | 222,655 | 234,885 |
| Points | 2,496 | 1,521 | 2,496 |
| Line primitives | 1,536 | 1,536 | 1,536 |
| Renderer geometries in that sample | 156 | 155 | 155 |
| Textures | 16 | 16 | 16 |
| Pixel ratio | 1 | 0.7 | 1 |

High was also sampled but the device's DPR=1 capped its resolution to the same size as Medium. It is **not** evidence of testing High on a high-DPI GPU. View-dependent counts vary greatly (the grotto screenshot reports far fewer calls due to culling).

Raw measurements: [performance.json](evidence/performance.json). Synchronous `renderer.render()` + `gl.finish()` command-side averages were roughly 2–3 ms, but the later compositor/RAF samples were much slower. **Do not turn command submission timings into FPS claims.**

## Actual RAF sampling

A separate run resumed each world's real loop. Four warm-up frame intervals were discarded, then twelve intervals collected:

| Run | Mean interval | Approximate rate over this short sample |
|---|---:|---:|
| Original | 1183.28 ms | 0.85 frames/s |
| V2 Low | 416.66 ms | 2.40 frames/s |

Raw intervals: [frame-sampling.json](evidence/frame-sampling.json). Both samples include long stalls and extreme variance; V2 Low includes 16.7 ms intervals followed by 1.47 s / 3.27 s stalls. They **do not establish a stable improvement ratio**. They demonstrate that this software-rendered sandbox does not meet the 30–60 FPS target and is unsuitable for certifying real-device performance. Browser correctness tests therefore freeze continuous rendering between actual screenshots and explicitly drive simulation frames.

## Build size

Original single HTML: approximately 975.86 kB / 268.81 kB gzip. V2 after implementation: approximately 1,069.88 kB / 298.09 kB gzip. BVH/navigation and UI reliability add code; there is no claim of bundle-size reduction. Procedural art/audio avoid separate asset downloads. Dev-only browser/testing packages are not bundled into the app.

## Implemented optimizations

- Retained original merged architecture, creature/coral instancing, seeded textures, particle systems and shared uniforms.
- BVHs accelerate structural raycasts; AABB broad phase reduces collision triangle work.
- Low preset: DPR 0.7 cap, no shadows/light shafts, 35% snow draw count, 55% rendered fish count.
- Other DPR caps: Medium 1, High 1.5, Ultra 2; always bounded by display DPR.
- Auto begins at a conservative mobile/desktop cap and uses **real elapsed**, not simulation-clamped dt. Two sustained slow three-second windows are needed to lower resolution; no rapid up/down oscillation.
- Hidden tabs and blocking overlays skip rendering/simulation; resume resets timing.
- Interaction hover raycasts remain throttled to approximately 90 ms.
- Scene disposal releases geometry, materials, textures, BVHs, environment target and render context.

## Outstanding performance work

Real GPU/laptop/phone benchmarks, thermal/battery tests, GPU timer queries, long-session memory profiling, spatial creature obstacle avoidance, distance LOD, progressive/zone loading and advanced post-processing budgets remain unverified or unimplemented. Auto currently only lowers resolution and does not increase it after recovery. Medium/High/Ultra chiefly differ by resolution; there is no separate advanced Ultra effects pipeline.

## Stabilization follow-up (baseline `878a2bd` → `57462a8`)

See [FINAL_AUDIT.md](FINAL_AUDIT.md) and the new [quality/CPU JSON](evidence/polish-measurements.json) / [live RAF JSON](evidence/polish-live-performance.json). This section supersedes any older size/count claims above for the current revision; the original measurements remain historical evidence.

- Final single HTML: **1,079,836 bytes**, reported **301.15 kB gzip**. No runtime accessibility-test dependency is included.
- Repeated fixed-plaza rendering after shadow warmup: Low remains 131 calls / 222,655 triangles / 1,521 points; all other presets at DPR1 remain 143 / 234,885 / 2,496. High/Ultra high-DPI behaviour is not measured by this sample.
- Live-scene CPU-only comparison, 2,000 identical small plaza moves: prior directional navigation **72.2 ms total**, new swept-volume navigation **32.9 ms total**. One narrow micro-sample, not whole-game FPS or guaranteed speedup. Static collider world transforms/AABBs are cached; dynamic door transforms update when moved.
- Final separate sample: 500 navigation calls averaged **.0308 ms**. Eight plaza path queries ranged **.2–4.1 ms**. Expanded 168-pair routing max was **62.4 ms** in the final sample (earlier valid-route samples reached 72.3 ms), so occasional route-planning main-thread hitches remain a profiling concern. The planner runs on transitions, not every frame.
- Real running Low world, 960×600: four warm-up RAF intervals discarded, then **24 intervals**, mean **465.95 ms**, median **16.7 ms**, p95 **2866.6 ms**. These compositor/software-renderer stalls make the sandbox unsuitable for FPS certification. The prior twelve-interval Low mean 416.66 ms is not a controlled enough comparison to assert a regression or stable improvement.
- Unrelated settings now preserve Auto's adapted DPR. Paused/hidden audio suspends, and paused/hidden rendering still stops. Neither this change nor low command-submission timing proves target-device frame-rate compliance.

Standard Chromium CI also reports `GPU stall due to ReadPixels` during screenshot capture. These driver diagnostics are retained verbatim in test transcript/structured annotations, not hidden or presented as application exceptions. Their presence reinforces the need for real performance profiling.

The final review remains **preview-only** pending real-device sustained CPU/GPU/frame-time/memory and thermal/battery measurements. No fabricated 60 FPS result or Lighthouse-equivalent WebGL certification is claimed.
