"use client";

import React, { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { PravahaBrand } from "@/components/brand/PravahaBrand";
import { PostAuthWave } from "@/components/brand/PostAuthWave";
import { PremiumButton } from "@/components/ui/LiquidGlass";
import { useHydrated } from "@/lib/use-hydrated";
import { useAuth } from "@/lib/auth-context";
import { getErrorMessage } from "@/lib/utils";

export default function SignUpPage() {
  const hydrated = useHydrated();
  const { register } = useAuth();
  const router = useRouter();
  const headingId = useId();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("field_operator");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (fullName.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!email.trim()) {
      setError("Email address is required.");
      return;
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)) {
      setError("Password must be at least 8 characters with at least one letter and one number.");
      return;
    }

    setSubmitting(true);
    try {
      await register(email.trim(), password, fullName.trim(), role);
      setCreated(true);
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.setTimeout(
        () => {
          router.replace("/dashboard");
          router.refresh();
        },
        prefersReduced ? 0 : 280,
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Could not create account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sign-in-page min-h-screen flex flex-col lg:flex-row">
      <PostAuthWave active={created} destinationLabel="Creating PRAVAHA Workspace" />

      <Image
        src="/images/marine-rain.jpg"
        alt="Monsoon rain over the Mumbai coastline at dusk"
        fill
        sizes="100vw"
        className="signin-background"
        priority
      />
      <div className="signin-lighting" aria-hidden="true" />

      <div className="signin-visual hidden lg:flex lg:w-[50%] relative p-12 flex-col justify-between">
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link prefetch={false} href="/" className="inline-flex items-center gap-3">
            <PravahaBrand showSanskrit />
          </Link>
        </div>

        <div className="relative z-10 max-w-lg space-y-5">
          <p className="eyebrow">Role-Based Workspace Registration</p>
          <h1 className="font-display tracking-tight leading-tight text-ink-primary">
            Join the{" "}
            <span className="font-editorial italic font-normal text-ocean-crystal">
              first-flush
            </span>{" "}
            prevention workflow.
          </h1>
          <p className="text-ink-secondary leading-relaxed text-[15px]">
            Create an operator, hydrological analyst, or municipal administrator account with
            scoped workspace permissions and audit traceability.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2.5 text-xs text-ink-secondary">
          <ShieldCheck className="w-4 h-4 text-ocean-crystal" aria-hidden="true" />
          <span>Role permissions enforced across server endpoints and field logs</span>
        </div>
      </div>

      <div className="signin-form flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between">
            <Link prefetch={false} href="/" className="lg:hidden inline-flex items-center gap-2.5">
              <PravahaBrand />
            </Link>
            <Link
              prefetch={false}
              href="/sign-in"
              className="text-xs font-medium text-ocean-crystal hover:underline ml-auto"
            >
              Sign in instead
            </Link>
          </div>

          <div className="glass-panel-elevated space-y-6">
            <div>
              <p className="eyebrow mb-2">New Account</p>
              <h1 id={headingId} className="text-2xl font-display font-semibold text-ink-primary">
                Create your account
              </h1>
              <p className="text-sm text-ink-secondary mt-1.5">
                Register as a Field Operator, Analyst, or Administrator.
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
              aria-labelledby={headingId}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="signup-name"
                  className="block text-sm font-medium text-ink-primary mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="signup-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  disabled={!hydrated}
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="glass-input w-full px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-sm font-medium text-ink-primary mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  required
                  disabled={!hydrated}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="glass-input w-full px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="block text-sm font-medium text-ink-primary mb-1"
                >
                  Password
                </label>
                <p id="signup-pass-hint" className="text-xs text-ink-muted mb-1.5">
                  Minimum 8 characters, including at least one letter and one number.
                </p>
                <div className="relative">
                  <input
                    id="signup-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    aria-describedby="signup-pass-hint"
                    required
                    disabled={!hydrated}
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="glass-input w-full px-4 py-3 pr-12 text-sm"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-ink-muted hover:text-ink-primary cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-ink-primary mb-1">Account role</legend>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "field_operator", label: "Operator" },
                    { value: "analyst", label: "Analyst" },
                    { value: "admin", label: "Admin" },
                  ].map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                        role === opt.value
                          ? "bg-ocean-crystal/16 border-ocean-crystal text-ocean-crystal"
                          : "bg-midnight-navy/75 border-arctic-silver/15 text-ink-secondary hover:text-ink-primary"
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={opt.value}
                        checked={role === opt.value}
                        onChange={() => setRole(opt.value)}
                        className="sr-only"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <PremiumButton
                type="submit"
                variant="primary"
                loading={submitting}
                confirmed={created}
                disabled={!hydrated || submitting || created}
                className="w-full py-3"
              >
                {created ? (
                  "Account Created · Opening workspace"
                ) : submitting ? (
                  "Creating account..."
                ) : (
                  <>
                    <span>Create Account</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </PremiumButton>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
