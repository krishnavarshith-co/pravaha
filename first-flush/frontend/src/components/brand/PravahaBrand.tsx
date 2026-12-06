import React from "react";

/** Three continuous currents: a compact, single-color mark with no raster dependencies. */
export function FlowMark({
  className = "",
  ...props
}: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`flow-mark ${className}`}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M5 30C13 30 12 10 24 10H42M5 38C21 38 17 18 29 18H42M5 22C9 22 10 2 24 2"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M24 38C31 38 30 26 42 26"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PravahaBrand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="pravaha-brand">
      <FlowMark />
      {!compact && (
        <span className="brand-wordmark">
          <strong>PRAVAHA</strong>
          <span>Intelligence in Every Drop.</span>
        </span>
      )}
    </span>
  );
}

export function FlowLoader({
  label = "Preparing your workspace",
}: {
  label?: string;
}) {
  return (
    <div className="flow-loader" role="status" aria-live="polite">
      <FlowMark />
      <strong>PRAVAHA</strong>
      <p>Intelligence in Every Drop.</p>
      <div className="flow-loader-track" />
      <span>{label}…</span>
    </div>
  );
}
