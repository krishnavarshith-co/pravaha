"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  CloudLightning,
  CloudRain,
  Command,
  Droplets,
  Eye,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Recycle,
  Settings,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { GlassCommandPalette } from "@/components/ui/GlassCommandPalette";

export const APP_NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/digital-twin", label: "Digital Twin", icon: Map },
  { href: "/daily-monitoring", label: "Daily Monitoring", icon: Eye },
  { href: "/forecast-intelligence", label: "Forecast Intelligence", icon: CloudRain },
  { href: "/rainclock", label: "RainClock", icon: Clock },
  { href: "/unexpected-rainfall", label: "Unexpected Rainfall", icon: CloudLightning },
  { href: "/requests", label: "Requests", icon: ClipboardList },
  { href: "/recovery", label: "Recovery", icon: Recycle },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function GlassSidebar({
  collapsed,
  onToggleCollapse,
  onNavigate,
}: {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <div className="h-full flex flex-col glass-sidebar">
      <div className="flex items-center justify-between gap-3 px-4 h-16 border-b border-white/10">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3 min-w-0 group"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-aqua to-sea-glass flex items-center justify-center shrink-0">
            <Droplets className="w-4 h-4 text-obsidian" aria-hidden="true" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <span className="text-sm font-semibold text-soft-ivory block truncate">
                FIRST FLUSH
              </span>
              <span className="text-[10px] text-emerald-aqua uppercase tracking-wider block">
                Nxt Step Innovators
              </span>
            </div>
          )}
        </Link>
      </div>

      <nav aria-label="Application navigation" className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
        {APP_NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={cn(
                "relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                active
                  ? "bg-emerald-aqua/14 text-emerald-aqua border border-emerald-aqua/25 shadow-sm"
                  : "text-muted-silver hover:text-soft-ivory hover:bg-white/5 border border-transparent"
              )}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {active && !collapsed && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-aqua" aria-hidden="true" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3 space-y-2">
        {!collapsed && <Link href="/image-credits" className="block px-2 text-[10px] text-muted-silver hover:text-soft-ivory">Context photography · credits</Link>}
        {user && (
          <Link
            href="/profile"
            onClick={onNavigate}
            className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-white/5 transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-midnight-teal border border-emerald-aqua/25 flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4 text-sea-glass" aria-hidden="true" />
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-soft-ivory truncate">{user.full_name}</p>
                <p className="text-[11px] text-muted-silver capitalize truncate">
                  {user.role.replace(/_/g, " ")}
                </p>
              </div>
            )}
          </Link>
        )}

        <div className="flex items-center gap-1.5">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-2 rounded-lg text-xs text-muted-silver hover:text-soft-ivory hover:bg-white/5 transition-colors cursor-pointer"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="p-2 rounded-lg text-muted-silver hover:text-risk-critical hover:bg-risk-critical/10 transition-colors cursor-pointer"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isLoading, isAuthenticated } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [statusMeta, setStatusMeta] = useState<{
    mode: string;
    forecastSource: string;
    pendingRequests: number;
  }>({
    mode: "Daily Monitoring",
    forecastSource: "checking...",
    pendingRequests: 0,
  });

  const drawerRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = drawerRef.current;
    if (!el) return;
    if (mobileOpen && !el.open) el.showModal();
    else if (!mobileOpen && el.open) el.close();
  }, [mobileOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    api
      .getAnalytics()
      .then((data) => {
        const hasRain = (data?.rain_events_count ?? 0) > 0;
        const src = data?.data_freshness?.forecast_is_demo
          ? "Demo Scenario"
          : data?.data_freshness?.forecast_source || "Open-Meteo";
        setStatusMeta({
          mode:
            pathname === "/unexpected-rainfall"
              ? "Unexpected Rainfall"
              : pathname === "/rainclock" || pathname === "/forecast-intelligence"
              ? "Forecast Prevention"
              : hasRain
              ? "Adaptive Watch"
              : "Daily Monitoring",
          forecastSource: src,
          pendingRequests: data?.pending_requests ?? 0,
        });
      })
      .catch(() => {});
  }, [isAuthenticated, pathname]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-obsidian flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-emerald-aqua/25 border-t-emerald-aqua animate-spin" />
          <p className="text-xs text-muted-silver tracking-wider uppercase">
            Verifying session…
          </p>
        </div>
      </div>
    );
  }

  const currentNav = APP_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  const breadcrumbLabel =
    currentNav?.label || (pathname === "/profile" ? "Profile" : "Workspace");

  return (
    <div className="app-shell min-h-screen bg-obsidian text-soft-ivory" data-page={pathname.slice(1)}>
      {/* Desktop Fixed Collapsible Sidebar */}
      <aside
        className={cn(
          "hidden lg:block fixed left-0 top-0 bottom-0 z-40 transition-all duration-300",
          collapsed ? "w-[74px]" : "w-[256px]"
        )}
      >
        <GlassSidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
        />
      </aside>

      {/* Main Layout */}
      <div
        className={cn(
          "app-main min-h-screen min-w-0 overflow-x-clip flex flex-col transition-all duration-300",
          collapsed ? "lg:ml-[74px]" : "lg:ml-[256px]"
        )}
      >
        {/* Top Compact Utility Bar */}
        <header className="glass-nav sticky top-0 z-30 h-16 px-4 md:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open application menu"
              className="app-menu-button lg:hidden p-2 rounded-xl text-muted-silver hover:text-soft-ivory hover:bg-white/5"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs md:text-sm min-w-0">
              <Link href="/dashboard" className="text-muted-silver hover:text-soft-ivory">
                First Flush
              </Link>
              <span className="text-muted-silver/50">/</span>
              <span className="font-medium text-soft-ivory truncate">{breadcrumbLabel}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2 md:gap-3">
            {/* Operating Mode Status */}
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-aqua/10 border border-emerald-aqua/20 text-[11px] font-medium text-emerald-aqua">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-aqua" aria-hidden="true" />
              {statusMeta.mode}
            </span>

            {/* Data Source Status */}
            <span className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] text-muted-silver">
              Source: {statusMeta.forecastSource}
            </span>

            {/* Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-muted-silver hover:text-soft-ivory transition-colors cursor-pointer"
              aria-label="Open quick command palette"
            >
              <Command className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Jump</span>
              <kbd className="hidden md:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-obsidian/70 border border-white/10">
                ⌘K
              </kbd>
            </button>

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="View operational alerts"
                aria-expanded={notifOpen}
                className="relative p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-muted-silver hover:text-soft-ivory transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {statusMeta.pendingRequests > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-champagne text-obsidian text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {statusMeta.pendingRequests}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 glass-panel-elevated p-4 space-y-2.5 z-50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-soft-ivory">Operational Queue</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-muted-silver hover:text-soft-ivory"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-xs text-muted-silver leading-relaxed">
                    {statusMeta.pendingRequests} active or pending workflow request(s) in queue.
                  </p>
                  <Link
                    href="/requests"
                    onClick={() => setNotifOpen(false)}
                    className="block text-xs text-emerald-aqua hover:underline"
                  >
                    Review requests →
                  </Link>
                </div>
              )}
            </div>

            {user && (
              <Link
                href="/profile"
                className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
              >
                <span className="w-6 h-6 rounded-full bg-emerald-aqua/20 text-emerald-aqua text-xs font-bold flex items-center justify-center">
                  {user.full_name.slice(0, 1).toUpperCase()}
                </span>
                <span className="text-xs font-medium text-soft-ivory max-w-[110px] truncate">
                  {user.full_name.split(" ")[0]}
                </span>
              </Link>
            )}
          </div>
        </header>

        <main className="operational-main flex-1 min-w-0">{children}</main>
      </div>

      {/* Mobile Navigation Drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        aria-label="Application navigation drawer"
        onClose={() => setMobileOpen(false)}
        {...({ closedby: "any" } as Record<string, string>)}
        className="w-72 m-0 ml-0 mr-auto h-full max-h-dvh"
      >
        <div className="h-[100dvh] w-72 relative">
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close application menu"
            className="absolute top-4 right-3 z-10 p-2 rounded-lg text-muted-silver hover:text-soft-ivory"
          >
            <X className="w-4 h-4" />
          </button>
          <GlassSidebar
            collapsed={false}
            onNavigate={() => setMobileOpen(false)}
          />
        </div>
      </dialog>

      <GlassCommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
