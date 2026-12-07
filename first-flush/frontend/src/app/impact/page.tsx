import Link from "next/link";
import { ArrowRight, CheckCircle2, FileCheck2, Scale } from "lucide-react";
import { LiquidGlassNavbar } from "@/components/layout/LiquidGlassNavbar";
import { GlassPanel, PlatinumTiltCard } from "@/components/ui/LiquidGlass";

export default function ImpactPage() {
  return (
    <div className="public-editorial public-impact min-h-screen text-ink-primary">
      <LiquidGlassNavbar />
      <main className="pt-28 pb-20 px-4 sm:px-6 max-w-5xl mx-auto space-y-10">
        <div className="space-y-4">
          <span className="eyebrow">
            Environmental Impact Approach
          </span>
          <h1 className="text-4xl md:text-5xl font-display font-semibold tracking-tight">
            Measuring what actually happened—not hypothetical tonnage.
          </h1>
          <p className="text-ink-secondary text-lg leading-relaxed">
            PRAVAHA enforces strict separation across four operational concepts so municipal teams
            and recycling partners maintain trustworthy records.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          {[
            {
              icon: CheckCircle2,
              step: "1. Predicted Risk",
              desc: "Illustrative weighted score indicating where debris and rain exposure align—used strictly for task prioritization.",
            },
            {
              icon: CheckCircle2,
              step: "2. Completed Cleanup",
              desc: "Field inspection submitted with cleaning method, duration, and before/after site photographs.",
            },
            {
              icon: Scale,
              step: "3. Measured Collected Plastic",
              desc: "Explicit kilogram weight captured from physical weighing—never auto-filled by vision estimates.",
            },
            {
              icon: FileCheck2,
              step: "4. Partner-Accepted Recovery",
              desc: "Material transfer accepted by a recovery partner only after photo evidence verification and receipt reference logging.",
            },
          ].map((item) => (
            <PlatinumTiltCard key={item.step} maxTilt={2.5} className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-ocean-crystal">
                <item.icon className="w-5 h-5" />
                <h2 className="text-lg font-display font-semibold text-ink-primary">{item.step}</h2>
              </div>
              <p className="text-sm text-ink-secondary leading-relaxed">{item.desc}</p>
            </PlatinumTiltCard>
          ))}
        </div>

        <GlassPanel variant="elevated" className="space-y-3">
          <h2 className="text-lg font-display font-semibold text-ink-primary">Competition Prototype Disclosure</h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            This system does not invent pilot user counts, unmeasured carbon offsets, or claimed plastic
            tonnage prevented from entering the ocean. All operational metrics displayed inside the workspace
            come from persisted database entries and explicitly labeled simulated scenarios.
          </p>
        </GlassPanel>

        <Link prefetch={false} href="/sign-in" className="btn-primary inline-flex">
          Open Recovery & Analytics Workspace <ArrowRight className="w-4 h-4" />
        </Link>
      </main>
    </div>
  );
}
