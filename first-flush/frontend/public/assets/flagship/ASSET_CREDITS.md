# PRAVAHA flagship asset provenance

Downloaded 5 December 2026. These assets illustrate a conceptual Mumbai-inspired coastal environment. They are not surveyed Mumbai assets or PRAVAHA field evidence.

## Real-time 3D assets

| Local asset | Creator / original | License | Notes |
| --- | --- | --- | --- |
| `street-lamp/street_lamp_01.gltf`, `.bin`, `textures/*` | Josh Dean, [Street Lamp 01 — Poly Haven](https://polyhaven.com/a/street_lamp_01) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Original optimized glTF export with 1k JPEG textures. 30,610 triangles across three primitives. Y-up; base at 0; width 0.704m, depth 0.386m, height 3.871m. Glass material is alpha blended. Reuse geometry/materials for multiple placements. |
| `cannon_1k.hdr` | Greg Zaal, [Cannon — Poly Haven](https://polyhaven.com/a/cannon) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 1k coastal overcast HDR environment used by the Coastal Atelier district. |
| `qwantani_dusk_1k.hdr` | Greg Zaal & Jarod Guest, [Qwantani Dusk — Poly Haven](https://polyhaven.com/a/qwantani_dusk_1k) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Archived 1k twilight HDR from the prior design; not active Coastal Atelier lighting. |
| `shrub-02/shrub_02_1k.gltf`, `.bin`, `textures/*` | Rico Cilliers, [Shrub 02 — Poly Haven](https://polyhaven.com/a/shrub_02) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Optimized 1k botanical kit (52,317 triangles across 4 shrub nodes `shrub_02_a..d`) split and grounded inside promenade coastal planters. |
| `street-seating/modular_street_seating_1k.gltf`, `.bin`, `textures/*` | Stuart Attenborrow, [Modular Street Seating — Poly Haven](https://polyhaven.com/a/modular_street_seating) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Optimized 1k bench assembly (25,156 triangles; filtered strictly to assembled bench nodes along the seawall walkway). |
| `manhole-cover/water_manhole_cover_1k.gltf`, `.bin`, `textures/*` | Raunox, [Water Manhole Cover — Poly Haven](https://polyhaven.com/a/water_manhole_cover) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 1k cast-iron municipal inspection cover (6,301 triangles) placed over interceptor junction hubs. |
| `concrete-{color,normal,roughness}.jpg` | Rob Tuytel, [Concrete — Poly Haven](https://polyhaven.com/a/concrete) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 1024px PBR maps. Original reference span 4m. `normal` is OpenGL tangent-space. Color map sRGB; normal/roughness linear. |
| `asphalt_floor-{color,normal,roughness}.jpg` | eye-candy.xyz, [Asphalt Floor — Poly Haven](https://polyhaven.com/a/asphalt_floor) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 1024px PBR maps. Original reference span 2.3m. Wetness may be adjusted in shader; visual wetness is illustrative. |

Poly Haven [asset licensing policy](https://polyhaven.com/license) permits redistribution and modification of the assets under CC0. Files were obtained through its public download metadata API. These permissions apply to the assets, not the website's logos or preview renders.

## Documentary context photographs

| Local asset | Subject / creator | Original and license | Display disclosure |
| --- | --- | --- | --- |
| `drain-plastic-awka.jpg` | Waste pollution in an open drain at Umuzocha, Awka, Anambra State, Nigeria. Johnnybam. | [Wikimedia source and author](https://commons.wikimedia.org/wiki/File:Waste_pollution_in_drain_at_umuzocha_Awka_Anambra_state.jpg), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Original 3072 × 4096. | “Plastic accumulation in an open drain · Awka, Nigeria · Context photograph, not PRAVAHA field evidence.” |
| `coastal-plastic-laysan.jpg` | Marine debris washed ashore at Laysan Island, Hawaiian Islands National Wildlife Refuge. Susan White / USFWS. | [Wikimedia source](https://commons.wikimedia.org/wiki/File:Beach_strewn_with_plastic_debris_(8080500982).jpg). File page identifies public-domain U.S. Fish and Wildlife Service employee work and also a [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) Flickr license. Credit Susan White / USFWS and retain both source and license links. Original 2256 × 1496. | “Marine debris at Laysan Island, Hawaii · Susan White / USFWS · Context photograph, not PRAVAHA field evidence.” |

The downloaded photographs are unmodified originals. Interface crops, overlays, or other presentation adjustments should be identified in the visible photography credits. Neither photograph should be described as Mumbai, an actual PRAVAHA inspection, or a verified recovery outcome.

## Selected architectural apartment facade

`apartment-facade/apartment-facade-v2.gltf` and its binary/textures are adapted from [Modular Urban Apartments Facade](https://polyhaven.com/a/modular_urban_apartments_facade), created by **James Ray Cock / Poly Haven**, licensed **CC0 1.0**. The original complete kit has 147 mesh modules. This derivative retains nine door, wall, window, and cornice modules, reassembles them as a four-bay/five-storey facade, compacts unused buffers, and simplifies wall surfaces with meshoptimizer while preserving borders at a 0.0005 relative error tolerance. Architectural window and door geometry and the original 1k PBR maps remain intact. The AO channel in the packed maps is enabled at strength 0.7.

- Ready scene dimensions: X −6 to +6m; Y 0 to 15.16m; Z approximately −0.24 to +0.20m. Y-up, front faces +Z. Set the procedural backing mass behind Z −0.25m. This asset is a facade, not a complete enclosed building or surveyed Mumbai structure.
- 36,688 triangles across the assembled scene, reduced from 90,696. Repeated modules share meshes/materials; cloned buildings should share those assets as well.
- Materials: modeled plaster, metal/trim, glazing, and architectural objects. Color maps sRGB; normals, packed AO/roughness/metal maps linear.
- Two central ground-level entrances; three varied window treatments; modeled floor cornices. No dimensions or visual appearance imply a real local building.

The versioned facade pair was validated using the installed Three.js GLTFLoader in Node (85 mesh instances) and a real Chromium WebGL render with all textures loaded. Browser console/page errors: none. Versioned filenames avoid mixed cached glTF/binary revisions during development.

## Coastal Atelier additions — 6 December 2026

- **The Anatomy of Flow:** original variable-section, closed ribbon geometry created in this repository. Real-time Three.js transmission/refraction, subtle vertex deformation and optical droplets. Artwork, not a validated fluid simulation.
- **Studio Small 07:** Greg Zaal / [Poly Haven](https://polyhaven.com/a/studio_small_07), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Original 1k HDR map used for studio reflections; not displayed as a website background.
- **Island Tree 01:** Rico Cilliers (cleanup/processing) and Rob Tuytel (scanning/processing) / [Poly Haven](https://polyhaven.com/a/island_tree_01), CC0. Geometry simplified with meshoptimizer from 1,599,403 to 49,257 triangles, with maximum measured relative simplification error 0.002442. Vertex buffers compacted from 60.7 MB to 3.77 MB; original 1k PBR maps retained. Instanced across the district; not a surveyed Mumbai tree or a species identification.
- **Hanken Grotesk / Newsreader:** downloaded from Google Fonts and self-hosted, SIL Open Font License. Original licenses are alongside the binaries in `src/app/fonts/hankengrotesk-OFL.txt` and `newsreader-OFL.txt`. IBM Plex Mono and Noto Sans Devanagari retain their existing OFL files.
- **Cannon HDR:** the retained CC0 daylight environment is now used by the coastal district. Qwantani Dusk remains archived and is no longer its active lighting environment.

## Signature Edition additions — 6 December 2026

- Geist Latin: Vercel / Geist Project Authors, SIL OFL 1.1. Self-hosted from the installed Next.js font bundle; official license saved as `src/app/fonts/geist-OFL.txt`.
- Oceanic light ribbons: original SVG background artwork, separate from and never used as a replacement for interactive 3D.
- Wave shell: original closed, twisted, lobed cross-section geometry; real-time front/back transmission with the retained CC0 Studio Small 07 HDR. Transmitted studio shadows are raised locally to pearl gray; reflections retain the source lighting. Ground projection is artistic caustic-inspired light, not a physical caustics simulation.
- Roof terraces, pergolas, planters, solar-panel assemblies and facade floor plates are original repository geometry. Additional landscape placements share the existing CC0 scanned tree.
