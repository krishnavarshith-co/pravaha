import React, { useId } from "react";

/**
 * Refined PRAVAHA flowing-wave emblem: three calibrated hydrological currents
 * rendered in monochrome or Coastal Atelier tones with zero raster assets.
 */
export function FlowMark({
  className = "",
  variant = "platinum",
  ...props
}: React.SVGProps<SVGSVGElement> & {
  variant?: "platinum" | "monochrome" | "porcelain";
}) {
  const gradId = useId().replace(/:/g, "");
  const isMono = variant === "monochrome";
  const strokePrimary = isMono
    ? "currentColor"
    : `url(#flow-grad-${gradId})`;
  const strokeSecondary = isMono
    ? "currentColor"
    : variant === "porcelain"
      ? "#202D2B"
      : "#476C65";

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`flow-mark ${className}`}
      aria-hidden="true"
      {...props}
    >
      {!isMono && (
        <defs>
          <linearGradient id={`flow-grad-${gradId}`} x1="4" y1="10" x2="44" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={variant === "porcelain" ? "#304C49" : "#304C49"} />
            <stop offset="52%" stopColor={variant === "porcelain" ? "#476C65" : "#476C65"} />
            <stop offset="100%" stopColor={variant === "porcelain" ? "#304C49" : "#A18C65"} />
          </linearGradient>
        </defs>
      )}
      <path
        className="flow-wave flow-wave-1"
        d="M5 17C13.5 17 15.5 9.5 25 9.5C33.5 9.5 36.5 14.5 43 14.5"
        stroke={strokeSecondary}
        strokeOpacity={isMono ? 0.65 : 0.78}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        className="flow-wave flow-wave-2"
        d="M5 26.5C15 26.5 17.5 17.5 28 17.5C36.5 17.5 38 24 43 24"
        stroke={strokePrimary}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        className="flow-wave flow-wave-3"
        d="M5 36C16 36 19.5 27 30 27C37.5 27 39 33.5 43 33.5"
        stroke={strokePrimary}
        strokeOpacity={isMono ? 0.85 : 0.92}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PravahaBrand({
  compact = false,
  tone = "dark",
  showSanskrit = false,
}: {
  compact?: boolean;
  tone?: "dark" | "light" | "monochrome";
  showSanskrit?: boolean;
}) {
  const variant =
    tone === "light" ? "porcelain" : tone === "monochrome" ? "monochrome" : "platinum";
  return (
    <span className={`pravaha-brand ${tone === "light" ? "is-light" : ""}`}>
      <FlowMark variant={variant} />
      {!compact && (
        <span className="brand-wordmark">
          <strong className="inline-flex items-baseline gap-2">
            <span>PRAVAHA</span>
            {showSanskrit && (
              <span
                lang="sa"
                className="text-xs font-normal tracking-normal opacity-80"
                style={{ fontFamily: "var(--font-devanagari)" }}
              >
                प्रवाह
              </span>
            )}
          </strong>
          <span>Intelligence in Every Drop.</span>
        </span>
      )}
    </span>
  );
}

/**
 * Branded "Intelligence in Motion" loader — also exported for initial loading routes.
 */
export function FlowLoader({
  label = "Preparing coastal intelligence",
  subtitle = "Intelligence in Every Drop.",
}: {
  label?: string;
  subtitle?: string;
}) {
  return (
    <div className="flow-loader" role="status" aria-live="polite">
      <div className="flow-loader-emblem" aria-hidden="true">
        <span className="first-drop" />
        <span className="flow-loader-ripple" />
        <FlowMark variant="platinum" />
      </div>
      <div className="flow-loader-wordmark">
        <strong>PRAVAHA</strong>
        <span lang="sa" style={{ fontFamily: "var(--font-devanagari)" }}>
          प्रवाह
        </span>
      </div>
      <p>{subtitle}</p>
      <div className="flow-loader-track" />
      <span className="flow-loader-status">{label}…</span>
    </div>
  );
}
