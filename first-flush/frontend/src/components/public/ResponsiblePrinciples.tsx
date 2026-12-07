"use client";
import { PlatinumTiltCard } from "@/components/ui/LiquidGlass";
import { SectionArtwork } from "./SectionArtwork";
export function ResponsiblePrinciples(){return (
      <section id="responsible-ai" className="py-20 md:py-24 px-4 sm:px-6 bg-midnight-navy/45 border-y border-arctic-silver/12">
        <SectionArtwork variant="droplet" />
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-12 space-y-3">
            <span className="eyebrow">Responsible AI Principles</span>
            <h2
              className="font-display font-semibold tracking-tight text-ink-primary"
              style={{
                fontSize: "clamp(1.9rem, 3.4vw, 3.1rem)",
                lineHeight: 1.12,
              }}
            >
              Built for{" "}
              <span className="font-editorial italic font-normal text-ocean-crystal">
                scientific honesty
              </span>
              , not black-box overclaiming.
            </h2>
          </div>

          <div className="principles-grid grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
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
            ].map((card,index) => (
              <PlatinumTiltCard key={card.title} maxTilt={2.5} className="p-6 space-y-2.5">
                <div className="flex items-center gap-2 text-ocean-crystal">
                  <span className="principle-glass-icon" aria-hidden="true" style={{backgroundPosition:`${(index % 3) * 50}% ${Math.floor(index / 3) * 100}%`}} />
                  <h3 className="font-display font-semibold text-ink-primary text-base">
                    {card.title}
                  </h3>
                </div>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {card.desc}
                </p>
              </PlatinumTiltCard>
            ))}
          </div>
        </div>
      </section>

);}
