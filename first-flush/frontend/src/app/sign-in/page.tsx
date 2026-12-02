"use client";

import React, { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Droplets, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getErrorMessage } from "@/lib/utils";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@firstflush.demo", pass: "Admin@123456" },
  { label: "Field Operator", email: "operator@firstflush.demo", pass: "Operator@123456" },
  { label: "Analyst", email: "analyst@firstflush.demo", pass: "Analyst@123456" },
];

export default function SignInPage() {
  const { login } = useAuth();
  const router = useRouter();
  const formHeadingId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
      router.replace("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to sign in. Check your credentials and try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sign-in-page min-h-screen text-soft-ivory flex flex-col lg:flex-row">
      <Image src="/images/marine-rain.jpg" alt="Rain along Mumbai’s Marine Drive and its coastal tetrapods" fill priority sizes="100vw" className="signin-background"/>
      <div className="signin-lighting" aria-hidden="true"/>
      {/* Left Split-Screen Editorial Visual */}
      <div className="signin-visual hidden lg:flex lg:w-1/2 relative p-12 flex-col justify-between">
        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-aqua to-sea-glass flex items-center justify-center">
              <Droplets className="w-5 h-5 text-obsidian" />
            </div>
            <div>
              <span className="font-semibold text-lg block leading-tight">First Flush</span>
              <span className="text-[11px] text-muted-silver uppercase tracking-widest">
                Nxt Step Innovators
              </span>
            </div>
          </Link>
          <span className="text-[11px] text-champagne px-3 py-1 rounded-full bg-obsidian/70 border border-white/10">
            Mumbai · Context photograph
          </span>
        </div>

        <div className="relative z-10 max-w-lg space-y-5">
          <h1 className="text-4xl xl:text-5xl font-semibold tracking-tight leading-tight">
            Predict the storm before the{" "}
            <span className="font-serif italic font-normal text-sea-glass">first flush</span>{" "}
            reaches the sea.
          </h1>
          <p className="text-muted-silver leading-relaxed">
            Access real-time catchment modeling, RainClock crew scheduling, unexpected rainfall
            protocols, and evidence-verified plastic recovery logs.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-muted-silver">
          <ShieldCheck className="w-4 h-4 text-emerald-aqua" />
          <span>Secure access · Role-based permissions</span>
        </div>
      </div>

      <Link href="/image-credits" className="signin-credit">Photography: Roshan Amit Singh · CC BY-SA 4.0</Link>
      {/* Right Split-Screen Form */}
      <div className="signin-form flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-aqua to-sea-glass flex items-center justify-center">
                <Droplets className="w-5 h-5 text-obsidian" />
              </div>
              <span className="font-semibold text-base">First Flush</span>
            </Link>
            <Link href="/" className="text-xs text-muted-silver hover:text-soft-ivory">
              Back to Home
            </Link>
          </div>

          <div className="glass-panel-elevated p-6 sm:p-8 space-y-6">
            <div>
              <h2 id={formHeadingId} className="text-2xl font-semibold text-soft-ivory">
                Sign in to platform
              </h2>
              <p className="text-sm text-muted-silver mt-1">
                Enter your account credentials to continue to Command Center.
              </p>
            </div>

            <div aria-live="polite">
              {error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-risk-critical/15 border border-risk-critical/30 text-sm text-soft-ivory">
                  <AlertCircle className="w-4 h-4 text-risk-critical shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              method="POST"
              aria-labelledby={formHeadingId}
              className="space-y-4"
            >
              <div>
                <label htmlFor="signin-email" className="block text-sm font-medium text-soft-ivory mb-1.5">
                  Email address
                </label>
                <input
                  id="signin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  enterKeyHint="next"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="glass-input w-full px-4 py-3 text-sm"
                />
                <div className="field-error-msg">
                  <span role="img" aria-label="Error">!</span> Please enter a valid email address.
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="signin-password" className="block text-sm font-medium text-soft-ivory">
                    Password
                  </label>
                  <Link href="/forgot-password" className="text-xs text-emerald-aqua hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="signin-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    enterKeyHint="done"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="glass-input w-full px-4 py-3 pr-12 text-sm"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-muted-silver hover:text-soft-ivory cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-3"
              >
                {submitting ? "Signing in..." : "Sign In"}
                {submitting && <span className="w-4 h-4 border-2 border-current border-r-transparent rounded-full animate-spin" aria-hidden="true"/>}
              </button>
            </form>

            <div className="pt-4 border-t border-white/10 text-center text-sm text-muted-silver">
              Need an operator or analyst account?{" "}
              <Link href="/sign-up" className="text-emerald-aqua font-medium hover:underline">
                Create account
              </Link>
            </div>

            {/* Development / Competition Demo Credentials */}
            <div className="p-4 rounded-xl bg-emerald-aqua/5 border border-emerald-aqua/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-aqua uppercase tracking-wider">
                  Demo Roles (Local Sandbox)
                </span>
                <span className="text-[10px] text-muted-silver">Click to fill</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.label}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                      setError("");
                    }}
                    className="px-2.5 py-2 rounded-lg bg-deep-ocean/80 hover:bg-midnight-teal border border-white/10 text-xs font-medium text-soft-ivory transition-colors cursor-pointer"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
