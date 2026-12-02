"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Droplets, Menu, X, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const PUBLIC_NAV_LINKS = [
  { href: "/features", label: "Product" },
  { href: "/#challenge", label: "Challenge" },
  { href: "/#operating-modes", label: "Operating Modes" },
  { href: "/methodology", label: "Methodology" },
  
];

export function LiquidGlassNavbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (drawerOpen && !el.open) el.showModal();
    else if (!drawerOpen && el.open) el.close();
  }, [drawerOpen]);

  return (
    <>
      <header
        className={cn(
          "public-navbar fixed top-0 left-0 right-0 z-50 transition-all duration-300",
          scrolled ? "py-2.5 px-4 md:px-6" : "py-4 px-4 md:px-8"
        )}
      >
        <nav
          aria-label="Primary public navigation"
          className={cn(
            "max-w-7xl mx-auto rounded-2xl transition-all duration-300 flex items-center justify-between px-4 md:px-6",
            scrolled
              ? "h-14 glass-panel-elevated"
              : "h-16 bg-obsidian/55 backdrop-blur-md border border-white/10"
          )}
        >
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-aqua to-sea-glass flex items-center justify-center shadow-sm">
              <Droplets className="w-5 h-5 text-obsidian" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="text-sm md:text-base font-semibold tracking-tight text-soft-ivory block">
                First Flush
              </span>
              <span className="text-[10px] uppercase tracking-widest text-muted-silver hidden sm:block">
                Nxt Step Innovators
              </span>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-1">
            {PUBLIC_NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "px-4 py-2 rounded-xl text-sm font-medium transition-colors",
                    active
                      ? "bg-emerald-aqua/15 text-emerald-aqua"
                      : "text-muted-silver hover:text-soft-ivory hover:bg-white/5"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          <div className="hidden lg:flex items-center gap-3">
            <Link href="/sign-in" className="btn-secondary min-h-[40px] py-1.5 px-4 text-sm">
              Sign In
            </Link>
            <Link href="/sign-up" className="btn-primary min-h-[40px] py-1.5 px-4 text-sm">
              Get Started

            </Link>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="lg:hidden p-2.5 rounded-xl text-soft-ivory hover:bg-white/10 transition-colors"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
        </nav>
      </header>

      <dialog
        ref={dialogRef}
        aria-label="Mobile navigation menu"
        onClose={() => setDrawerOpen(false)}
        {...({ closedby: "any" } as Record<string, string>)}
        className="w-full max-w-sm"
      >
        <div className="glass-panel-elevated p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="font-semibold text-soft-ivory">First Flush</span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="p-2 rounded-lg text-muted-silver hover:text-soft-ivory"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setDrawerOpen(false)}
              className="px-3 py-2.5 rounded-xl text-sm text-soft-ivory hover:bg-white/5"
            >
              Home
            </Link>
            {PUBLIC_NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setDrawerOpen(false)}
                className="px-3 py-2.5 rounded-xl text-sm text-soft-ivory hover:bg-white/5"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
            <Link
              href="/sign-in"
              onClick={() => setDrawerOpen(false)}
              className="btn-secondary w-full text-sm"
            >
              Sign In
            </Link>
            <Link
              href="/sign-up"
              onClick={() => setDrawerOpen(false)}
              className="btn-primary w-full text-sm"
            >
              Create Account
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
