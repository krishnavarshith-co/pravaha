"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Eye, Clock, Recycle, ShieldCheck } from "lucide-react";
import { LiquidGlassNavbar } from "@/components/layout/LiquidGlassNavbar";
import { RainClockPreview } from "@/components/public/RainClockPreview";
import { SolutionsShowcase } from "@/components/public/SolutionsShowcase";
const Twin = dynamic(
  () => import("@/components/three/CatchmentDigitalTwin3D"),
  {
    ssr: false,
    loading: () => (
      <div className="p-12 text-ink-secondary">
        Preparing the interactive district…
      </div>
    ),
  },
);
export default function FeaturesPage() {
  return (
    <div className="public-editorial public-features min-h-screen">
      <LiquidGlassNavbar />
      <main>
        <header className="capabilities-intro flagship-section">
          <p className="eyebrow">PRAVAHA / Platform capabilities</p>
          <h1>
            One coast.
            <br />
            <span>One connected response.</span>
          </h1>
          <p>
            Observation, intelligence, intervention, and accountability—working
            through the same operational record.
          </p>
          <div className="flex gap-3 flex-wrap mt-8">
            <Link prefetch={false} className="btn-primary" href="/sign-in">
              Enter PRAVAHA
            </Link>
            <Link
              prefetch={false}
              className="btn-secondary"
              href="#capability-twin"
            >
              Explore the Digital Twin
            </Link>
          </div>
        </header>
        <section id="capability-twin">
          <header className="editorial-heading flagship-section pb-0">
            <p className="eyebrow">Spatial intelligence</p>
            <h2>
              Understand the whole catchment.
              <br />
              Inspect the decision at one location.
            </h2>
            <p>
              A genuine interactive coastal environment connects five monitoring
              locations to the existing junction and outfall. Explore the
              environment, infrastructure cutaway, and illustrative risk state.
            </p>
          </header>
          <Twin />
        </section>
        <section className="editorial-porcelain py-16 md:py-24 px-4 sm:px-6">
          <div className="max-w-[1380px] mx-auto">
            <header className="editorial-heading">
              <p className="eyebrow">Time-aware intervention</p>
              <h2 className="font-display text-ink-inverse">
                RainClock.
                <br />
                The difference between priority and possibility.
              </h2>
              <p>
                Explore a simplified capacity model below. The operational planner
                uses API data, location access, travel times, and explicit human
                approval.
              </p>
            </header>
            <RainClockPreview />
          </div>
        </section>
        <section className="flagship-section">
          <header className="editorial-heading">
            <p className="eyebrow">Three solutions, one workflow</p>
            <h2>Evidence meets action.</h2>
          </header>
          <SolutionsShowcase />
        </section>
        <section className="flagship-section capability-ledger">
          {[
            {
              icon: Eye,
              title: "Observation and intelligence",
              copy: "Inspections, before/after evidence, manual or configured AI screening, forecast provenance, and transparent risk factors.",
              links: [
                ["Daily monitoring", "/daily-monitoring"],
                ["Forecast intelligence", "/forecast-intelligence"],
              ],
            },
            {
              icon: Clock,
              title: "Planning and intervention",
              copy: "Travel-aware crew schedules, safety buffers, explicit approvals, accessible locations, and auditable request transitions.",
              links: [
                ["RainClock", "/rainclock"],
                ["Intervention workflow", "/requests"],
              ],
            },
            {
              icon: Recycle,
              title: "Recovery and accountability",
              copy: "Physical scale measurements, evidence review, analyst verification, partner receipts, and traceable recovery passports.",
              links: [
                ["Recovery ledger", "/recovery"],
                ["Evidence analytics", "/analytics"],
              ],
            },
            {
              icon: ShieldCheck,
              title: "Governance and analytics",
              copy: "Server-enforced permissions, persisted audit trails, honest unavailable states, clear methodology, and accessible operator preferences.",
              links: [
                ["Scientific methodology", "/methodology"],
                ["System diagnostics", "/settings"],
              ],
            },
          ].map((group) => (
            <article key={group.title}>
              <group.icon size={25} />
              <div>
                <h2>{group.title}</h2>
                <p>{group.copy}</p>
              </div>
              <nav aria-label={group.title}>
                {group.links.map(([label, href]) => (
                  <Link key={href} href={href} prefetch={false}>
                    {label}
                  </Link>
                ))}
              </nav>
            </article>
          ))}
        </section>
        <footer className="flagship-section border-t border-arctic-silver/15">
          <p className="eyebrow">
            Built for accountable environmental decisions
          </p>
          <h2 className="font-display text-3xl mt-4 mb-7 text-ink-primary">
            Explore the operational workspace.
          </h2>
          <Link prefetch={false} className="btn-primary" href="/sign-in">
            Sign In to PRAVAHA
          </Link>
        </footer>
      </main>
    </div>
  );
}
