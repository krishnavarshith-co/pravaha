# PRAVAHA flagship visual refinement

This pass replaces the previous miniature coastal scene with a continuous, interactive architectural district and carries that visual language into the product showcases. It builds on the earlier redesign documented in `PRAVAHA_REDESIGN.md`.

## Review the result

- Open `frontend/visual-qa/flagship-review.html` for the before/after gallery, four viewport sizes, public and operational pages, and actual browser recordings.
- `frontend/visual-qa/flagship-after/hero-motion.webm`: live WebGL camera movement, animated water/rain, outfall view, pause and resume.
- `frontend/visual-qa/flagship-after/twin-motion.webm`: environmental/infrastructure/risk layers, station focus, outfall, and unexpected-rainfall mode.
- The source checkpoint before this refinement is `../checkpoints/pravaha-before-flagship-2026-12-05.tar.gz`. It excludes dependencies, secrets, databases, uploads and generated QA files.

## Architectural environment and interactions

The shared district renderer combines modeled balconies, curved commercial facades, curtain-wall fins, sawtooth roofs, street crossings, palm vegetation, seawall coping, stormwater inlets and an outfall with licensed glTF architectural facades and street lamps. Terrain extends into atmospheric depth; the old rectangular display slab is gone. Concrete/asphalt PBR maps, a coastal HDR environment, filmic exposure and soft directional shadows provide the material system. Water uses moving normal details and vertex displacement; three-dimensional rain is depth tested, stops at calculated building/ground/water surfaces, and produces surface ripples.

The five monitored locations, junction, outfall and six directed edges retain their existing identifiers and connectivity. Surface channels follow those paths; the infrastructure layer reveals buried pipe geometry through controlled environmental transparency. Risk colours derive from the existing illustrative scenario calculation. Manual orbit, pan, zoom, station focus, flow follow, outfall, reset, fullscreen and pause controls use the real scene camera. Camera framing responds to viewport aspect ratio. The six-stage guided sequence changes camera, weather, layers and explanatory captions without inventing recovery quantities.

Station inspection includes the existing risk breakdown and operational recommendation. Monitored-station field-log links now open the matching persisted ledger through a validated station identifier and the existing filtered observations API. Unknown identifiers report unavailability. The underlying API, authentication and data models are unchanged by this pass.

## Product experience

- Hero: exact requested headline and supporting statement; separated text/scene framing; session-once introduction; accessible calls to action; responsive composition.
- Three solutions: keyboard-operable tabs with evidence-preview, risk-ranking and safety-hold demonstrations. The public evidence preview does not submit a record.
- Public RainClock: interactive intervention window, crew lanes, feasible/deferred locations, safety buffer and connected conceptual network. Its disclosed capacity arithmetic is local and simplified; it does not claim to run the authenticated optimizer.
- Authenticated RainClock: existing server plans now have a map-linked assignment inspector alongside the timeline, with actual risk, scheduling and deferral information.
- Capabilities: large Digital Twin and RainClock demonstrations, followed by modules grouped by operational purpose.
- Context photography: genuine drainage/plastic and coastal-debris photographs, with visible Nigeria/Hawaii captions and explicit separation from PRAVAHA field evidence.
- Interface: restrained metallic buttons, glass control surfaces, readable solid data panels, shared motion timings and reduced-motion support. Existing authentication/loading/error workflows remain active.

## Assets and performance

All new visual assets are local. Provenance, authors, source URLs, licenses and adaptations are recorded in `frontend/public/assets/flagship/ASSET_CREDITS.md` and the public image-credits page. Poly Haven models, HDR and material maps are CC0; contextual photographs carry their documented public-domain/CC licenses. Existing self-hosted licensed fonts remain in use.

The apartment facade was reduced from 90,696 to 36,688 triangles. Shared material groups are merged before repeated placement; procedural district surfaces are also merged by material. Textures use 1k source maps where appropriate. The renderer caps pixel ratio at 1.5, uses adaptive resolution, lazy-loads below-fold scenes, pauses hidden scenes, simplifies distant buildings and disposes generated GPU resources. These safeguards are implemented; they are not a claim of measured performance on low-end hardware. JPEG textures and compact glTF buffers are used; a KTX2/Draco delivery pipeline is not included.

## Scientific and visual limits

This is an architectural real-time conceptual visualization, not an offline photorealistic render. Vegetation and parts of the district remain procedural. No surveyed Mumbai infrastructure, calibrated hydraulics, measured discharge, deployed sensor network or new verified recovery amount is implied. Rain, runoff and water motion illustrate the story. Risk scores retain their existing heuristic status. Context photographs are not local project evidence.

## Verification

Final check results and logs are stored in `frontend/visual-qa/flagship-after/verification/`. Browser mutation tests use a separate temporary QA database and upload directory; the existing application database and uploads are preserved.

| Check | Result |
| --- | --- |
| Production webpack build | Passed |
| TypeScript, `tsc --noEmit` | Passed |
| ESLint | 0 errors; 8 existing warnings about evidence images and the authentication redirect |
| Backend unit/API suite | 8 passed; 130 datetime/Pydantic deprecation warnings |
| Full browser regression | 30 passed in installed Chrome and Playwright WebKit; no retries |
| Required viewport capture | 8 hero/twin captures; no horizontal overflow or page errors; all 7 node labels present |
| Public/operational capture | 18 routes; no page errors |
| Motion evidence | Two actual WebGL browser recordings, approximately 20–25 seconds each |

The browser suite covers authentication and refresh redirects, observations and evidence retry, request workflows, RainClock approval/safety restrictions, map/assignment selection in both directions, exact drainage connectivity, layers, camera override, pause/fullscreen, all six story stages, station-specific field logs, public scenario capacity, keyboard navigation, unsupported WebGL, and mobile labels/control bounds. A final map-text contrast adjustment was followed by a new build, targeted linked-map tests and refreshed route captures.

The visual review prompted concrete corrections to mobile document flow, label separation, toolbar bounds, visible map markers and map-label contrast. One earlier WebKit map run emitted a generic Event error; subsequent full 28-test and 30-test runs passed without it. External basemap imagery remains network-dependent and has an unavailable state.

The four required viewport sizes are 1920 × 1080, 1440 × 900, 1280 × 800 and 390 × 844. The gallery contains before/after captures plus the recorded interactive scenes. `inspection.json` records horizontal-overflow checks, camera state, station labels and browser page errors. Public/operational captures have their own `errors.json`.

Installed Safari could not create a WebDriver session because its “Allow remote automation” setting is disabled. Playwright WebKit is tested separately; it is not represented as a completed native Safari acceptance test. A fallback native-app access attempt also timed out before Safari could be inspected. Installed Chrome is used for the final full suite, screenshots and recordings. An earlier suite also ran against Playwright Chromium.

## Local preview

The production frontend is available at `http://127.0.0.1:3000`, using the isolated PRAVAHA QA backend at `http://127.0.0.1:8011`. Its records include browser-test data. Port 8000 answered with a different service identity (`drikpramana-api`), so it was left untouched and was not used as the preview backend. No hosted deployment was made. To run against the original PRAVAHA database later, start this repository's backend on an available port and supply that address as `BACKEND_URL` when starting the frontend.
