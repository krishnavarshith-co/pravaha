import { NextRequest, NextResponse } from "next/server";
import { applySessionCookie, describeBackendError, fetchBackend } from "@/lib/server-backend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (
      process.env.NODE_ENV === "production" &&
      process.env.ENABLE_SANDBOX_DEMO_ACCOUNTS !== "true" &&
      typeof body.email === "string" &&
      body.email.trim().toLowerCase().endsWith("@firstflush.demo")
    ) {
      return NextResponse.json(
        { detail: "Sandbox demo accounts are unavailable in this environment." },
        { status: 403 }
      );
    }

    const backendRes = await fetchBackend("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await backendRes.json().catch(() => ({ detail: `Authentication service error (${backendRes.status})` }));
    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const res = NextResponse.json({ user: data.user }, { status: 200 });
    applySessionCookie(res, req, data.access_token);
    return res;
  } catch (err) {
    return NextResponse.json(
      { detail: describeBackendError("authentication backend", err) },
      { status: 502 }
    );
  }
}
