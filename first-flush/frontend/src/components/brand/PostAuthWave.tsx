"use client";

import React from "react";
import { FlowMark } from "@/components/brand/PravahaBrand";

/**
 * Refined Coastal Atelier wave reveal shown during verified login or isolated
 * demonstration provisioning before progressively entering the Command Center.
 */
export function PostAuthWave({
  active,
  destinationLabel = "Entering PRAVAHA Workspace",
  statusNote,
  steps,
  activeStepIndex = 0,
}: {
  active: boolean;
  destinationLabel?: string;
  statusNote?: string;
  steps?: string[];
  activeStepIndex?: number;
}) {
  if (!active) return null;

  return (
    <div
      className="post-auth-wave"
      role="status"
      aria-live="polite"
      data-testid="post-auth-wave-reveal"
    >
      <svg
        className="post-auth-wave-curtain"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="currentColor"
          d="M0,192C240,112,480,272,720,192C960,112,1200,256,1440,176L1440,320L0,320Z"
        />
      </svg>
      <div className="post-auth-wave-center px-6 max-w-md">
        <div className="w-16 h-16 rounded-full border border-[#AE9470]/45 bg-[#FAF9F6]/90 flex items-center justify-center shadow-sm">
          <FlowMark className="w-10 h-10" variant="platinum" />
        </div>
        <p className="font-mono text-xs font-semibold tracking-[0.26em] text-[#19463F] mt-1">
          PRAVAHA · प्रवाह
        </p>
        <h3 className="font-editorial text-2xl text-[#182D29] tracking-tight">
          {destinationLabel}
        </h3>
        {statusNote && (
          <p className="text-xs font-mono text-[#65756F]">{statusNote}</p>
        )}
        {steps && steps.length > 0 && (
          <ol className="w-full mt-2 space-y-1.5 text-left rounded-2xl border border-[#D8DDD5] bg-[#FAF9F6]/85 p-3.5 text-xs">
            {steps.map((step, idx) => {
              const done = idx < activeStepIndex;
              const current = idx === activeStepIndex;
              return (
                <li
                  key={step}
                  className="flex items-center gap-2.5 transition-opacity duration-300"
                  style={{ opacity: idx <= activeStepIndex ? 1 : 0.42 }}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 transition-transform duration-300 ${
                      done
                        ? "bg-[#19463F] scale-100"
                        : current
                        ? "bg-[#AE9470] scale-110 animate-pulse"
                        : "bg-[#B8CBC3]"
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={
                      current
                        ? "font-medium text-[#182D29]"
                        : done
                        ? "text-[#19463F]"
                        : "text-[#65756F]"
                    }
                  >
                    {step}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
