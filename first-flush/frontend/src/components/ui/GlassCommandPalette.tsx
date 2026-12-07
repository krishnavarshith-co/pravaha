"use client";

import React, { useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  Clock,
  CloudLightning,
  CloudRain,
  Eye,
  LayoutDashboard,
  Map,
  Recycle,
  Search,
  Settings,
} from "lucide-react";
import { GlassModal } from "./LiquidGlass";

const COMMAND_ROUTES = [
  { href: "/dashboard", title: "Command Center Overview", category: "Workspace", icon: LayoutDashboard },
  { href: "/digital-twin", title: "Catchment Digital Twin", category: "Intelligence", icon: Map },
  { href: "/daily-monitoring", title: "Daily Monitoring & Photo Inspection", category: "Operations", icon: Eye },
  { href: "/forecast-intelligence", title: "Forecast & Risk Intelligence", category: "Intelligence", icon: CloudRain },
  { href: "/rainclock", title: "RainClock Intervention Planner", category: "Optimization", icon: Clock },
  { href: "/unexpected-rainfall", title: "Unexpected Rainfall Mode", category: "Response", icon: CloudLightning },
  { href: "/requests", title: "Requests & Task Workflow", category: "Operations", icon: ClipboardList },
  { href: "/recovery", title: "Evidence-Verified Plastic Recovery", category: "Verification", icon: Recycle },
  { href: "/analytics", title: "Analytics & Impact Provenance", category: "Reporting", icon: BarChart3 },
  { href: "/settings", title: "Platform Settings", category: "Account", icon: Settings },
];

export function GlassCommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const listRef = useRef<HTMLUListElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleClose = () => {
    setQuery("");
    setActiveIndex(0);
    onClose();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_ROUTES;
    return COMMAND_ROUTES.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <GlassModal
      open={open}
      onClose={handleClose}
      title="Quick Command Navigation"
      subtitle="Jump directly to any module (Shortcut: Cmd/Ctrl + K)"
    >
      <div className="space-y-4">
        <search>
          <div className="relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const next = (activeIndex + (e.key === "ArrowDown" ? 1 : -1) + filtered.length) % filtered.length; setActiveIndex(next); listRef.current?.children[next]?.scrollIntoView({block:"nearest"}); }
                if (e.key === "Enter" && filtered[activeIndex]) { e.preventDefault(); handleClose(); router.push(filtered[activeIndex].href); }
              }}
              role="combobox" aria-expanded={open} aria-controls="command-results" aria-autocomplete="list" aria-activedescendant={filtered[activeIndex] ? `command-${activeIndex}` : undefined}
              placeholder="Search modules, workflows, or views..."
              aria-label="Search platform commands"
              autoFocus
              className="glass-input w-full pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
        </search>

        <ul id="command-results" role="listbox" ref={listRef} className="space-y-1 max-h-72 overflow-y-auto">
          {filtered.map((item, index) => {
            const Icon = item.icon;
            return (
              <li key={item.href} id={`command-${index}`} role="option" aria-selected={index === activeIndex} className={index === activeIndex ? "bg-white/5 rounded-lg" : ""}>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    router.push(item.href);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left hover:bg-ocean-crystal/12 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-ocean-crystal shrink-0" aria-hidden="true" />
                    <span className="text-sm font-medium text-ink-primary truncate">{item.title}</span>
                  </div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-ink-muted shrink-0">
                    {item.category}
                  </span>
                </button>
              </li>
            );
          })}
          {filtered.length === 0 && (
            <li className="text-center py-6 text-sm text-ink-secondary">
              No matching routes found.
            </li>
          )}
        </ul>
      </div>
    </GlassModal>
  );
}
