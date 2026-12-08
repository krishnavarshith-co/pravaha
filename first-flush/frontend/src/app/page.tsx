"use client";

import { useUIPreferences } from "@/lib/ui-preferences";
import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  ChevronDown,
  CloudRain,
  Droplets,
  ShieldCheck,
  ChartNoAxesColumnIncreasing,
} from "lucide-react";
import { SolutionsShowcase } from "@/components/public/SolutionsShowcase";
import { RainClockPreview } from "@/components/public/RainClockPreview";
import { ScrollNarrative } from "@/components/public/ScrollNarrative";
import { InteractiveWorkflow } from "@/components/public/InteractiveWorkflow";
import { FlowingWaterBanner } from "@/components/public/FlowingWaterBanner";
import { LiquidGlassNavbar } from "@/components/layout/LiquidGlassNavbar";
import { PravahaBrand } from "@/components/brand/PravahaBrand";
import { ResponsiblePrinciples } from "@/components/public/ResponsiblePrinciples";
import { SectionArtwork } from "@/components/public/SectionArtwork";
import { PlatinumTiltCard } from "@/components/ui/LiquidGlass";
import type { HeroViewpoint } from "@/components/three/CoastalCatchmentScene";

const CoastalCatchmentScene = dynamic(
  () => import("@/components/three/CoastalCatchmentScene"),
  { ssr: false },
);

const CatchmentDigitalTwin3D = dynamic(
  () => import("@/components/three/CatchmentDigitalTwin3D"),
  {
    ssr: false,
    loading: () => (
      <section
        className="py-14 md:py-20 px-3 sm:px-5"
        aria-label="Catchment Digital Twin loading"
      >
        <div className="mx-auto w-[94vw] max-w-[1440px] h-[520px] lg:h-[84vh] lg:min-h-[720px] lg:max-h-[900px] rounded-[24px] border border-mineral-border bg-porcelain flex flex-col items-center justify-center gap-3 text-center px-6">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-petrol-jade">
            Catchment Digital Twin
          </span>
          <p className="text-lg font-medium text-ink-primary">
            Initializing real-time 3D drainage network…
          </p>
        </div>
      </section>
    ),
  },
);

export default function LandingPage() {
  const { preferences, systemReduced } = useUIPreferences();
  const modesSectionRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const [heroView, setHeroView] = useState<HeroViewpoint>("sculpture");

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      preferences.reduceMotion ||
      systemReduced
    )
      return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>(".mode-story-card");
      if (cards.length) {
        gsap.from(cards, {
          y: 28,
          opacity: 0,
          duration: 0.7,
          stagger: 0.14,
          ease: "power2.out",
          scrollTrigger: {
            trigger: modesSectionRef.current,
            start: "top 78%",
            once: true,
          },
        });
      }
    }, modesSectionRef);

    return () => ctx.revert();
  }, [preferences.reduceMotion, systemReduced]);

  useEffect(() => {
    if (
      preferences.reduceMotion ||
      systemReduced ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    try {
      if (sessionStorage.getItem("pravaha-flagship-intro")) return;
      sessionStorage.setItem("pravaha-flagship-intro", "seen");
    } catch {}
    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      tl.from(".hero-copy .eyebrow", { opacity: 0, y: 8, duration: 0.3 }, 0.1)
        .from(
          ".hero-line",
          {
            clipPath: "inset(100% 0% 0% 0%)",
            y: 18,
            duration: 0.8,
            stagger: 0.12,
            ease: "power3.out",
          },
          0.4,
        )
        .from(
          ".hero-description,.hero-actions,.hero-context",
          { opacity: 0, y: 12, duration: 0.45, stagger: 0.08 },
          0.7,
        );
    }, heroRef);
    return () => ctx.revert();
  }, [preferences.reduceMotion, systemReduced]);

  return (
    <div className="landing-page min-h-screen text-ink-primary">
      <LiquidGlassNavbar />

      <section className="cinematic-hero" ref={heroRef}>
        <CoastalCatchmentScene onViewChange={setHeroView} />
        <div className="hero-lighting" aria-hidden="true" />
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="sr-only" lang="sa" style={{ fontFamily: "var(--font-devanagari)" }}>
              प्रवाह
            </span>{" "}
            COASTAL INTELLIGENCE
          </p>
          <h1>
            <span className="hero-line">Predict the storm.</span>
            <span className="hero-line">Protect the coast.</span>
          </h1>
          <p className="hero-description">
            From rainfall intelligence to verified plastic recovery, PRAVAHA helps coastal cities make better decisions before, during and after the storm.
          </p>
          <div className="hero-actions">
            <Link prefetch={false} href="/sign-in" className="btn-primary">
              Enter PRAVAHA <ArrowRight size={17} aria-hidden="true"/>
            </Link>
            <Link
              prefetch={false}
              href="#narrative"
              className="btn-secondary"
            >
              Explore the Technology
            </Link>
          </div>
          <div className="hero-context">
            <span className="context-rule" />
            Built for resilient coastal cities.
            <br />
            <em>Scientific project: Predicting the First Flush.</em>
          </div>
        </div>
        <div className="hero-location">
          <span>
            {heroView === "sculpture"
              ? "THE ANATOMY OF FLOW"
              : "MUMBAI-INSPIRED CATCHMENT"}
          </span>
          <p>
            {heroView === "sculpture"
              ? "Original optical glass study · Real-time 3D"
              : "Interactive 3D · Conceptual environmental scene"}
          </p>
          <p>
            {heroView === "sculpture"
              ? "Drag to orbit · Scroll to zoom · Right-drag to pan"
              : "Drag to explore · Not a hydraulic simulation"}
          </p>
        </div>
        <div className="hero-bottom-bar">
          <div>
            <Droplets />
            <p>
              <strong>Monitor</strong>
              <span>Understand conditions on the ground</span>
            </p>
          </div>
          <div>
            <CloudRain />
            <p>
              <strong>Forecast</strong>
              <span>Anticipate the first-flush window</span>
            </p>
          </div>
          <div>
            <ShieldCheck />
            <p>
              <strong>Act before</strong>
              <span>Prepare a safe, accountable response</span>
            </p>
          </div>
          <a href="#narrative" aria-label="Scroll to environmental narrative">
            <ChevronDown size={18} />
          </a>
        </div>
      </section>

      <ScrollNarrative />

      {/* SECTION 2: THE ENVIRONMENTAL CHALLENGE (PORCELAIN EDITORIAL SURFACE) */}
      <section
        id="challenge"
        className="editorial-porcelain py-20 md:py-28 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="eyebrow">The Environmental Challenge</span>
            <h2
              className="font-display font-semibold tracking-tight text-ink-inverse"
              style={{
                fontSize: "clamp(2.15rem, 3.8vw, 3.5rem)",
                lineHeight: 1.08,
              }}
            >
              When it rains,{" "}
              <span className="challenge-emphasis font-editorial italic font-normal text-petrol-jade">
                cities flush
              </span>{" "}
              <br className="challenge-heading-break" />to the coast.
            </h2>
            <p className="text-base md:text-lg leading-relaxed">
              Across monsoon-exposed coastal cities, plastic packaging and
              bottles accumulate inside open stormwater channels and market
              drains during dry intervals. When the initial surge of rain—the{" "}
              <strong className="font-semibold">first flush</strong>—hits
              impervious streets, accumulated debris is mobilized toward tidal
              outfalls within minutes.
            </p>
            <p className="leading-relaxed">
              Once runoff enters surging drains, active manual clearing becomes
              hazardous and interception windows collapse. Predicting where
              debris builds up—and calculating exactly what field crews can
              clear before rainfall arrives—turns coastal plastic defense from
              post-spill reaction into disciplined prevention.
            </p>
            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <PlatinumTiltCard surface="porcelain" maxTilt={2.5} className="p-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-petrol-jade font-semibold mb-1.5">
                  <Droplets aria-hidden="true" />Pre-Storm Window
                </p>
                <p className="text-sm leading-relaxed">
                  Prioritizes accessible, high-accumulation drains safely before
                  runoff surge begins.
                </p>
              </PlatinumTiltCard>
              <PlatinumTiltCard surface="porcelain" maxTilt={2.5} className="p-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-petrol-jade font-semibold mb-1.5">
                  <ChartNoAxesColumnIncreasing aria-hidden="true" />Post-Storm Accountability
                </p>
                <p className="text-sm leading-relaxed">
                  Links post-rain inspections, weighed recovery records, and
                  partner receipts to each event.
                </p>
              </PlatinumTiltCard>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <PlatinumTiltCard surface="porcelain" maxTilt={2} className="p-2 overflow-hidden">
              <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-midnight-navy">
                <Image
                  src="/assets/flagship/drain-plastic-awka.jpg"
                  alt="Plastic accumulation inside an open drainage channel in Awka, Nigeria"
                  fill
                  sizes="(max-width: 1023px) 100vw, 50vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-atlantic-black/85 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
                  <span className="bg-atlantic-black/80 backdrop-blur-md px-2.5 py-1 rounded-full border border-arctic-silver/20 text-ink-primary">
                    Awka, Nigeria · Urban drainage
                  </span>
                  <span className="bg-atlantic-black/80 backdrop-blur-md px-2.5 py-1 rounded-full border border-ocean-crystal/30 text-ocean-crystal">
                    Context photograph · not field evidence
                  </span>
                </div>
              </div>
            </PlatinumTiltCard>

            <PlatinumTiltCard surface="porcelain" maxTilt={2} className="p-2 overflow-hidden">
              <div className="relative aspect-[21/9] rounded-xl overflow-hidden bg-midnight-navy">
                <Image
                  src="/assets/flagship/coastal-plastic-laysan.jpg"
                  alt="Marine plastic debris washed ashore on Laysan Island, Hawaii"
                  fill
                  sizes="(max-width: 1023px) 100vw, 50vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-atlantic-black/85 via-atlantic-black/35 to-transparent" />
                <div className="absolute bottom-3 left-3 text-xs text-ink-primary">
                  Laysan Island, Hawaii · Susan White / USFWS · Context, not field evidence
                </div>
              </div>
            </PlatinumTiltCard>
          </div>
        </div>
      </section>

      <section
        id="operating-modes"
        ref={modesSectionRef}
        className="flagship-section"
      >
        <header className="editorial-heading">
          <p className="eyebrow">Three integrated solutions</p>
          <h2 className="font-display">
            One connected response.
            <br />
            <span className="font-editorial italic font-normal text-ocean-crystal">
              Before, during, and after
            </span>{" "}
            rainfall.
          </h2>
          <p>
            Explore how field evidence becomes a safe decision—and a verifiable
            outcome.
          </p>
        </header>
        <SectionArtwork />
        <SolutionsShowcase />
      </section>

      {/* SECTION 4: INTERACTIVE 3D CATCHMENT DIGITAL TWIN */}
      <CatchmentDigitalTwin3D />

      {/* SECTION 5: RAINCLOCK PREVIEW (PORCELAIN CONTRAST BAND) */}
      <section id="rainclock-preview" className="editorial-porcelain py-20 md:py-28 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1380px] mx-auto">
          <header className="editorial-heading">
            <p className="eyebrow">The signature decision engine</p>
            <h2 className="font-display font-semibold tracking-tight text-ink-inverse">
              Every minute changes
              <br />
              <em>the intervention.</em>
            </h2>
            <p>
              Risk determines where to look. The available window determines what
              crews can safely complete.
            </p>
          </header>
          <SectionArtwork />
          <RainClockPreview />
        </div>
      </section>

      {/* SECTION 6: ANIMATED CLOSED-LOOP ARCHITECTURE */}
      <InteractiveWorkflow />

      {/* SECTION 7: RESPONSIBLE AI */}
      <ResponsiblePrinciples />

      {/* SECTION 8: CINEMATIC CLOSING CALL TO ACTION */}
      <section id="closing" className="relative overflow-hidden py-24 md:py-32 px-4 sm:px-6 border-t border-arctic-silver/15 bg-atlantic-black">
        <FlowingWaterBanner />
        <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6">
          <p className="eyebrow">Intelligence in Every Drop</p>
          <h2
            className="font-display font-semibold tracking-tight text-ink-primary"
            style={{ fontSize: "clamp(2.2rem, 4.2vw, 3.75rem)", lineHeight: 1.08 }}
          >
            Intelligence that flows.
            <br />
            <span className="font-editorial italic font-normal text-ocean-crystal">
              Protection that lasts.
            </span>
          </h2>
          <p className="text-ink-secondary text-base md:text-lg leading-relaxed max-w-2xl mx-auto">
            From the first rainfall forecast to the final verified recovery—step inside the
            Catchment Digital Twin, RainClock planner, and audited recovery ledger.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4 pt-3">
            <Link
              prefetch={false}
              href="/sign-in"
              className="btn-primary text-base px-8 py-3.5"
            >
              <span>Enter PRAVAHA</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              prefetch={false}
              href="/features"
              className="btn-secondary text-base px-8 py-3.5"
            >
              Explore the Technology
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 9: ATLANTIC PLATINUM FOOTER (INDEPENDENT PRODUCT IDENTITY) */}
      <footer className="border-t border-arctic-silver/15 py-14 px-4 sm:px-6 bg-atlantic-black">
        <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <PravahaBrand />
            </div>
            <p className="text-xs text-ink-secondary">
              Predict the Storm. Protect the Coast.
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-ink-primary font-semibold">
              Platform
            </h3>
            <ul className="space-y-1.5 text-xs text-ink-secondary">
              <li>
                <Link
                  prefetch={false}
                  href="/features"
                  className="hover:text-ocean-crystal transition-colors"
                >
                  Capabilities
                </Link>
              </li>
              <li>
                <Link
                  prefetch={false}
                  href="/methodology"
                  className="hover:text-ocean-crystal transition-colors"
                >
                  Methodology
                </Link>
              </li>
              <li><Link href="/responsible-ai-principles">Responsible AI</Link></li>
              <li>
                <Link
                  prefetch={false}
                  href="/impact"
                  className="hover:text-ocean-crystal transition-colors"
                >
                  Impact Approach
                </Link>
              </li>
              <li>
                <Link
                  prefetch={false}
                  href="/sign-in"
                  className="hover:text-ocean-crystal transition-colors"
                >
                  Operator Sign In
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-ink-primary font-semibold">
              Scientific Project
            </h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              IIT Bombay Techfest InnovateX 2026 Grand Finals Prototype.
              <br />
              Project title: Predicting the First Flush.
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-ink-primary font-semibold">
              Data & Simulation Disclosures
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              The 5-location Mumbai-inspired catchment is a conceptual
              prototype; coordinates are not surveyed drain positions. Context
              photography does not document pilot operations. Risk categories
              are illustrative weighted heuristics, not scientifically validated
              probabilities.
            </p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-arctic-silver/10 flex flex-wrap items-center justify-between gap-4 text-xs text-ink-muted">
          <Link
            prefetch={false}
            href="/image-credits"
            className="hover:text-ocean-crystal transition-colors"
          >
            3D asset & photography credits · Open licenses
          </Link>
          <span>PRAVAHA · Coastal Stormwater Plastic Intelligence</span>
        </div>
      </footer>
    </div>
  );
}
