"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Check, Loader2, X } from "lucide-react";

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
    persisted: { text: "Recorded", cls: "bg-ocean-crystal/12 text-ocean-crystal border-ocean-crystal/25" },
    simulated: { text: "Simulated", cls: "bg-risk-moderate/12 text-risk-moderate border-risk-moderate/28" },
    forecast: { text: "Forecast", cls: "bg-glacier-blue/12 text-glacier-blue border-glacier-blue/25" },
    observed: { text: "Observed", cls: "bg-ocean-crystal/16 text-ink-primary border-ocean-crystal/35" },
  };
  const badge = provenance ? provenanceLabels[provenance] : null;

  return (
    <GlassPanel className={cn("metric-card group relative overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="metric-label text-xs font-medium text-ink-muted">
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
          <p className="metric-value text-2xl md:text-3xl font-semibold text-ink-primary tracking-tight tabular-nums">
            {value}
          </p>
          {subtitle && (
            <p className="text-xs text-ink-secondary leading-relaxed">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div className="metric-icon w-10 h-10 rounded-xl bg-ocean-crystal/10 border border-ocean-crystal/22 flex items-center justify-center text-ocean-crystal shrink-0 group-hover:bg-ocean-crystal/16 transition-colors">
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
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold uppercase tracking-wider tabular-nums whitespace-nowrap shrink-0",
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
  loading = false,
  confirmed = false,
  magnetic = false,
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "destructive";
  loading?: boolean;
  confirmed?: boolean;
  magnetic?: boolean;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const variantCls =
    variant === "primary"
      ? "btn-primary"
      : variant === "secondary"
      ? "btn-secondary"
      : variant === "destructive"
      ? "btn-destructive"
      : "inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl text-sm text-ink-secondary hover:text-ink-primary hover:bg-white/5 transition-colors cursor-pointer";

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(e);
    if (
      !magnetic ||
      props.disabled ||
      loading ||
      e.pointerType === "touch" ||
      (typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setOffset({
      x: Math.max(-4, Math.min(4, relX * 8)),
      y: Math.max(-4, Math.min(4, relY * 6)),
    });
  };

  const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(e);
    if (offset.x !== 0 || offset.y !== 0) setOffset({ x: 0, y: 0 });
  };

  return (
    <button
      type={props.type || "button"}
      className={cn(variantCls, className)}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={
        magnetic
          ? {
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
              ...props.style,
            }
          : props.style
      }
      {...props}
    >
      {confirmed ? (
        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
      ) : loading ? (
        <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}

/**
 * Interactive marketing & architectural card with gentle 2–3° pointer perspective tilt
 * and dynamic Ocean Crystal specular highlight (--pointer-x / --pointer-y).
 * Automatically disables 3D tilt on touch pointers or prefers-reduced-motion.
 */
export function PlatinumTiltCard({
  surface = "dark",
  maxTilt = 3,
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  surface?: "dark" | "porcelain";
  maxTilt?: number;
}) {
  const [tilt, setTilt] = useState<{ rx: number; ry: number; px: string; py: string; active: boolean }>({
    rx: 0,
    ry: 0,
    px: "50%",
    py: "25%",
    active: false,
  });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(e);
    if (
      e.pointerType === "touch" ||
      (typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    const rx = ((50 - yPct) / 50) * maxTilt;
    const ry = ((xPct - 50) / 50) * maxTilt;
    setTilt({
      rx: Math.max(-maxTilt, Math.min(maxTilt, rx)),
      ry: Math.max(-maxTilt, Math.min(maxTilt, ry)),
      px: `${xPct.toFixed(1)}%`,
      py: `${yPct.toFixed(1)}%`,
      active: true,
    });
  };

  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(e);
    setTilt((prev) => ({ ...prev, rx: 0, ry: 0, active: false }));
  };

  return (
    <div
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={cn(
        surface === "porcelain" ? "editorial-porcelain-card" : "platinum-card",
        "min-w-0 max-w-full",
        className
      )}
      style={
        {
          "--pointer-x": tilt.px,
          "--pointer-y": tilt.py,
          transform: tilt.active
            ? `perspective(1100px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateY(-2px)`
            : "perspective(1100px) rotateX(0deg) rotateY(0deg) translateY(0px)",
          ...props.style,
        } as React.CSSProperties
      }
      {...props}
    >
      {children}
    </div>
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

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 py-2" aria-busy="true" aria-label="Loading records">
      <Skeleton className="h-9 w-full rounded-lg opacity-70" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full rounded-lg opacity-85" />
      ))}
    </div>
  );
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
