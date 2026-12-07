import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: NextRequest) {
  const token = req.cookies.get("ff_session")?.value;
  if (!token) {
    return NextResponse.json({ detail: "No active demo session." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const backendRes = await fetch(`${BACKEND_URL}/api/demo/role`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ role: body.role }),
    });

    const data = await backendRes.json().catch(() => ({ detail: "Role switch failed" }));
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
      { detail: "Unable to switch demonstration role." },
      { status: 502 }
    );
  }
}
