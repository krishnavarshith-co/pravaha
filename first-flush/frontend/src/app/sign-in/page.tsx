"use client";

import React, { useEffect, useId, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  Eye,
  EyeOff,
  Layers,
  LockKeyhole,
  Mail,
  Shield,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { PravahaBrand } from "@/components/brand/PravahaBrand";
import { PostAuthWave } from "@/components/brand/PostAuthWave";
import { PremiumButton } from "@/components/ui/LiquidGlass";
import { useHydrated } from "@/lib/use-hydrated";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { DemoRole } from "@/lib/types";
import { getErrorMessage } from "@/lib/utils";

const AuthSculpture = dynamic(() => import("@/components/three/CoastalCatchmentScene"), {
  ssr: false,
});

const DEMO_INIT_STEPS = [
  "Creating isolated demonstration session",
  "Seeding Mumbai First Flush Scenario dataset",
  "Opening Command Center workspace",
];

const DEMO_ROLE_OPTIONS: Array<{
  role: DemoRole;
  label: string;
  subtitle: string;
  icon: typeof Shield;
}> = [
  {
    role: "admin",
    label: "Administrator",
    subtitle: "Approvals & dispatch",
    icon: Shield,
  },
  {
    role: "field_operator",
    label: "Field Operator",
    subtitle: "Inspections & weights",
    icon: Wrench,
  },
  {
    role: "analyst",
    label: "Analyst",
    subtitle: "Risk & audit review",
    icon: ChartNoAxesColumnIncreasing,
  },
];

const ALLOWED_REDIRECT_PATHS = [
  "dashboard",
  "digital-twin",
  "daily-monitoring",
  "forecast-intelligence",
  "rainclock",
  "unexpected-rainfall",
  "requests",
  "recovery",
  "analytics",
  "settings",
  "profile",
];

function resolvePostAuthDestination(preferDashboard = false): string {
  if (typeof window === "undefined") return "/dashboard";
  const requested = new URLSearchParams(window.location.search).get("next");
  if (!preferDashboard && requested && ALLOWED_REDIRECT_PATHS.some((p) => requested === `/${p}`)) {
    return requested;
  }
  return "/dashboard";
}

export default function SignInPage() {
  const hydrated = useHydrated();
  const { login, startDemo } = useAuth();
  const router = useRouter();
  const formHeadingId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  const [demoLaunching, setDemoLaunching] = useState(false);
  const [demoStepIndex, setDemoStepIndex] = useState(0);
  const [demoLabel, setDemoLabel] = useState("Entering PRAVAHA Workspace");
  const [demoStatusNote, setDemoStatusNote] = useState("");

  useEffect(() => {
    fetch("/api/backend/health", { cache: "no-store" }).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      setDemoLabel("Entering PRAVAHA Workspace");
      setDemoStatusNote("Verified session active");
      setSignedIn(true);
      const destination = resolvePostAuthDestination(false);
      router.replace(destination);
      router.refresh();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to sign in. Please verify your credentials."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLaunch = async (role: DemoRole, presentationMode: boolean) => {
    if (demoLaunching || submitting) return;
    setError("");
    setDemoLaunching(true);
    setDemoStepIndex(0);
    setDemoLabel(
      presentationMode
        ? "Launching Presentation Demo"
        : `Opening ${DEMO_ROLE_OPTIONS.find((r) => r.role === role)?.label || "Demo"} Workspace`
    );
    setDemoStatusNote("Provisioning isolated demonstration container...");

    try {
      if (presentationMode && typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem("pravaha_open_presentation", "1");
        } catch {}
      }
      await startDemo(role, presentationMode);
      setDemoStepIndex(1);
      setDemoStatusNote("Verifying Mumbai Coastal Intelligence — First Flush Scenario...");
      await api.getDemoState().catch(() => null);
      setDemoStepIndex(2);
      setDemoStatusNote("Progressive workspace reveal ready.");

      const targetBase = resolvePostAuthDestination(presentationMode);
      const targetUrl = presentationMode ? "/dashboard?presentation=1" : targetBase;
      router.replace(targetUrl);
      router.refresh();
    } catch (err: unknown) {
      setDemoLaunching(false);
      setError(getErrorMessage(err, "Unable to start isolated demonstration session."));
    }
  };

  return (
    <div className="sign-in-page min-h-screen flex flex-col lg:flex-row">
      <PostAuthWave
        active={signedIn || demoLaunching}
        destinationLabel={demoLabel}
        statusNote={demoStatusNote}
        steps={demoLaunching ? DEMO_INIT_STEPS : undefined}
        activeStepIndex={demoStepIndex}
      />

      {/* Left OS Ambient Atmospheric Viewport — never blocks authentication */}
      <div className="signin-visual hidden lg:flex lg:w-[52%] relative p-12 flex-col justify-between">
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link prefetch={false} href="/" className="inline-flex items-center gap-3">
            <PravahaBrand />
          </Link>
          <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-ocean-crystal px-3 py-1.5 rounded-full bg-midnight-navy/70 border border-arctic-silver/20 backdrop-blur-md">
            The Anatomy of Flow
          </span>
        </div>

        <AuthSculpture />
        <div className="signin-editorial relative z-10 max-w-lg space-y-5">
          <p className="eyebrow">Predicting the First Flush</p>
          <h1 className="font-display tracking-tight leading-tight text-ink-primary">
            Intelligence that flows.
            <br />
            <span className="font-editorial italic font-normal text-ocean-crystal">
              Protection that lasts.
            </span>
          </h1>
          <p className="text-ink-secondary leading-relaxed text-[15px]">
            Enter the Coastal Intelligence workspace to monitor conditions, anticipate the
            first-flush window, and coordinate a safer, more resilient coast.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2.5 text-xs text-ink-secondary">
          <ShieldCheck className="w-4 h-4 text-ocean-crystal" aria-hidden="true" />
          <span>Isolated demo sessions · Role-based workspace governance</span>
        </div>
      </div>

      <Link
        prefetch={false}
        href="/image-credits"
        className="signin-credit hidden lg:inline-block hover:text-ocean-crystal transition-colors"
      >
        Original 3D artwork · Asset & font credits
      </Link>

      {/* Right Translucent Luxury OS Panel */}
      <div className="signin-form flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md space-y-5">
          <div className="lg:hidden flex items-center justify-between">
            <Link prefetch={false} href="/" className="inline-flex items-center gap-2.5">
              <PravahaBrand />
            </Link>
            <Link
              prefetch={false}
              href="/"
              className="text-xs text-ink-secondary hover:text-ink-primary transition-colors"
            >
              Back to Home
            </Link>
          </div>

          <div className="glass-panel-elevated space-y-5">
            <div>
              <p className="eyebrow mb-2">Command Access</p>
              <h2 id={formHeadingId} className="font-display font-semibold text-ink-primary">
                Welcome to
                <br />
                PRAVAHA
              </h2>
              <p className="text-sm text-ink-secondary mt-1">
                Sign in to your coastal intelligence workspace.
              </p>
            </div>

            <div aria-live="polite">
              {error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-risk-critical/12 border border-risk-critical/35 text-sm text-ink-primary">
                  <AlertCircle className="w-4 h-4 text-risk-critical shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              method="POST"
              aria-labelledby={formHeadingId}
              className="space-y-3.5"
            >
              <div>
                <label
                  htmlFor="signin-email"
                  className="block text-sm font-medium text-ink-primary mb-1"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail className="auth-field-icon" size={18} aria-hidden="true" />
                  <input
                    id="signin-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    spellCheck={false}
                    autoCapitalize="none"
                    enterKeyHint="next"
                    required
                    disabled={!hydrated}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="glass-input w-full px-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="signin-password"
                    className="block text-sm font-medium text-ink-primary"
                  >
                    Password
                  </label>
                  <Link
                    prefetch={false}
                    href="/forgot-password"
                    className="text-xs text-ocean-crystal hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <LockKeyhole className="auth-field-icon" size={18} aria-hidden="true" />
                  <input
                    id="signin-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    enterKeyHint="done"
                    required
                    disabled={!hydrated}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="glass-input w-full px-4 py-2.5 pr-12 text-sm"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-ink-muted hover:text-ink-primary cursor-pointer transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <PremiumButton
                type="submit"
                variant="primary"
                loading={submitting}
                confirmed={signedIn}
                disabled={!hydrated || submitting || signedIn || demoLaunching}
                className="w-full py-2.5"
              >
                {signedIn ? (
                  "Authenticated · Opening workspace"
                ) : submitting ? (
                  "Authenticating..."
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </PremiumButton>
            </form>

            {/* EXPERIENCE PRAVAHA — Isolated Presentation & Role Demo Access */}
            <section
              aria-labelledby="experience-pravaha-heading"
              className="experience-pravaha-card rounded-2xl p-4 sm:p-5 space-y-3.5"
              data-testid="experience-pravaha-section"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#826B48] flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-[#AE9470]" aria-hidden="true" />
                    EXPERIENCE PRAVAHA
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 rounded-full bg-[#F1EBE1] border border-[#AE9470]/45 text-[#19463F]">
                    Isolated Sandbox
                  </span>
                </div>
                <h3
                  id="experience-pravaha-heading"
                  className="font-editorial text-2xl font-normal text-[#182D29] leading-tight"
                >
                  Explore the experience.
                </h3>
                <p className="text-xs leading-relaxed text-[#495D58]">
                  Discover the complete coastal intelligence platform through an interactive,
                  preconfigured demonstration workspace.
                </p>
              </div>

              <button
                type="button"
                disabled={!hydrated || demoLaunching || submitting}
                onClick={() => handleDemoLaunch("admin", true)}
                className="btn-primary demo-launch-cta w-full px-4 py-2.5 text-sm font-medium cursor-pointer"
                data-testid="launch-presentation-demo-btn"
              >
                <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Launch Presentation Demo →</span>
              </button>

              <div className="pt-2 border-t border-[#AE9470]/25 space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#65756F]">
                  Or open an isolated role session directly
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {DEMO_ROLE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        disabled={!hydrated || demoLaunching || submitting}
                        onClick={() => handleDemoLaunch(opt.role, false)}
                        className="demo-role-btn group flex flex-col items-start gap-1 p-2.5 rounded-xl text-left cursor-pointer transition-all"
                        data-testid={`demo-role-${opt.role}`}
                      >
                        <Icon
                          className="w-4 h-4 text-[#19463F] group-hover:translate-x-0.5 transition-transform"
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-semibold text-[#182D29] leading-tight">
                          {opt.label}
                        </span>
                        <span className="text-[10px] text-[#65756F] leading-tight hidden sm:block">
                          {opt.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <div className="signin-register-link pt-2 border-t border-[#AE9470]/25 text-center text-xs text-ink-secondary">
              Need an operator or analyst account?{" "}
              <Link
                prefetch={false}
                href="/sign-up"
                className="text-ocean-crystal font-medium hover:underline"
              >
                Create account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
