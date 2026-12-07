import Link from "next/link";

export default function ImageCredits() {
  const images = [
    [
      "The Taj Mahal Hotel and its reflection",
      "Debjyotiarr",
      "The_Taj_Mahal_Hotel_and_its_reflection.jpg",
      "3.0",
    ],
    [
      "Rain swept Getaway of India",
      "Bluemontains2012oz",
      "Rain_swept_Getaway_of_India.jpg",
      "4.0",
    ],
    [
      "Raining at marine Drive",
      "Roshan Amit Singh",
      "Raining_at_marine_Drive.jpg",
      "4.0",
    ],
    [
      "Marine Drive and Malabar Hill View at Monsoon Time",
      "Feroze Ahmad 2",
      "Marine_Drive_and_Malabar_Hill_View_at_Monsoon_Time.jpg",
      "4.0",
    ],
  ];
  return (
    <main className="max-w-3xl mx-auto p-6 md:p-12 space-y-8 text-ink-primary">
      <Link prefetch={false} href="/" className="text-ocean-crystal hover:underline">
        PRAVAHA
      </Link>
      <h1 className="text-3xl font-display font-semibold">Photography & 3D attribution</h1>
      <p className="text-ink-secondary">
        These photographs provide environmental context. They do not document
        PRAVAHA field operations, a pilot deployment, or verified recovery.
        Images are resized, cropped for layouts, and displayed with a color
        overlay. Adapted images remain available under their respective
        ShareAlike licenses.
      </p>
      {images.map(([title, author, file, version]) => (
        <article key={file} className="glass-panel p-6 space-y-2">
          <h2 className="text-lg font-medium">{title}</h2>
          <p>Photograph by {author}.</p>
          <div className="flex flex-wrap gap-5 text-ocean-crystal">
            <a href={`https://commons.wikimedia.org/wiki/File:${file}`}>
              Original & attribution
            </a>
            <a href={`https://creativecommons.org/licenses/by-sa/${version}/`}>
              CC BY-SA {version}
            </a>
          </div>
        </article>
      ))}
      <section className="space-y-5">
        <h2 className="text-2xl">Typography & original artwork</h2>
        <p>Manrope, Geist, Newsreader, IBM Plex Mono and Noto Sans Devanagari are self-hosted under the SIL Open Font License. The Anatomy of Flow is original parametric geometry with optical materials, animated droplets and artistic light projections; it is not a scientific fluid simulation.</p>
        <div className="flex flex-wrap gap-4 text-ocean-crystal"><a href="https://github.com/vercel/geist-font/blob/main/OFL.txt">Geist license</a><a href="https://github.com/google/fonts/tree/main/ofl/newsreader">Newsreader license</a></div>
      </section>
      <section className="space-y-5">
        <h2 className="text-2xl">Reference presentation artwork</h2>
        <p>The glass sculpture presentation, coastal district overview, silk-wave background, sign-in studio, glass droplet and principle icons were created with OpenAI image generation from the supplied design references. These are illustrative artwork, not photographs of PRAVAHA operations or surveyed infrastructure. The separately accessible live 3D views use the interactive models credited below.</p>
      </section>
      <section className="space-y-5">
        <h2 className="text-2xl">Flagship environmental assets</h2>
        <p>
          3D architecture and lighting are contextual assets adapted for a
          conceptual Mumbai-inspired district. No asset documents an installed
          PRAVAHA sensor or a surveyed Mumbai building.
        </p>
        <article className="glass-panel p-6">
          <h3 className="font-display font-semibold text-lg">Architectural models, HDRI, botanicals & PBR materials</h3>
          <p className="text-sm text-ink-secondary mt-3 leading-relaxed">
            Apartment facade: James Ray Cock. Street Lamp 01: Josh Dean. Shrub 02:
            Rico Cilliers. Modular Street Seating: Stuart Attenborrow. Water Manhole
            Cover: Raunox. Qwantani Dusk HDRI: Greg Zaal &amp; Jarod Guest. Cannon HDRI:
            Greg Zaal. Studio Small 07: Greg Zaal (the transmitted studio backdrop is light-balanced locally). Island Tree 01: Rico Cilliers and Rob Tuytel (geometry simplified, original PBR textures retained). Concrete: Rob Tuytel. Asphalt Floor: eye-candy.xyz. All via
            Poly Haven, CC0. Assets are adapted or re-toned for the conceptual coastal
            environment.
          </p>
          <div className="flex flex-wrap gap-4 mt-4 text-sm text-ocean-crystal">
            <a href="https://polyhaven.com/a/modular_urban_apartments_facade">
              Facade source
            </a>
            <a href="https://polyhaven.com/a/street_lamp_01">
              Street lamp source
            </a>
            <a href="https://polyhaven.com/a/island_tree_01">Scanned coastal tree</a>
            <a href="https://polyhaven.com/a/studio_small_07">Studio lighting</a>
            <a href="https://polyhaven.com/a/shrub_02">Coastal shrubs</a>
            <a href="https://polyhaven.com/a/modular_street_seating">Street seating</a>
            <a href="https://polyhaven.com/a/water_manhole_cover">Manhole cover</a>
            <a href="https://polyhaven.com/a/qwantani_dusk_1k">Dusk HDR source</a>
            <a href="https://polyhaven.com/a/concrete">Concrete source</a>
            <a href="https://polyhaven.com/a/asphalt_floor">Asphalt source</a>
            <a href="https://creativecommons.org/publicdomain/zero/1.0/">
              CC0 license
            </a>
          </div>
        </article>
        <article className="glass-panel p-6">
          <h3 className="font-display font-semibold text-lg">Plastic accumulation in an open drain</h3>
          <p className="text-sm text-ink-secondary mt-2">
            Johnnybam · Umuzocha, Awka, Anambra State, Nigeria · CC0. Interface
            image is cropped and overlaid with captions.
          </p>
          <a
            className="text-sm text-ocean-crystal mt-2 inline-block"
            href="https://commons.wikimedia.org/wiki/File:Waste_pollution_in_drain_at_umuzocha_Awka_Anambra_state.jpg"
          >
            Original and license
          </a>
        </article>
        <article className="glass-panel p-6">
          <h3 className="font-display font-semibold text-lg">Marine plastic debris on Laysan Island</h3>
          <p className="text-sm text-ink-secondary mt-2">
            Susan White / USFWS · Laysan Island, Hawaii · U.S. government
            public-domain work; source also lists CC BY 2.0. Interface image is
            cropped and overlaid with captions.
          </p>
          <div className="flex gap-4 text-sm text-ocean-crystal mt-2">
            <a href="https://commons.wikimedia.org/wiki/File:Beach_strewn_with_plastic_debris_(8080500982).jpg">
              Original and attribution
            </a>
            <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>
          </div>
        </article>
        <p className="text-sm text-glacial-platinum">
          These photographs are external environmental context. Neither is
          Mumbai, a PRAVAHA inspection, or verified project recovery.
        </p>
        <a className="text-ocean-crystal text-sm" href="/assets/flagship/ASSET_CREDITS.md">
          Full asset provenance
        </a>
      </section>
    </main>
  );
}
