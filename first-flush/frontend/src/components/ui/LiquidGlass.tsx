"use client";

import React, { useEffect, useId, useRef } from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "elevated";
  noPadding?: boolean;
}

export function GlassPanel({
  variant = "default",
  noPadding = false,
  className,
  children,
  ...props
}: GlassPanelProps) {
  return (
    <div
      className={cn(
        "min-w-0 max-w-full",
        variant === "elevated" ? "glass-panel-elevated" : "glass-panel",
        !noPadding && "p-5 md:p-6",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function GlassMetricCard({
  title,
  value,
  subtitle,
  provenance,
  icon,
  className,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  provenance?: "persisted" | "simulated" | "forecast" | "observed";
  icon?: React.ReactNode;
  className?: string;
}) {
  const provenanceLabels: Record<string, { text: string; cls: string }> = {
    persisted: { text: "Recorded", cls: "bg-emerald-aqua/10 text-emerald-aqua border-emerald-aqua/20" },
    simulated: { text: "Simulated", cls: "bg-champagne/10 text-champagne border-champagne/20" },
    forecast: { text: "Forecast", cls: "bg-sea-glass/10 text-sea-glass border-sea-glass/20" },
    observed: { text: "Observed", cls: "bg-emerald-aqua/15 text-soft-ivory border-emerald-aqua/30" },
  };
  const badge = provenance ? provenanceLabels[provenance] : null;

  return (
    <GlassPanel className={cn("metric-card group relative overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="metric-label text-xs font-medium text-muted-silver">
              {title}
            </p>
            {badge && (
              <span
                className={cn(
                  "metric-provenance text-[10px] font-medium px-2 py-0.5 rounded-full border",
                  badge.cls
                )}
              >
                {badge.text}
              </span>
            )}
          </div>
          <p className="metric-value text-2xl md:text-3xl font-semibold text-soft-ivory tracking-tight tabular-nums">
            {value}
          </p>
          {subtitle && (
            <p className="text-xs text-muted-silver/85 leading-relaxed">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div className="metric-icon w-10 h-10 rounded-xl bg-emerald-aqua/10 border border-emerald-aqua/20 flex items-center justify-center text-emerald-aqua shrink-0 group-hover:bg-emerald-aqua/15 transition-colors">
            {icon}
          </div>
        )}
      </div>
    </GlassPanel>
  );
}

export function RiskStatusBadge({
  category,
  score,
  className,
}: {
  category?: string | null;
  score?: number | null;
  className?: string;
}) {
  const cat = (category || "unassessed").toLowerCase();
  const styles: Record<string, string> = {
    low: "bg-risk-low/15 text-risk-low border-risk-low/30",
    moderate: "bg-risk-moderate/15 text-risk-moderate border-risk-moderate/30",
    high: "bg-risk-high/15 text-risk-high border-risk-high/30",
    critical: "bg-risk-critical/15 text-risk-critical border-risk-critical/30",
    unassessed: "bg-white/5 text-muted-silver border-white/10",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold uppercase tracking-wider tabular-nums",
        styles[cat] || styles.unassessed,
        className
      )}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      <span>{cat}</span>
      {score !== null && score !== undefined && (
        <span className="opacity-85">· {score}</span>
      )}
    </span>
  );
}

export function PremiumButton({
  variant = "primary",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
}) {
  const variantCls =
    variant === "primary"
      ? "btn-primary"
      : variant === "secondary"
      ? "btn-secondary"
      : "inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 rounded-xl text-sm text-muted-silver hover:text-soft-ivory hover:bg-white/5 transition-colors cursor-pointer";

  return (
    <button type={props.type || "button"} className={cn(variantCls, className)} {...props}>
      {children}
    </button>
  );
}

/**
 * Accessible Modal using native <dialog> top-layer API (showModal + closedby="any").
 * Follows modern-web-guidance: NO role="dialog" or aria-modal attributes added manually.
 */
export function GlassModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (!dialogRef.current) return;
        const rect = dialogRef.current.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
      {...({ closedby: "any" } as Record<string, string>)}
      className={cn("w-full", className)}
    >
      <div className="glass-panel-elevated p-6 w-full max-h-[85dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-5 pb-4 border-b border-white/10">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-soft-ivory">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-muted-silver mt-1">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-muted-silver hover:text-soft-ivory hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function GlassDropdown({
  label,
  value,
  onChange,
  options,
  id,
  className,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  id?: string;
  className?: string;
}) {
  const generatedId = useId();
  const selectId = id || generatedId;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={selectId} className="text-xs font-medium text-muted-silver">
          {label}
        </label>
      )}
      <select
        id={selectId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="glass-input px-3.5 py-2.5 text-sm cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-deep-ocean text-soft-ivory">
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FrostedFloatingToolbar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "glass-panel-elevated px-4 py-3 flex flex-wrap items-center justify-between gap-3",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-10 w-36" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass-panel p-6 space-y-3">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-36" />
          </div>
        ))}
      </div>
      <div className="glass-panel p-6 space-y-4">
        <Skeleton className="h-6 w-48" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
