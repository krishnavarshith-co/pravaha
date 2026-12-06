"use client";

import { FlowMark } from "@/components/brand/PravahaBrand";
import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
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
    <div className="min-h-screen bg-obsidian text-soft-ivory flex items-center justify-center p-6">
      <div className="w-full max-w-md glass-panel-elevated p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link prefetch={false} href="/sign-in" className="inline-flex items-center gap-2 text-xs text-muted-silver hover:text-soft-ivory">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
          <FlowMark className="w-5 h-5 text-emerald-aqua" />
        </div>

        <div>
          <h1 className="text-2xl font-semibold">Password Recovery</h1>
          <p className="text-sm text-muted-silver mt-1">
            Check password recovery configuration for this prototype instance.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="recover-email" className="block text-sm font-medium mb-1.5">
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
          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? "Checking..." : "Check Recovery Status"}
          </button>
        </form>

        {statusMsg && (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-champagne/10 border border-champagne/25 text-xs text-soft-ivory leading-relaxed">
            <Info className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
            <span>{statusMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}
