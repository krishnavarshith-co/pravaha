import Link from "next/link";
import { ArrowRight, AlertTriangle, Calculator, Clock, Shield } from "lucide-react";
import { LiquidGlassNavbar } from "@/components/layout/LiquidGlassNavbar";
import { GlassPanel, PlatinumTiltCard } from "@/components/ui/LiquidGlass";

export default function MethodologyPage() {
  return (
    <div className="public-editorial public-methodology min-h-screen text-ink-primary">
      <LiquidGlassNavbar />
      <main className="pt-28 pb-20 px-4 sm:px-6 max-w-5xl mx-auto space-y-10">
        <div className="space-y-4">
          <span className="eyebrow">
            Scientific & Technical Methodology
          </span>
          <h1 className="text-4xl md:text-5xl font-display font-semibold tracking-tight">
            Transparent heuristics, constrained scheduling, and explicit uncertainty.
          </h1>
          <p className="text-ink-secondary text-lg leading-relaxed">
            This prototype documents every weight, normalization bound, and operational constraint
            used to guide field prioritization.
          </p>
        </div>

        <PlatinumTiltCard maxTilt={1.5} className="p-6 md:p-8 space-y-5">
          <div className="flex items-center gap-2.5 text-ocean-crystal">
            <Calculator className="w-5 h-5" />
            <h2 className="text-xl font-display font-semibold text-ink-primary">
              1. Weighted Risk Scoring Framework (v1.0 Illustrative)
            </h2>
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Risk Score = 100 × Σ(weight × normalized_factor). Missing inputs are never silently
            replaced with zero; missing factors trigger explicit warnings and weights are proportionally
            re-normalized across available inputs.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            {[
              ["Rainfall Intensity", "30%", "Normalized 0–50 mm/hr"],
              ["Antecedent Dry Period", "20%", "Normalized 0–30 days"],
              ["Historical Plastic Observations", "20%", "Submitted field accumulation scale (0–1)"],
              ["Drainage Characteristics", "15%", "Condition & structural channel type (0–1)"],
              ["Land-Use Exposure", "15%", "Market / commercial / dense / open lookup"],
            ].map(([name, weight, range]) => (
              <div key={name} className="p-3.5 rounded-xl bg-atlantic-black/70 border border-arctic-silver/15">
                <div className="flex justify-between font-medium text-ink-primary">
                  <span>{name}</span>
                  <span className="text-ocean-crystal font-mono">{weight}</span>
                </div>
                <p className="text-xs text-ink-secondary mt-1">{range}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 text-xs pt-2">
            <span className="px-3 py-1 rounded-full bg-risk-low/15 text-risk-low">0–25 Low</span>
            <span className="px-3 py-1 rounded-full bg-risk-moderate/15 text-risk-moderate">26–50 Moderate</span>
            <span className="px-3 py-1 rounded-full bg-risk-high/15 text-risk-high">51–75 High</span>
            <span className="px-3 py-1 rounded-full bg-risk-critical/15 text-risk-critical">76–100 Critical</span>
          </div>
          <p className="text-xs text-glacial-platinum flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-risk-moderate" />
            These thresholds are illustrative prioritization boundaries, not scientifically validated probabilities.
          </p>
        </PlatinumTiltCard>

        <GlassPanel className="space-y-4">
          <div className="flex items-center gap-2.5 text-glacial-platinum">
            <Clock className="w-5 h-5 text-ocean-crystal" />
            <h2 className="text-xl font-display font-semibold text-ink-primary">
              2. RainClock Constrained Scheduling
            </h2>
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            RainClock separates risk rank from operational feasibility. Given rainfall start time,
            a mandatory 15-minute safety buffer, number of available crews, travel times, inspection duration,
            and cleaning duration, it deterministically assigns highest-risk accessible sites that finish safely
            before runoff onset—and converts unachievable or active-rain tasks into post-rainfall inspections.
          </p>
        </GlassPanel>

        <GlassPanel className="space-y-4">
          <div className="flex items-center gap-2.5 text-ocean-crystal">
            <Shield className="w-5 h-5" />
            <h2 className="text-xl font-display font-semibold text-ink-primary">
              3. Evidence & AI Guardrails
            </h2>
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            AI image inspection never claims polymer composition from ordinary RGB photos and never
            records an image estimate as a verified kilogram weight. All field weights require manual scale
            entry, and partner acceptance requires photographic evidence plus a receipt reference.
          </p>
        </GlassPanel>

        <div className="flex gap-4">
          <Link prefetch={false} href="/sign-in" className="btn-primary">
            Test Live Engine <ArrowRight className="w-4 h-4" />
          </Link>
          <Link prefetch={false} href="/" className="btn-secondary">
            Back to Home
          </Link>
        </div>
      </main>
    </div>
  );
}
