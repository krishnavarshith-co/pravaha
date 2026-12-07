"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import { FlowMark } from "@/components/brand/PravahaBrand";
import { PremiumButton } from "@/components/ui/LiquidGlass";
import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg("");
    try {
      const res = await api.forgotPassword(email);
      setStatusMsg(res.message);
    } catch (err: unknown) {
      setStatusMsg(getErrorMessage(err, "Unable to process request."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sign-in-page min-h-screen flex items-center justify-center p-6">
      <Image
        src="/images/marine-rain.jpg"
        alt="Monsoon rain over the Mumbai coastline at dusk"
        fill
        sizes="100vw"
        className="signin-background"
        priority
      />
      <div className="signin-lighting" aria-hidden="true" />

      <div className="w-full max-w-md glass-panel-elevated p-6 sm:p-8 space-y-6 relative z-10">
        <div className="flex items-center justify-between">
          <Link
            prefetch={false}
            href="/sign-in"
            className="inline-flex items-center gap-2 text-xs text-ink-secondary hover:text-ink-primary transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Back to Sign In
          </Link>
          <FlowMark className="w-6 h-6" variant="platinum" />
        </div>

        <div>
          <p className="eyebrow mb-2">Account Diagnostics</p>
          <h1 className="text-2xl font-display font-semibold text-ink-primary">
            Password Recovery
          </h1>
          <p className="text-sm text-ink-secondary mt-1.5">
            Check password recovery configuration for this PRAVAHA instance.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="recover-email"
              className="block text-sm font-medium text-ink-primary mb-1.5"
            >
              Account email
            </label>
            <input
              id="recover-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="glass-input w-full px-4 py-3 text-sm"
            />
          </div>
          <PremiumButton
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={submitting}
            className="w-full py-3"
          >
            {submitting ? "Checking..." : "Check Recovery Status"}
          </PremiumButton>
        </form>

        {statusMsg && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 p-4 rounded-xl bg-ocean-crystal/10 border border-ocean-crystal/25 text-xs text-ink-primary leading-relaxed"
          >
            <Info className="w-4 h-4 text-ocean-crystal shrink-0 mt-0.5" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}
