import Link from "next/link";
import { ArrowRight, BarChart3, Clock, CloudLightning, CloudRain, Eye, Map, Recycle, ShieldCheck } from "lucide-react";
import { LiquidGlassNavbar } from "@/components/layout/LiquidGlassNavbar";
import { GlassPanel } from "@/components/ui/LiquidGlass";

const CAPABILITIES = [
  {
    icon: Map,
    title: "Catchment Digital Twin",
    desc: "Interactive Leaflet GeoJSON & topology network distinguishing 5 monitored stations from supporting junctions and the coastal outfall.",
  },
  {
    icon: Eye,
    title: "Daily Monitoring & Photo Evidence",
    desc: "Structured field inspections supporting draft/submitted workflows, validated image uploads, and explicit scale-measured plastic weights.",
  },
  {
    icon: CloudRain,
    title: "Forecast & Risk Intelligence",
    desc: "Integrates Open-Meteo hourly precipitation with clearly separated observed vs. forecast records and fallback demo scenarios.",
  },
  {
    icon: Clock,
    title: "RainClock Intervention Planner",
    desc: "Deterministic constrained team scheduler prioritizing risk within feasible pre-storm windows and enforcing safety buffers.",
  },
  {
    icon: CloudLightning,
    title: "Unexpected Rainfall Mode",
    desc: "Records unforecast squalls, blocks unsafe active-drain entry, reassesses vulnerable stations, and queues post-rain inspections.",
  },
  {
    icon: Recycle,
    title: "Evidence-Verified Recovery Ledger",
    desc: "Tracks measured weights, photo evidence, analyst verification, partner receipt references, and scannable QR verification codes.",
  },
  {
    icon: BarChart3,
    title: "Provenance-First Analytics",
    desc: "Separates persisted field totals from simulated planning scenarios with zero fabricated AI accuracy or carbon numbers.",
  },
  {
    icon: ShieldCheck,
    title: "Role-Based Governance & Audit Trail",
    desc: "Administrator, Field Operator, and Analyst permissions enforced server-side with full audit history across requests and records.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="public-editorial public-features min-h-screen text-soft-ivory">
      <LiquidGlassNavbar />
      <main className="pt-28 pb-20 px-4 sm:px-6 max-w-7xl mx-auto space-y-14">
        <div className="max-w-3xl space-y-4">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-aqua">
            Platform Capabilities
          </span>
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
            Connected intelligence from drain inspection to verified recovery.
          </h1>
          <p className="text-muted-silver text-lg leading-relaxed">
            Every module in Predicting the First Flush shares persisted catchment, observation,
            rainfall, request, and recovery state.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {CAPABILITIES.map((cap) => (
            <GlassPanel key={cap.title} className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-aqua/10 border border-emerald-aqua/20 flex items-center justify-center text-emerald-aqua">
                <cap.icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-semibold text-soft-ivory">{cap.title}</h2>
              <p className="text-sm text-muted-silver leading-relaxed">{cap.desc}</p>
            </GlassPanel>
          ))}
        </div>

        <div className="flex flex-wrap gap-4">
          <Link href="/sign-in" className="btn-primary">
            Sign In to Workspace <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href="/methodology" className="btn-secondary">
            Read Scientific Methodology
          </Link>
        </div>
      </main>
    </div>
  );
}
