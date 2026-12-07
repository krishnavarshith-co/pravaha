import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({ role: "admin" }));
    const backendRes = await fetch(`${BACKEND_URL}/api/demo/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: body.role || "admin",
        presentation_mode: Boolean(body.presentation_mode),
      }),
    });

    const data = await backendRes.json().catch(() => ({ detail: "Demo provisioning error" }));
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
      { detail: "Unable to reach isolated demonstration backend." },
      { status: 502 }
    );
  }
}
