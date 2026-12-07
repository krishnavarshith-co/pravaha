import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (process.env.NODE_ENV === "production" && process.env.ENABLE_SANDBOX_DEMO_ACCOUNTS !== "true" && typeof body.email === "string" && body.email.trim().toLowerCase().endsWith("@firstflush.demo")) {
      return NextResponse.json({detail:"Sandbox demo accounts are unavailable in this environment."},{status:403});
    }
    const backendRes = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await backendRes.json().catch(() => ({ detail: "Authentication service error" }));
    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const res = NextResponse.json({ user: data.user }, { status: 200 });
    res.cookies.set("ff_session", data.access_token, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  } catch {
    return NextResponse.json(
      { detail: "Unable to reach authentication backend." },
      { status: 502 }
    );
  }
}
