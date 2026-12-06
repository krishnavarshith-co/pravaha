# PRAVAHA implementation and verification

Delivered 5 December 2026 in the existing Next.js/FastAPI application. The scientific project name, **Predicting the First Flush**, remains in project attribution. PRAVAHA is the product brand.

## Interface and experience

- Centralized graphite, ivory, sea-glass, champagne, and semantic risk tokens. Solid surfaces support dense operational content; restrained glass appears in navigation, overlays, and controls.
- Locally hosted Manrope, Inter, IBM Plex Mono, and Devanagari fonts, with licenses under `frontend/src/app/fonts`. A reusable flow mark, wordmark, favicon, and loading animation establish the brand.
- Full-viewport interactive coastal hero with textured architectural geometry, drainage channels, instruments, animated rainfall, flow particles, reflective rippled water, camera controls, and pause/reset actions.
- Public storytelling uses varied editorial sections, three operating modes, the interactive twin, an explicitly illustrative RainClock explanation, workflow, methodology, impact, responsible AI, team, and final navigation.
- Refined authentication, authenticated routing, preserved session refresh, sign-in success feedback, and the existing honest password-recovery configuration state.
- Reworked command center with geographic context, real operational priorities, provenance, metrics, and direct access to interventions.
- Digital Twin workspace offers the geographic map, topology, and an embedded 3D diorama. Five monitoring stations remain distinct from supporting infrastructure. Architectural context, station assemblies, drainage conduits, water, camera presets, manual orbit, and three illustrative operating modes are available.
- Daily Monitoring supports drag/drop, file selection, camera capture, previews, validation, and before/after comparison. Failed image uploads can be retried against the already-saved inspection without creating another inspection.
- Requests retain the real API workflow and add a board, record drawer, audit timeline, confirmation for cancellation/rejection, and duplicate-submission guards.
- Recovery records use a passport presentation with measured weight, location, linked intervention, partner information, evidence, and QR traceability. Existing verification and acceptance rules remain server enforced.
- Analytics distinguishes counts from kilograms with separate axes, preserves unavailable measurements, and uses the common risk palette. Missing requests display retryable errors instead of fabricated zero values.
- Settings exposes real account permissions, backend/AI integration state, methodology, and persisted reduced-motion/comfortable-reading preferences.

## Engineering and behavior

The existing weighted risk model, scheduling calculations, data models, authentication proxy, upload storage, and backend workflows remain in place. No database migration was required.

RainClock dispatch now requires a short-lived, user-bound signature over the computed assignments. Human approval, safe deadlines, observed-rain lockout, location accessibility, replay prevention, and crew overlaps are checked on the server. Signing keys are domain-separated from session authentication. A deterministic audit identifier rejects duplicate submissions atomically; a process-local lock serializes reservation checks for the local service.

Changes to planning inputs revoke approval immediately. Failed recalculation clears the obsolete plan. Timeline task details and safety buffers reflect the API response.

Rendering is capped to a moderate pixel ratio. Decorative scenes pause when hidden or offscreen, respect reduced motion, and provide WebGL failure states. Scene resources and preview URLs are disposed. Map animation and 3D label cleanup were corrected during browser testing.

Navigation links use on-demand client navigation rather than speculative prefetching of every operational module. This avoids unnecessary loading and production WebKit errors from prefetches cancelled by full-page navigation.

The default build uses `next build --webpack`. Turbopack's build worker could not open its local socket in this execution environment; the Webpack production bundle was built and tested instead. Tailwind uses its standard PostCSS adapter. Unused Auth.js packages were removed after confirming the application uses FastAPI authentication; affected transitive dependencies were updated without a forced major upgrade.

## Verification

| Check | Final result |
| --- | --- |
| Production build, `npm run build` | Passed, Next.js 16.4.6 / Webpack |
| TypeScript, `npx tsc --noEmit` | Passed |
| ESLint, `npm run lint` | Passed with 0 errors and 8 warnings |
| Browser suite, `npx playwright test` | 22 passed in 1.6 minutes: 11 Chromium and 11 WebKit |
| Backend, `venv/bin/python -m pytest -q` | 8 passed in 1.45 seconds; 130 deprecation warnings |
| Dependency audit, `npm audit` | 0 known vulnerabilities reported |
| Screenshot capture runtime errors | None across the 18-route final capture |
| Whitespace/conflict check, `git diff --check` | Passed |

The lint warnings concern unoptimized evidence/QR `<img>` elements and the existing hard redirect on an expired session. Backend warnings concern deprecated datetime, Pydantic, and startup APIs. They have not been hidden or described as clean checks. Logs are retained in `frontend/visual-qa/verification/`.

The browser suite covers public/protected routing, login and refresh persistence, requested destinations, sign-up, inspection persistence, upload failure/retry, evidence comparison, board interactions, destructive-action confirmation, command-palette keyboard navigation, saved preferences, all operational routes, mobile overflow, map layers/search/selection, RainClock recalculation and safety lockout, 3D modes/cameras/stations, and WebGL fallback.

Backend tests cover weighted risk arithmetic, missing inputs, thresholds, scheduling capacity, safe windows, API/workflow/recovery behavior, signed dispatch tampering, repeat dispatch, overlapping crews, and rejection of planning tokens as authentication tokens.

### Screenshots

`frontend/visual-qa/before/` and `frontend/visual-qa/after/` contain matching full-page desktop captures for 18 routes:

Open [the local comparison gallery](frontend/visual-qa/index.html) to review every pair, plus the final hero and 3D workspace.

`/`, `/features`, `/methodology`, `/impact`, `/sign-up`, `/forgot-password`, `/sign-in`, `/dashboard`, `/digital-twin`, `/daily-monitoring`, `/forecast-intelligence`, `/rainclock`, `/unexpected-rainfall`, `/requests`, `/recovery`, `/analytics`, `/settings`, `/profile`.

Additional after captures include the hero, 3D workspace, and nine operational pages at 390px in Chromium and WebKit. The suite also checks 768px, 1024px, 1440px, and 1920px layouts where appropriate. Screenshots are local QA artifacts in the existing ignored `visual-qa` directory; they have not been published.

Screenshots and browser mutations use an isolated temporary SQLite database and upload directory. Existing `backend/firstflush.db`, its uploads, and the existing backend on port 8000 were not modified by these tests. Counts can differ between before/after screenshots because the isolated test suite creates legitimate observations and requests.

### Reproduce

With a backend and frontend running against a disposable test database:

```sh
# frontend/
npm ci
npm run lint
npx tsc --noEmit
npm run build
npx playwright install chromium webkit
npx playwright test

# backend/
venv/bin/python -m pytest -q
```

Do not run mutation-oriented browser tests against valuable operational records. The pytest suite creates its own temporary database.

## Remaining limits

- The 3D environments are procedural, conceptual visualizations. They are not surveyed assets, photogrammetry, or validated hydraulic simulations. Geographic station coordinates remain illustrative.
- The existing risk score is a transparent heuristic, not a calibrated probability. Scenario controls do not create measured rainfall or verified recovery.
- Browser coverage uses Playwright Chromium and WebKit on macOS. It does not substitute for physical iPhone/iPad testing or a manual run in every Safari/Chrome release.
- Basemap tiles and live weather require network access. AI image screening and SMTP reset remain dependent on real server configuration; this work does not pretend those integrations are configured.
- Crew reservations are serialized within one backend process. A multi-worker/distributed deployment needs database-level crew reservation constraints before claiming cross-process concurrency safety.
- Performance safeguards were implemented, but no low-end-device GPU benchmark or full WCAG audit was completed. Headless rendering can differ from presentation hardware.

The pre-change source/assets checkpoint is `../checkpoints/pravaha-before-2026-12-05.tar.gz`. It excludes dependencies, environment secrets, and the operational database.

The local production preview is running at `http://127.0.0.1:3000`, using the isolated QA backend at port 8011. It contains demonstration and test-created records. The existing backend on port 8000 is still separate. Restart the backend from the updated source when using the normal development setup to load the dispatch safeguards.
