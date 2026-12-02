# FIRST FLUSH visual upgrade

Implemented in the existing Next.js application. Backend code, authentication routes, database schema, risk scoring, recovery verification, and request lifecycle rules were retained. The visual boards informed composition, color, spacing, photography, and glass surfaces; their example people, metrics, locations, and operational claims were not copied.

## Changes

- **Digital Twin:** viewport-filling immersive mode; satellite and cartographic basemaps; separate geographic context and conceptual topology; optional conceptual network; searchable sites; marker selection and smooth camera focus; zoom/reset; collapsible scenario and detail panels; responsive overlays; tile-failure notice. Fixed the old API-key-required basemap and tile-layer event cleanup. Topology edges now come from backend connectivity rather than a separate hard-coded edge list.
- **Landing:** full-height photographic hero, readable editorial typography, restrained entrance animation, glass feature strip, photographic operating-mode cards, brighter challenge composition, tablet/mobile menu.
- **RainClock:** API-derived lead-time display and assignment timeline, visible safety buffer, existing scenario controls and strategy comparison. Approval is revoked and dispatch blocked while a scenario recalculates. The display is explicitly a simulated planning window, not a live forecast countdown.
- **Sign-in:** coastal photograph, glass form, clearer focus/loading states; original authentication and demo-role selection retained.
- **Secondary pages:** consistent emerald/obsidian surfaces and photographic headers for command, forecast, monitoring, rainfall response, requests, recovery, analytics, settings, profile, methodology, features, and impact. Operational tables become labeled cards on mobile, retaining every field and action.
- **Accessibility/performance:** reduced-motion handling for CSS, camera transitions, GSAP reveals, and operational charts; no new runtime dependencies; lazy map loading; resize and map listener cleanup. The landing no longer loads its former Three.js scene.

## Files changed in this task

- `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`
- `src/components/layout/AppShell.tsx`, `src/components/layout/LiquidGlassNavbar.tsx`
- `src/components/maps/DigitalTwinMap.tsx`
- `src/components/ui/RainClockTimeline.tsx` (new)
- `src/app/(authenticated)/digital-twin/page.tsx`, `rainclock/page.tsx`, `dashboard/page.tsx`, `forecast-intelligence/page.tsx`, `daily-monitoring/page.tsx`, `unexpected-rainfall/page.tsx`, `requests/page.tsx`, `recovery/page.tsx`, `analytics/page.tsx`, `settings/page.tsx`, `profile/page.tsx`
- `src/app/sign-in/page.tsx`, `features/page.tsx`, `methodology/page.tsx`, `impact/page.tsx`
- `src/app/image-credits/page.tsx` (new)
- Four context photos in `public/images/`: `mumbai-reflections.webp`, `mumbai-gateway.webp`, `marine-rain.jpg`, `mumbai-monsoon.jpg`
- `tests/visual-upgrade.spec.ts` (new), `tests/e2e.spec.ts` (portable screenshot path), `playwright.config.ts` (optional QA base URL)
- `visual-qa/` contains before/after screenshots, repeatable QA scripts, and final diagnostics.

Existing package/configuration changes in the checkout predated this task. No new package was installed.

## Validation

- TypeScript validation and production build passed.
- Backend: **7 tests passed**, including risk and API workflows, in an isolated test database.
- Browser: **6 end-to-end tests passed** against the production build and a separate QA backend/database.
- Covered sign-in/out, sign-up, session persistence, authenticated redirects, field-observation persistence, risk recalculation, rainfall protocol, recovery record/QR modal, map layers/search/selection/camera/topology/immersive controls, RainClock recalculation and approval/safety gates, navigation, and reduced-motion hero layout.
- Rendered 16 pages at **1920×1080, 1440×900, 1024×768, 768×1024, and 390×844**. Priority pages were reviewed against the boards; subsequent fixes addressed tablet navigation, mobile ledgers, map labels/panels, and map cleanup.
- See `visual-qa/results.json` for final browser errors, resource responses, and local ready-time measurements. Local timings are not representative mobile-network benchmarks.
- No page JavaScript exceptions or document-width overflow occurred in the final render pass. Three dashboard RSC prefetch requests returned HTTP 404 during that pass; two targeted follow-up checks did not reproduce them, and direct navigation and workflow tests passed. These intermittent responses remain recorded rather than being treated as resolved.
- Before screenshots: `before-landing.png`, `before-digital-twin.png`, `before-rainclock.png`.
- Final screenshots: `final-landing-1440.png`, `final-network.png`, `final-rainclock-1440.png`, and `final-<page>-<width>.png`.

## Scope and remaining limits

The geographic view uses **2D satellite/cartographic tiles**, not a surveyed 3D drainage model. No new building footprints, terrain meshes, or hydraulic measurements were invented. The hero uses genuine context photography rather than real-time 3D rain/water rendering. Basemaps require internet access; conceptual topology remains available when imagery fails. Repeated mount/unmount and interaction tests passed, but this is not a long-duration heap/resource profile or a physical-device GPU benchmark. Existing backend deprecation warnings remain unrelated to this visual upgrade.

The production build is ready. Restart any already-running frontend production server to load the new build. QA servers use a separate port and temporary database and are stopped after verification.

## Photography

The application’s `/image-credits` page provides author, original source, license, and adaptation disclosures. Context photos are never used as field evidence.

- Debjyotiarr, [The Taj Mahal Hotel and its reflection](https://commons.wikimedia.org/wiki/File:The_Taj_Mahal_Hotel_and_its_reflection.jpg), CC BY-SA 3.0.
- Bluemontains2012oz, [Rain swept Getaway of India](https://commons.wikimedia.org/wiki/File:Rain_swept_Getaway_of_India.jpg), CC BY-SA 4.0.
- Roshan Amit Singh, [Raining at marine Drive](https://commons.wikimedia.org/wiki/File:Raining_at_marine_Drive.jpg), CC BY-SA 4.0.
- Feroze Ahmad 2, [Marine Drive and Malabar Hill View at Monsoon Time](https://commons.wikimedia.org/wiki/File:Marine_Drive_and_Malabar_Hill_View_at_Monsoon_Time.jpg), CC BY-SA 4.0.
