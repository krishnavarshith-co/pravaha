"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudLightning,
  CloudRain,
  Droplets,
  Eye,
  Recycle,
  Scan,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { LiquidGlassNavbar } from "@/components/layout/LiquidGlassNavbar";
import { GlassPanel } from "@/components/ui/LiquidGlass";

const CatchmentDigitalTwin3D = dynamic(
  () => import("@/components/three/CatchmentDigitalTwin3D"),
  {
    ssr: false,
    loading: () => (
      <section className="py-14 md:py-20 px-3 sm:px-5" aria-label="Catchment Digital Twin loading">
        <div className="mx-auto w-[94vw] max-w-[1440px] h-[520px] lg:h-[84vh] lg:min-h-[720px] lg:max-h-[900px] rounded-[24px] border border-[#54C8B8]/20 bg-[#070C12] flex flex-col items-center justify-center gap-3 text-center px-6">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#54C8B8]">
            Catchment Digital Twin
          </span>
          <p className="text-lg font-medium text-[#F3F4F1]">
            Initializing real-time 3D drainage network…
          </p>
        </div>
      </section>
    ),
  }
);

export default function LandingPage() {
  const modesSectionRef = useRef<HTMLElement>(null);
  const [demoLeadMinutes, setDemoLeadMinutes] = useState(140);

  useEffect(() => {
    if (typeof window === "undefined") return;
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
  }, []);

  const feasibleSitesDemo = Math.min(5, Math.max(0, Math.floor((demoLeadMinutes - 15) / 48)));

  return (
    <div className="landing-page min-h-screen text-soft-ivory">
      <LiquidGlassNavbar />

      <section className="cinematic-hero">
        <Image src="/images/mumbai-reflections.webp" alt="Rain reflected in wet cobblestones outside the Taj Mahal Palace in Mumbai" fill priority sizes="100vw" className="hero-photograph"/>
        <div className="hero-lighting" aria-hidden="true"/>
        <div className="hero-copy">
          <p className="eyebrow">ENVIRONMENTAL INTELLIGENCE / FIRST FLUSH</p>
          <h1>Predict the Storm.<br/><span>Protect the Coast.</span></h1>
          <p className="hero-description">A clearer picture. A timely response.<br/>Environmental intelligence for monitoring, forecasting, and managing the first flush of urban stormwater.</p>
          <div className="hero-actions"><Link href="/sign-up" className="btn-primary">Get Started</Link><Link href="#operating-modes" className="btn-secondary">Explore the Product</Link></div>
          <div className="hero-context"><span className="context-rule"/>Built for resilient coastal cities.<br/>Inspired by Mumbai.</div>
        </div>
        <div className="hero-location"><span>MUMBAI, INDIA</span><p>Where the city meets the sea.</p><a href="/image-credits">Photograph: Debjyotiarr · CC BY-SA 3.0</a></div>
        <div className="hero-bottom-bar">
          <div><Droplets/><p><strong>Monitor</strong><span>Understand conditions on the ground</span></p></div>
          <div><CloudRain/><p><strong>Forecast</strong><span>Anticipate the first-flush window</span></p></div>
          <div><ShieldCheck/><p><strong>Act before</strong><span>Prepare a safe, accountable response</span></p></div>
          <a href="#challenge" aria-label="Scroll to environmental challenge"><ChevronDown size={18}/></a>
        </div>
      </section>

      {/* SECTION 2: THE ENVIRONMENTAL CHALLENGE */}
      <section id="challenge" className="py-20 md:py-28 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne">
              The Environmental Challenge
            </span>
            <h2
              className="font-semibold tracking-tight text-soft-ivory"
              style={{ fontSize: "clamp(2rem, 3.8vw, 3.25rem)", lineHeight: 1.12 }}
            >
              When it rains, cities flush to the coast.
            </h2>
            <p className="text-muted-silver text-base md:text-lg leading-relaxed">
              Across monsoon-exposed coastal cities, plastic packaging and bottles accumulate inside
              open stormwater channels and market drains during dry intervals. When the initial surge of
              rain—the <span className="text-soft-ivory font-medium">first flush</span>—hits impervious streets,
              accumulated debris is mobilized toward tidal outfalls within minutes.
            </p>
            <p className="text-muted-silver leading-relaxed">
              Once runoff enters surging drains, active manual clearing becomes hazardous and interception windows
              collapse. Predicting where debris builds up—and calculating exactly what field crews can clear before
              rainfall arrives—turns coastal plastic defense from post-spill reaction into disciplined prevention.
            </p>
            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <GlassPanel className="p-4">
                <p className="text-xs uppercase tracking-wider text-emerald-aqua font-semibold mb-1">
                  Pre-Storm Window
                </p>
                <p className="text-sm text-muted-silver">
                  Prioritizes accessible, high-accumulation drains safely before runoff surge begins.
                </p>
              </GlassPanel>
              <GlassPanel className="p-4">
                <p className="text-xs uppercase tracking-wider text-champagne font-semibold mb-1">
                  Post-Storm Accountability
                </p>
                <p className="text-sm text-muted-silver">
                  Links post-rain inspections, weighed recovery records, and partner receipts to each event.
                </p>
              </GlassPanel>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="glass-panel-elevated p-2 overflow-hidden">
              <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-deep-ocean">
                <Image
                  src="/images/mumbai-gateway.webp"
                  alt="Rain-soaked pavement and a street drain beside the Gateway of India in Mumbai"
                  fill
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-[11px] text-muted-silver">
                  <span className="bg-obsidian/75 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10">
                    Mumbai · Gateway of India
                  </span>
                  <span className="bg-obsidian/75 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10 text-champagne">
                    Context photograph · not field evidence
                  </span>
                </div>
              </div>
            </div>
            <div className="glass-panel p-2 overflow-hidden">
              <div className="relative aspect-[21/9] rounded-xl overflow-hidden bg-deep-ocean">
                <Image
                  src="/images/marine-rain.jpg"
                  alt="Rain along Mumbai’s Marine Drive and the Arabian Sea"
                  fill
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-obsidian/80 via-obsidian/30 to-transparent" />
                <div className="absolute bottom-3 left-3 text-xs text-soft-ivory">
                  Marine Drive · Context photograph, not field evidence
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: THREE OPERATING MODES (GSAP Scroll-Driven Story) */}
      <section id="operating-modes" ref={modesSectionRef} className="py-20 md:py-28 px-4 sm:px-6 bg-deep-ocean/40 border-y border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-14 space-y-3">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-aqua">
              Three Operating Modes
            </span>
            <h2
              className="font-semibold tracking-tight text-soft-ivory"
              style={{ fontSize: "clamp(2rem, 3.6vw, 3.25rem)", lineHeight: 1.12 }}
            >
              A complete response to rainfall risk.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                num: "01",
                icon: Eye,
                accent: "text-emerald-aqua bg-emerald-aqua/10 border-emerald-aqua/25",
                title: "Daily Monitoring",
                desc: "Structured field inspections capture drain blockage, water level, visible plastic load, before/after photographs, and scale-measured weights into a persistent audit ledger.",
              },
              {
                num: "02",
                icon: CloudRain,
                accent: "text-champagne bg-champagne/10 border-champagne/25",
                title: "Forecast-Based Prevention",
                desc: "Combines Open-Meteo hourly precipitation forecasts with catchment risk weights and RainClock team scheduling to clear top-risk sites safely before storm arrival.",
              },
              {
                num: "03",
                icon: CloudLightning,
                accent: "text-risk-high bg-risk-high/10 border-risk-high/25",
                title: "Unexpected Rainfall Response",
                desc: "When unforecast rain strikes, active in-drain intervention is blocked for crew safety, historically vulnerable drains are re-ranked, and post-rainfall inspection tasks dispatch automatically.",
              },
            ].map((mode) => (
              <GlassPanel key={mode.num} className="mode-story-card flex flex-col justify-between gap-6">
                <div className="mode-photo" style={{backgroundImage: `url(${mode.num === "01" ? "/images/mumbai-gateway.webp" : mode.num === "02" ? "/images/mumbai-monsoon.jpg" : "/images/marine-rain.jpg"})`}} aria-hidden="true"/>
                <div className="mode-copy space-y-4">
                  <div className="flex items-center justify-between">
                    <span className={`w-11 h-11 rounded-xl border flex items-center justify-center ${mode.accent}`}>
                      <mode.icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs text-muted-silver/70">MODE {mode.num}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-soft-ivory">{mode.title}</h3>
                  <p className="text-sm text-muted-silver leading-relaxed">{mode.desc}</p>
                </div>
                <Link
                  href="/features"
                  className="relative text-sm font-medium text-emerald-aqua hover:underline inline-flex items-center gap-1.5"
                >
                  Inspect capabilities 
                </Link>
              </GlassPanel>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: INTERACTIVE 3D CATCHMENT DIGITAL TWIN */}
      <CatchmentDigitalTwin3D />

      {/* SECTION 5: RAINCLOCK TEASER */}
      <section className="py-20 md:py-28 px-4 sm:px-6 bg-deep-ocean/40 border-y border-white/5">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-champagne/10 border border-champagne/25 text-champagne text-xs font-semibold">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Signature Decision Engine
            </span>
            <h2
              className="font-semibold tracking-tight text-soft-ivory"
              style={{ fontSize: "clamp(2rem, 3.6vw, 3.25rem)", lineHeight: 1.12 }}
            >
              RainClock turns lead time into feasible action.
            </h2>
            <p className="text-muted-silver leading-relaxed">
              Ranking drains by risk alone fails when travel time and cleanup duration exceed the window
              before rainfall hits. RainClock optimizes team assignments against rainfall arrival,
              enforces a mandatory pre-rain safety buffer, and flags locations requiring post-rain inspection instead.
            </p>
            <ul className="space-y-2.5 text-sm text-soft-ivory">
              {[
                "Separates risk priority from operational feasibility",
                "Requires explicit human approval before dispatching field teams",
                "Compares Routine Rotation vs. Risk-Only vs. RainClock side-by-side",
              ].map((line) => (
                <li key={line} className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-aqua shrink-0" aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <GlassPanel variant="elevated" className="lg:col-span-6 space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-silver">
                Interactive Lead-Time Feasibility Preview
              </span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-champagne/15 text-champagne">
                Simulated Scenario
              </span>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-2">
                <label htmlFor="lead-slider" className="text-muted-silver">
                  Forecast Rainfall Arrival Window
                </label>
                <span className="font-mono font-semibold text-emerald-aqua tabular-nums">
                  {Math.floor(demoLeadMinutes / 60)}h {demoLeadMinutes % 60}m
                </span>
              </div>
              <input
                id="lead-slider"
                type="range"
                min={20}
                max={300}
                step={10}
                value={demoLeadMinutes}
                onChange={(e) => setDemoLeadMinutes(Number(e.target.value))}
                className="w-full accent-emerald-aqua cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-obsidian/60 border border-white/10">
                <p className="text-xs text-muted-silver">Feasible Pre-Rain Sites (2 Teams)</p>
                <p className="text-3xl font-bold text-emerald-aqua tabular-nums mt-1">
                  {feasibleSitesDemo} <span className="text-sm font-normal text-muted-silver">/ 5</span>
                </p>
              </div>
              <div className="p-4 rounded-xl bg-obsidian/60 border border-white/10">
                <p className="text-xs text-muted-silver">Safety Buffer Enforced</p>
                <p className="text-3xl font-bold text-champagne tabular-nums mt-1">15 min</p>
              </div>
            </div>
            {demoLeadMinutes < 65 && (
              <div className="flex items-center gap-2 text-xs text-risk-high bg-risk-high/10 border border-risk-high/25 rounded-xl p-3">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Window too tight for safe full drain cleaning—RainClock switches to post-rain inspection tasks.</span>
              </div>
            )}
          </GlassPanel>
        </div>
      </section>

      {/* SECTION 6: HOW THE SYSTEM WORKS */}
      <section className="py-20 md:py-24 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-aqua">
            End-to-End Operational Loop
          </span>
          <h2
            className="font-semibold tracking-tight text-soft-ivory"
            style={{ fontSize: "clamp(2rem, 3.6vw, 3.25rem)", lineHeight: 1.12 }}
          >
            How the System Works
          </h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { icon: Eye, title: "Observe", desc: "Field inspections & before/after imagery" },
            { icon: Brain, title: "Analyze", desc: "Transparent multi-factor risk scoring" },
            { icon: BarChart3, title: "Prioritize", desc: "RainClock time & team feasibility" },
            { icon: Zap, title: "Act", desc: "Human-approved request dispatch" },
            { icon: Scan, title: "Verify", desc: "Scale weights & photo evidence" },
            { icon: Recycle, title: "Learn", desc: "Post-event outcome feedback" },
          ].map((step, idx) => (
            <GlassPanel key={step.title} className="p-5 text-center space-y-3">
              <div className="text-[11px] font-mono text-muted-silver">0{idx + 1}</div>
              <div className="w-11 h-11 rounded-xl bg-emerald-aqua/10 border border-emerald-aqua/20 flex items-center justify-center mx-auto text-emerald-aqua">
                <step.icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-semibold text-soft-ivory">{step.title}</h3>
              <p className="text-xs text-muted-silver leading-relaxed">{step.desc}</p>
            </GlassPanel>
          ))}
        </div>
      </section>

      {/* SECTION 7: RESPONSIBLE AI */}
      <section className="py-20 md:py-24 px-4 sm:px-6 bg-deep-ocean/40 border-y border-white/5">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-12 space-y-3">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-aqua">
              Responsible AI Principles
            </span>
            <h2
              className="font-semibold tracking-tight text-soft-ivory"
              style={{ fontSize: "clamp(1.9rem, 3.4vw, 3rem)", lineHeight: 1.15 }}
            >
              Built for scientific honesty, not black-box overclaiming.
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                title: "Human-in-the-Loop Dispatch",
                desc: "RainClock schedules and AI photo screenings require explicit human review and approval before task dispatch or verification.",
              },
              {
                title: "Measured vs. Predicted Separation",
                desc: "Image-assisted counts never become verified kilograms. Weights are recorded as measured only when entered from physical scale readings.",
              },
              {
                title: "Missing-Data Transparency",
                desc: "Missing rainfall or inspection observations are never silently treated as zero; warnings and factor completeness accompany every risk score.",
              },
              {
                title: "Documented Risk Heuristics",
                desc: "Weights (30/20/20/15/15) and Low–Critical categories are transparent illustrative thresholds—never mislabeled as calibrated probabilities.",
              },
              {
                title: "Honest Model Availability",
                desc: "When external vision inference credentials are absent, the platform reports unavailable status clearly and preserves full manual inspection.",
              },
              {
                title: "Evidence-Gated Partner Handoff",
                desc: "Recovery partner acceptance cannot be finalized without uploaded photo proof, measured weight, and a handoff receipt reference.",
              },
            ].map((card) => (
              <GlassPanel key={card.title} className="space-y-2.5">
                <div className="flex items-center gap-2 text-emerald-aqua">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <h3 className="font-semibold text-soft-ivory text-base">{card.title}</h3>
                </div>
                <p className="text-sm text-muted-silver leading-relaxed">{card.desc}</p>
              </GlassPanel>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 8: TEAM */}
      <section className="py-20 md:py-24 px-4 sm:px-6 max-w-5xl mx-auto">
        <div className="text-center mb-12 space-y-2">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne">
            Team
          </span>
          <h2 className="text-3xl md:text-4xl font-semibold text-soft-ivory">
            Nxt Step Innovators
          </h2>
          <p className="text-sm text-muted-silver">
            IIT Bombay Techfest InnovateX 2026 — Grand Finals
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-6">
          {[
            { name: "Krishna Varshith K", initials: "KV" },
            { name: "Sadhvi Sakinala", initials: "SS" },
            { name: "Veda", initials: "V" },
          ].map((member) => (
            <GlassPanel key={member.name} className="text-center space-y-3 py-8">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-midnight-teal to-deep-ocean border border-emerald-aqua/25 mx-auto flex items-center justify-center font-mono text-lg font-semibold text-sea-glass">
                {member.initials}
              </div>
              <h3 className="text-lg font-semibold text-soft-ivory">{member.name}</h3>
              <p className="text-xs text-muted-silver">Nxt Step Innovators</p>
            </GlassPanel>
          ))}
        </div>
      </section>

      {/* SECTION 9: FINAL CALL TO ACTION */}
      <section className="py-20 md:py-28 px-4 sm:px-6 border-t border-white/5 bg-gradient-to-b from-deep-ocean/40 to-obsidian">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <h2
            className="font-semibold tracking-tight text-soft-ivory"
            style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)", lineHeight: 1.1 }}
          >
            Turn Environmental Data Into Meaningful Action.
          </h2>
          <p className="text-muted-silver text-base md:text-lg">
            Sign in to explore the interactive Catchment Digital Twin, RainClock planner,
            unexpected rainfall workflow, and verified recovery ledger.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4 pt-2">
            <Link href="/sign-in" className="btn-primary text-base px-8 py-3.5">
              Sign In to Platform <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/features" className="btn-secondary text-base px-8 py-3.5">
              Review Capabilities
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 10: PROFESSIONAL FOOTER */}
      <footer className="border-t border-white/10 py-14 px-4 sm:px-6 bg-obsidian">
        <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-aqua to-sea-glass flex items-center justify-center">
                <Droplets className="w-4 h-4 text-obsidian" />
              </div>
              <span className="font-semibold text-soft-ivory">Predicting the First Flush</span>
            </div>
            <p className="text-xs text-muted-silver">Predict the Storm. Protect the Coast.</p>
            <p className="text-xs text-muted-silver/70">
              Team: Nxt Step Innovators (Krishna Varshith K, Sadhvi Sakinala, Veda)
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-soft-ivory">Product</h3>
            <ul className="space-y-1.5 text-xs text-muted-silver">
              <li><Link href="/features" className="hover:text-emerald-aqua">Capabilities</Link></li>
              <li><Link href="/methodology" className="hover:text-emerald-aqua">Methodology</Link></li>
              <li><Link href="/impact" className="hover:text-emerald-aqua">Impact Approach</Link></li>
              <li><Link href="/sign-in" className="hover:text-emerald-aqua">Operator Sign In</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-soft-ivory">Contact & Competition</h3>
            <p className="text-xs text-muted-silver leading-relaxed">
              IIT Bombay Techfest InnovateX 2026 Grand Finals Prototype.
              <br />
              Contact placeholder: team@nxtstepinnovators.example
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-soft-ivory">
              Data & Simulation Disclosures
            </h3>
            <p className="text-xs text-muted-silver/80 leading-relaxed">
              The 5-location Mumbai-inspired catchment is a conceptual prototype; coordinates are not
              surveyed drain positions. Context photography does not document pilot operations. Risk categories
              are illustrative weighted heuristics, not scientifically validated probabilities.
            </p>
          </div>
        </div>
      <div className="mt-6 text-xs text-muted-silver"><Link href="/image-credits" className="hover:text-soft-ivory">Photography credits & licenses</Link> · Context photography is not pilot evidence.</div></footer>
    </div>
  );
}
