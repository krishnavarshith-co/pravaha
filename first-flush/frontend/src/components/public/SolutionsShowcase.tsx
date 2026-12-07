"use client";
import { useId, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, CloudRain, ShieldAlert, CheckCircle2, ArrowRight } from "lucide-react";
import { EvidenceUpload } from "@/components/ui/EvidenceUpload";
import {
  CATCHMENT_NODES,
  calculateCatchmentRisk,
} from "@/lib/catchment-twin-data";
const MODES = [
  {
    title: "Daily Monitoring",
    tag: "Observe with evidence",
    copy: "A clear picture of the drain before a decision is made.",
    icon: Camera,
    href: "/daily-monitoring",
  },
  {
    title: "Forecast-Based Prevention",
    tag: "Act inside the safe window",
    copy: "Turn a rainfall scenario into a prioritized intervention.",
    icon: CloudRain,
    href: "/rainclock",
  },
  {
    title: "Unexpected Rainfall Response",
    tag: "Safety changes the plan",
    copy: "Hold unsafe work. Prepare a verifiable recovery.",
    icon: ShieldAlert,
    href: "/unexpected-rainfall",
  },
];
export function SolutionsShowcase() {
  const [mode, setMode] = useState(0),
    [photo, setPhoto] = useState<File | null>(null);
  const id = useId();
  const current = MODES[mode];
  return (
    <div className="solutions-showcase">
      <div
        className="solution-tabs"
        role="tablist"
        aria-label="Three integrated solutions"
      >
        {MODES.map((m, i) => (
          <button
            key={m.title}
            id={`${id}-tab-${i}`}
            role="tab"
            aria-selected={mode === i}
            aria-controls={`${id}-panel`}
            tabIndex={mode === i ? 0 : -1}
            onClick={() => setMode(i)}
            onKeyDown={(e) => {
              let next = i;
              if (e.key === "ArrowRight") next = (i + 1) % 3;
              else if (e.key === "ArrowLeft") next = (i + 2) % 3;
              else if (e.key === "Home") next = 0;
              else if (e.key === "End") next = 2;
              else return;
              e.preventDefault();
              setMode(next);
              document.getElementById(`${id}-tab-${next}`)?.focus();
            }}
          >
            <m.icon size={20} />
            <span>
              {m.title}
              <small>{m.tag}</small>
            </span>
            {mode === i && (
              <motion.span
                layoutId="solution-tab-indicator"
                className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-[2px] bg-gradient-to-r from-ocean-crystal to-glacial-platinum"
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
          </button>
        ))}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${mode}`}
        className="solution-panel"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode}
            className="solution-stage"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            <div className="solution-editorial">
              <span className="eyebrow">{current.tag}</span>
              <h3>{current.copy}</h3>
              <p>
                {mode === 0
                  ? "Record condition, attach photographs, and distinguish weighed plastic from visual estimates. Manual inspection remains available without AI."
                  : mode === 1
                    ? "Rainfall and dry-period inputs contribute to transparent location risk. RainClock then checks crew capacity and safety constraints."
                    : "Unexpected rainfall triggers a safety hold for in-drain intervention, followed by post-rain inspection and evidence-led recovery."}
              </p>
              <ol>
                {(mode === 0
                  ? [
                      "Inspect the location",
                      "Capture before / after evidence",
                      "Log a measured outcome",
                    ]
                  : mode === 1
                    ? [
                        "Review forecast provenance",
                        "Inspect location risk drivers",
                        "Approve only feasible work",
                      ]
                    : [
                        "Restrict unsafe drain entry",
                        "Queue post-rain inspections",
                        "Verify weights and receipts",
                      ]
                ).map((text, i) => (
                  <li key={text}>
                    <span>{i + 1}</span>
                    {text}
                  </li>
                ))}
              </ol>
              <Link
                href={current.href}
                prefetch={false}
                className="btn-primary"
              >
                Open{" "}
                {mode === 0
                  ? "Daily Monitoring"
                  : mode === 1
                    ? "RainClock"
                    : "Rainfall Response"} <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
            <div className={`solution-preview mode-${mode}`}>
              {mode === 0 ? (
                <>
                  <div className="preview-caption">
                    <Camera size={16} />
                    <span>Evidence-capture interface preview</span><small className="preview-mode-tag">Daily Monitoring</small>
                  </div>
                  <div className="evidence-demo-photo">
                    <Image
                      src="/assets/flagship/drain-plastic-awka.jpg"
                      alt="Plastic in an open drain in Awka, Nigeria"
                      fill
                      sizes="(max-width:768px) 100vw, 45vw"
                    />
                    <span>Awka, Nigeria · context, not PRAVAHA evidence</span>
                  </div>
                  <EvidenceUpload
                    id={`${id}-evidence`}
                    label="Try a local inspection photograph"
                    file={photo}
                    onChange={setPhoto}
                  />
                  <p className="preview-disclosure">
                    Local preview only. No inspection is submitted and no image
                    is uploaded.
                  </p>
                </>
              ) : mode === 1 ? (
                <>
                  <div className="preview-caption">
                    <CloudRain size={16} />
                    <span>Illustrative forecast · 24 mm/hr / 12 dry days</span>
                  </div>
                  <div className="weather-spark" aria-hidden="true">
                    {[10, 14, 12, 25, 46, 80, 100, 75, 50, 30, 18, 12].map(
                      (h, i) => (
                        <i key={i} style={{ height: `${h}%` }} />
                      ),
                    )}
                  </div>
                  <p className="text-sm text-ink-secondary mb-4">
                    Scenario risk ranking · existing weighted heuristic
                  </p>
                  {CATCHMENT_NODES.filter((n) => n.isMonitored)
                    .map((node) => ({
                      node,
                      risk: calculateCatchmentRisk(node, 24, 12, "forecast"),
                    }))
                    .sort((a, b) => b.risk.totalScore - a.risk.totalScore)
                    .slice(0, 3)
                    .map(({ node, risk }) => (
                      <div className="scenario-rank" key={node.id}>
                        <span>
                          {node.name}
                          <small>{node.locationId}</small>
                        </span>
                        <b>
                          {risk.totalScore.toFixed(1)}
                          <small>/ 100 · illustrative</small>
                        </b>
                      </div>
                    ))}
                  <p className="preview-disclosure">
                    Risk ranks are not a calibrated probability. The
                    authenticated planner uses server data and requires human
                    approval.
                  </p>
                </>
              ) : (
                <>
                  <div className="safety-preview">
                    <ShieldAlert size={38} />
                    <span className="eyebrow">Simulated active rainfall</span>
                    <h4>Safety hold</h4>
                    <p>Active in-drain intervention restricted.</p>
                  </div>
                  <div className="response-path">
                    {[
                      "Rainfall deviation recorded",
                      "Safe perimeter review",
                      "Post-rain inspection queued",
                      "Evidence verification",
                    ].map((text, i) => (
                      <div key={text}>
                        <CheckCircle2 size={17} />
                        <span>{text}</span>
                        <small>{i < 2 ? "Response" : "After clearance"}</small>
                      </div>
                    ))}
                  </div>
                  <p className="preview-disclosure">
                    Workflow illustration, not a current incident. Recovered
                    mass is established only through actual scale measurements
                    and evidence.
                  </p>
                </>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
