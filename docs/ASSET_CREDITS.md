# Asset provenance and licensing

## Application and scene

Original source: [designwithrahma/Thalassara](https://github.com/designwithrahma/Thalassara), checkpoint `226e4e5c043388026ca645c61d98f2640eee7b8a`. Original author/owner: Designwithrahma. No application license was present at inspection; this work does not add or imply blanket permission to reuse the original project.

The original narrative, eight relic names/stories, five glyph designs and treasure text remain in `src/scene/content.ts`. Existing procedural meshes/textures/shaders/audio remain the visual and sonic foundation. V2 code modifies rendering, navigation and interface; no external artist models, photographs, music or recordings were downloaded.

| Asset | Implementation/source |
|---|---|
| Temples, hall, church, statues and ruins | Original procedural `architecture.ts`, `statues.ts`, `build.ts` |
| Terrain, boulders and kelp | Original procedural `terrain.ts`; kelp forms/palette refined in V2 |
| Caves, door and chest | Original procedural `caves.ts` |
| Eight relic models and clam | Original procedural `relics.ts` |
| Coral, fish, manta rays, jellies | Original seeded geometry/shaders/instancing |
| Detail, mosaic, glyph, glow and bubble textures | Original canvas-based `textures.ts` |
| Underwater lighting/atmosphere | Original `uw.ts`, `atmosphere.ts`; V2 adds distance absorption |
| Audio | Original Web Audio synthesis; V2 adds persistent mix controls/pause handling |
| Typography | Browser/OS-provided Palatino/Georgia and Segoe UI/system sans fallbacks; no font files bundled |
| Favicon | Small original inline SVG created for this revision |
| Review screenshots | Actual Chromium renders from the repository at the stated test conditions, JPEG-compressed for documentation |

The existing shader source contains its own historical attribution notes (including a caustic-network inspiration comment); those notes have been preserved. No new claim of ownership over underlying techniques is made.

## Open-source dependencies

Dependency licenses remain those in the installed packages/lockfile. Principal runtime tools: React/React DOM (MIT), Three.js (MIT), three-mesh-bvh (MIT), clsx (MIT), tailwind-merge (MIT). Build/test tools include Vite, TypeScript, Tailwind, ESLint, Vitest and Playwright under their respective upstream licenses (commonly MIT, Apache-2.0 or dependency-specific terms). Chromium is development-only and contains multiple upstream component licenses; it is not shipped in the production HTML or repository.

No ABZÛ, Subnautica, Journey or documentary game/film assets were copied. No unverified GLTF license claims or broken external model references were added.

## Stabilization test dependency

`@axe-core/playwright` and its `axe-core` dependency (both MPL-2.0 in the installed 4.14.1 packages) are development-only accessibility test dependencies; their source licenses are preserved in the package distributions. They are not imported into the runtime app or shipped in the production HTML. No new external art, models, fonts or audio were added during stabilization.
