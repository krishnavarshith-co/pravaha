# PRAVAHA flagship asset provenance

Downloaded 5 December 2026. These assets illustrate a conceptual Mumbai-inspired coastal environment. They are not surveyed Mumbai assets or PRAVAHA field evidence.

## Real-time 3D assets

| Local asset | Creator / original | License | Notes |
| --- | --- | --- | --- |
| `street-lamp/street_lamp_01.gltf`, `.bin`, `textures/*` | Josh Dean, [Street Lamp 01 — Poly Haven](https://polyhaven.com/a/street_lamp_01) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Original optimized glTF export with 1k JPEG textures. 30,610 triangles across three primitives. Y-up; base at 0; width 0.704m, depth 0.386m, height 3.871m. Glass material is alpha blended. Reuse geometry/materials for multiple placements. |
| `cannon_1k.hdr` | Greg Zaal, [Cannon — Poly Haven](https://polyhaven.com/a/cannon) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 1k coastal overcast HDR environment; used for physically based illumination/reflections, not as geographic evidence. |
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
