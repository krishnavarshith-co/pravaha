"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Droplets, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getErrorMessage } from "@/lib/utils";

export default function SignUpPage() {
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
      router.replace("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Could not create account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-obsidian text-soft-ivory flex items-center justify-center p-5 sm:p-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-aqua to-sea-glass flex items-center justify-center">
              <Droplets className="w-5 h-5 text-obsidian" />
            </div>
            <span className="font-semibold text-base">First Flush</span>
          </Link>
          <Link href="/sign-in" className="text-xs text-emerald-aqua hover:underline">
            Sign in instead
          </Link>
        </div>

        <div className="glass-panel-elevated p-6 sm:p-8 space-y-6">
          <div>
            <h1 id={headingId} className="text-2xl font-semibold text-soft-ivory">
              Create your account
            </h1>
            <p className="text-sm text-muted-silver mt-1">
              Register as a Field Operator, Analyst, or Administrator.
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

          <form onSubmit={handleSubmit} method="POST" aria-labelledby={headingId} className="space-y-4">
            <div>
              <label htmlFor="signup-name" className="block text-sm font-medium text-soft-ivory mb-1.5">
                Full name
              </label>
              <input
                id="signup-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="glass-input w-full px-4 py-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-sm font-medium text-soft-ivory mb-1.5">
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="glass-input w-full px-4 py-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-sm font-medium text-soft-ivory mb-1">
                Password
              </label>
              <p id="signup-pass-hint" className="text-xs text-muted-silver mb-1.5">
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
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-muted-silver hover:text-soft-ivory cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-soft-ivory mb-1">Account role</legend>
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
                        ? "bg-emerald-aqua/15 border-emerald-aqua text-emerald-aqua"
                        : "bg-deep-ocean/70 border-white/10 text-muted-silver hover:text-soft-ivory"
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

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? "Creating account..." : "Create Account"}
              {!submitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
