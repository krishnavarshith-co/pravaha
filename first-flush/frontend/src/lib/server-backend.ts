import { NextRequest, NextResponse } from "next/server";

class BackendConfigError extends Error {}

function readConfiguredBackendUrl(): string {
  return (
    process.env.BACKEND_URL ||
    process.env.backend_url ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    ""
  )
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/+$/, "");
}

export function getBackendBaseUrl(): string {
  const raw = readConfiguredBackendUrl();
  if (!raw) return "http://127.0.0.1:8000";
  if (!/^https?:\/\//i.test(raw)) return `https://${raw}`;
  return raw;
}

export function applySessionCookie(res: NextResponse, req: NextRequest, token: string): void {
  res.cookies.set("ff_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.nextUrl.protocol === "https:",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

function isLocalUrl(url: string): boolean {
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(url);
}

function safeHostLabel(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "configured backend";
  }
}

export async function fetchBackend(pathWithQuery: string, init: RequestInit = {}): Promise<Response> {
  const baseUrl = getBackendBaseUrl();
  if ((process.env.VERCEL === "1" || Boolean(process.env.VERCEL_URL)) && !readConfiguredBackendUrl()) {
    throw new BackendConfigError(
      "Deployment config error: BACKEND_URL is not configured in Vercel environment variables."
    );
  }

  const targetUrl = `${baseUrl}${pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`}`;
  const isLocal = isLocalUrl(baseUrl);
  const maxAttempts = isLocal ? 1 : 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(targetUrl, {
        ...init,
        cache: "no-store",
        signal: init.signal ?? AbortSignal.timeout(isLocal ? 15_000 : 22_000),
      });
      if (!isLocal && attempt < maxAttempts && [502, 503, 504].includes(response.status)) {
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
  }

  throw lastError;
}

export function describeBackendError(contextLabel: string, err: unknown): string {
  const baseUrl = getBackendBaseUrl();
  const host = safeHostLabel(baseUrl);
  console.error(`[pravaha-proxy] ${contextLabel} (${host}):`, err);

  if (err instanceof BackendConfigError) {
    return err.message;
  }
  return `Unable to reach ${contextLabel} (${host}). If Render was sleeping or still building, wait ~20 seconds and retry.`;
}
