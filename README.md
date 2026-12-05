# THALASSARA — The Drowned City

An underwater expedition through a civilization that deliberately lowered itself beneath the ocean. Explore the original procedural city, uncover eight relics, illuminate five seals, awaken twelve unique corals, and discover the Sunken Vault.

This V2 review branch strengthens the original game's controls, progression, saving and interface. **It is not a claim that every item in the cinematic master brief is complete.** See the [final stabilization audit](docs/FINAL_AUDIT.md) for the current bug register, 17 unit / 27 browser test results, evidence and release gates. **Preview/review only; real-device production certification is outstanding.**

![The expedition](docs/screenshots/after-title.jpg)

## Development

Node.js 22 is recommended (the checked lockfile is authoritative).

```sh
npm ci
npm run dev
```

Open the URL Vite prints. The server binds to `0.0.0.0`; Arena's `.e2b.app` preview hosts are permitted. There are no accounts, credentials, remote assets, analytics or backend services.

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Vite development server |
| `npm run typecheck` | Strict TypeScript validation |
| `npm run lint` | TypeScript ESLint checks |
| `npm test` | Save validation and collision unit tests |
| `npm run test:e2e` | Playwright browser regression suite |
| `npm run check` | Types, lint, unit tests and production build |
| `npm run build` | Single-file static production build |
| `npm run preview` | Serve `dist` for review |

Browser tests need Chromium and a production preview on port 5174:

```sh
npx playwright install chromium
npm run build
npm run preview -- --port 5174
# In another terminal:
npm run test:e2e
```

The browser suite starts/reuses the development server at port 5173. Standard Playwright Chromium is the normal local/CI path. A development-only `@sparticuz/chromium` fallback is included for restricted sandboxes; set `CHROMIUM_PATH` to use a compatible pre-extracted executable. See the test report for this session's exact environment.

## Controls

- **WASD / arrow keys:** swim with acceleration and drag
- **Mouse or touch drag:** look from the swimmer's position (no pointer lock required)
- **Space / E:** ascend; **Q:** descend
- **Shift:** swim faster
- **Click a nearby object**, or aim the central reticle and press **F** to interact
- **J:** journal; **M:** mute; **Escape:** close inspection, skip a cinematic, or pause
- **Touch:** left swimming stick, world drag to look, right depth buttons, central Interact button
- **Compass button / Return to safe water:** return to the plaza without losing discoveries

Interactions are limited to 18 scene units and checked for occlusion. Right click, sustained gestures, multitouch and drag-return gestures do not count as taps. Journal/settings stop movement and the simulation; focus is trapped and restored. There is no idle camera rotation.

## Two independent discovery routes

**Vault:** find the Wave, Eye, Spiral, Sun and Trident seals. Close the fifth seal's story to begin opening the vault. The director waits for the real door animation before entering. Open the chest; exploration remains available afterward.

**Reef:** awaken twelve different corals. The giant clam reveals the Heart-Pearl. Repeated activation does not advance the objective. Skipping or interrupting the cinematic does not revoke the earned pearl.

Neither route requires finishing the other. All lore and glyph paths in `content.ts` are preserved.

## Preferences and saves

The pause/settings menu provides graphics quality, master/ambient/effect volume, mute, motion reduction, look sensitivity, fullscreen when supported, recovery, and a confirmed restart.

Auto quality samples **unclamped** frame intervals in three-second windows and reduces resolution after two slow windows. Low reduces resolution, particles and rendered fish; shadows and light shafts are disabled. Medium/High/Ultra increase resolution budgets; they do **not** introduce separate post-processing pipelines. Quality never removes objectives. See [performance](docs/PERFORMANCE.md).

The version-2 local save uses `thalassara.expedition.v2`. It stores discovered relic/seal IDs, stable coral indices, earned rewards, discovered places, the last stable camera pose and preferences. Saves are validated and deduplicated; unknown versions/corrupted JSON start safely. The original release had no save format to migrate. Storage failures produce a warning. Saves belong to the browser's current origin, not to an account.

## Structure

- `src/App.tsx`: React lifecycle, overlays, HUD events
- `src/components`: title, journal, story inspection, preferences, touch controls, shared focus handling
- `src/scene/World.ts`: scene orchestration, camera director, progression and simulation
- `src/scene/navigation.ts`: broad-phase boxes and BVH triangle sweeps
- `src/scene/save.ts`: versioned persistence and validation
- `src/scene/content.ts`: original narrative and five glyph designs
- Other `src/scene` modules: architecture, terrain, caves, relics, coral, creatures, procedural textures, shaders, particles and audio
- `tests/unit`, `tests/browser`: deterministic validation and browser fixtures
- `docs`: audit, architecture, results, performance, evidence, credits and limitations

## Static deployment

```sh
npm ci
npm run check
```

Serve **`dist/index.html`** over HTTP(S). Vite's single-file plugin inlines JavaScript/CSS and all art/audio is procedural. `base: './'` supports subdirectory hosting. No client-side router rewrite or API proxy is needed. Build command: `npm run build`; output directory: `dist`; framework preset: Vite.

The app was tested using Vite preview, not deployed to production. No Vercel project was inspected or modified: that connector was off. To publish, review the pull request and configure a static host explicitly; do not assume an Arena preview is a durable deployment.

## Review and provenance

- Original checkpoint: `226e4e5c043388026ca645c61d98f2640eee7b8a` (preserved in Git history).
- Work branch: `arena/275a3eb8-thalassara` (Arena fixes the session branch name).
- [Before/after gallery](docs/REVIEW.md)
- [Audit and bug fixes](docs/AUDIT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Actual tests](docs/TEST_REPORT.md)
- [Performance evidence](docs/PERFORMANCE.md)
- [Credits and licensing](docs/ASSET_CREDITS.md)
- [Known limitations and outstanding scope](docs/KNOWN_LIMITATIONS.md)
- [Changelog](CHANGELOG.md)

The original repository does not declare an application license; no broader reuse permission is implied by this work. Dependencies retain their own licenses.
