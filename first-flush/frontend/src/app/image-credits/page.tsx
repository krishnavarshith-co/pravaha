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
    <main className="max-w-3xl mx-auto p-6 md:p-12 space-y-8">
      <Link prefetch={false} href="/" className="text-sea-glass">
        PRAVAHA
      </Link>
      <h1 className="text-3xl font-semibold">Photography & attribution</h1>
      <p className="text-muted-silver">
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
          <div className="flex flex-wrap gap-5 text-sea-glass">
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
        <h2 className="text-2xl">Flagship environmental assets</h2>
        <p>
          3D architecture and lighting are contextual assets adapted for a
          conceptual Mumbai-inspired district. No asset documents an installed
          PRAVAHA sensor or a surveyed Mumbai building.
        </p>
        <article className="glass-panel p-6">
          <h3>Architectural models, HDR and PBR materials</h3>
          <p className="text-sm text-muted-silver mt-3">
            Apartment facade: James Ray Cock. Street Lamp 01: Josh Dean. Cannon
            HDR: Greg Zaal. Concrete: Rob Tuytel. Asphalt Floor: eye-candy.xyz.
            All via Poly Haven, CC0. Facade modules were assembled and
            optimized; models and materials are recolored or reused in the
            conceptual environment.
          </p>
          <div className="flex flex-wrap gap-4 mt-4 text-sea-glass">
            <a href="https://polyhaven.com/a/modular_urban_apartments_facade">
              Facade source
            </a>
            <a href="https://polyhaven.com/a/street_lamp_01">
              Street lamp source
            </a>
            <a href="https://polyhaven.com/a/cannon">HDR source</a>
            <a href="https://polyhaven.com/a/concrete">Concrete source</a>
            <a href="https://polyhaven.com/a/asphalt_floor">Asphalt source</a>
            <a href="https://creativecommons.org/publicdomain/zero/1.0/">
              CC0 license
            </a>
          </div>
        </article>
        <article className="glass-panel p-6">
          <h3>Plastic accumulation in an open drain</h3>
          <p>
            Johnnybam · Umuzocha, Awka, Anambra State, Nigeria · CC0. Interface
            image is cropped and overlaid with captions.
          </p>
          <a
            className="text-sea-glass"
            href="https://commons.wikimedia.org/wiki/File:Waste_pollution_in_drain_at_umuzocha_Awka_Anambra_state.jpg"
          >
            Original and license
          </a>
        </article>
        <article className="glass-panel p-6">
          <h3>Marine plastic debris on Laysan Island</h3>
          <p>
            Susan White / USFWS · Laysan Island, Hawaii · U.S. government
            public-domain work; source also lists CC BY 2.0. Interface image is
            cropped and overlaid with captions.
          </p>
          <div className="flex gap-4 text-sea-glass">
            <a href="https://commons.wikimedia.org/wiki/File:Beach_strewn_with_plastic_debris_(8080500982).jpg">
              Original and attribution
            </a>
            <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>
          </div>
        </article>
        <p className="text-sm text-champagne">
          These photographs are external environmental context. Neither is
          Mumbai, a PRAVAHA inspection, or verified project recovery.
        </p>
        <a className="text-sea-glass" href="/assets/flagship/ASSET_CREDITS.md">
          Full asset provenance
        </a>
      </section>
    </main>
  );
}
