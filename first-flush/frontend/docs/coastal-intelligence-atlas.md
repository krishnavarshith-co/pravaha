# Coastal Intelligence Atlas

Implemented in the existing authenticated `/digital-twin` route. The public landing page and sign-in artwork are unchanged. The geographic atlas uses real tile services; no generated image replaces geographic imagery or the live district.

## Architecture and behavior

- Leaflet remains the geographic engine. It already supplies the necessary planar map, tile management, keyboard-accessible markers, scale, attribution, zoom, animated focus and responsive bounds. Adding Mapbox, MapLibre or Cesium would introduce a new renderer/provider without a supplied licensed terrain or building dataset. Geographic context stays north-up: it does not advertise unsupported pitch, terrain, or bearing.
- Geographic Context, the existing live Three.js coastal district, and a responsive SVG network share selection, backend risk results, applied scenario, layers and pause state. The map stays mounted across view switches; the district is dynamically loaded on first use and paused when hidden. Hidden map camera animations are stopped.
- The console separates draft inputs from the applied scenario. Apply/Recalculate calls the existing risk service for the five monitored stations. Missing inputs remain null. Partial failures preserve successful results and explicitly identify incomplete recalculation. Reset restores the applied inputs; Restore Defaults prepares a new draft.
- The station drawer loads inspections, requests and recovery evidence separately, scoped to the selected station. Successful results are cached only in memory for the current demo version. Inspection history shows up to 50 recent records; pending request counts use up to 500 loaded records. Failed sources remain unavailable and provide retry. Recovery totals include only verified measured records.
- Seven conceptual nodes retain the existing names and identifiers. Connectivity and downstream highlighting use the stored graph. Flow animation is illustrative; its scenario-dependent pace is not a physical velocity.
- Guided Story has six manual stages, previous/next, pause/resume, restart and exit. Planning links to the existing RainClock workflow. This view never dispatches work automatically.
- Auth, server proxy, CORS, operational APIs, measured-weight verification and RainClock human-approval/active-rain checks are unchanged. An atlas scenario is an illustrative risk calculation, not an operational dispatch or live forecast.

## Rendering and performance checks

The existing low-power flag was not passed into `DistrictArchitecture` and its vegetation. It now reaches that renderer, reduces tree instances and skips small shrubs/seating details in low-power mode. Shared geometry/materials, existing resource disposal and renderer quality controls remain in place. The atlas adds restrained fill light and a local 1K environment for readable materials in low-power mode.

Observed Chromium software-renderer samples at 1440 × 900: the initial scene reported about 1,701,437 triangles; subsequent low-power captures reported 199,214–348,668 as asynchronous assets loaded. These are scene samples, not a controlled benchmark or FPS measurement. No 60-FPS claim is made. Hardware-GPU frame-time profiling remains a deployment/device-specific check.

The atlas uses the existing capped DPR profile, demand rendering in low-power/reduced-motion modes, pauses offscreen/hidden animation, cancels camera movement on manual control, and uses 0.85-second map / 0.9-second district camera transitions. Map tile caching follows the provider/browser cache headers; there is no tile prefetch, scraping, offline cache, or rehosting.

## Map providers and deployment

No dependency, paid subscription, public access token or new environment variable was introduced. Existing backend environment variables and the server-side proxy are preserved. No production browser URL points at a development backend.

- Cartographic: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. Attribution stays visible. Production use must satisfy the [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/), including visible attribution, normal browser caching and no bulk download. This community service is not a guaranteed commercial SLA; choose a licensed provider if deployment volume requires one.
- Satellite: the existing Esri World Imagery MapServer. Contributor attribution links to the [World Imagery service](https://goto.arcgisonline.com/maps/World_Imagery). [Esri documentation](https://doc.arcgis.com/en/data-appliance/latest/imagery-elevation/world-imagery.htm) explains imagery and attribution sources. Deployment owners must retain the service's applicable usage rights and terms.
- There is no geographic color filter or dark overlay. Provider imagery can contain source-date/color transitions. The app does not fabricate higher-resolution tiles, smooth away geographic content, or claim uniform source imagery.
- If imagery fails, a tile error with Retry is shown; users can switch basemaps or use Network Topology. Backend and station-source failures have separate states. Private credentials must remain server-side. Any future public map token should be origin-restricted by its provider.
- The 3D district is genuine realtime conceptual geometry, explicitly labeled as not a surveyed reconstruction of Mumbai. No real terrain/DEM or surveyed building footprints were supplied.

## Production build and source checks

`npm run build`, TypeScript and ESLint on the modified application components passed. `git diff --check` passed. No backend/auth or deployment configuration changes were required.

## Chromium and Safari/WebKit checks

`tests/coastal-atlas.spec.ts` passes in Chromium and WebKit (six cases): real demo data, shared selection, backend recalculation, draft/applied separation, null inputs, both basemaps, attribution, presenter stages, mobile panels, simulated tile/API errors and retries, lazy live 3D and selection parity.

The existing twin test was updated for the new default visible network and explicit Fit All after station focus. It passes in both engines. Existing dashboard, public reference layouts/sign-in and RainClock safety regressions passed in both engines (eight additional cases). No full unrelated test-suite claim is made.

## Responsive and visual checks

Desktop and mobile screenshots were captured in Chromium and reviewed. Viewports checked: 390 × 844, 768 × 1024, 1024 × 768, 1440 × 900 and 1920 × 1080, with no horizontal document overflow. Mobile drawers preserve the map attribution strip; mobile topology uses a readable vertical layout with scrolling. Chromium fullscreen entered and exited successfully. Reduced motion is exercised in the mobile browser tests. Safari coverage uses Playwright WebKit rather than a physical iPhone.

Local captures are under `qa/atlas/`: cartographic, satellite, station drawer, topology, live district, presenter, mobile map, mobile console and mobile station. `qa/atlas/browser-errors.json` contains no uncaught page errors from the capture pass. These local QA artifacts are excluded by the repository's existing ignore rules.
