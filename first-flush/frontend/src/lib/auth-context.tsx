"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import type { DemoRole, User } from "./types";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, password: string, fullName: string, role?: string) => Promise<User>;
  startDemo: (role: DemoRole, presentationMode?: boolean) => Promise<User>;
  switchDemoRole: (role: DemoRole) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.getMe();
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then((data) => {
        if (active) setUser(data.user ?? null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.login(email, password);
    setUser(data.user);
    return data.user;
  }, []);

  const startDemo = useCallback(async (role: DemoRole, presentationMode = false) => {
    const data = await api.startDemoSession(role, presentationMode);
    setUser(data.user);
    return data.user;
  }, []);

  const switchDemoRole = useCallback(async (role: DemoRole) => {
    const data = await api.switchDemoRole(role);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async (email: string, password: string, fullName: string, role = "field_operator") => {
      const data = await api.register(email, password, fullName, role);
      setUser(data.user);
      return data.user;
    },
    []
  );

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      router.replace("/sign-in");
    };
    window.addEventListener("pravaha:session-expired", onExpired);
    return () => window.removeEventListener("pravaha:session-expired", onExpired);
  }, [router]);

  const logout = useCallback(async () => {
    await api.logout().catch(() => {});
    try {
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("pravaha_open_presentation");
        window.sessionStorage.removeItem("pravaha_presentation_open");
      }
    } catch {}
    setUser(null);
    router.replace("/sign-in");
    router.refresh();
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        startDemo,
        switchDemoRole,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
