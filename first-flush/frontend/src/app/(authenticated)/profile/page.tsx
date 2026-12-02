"use client";

import React from "react";
import { LogOut, Shield, User as UserIcon } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { formatDateTime } from "@/lib/utils";
import { GlassPanel } from "@/components/ui/LiquidGlass";

export default function ProfilePage() {
  const { user, logout } = useAuth();

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <p className="eyebrow mb-3">WORKSPACE / YOUR PROFILE</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-soft-ivory">
          Operator Profile
        </h1>
        <p className="text-sm text-muted-silver mt-1">
          Authenticated session identity and role-based permissions.
        </p>
      </div>

      <GlassPanel variant="elevated" className="space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-aqua/15 border border-emerald-aqua/30 flex items-center justify-center text-emerald-aqua">
            <UserIcon className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-soft-ivory">{user?.full_name}</h2>
            <p className="text-sm text-muted-silver">{user?.email}</p>
          </div>
        </div>

        <dl className="grid sm:grid-cols-2 gap-4 text-sm border-t border-white/10 pt-5">
          <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
            <dt className="text-xs text-muted-silver">Assigned Role</dt>
            <dd className="font-semibold text-emerald-aqua capitalize mt-1 flex items-center gap-1.5">
              <Shield className="w-4 h-4" />
              {user?.role?.replace(/_/g, " ")}
            </dd>
          </div>
          <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/10">
            <dt className="text-xs text-muted-silver">Account Created</dt>
            <dd className="font-mono text-soft-ivory mt-1">{formatDateTime(user?.created_at)}</dd>
          </div>
        </dl>

        <div className="pt-2">
          <button type="button" onClick={logout} className="btn-secondary text-sm text-risk-critical border-risk-critical/30">
            <LogOut className="w-4 h-4" /> Sign Out of Session
          </button>
        </div>
      </GlassPanel>
    </div>
  );
}
