# Verification report

> Historical V2 milestone report. The later [final stabilization audit](FINAL_AUDIT.md) supersedes test counts and resolved limitations below.

Date: 2026-12-04. Results apply to this review branch, not to an independently deployed production site.

## Tooling and conditions

- `npm ci` from committed lockfile.
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
- Playwright with Linux headless Chromium 158 / SwiftShader; no physical GPU or phone.
- Ordinary Playwright CDN download was blocked by the sandbox network policy. `@sparticuz/chromium` supplied a browser through the allowed npm registry. Its bundled `al2023.tar.br` runtime libraries were extracted temporarily, then tests ran with:

```sh
CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023/lib npm run test:e2e
```

No browser binary/runtime is tracked. Normal local use should use `npx playwright install chromium`. The CI workflow uses standard Playwright installation; CI's remote outcome must be checked separately.

## Automated suites

Final clean-install verification: **types pass, lint passes, 12 unit tests pass, 9 browser suites pass (3.7 minutes), production build passes, npm audit reports zero vulnerabilities**.

Unit tests: **12 passing** (9 save validation, 3 navigation sweep tests). Full browser output: [browser-results.json](evidence/browser-results.json).

Browser suites cover:

1. Desktop keyboard movement, look, journal movement isolation, focus containment, Escape restoration, quality selection and mute.
2. Tour/pearl race, twelve unique corals, duplicate counts, all eight relic discoveries and five seals, frame-synchronized vault entry, treasure completion and full reload restoration.
3. Tour toggle/cancellation, pearl interruption, right-click rejection, context-loss recovery UI.
4. Touch stick ownership/cancellation and responsive overflow/settings access at ten representative viewports.
5. Real rendered landmark screenshots and renderer workload inspection.
6. Collision sweeps through **actual built cave meshes**: grotto centerline accessible; closed vault blocks; open vault centerline accessible.
7. Actual F-key raycast discovery, drag-return suppression, corrupted JSON recovery and confirmed restart (including the reload-write race regression).
8. All eight relics have collision-reachable inspection rays, and all five seals can be selected from navigable water. This caught and fixed the Tablet proxy masking the Wave.
9. Production single HTML loads/descends, pause dialog works, no page/console errors, and `?debug` does not expose World.

Progression suites deliberately use development-only scene fixtures and explicit frame advancement so low-FPS sequencing is deterministic. Most relic/seal progression is invoked through the scene methods rather than a manual swim to every landmark. Separate reachability/raycast tests exercise the actual geometry. None of this is represented as a human end-to-end playthrough.

## Mandatory scenario coverage

**B** = browser exercised; **U** = unit exercised; **P** = partial/fixture/source-only, not fully device-verified; **N** = not tested.

| # | Scenario | Evidence/status |
|---:|---|---|
|1|Fresh load|B: dev and production load|
|2|Loading completes|B: waits for real prepared title action|
|3|Begin descent|B: real button|
|4|Skip intro|B: production Skip sequence button|
|5|Desktop swimming|B: keys + navigation update|
|6|Desktop look|B: pointer drag|
|7|Mobile joystick|B/P: emulated pointer events, no real phone|
|8|Mobile look|P: shared drag path, no real touch-device test|
|9|Ascend/descend|P: implemented mappings/UI; full depth traversal not separately asserted|
|10|Building collision|U: high-speed wall block and sliding; B: reachable approach sweeps|
|11|Cave walls|B/P: actual centerline route collision checks, not every wall angle|
|12|Closed vault blocks|B: actual door path obstruction >9 units|
|13|Every relic reachable|B/P: collision-reachable inspection rays, not complete swim routes|
|14|Every seal reachable|B/P: navigable-facing rays, including grotto|
|15|Relics counted once|B: duplicate scene interaction|
|16|Seals counted once|U/B: sets/validation and progression; repeated all-seal click routes not manually run|
|17|Coral interactions|B/P: first twelve real entities via activation methods; not every coral individually|
|18|Twelve unique corals unlock pearl|B|
|19|Duplicate coral no extra count|U/B|
|20|Pearl during/after tour|B: active-tour regression|
|21|Pearl cannot leave lock|B: completion/cancellation|
|22|Pearl accessible after interruption|B: earned entity remains active; reload restored|
|23|Five seals unlock vault|B|
|24|Door finishes before entry|B: explicit animation-frame assertions|
|25|Chest opens|B: lid updates driven by frames|
|26|Treasure journal progression|B: state/reload; journal visual separately captured|
|27|Continue after treasure|B: dismiss to completed/exploration mode|
|28|Journal stops movement|B|
|29|Close journal restores input|B|
|30|Right click rejection|B|
|31|Touch/drag activation rejection|B/P: drag-return and synthetic touch; real phone not tested|
|32|Multitouch|P: ownership handling implemented; concurrent real multi-finger gestures unverified|
|33|Tour start/skip/cancel|B|
|34|Repeated tour requests|B: toggles/stops|
|35|Rapid menus|P: repeated open/close across resize cases, no stress/fuzz run|
|36|Reload restores progress|B|
|37|Open vault visual restore|B: door parameter/visual transform|
|38|Pearl visual restore|B: active pearl and open clam|
|39|Invalid save|U/B: malformed JSON and validation fixtures|
|40|Confirmed restart|B: cancel preserves; confirm clears through reload|
|41|Graphics|B/P: medium selected; low rendering captured; all tiers implemented, no GPU tier certification|
|42|Audio settings|P: graph/settings implementation; subjective sound/mix not assessed|
|43|Mute|B|
|44|Resize|B: ten viewports|
|45|Orientation|P: portrait/landscape resizing, no device orientation hardware|
|46|Reduced motion|P: source implementation; no full browser media-preference suite|
|47|Tab switching|P: visibility pause/reset code, no automated actual tab-background run|
|48|Low FPS progression|B/P: explicit capped simulation-frame advancement; no device throttling certification|
|49|Context loss|B/P: handler/recovery UI invoked, not physical context reset|
|50|Production runtime|B: actual built single-file smoke with error capture|

## Visual inspection

Actual screenshots were captured for title, plaza, temple, hall, church, Colossus, reefs, grotto entrance, pearl reveal, relic/seal stories, vault entrance/interior, treasure, journal, preferences and mobile exploration. See [gallery](REVIEW.md). The screenshot cycle exposed the oversized foreground kelp and caught an initial-animation screenshot issue; kelp was refined and later screenshots wait for DOM transitions.

No loading-stage/descent-in-progress or separate elaborate completion-film screenshot was captured. The completion evidence is the actual treasure narrative and continued exploration. Screenshots show retained procedural simplifications; they are not proof of the brief's aspirational art benchmark.

Responsive checks use 320×568, 360×800, 390×844, 430×932, 768×1024, 1024×768, 1280×720, 1440×900, 1920×1080 and 2560×1080. Assertions check horizontal overflow and settings reachability, not exhaustive pixel-level layout certification at every size.

## Bugs discovered during this work

- Restart initially re-saved old progress during reload visibility events. Failing browser regression reproduced it; writes are now disabled before deletion.
- The generous Tablet hit sphere intercepted the Wave seal's ray. Reachability test failed; reducing the relic proxy radius made all thirteen discovery rays pass.
- Baseline Vite rejected Arena's preview host. Corrected allowlist; preview-host header now returns 200.
- Adaptive frame rate originally used clamped simulation dt. Corrected to real elapsed measurements.

## Untested/platform limits

No Safari/Firefox/Edge, physical Mobile Safari/Chrome, screen-reader audit, formal contrast/compliance audit, long-session resource profile, physical context loss, thermal test or real-GPU FPS certification. See [known limitations](KNOWN_LIMITATIONS.md) and [performance](PERFORMANCE.md). No deployment success is inferred from a passing local build.
