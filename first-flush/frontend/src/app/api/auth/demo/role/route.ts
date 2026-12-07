import { NextRequest, NextResponse } from "next/server";
import { applySessionCookie, describeBackendError, fetchBackend } from "@/lib/server-backend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const token = req.cookies.get("ff_session")?.value;
  if (!token) {
    return NextResponse.json({ detail: "No active demo session." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const backendRes = await fetchBackend("/api/demo/role", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ role: body.role }),
    });

    const data = await backendRes.json().catch(() => ({ detail: `Role switch failed (${backendRes.status})` }));
    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const res = NextResponse.json({ user: data.user }, { status: 200 });
    applySessionCookie(res, req, data.access_token);
    return res;
  } catch (err) {
    return NextResponse.json(
      { detail: describeBackendError("demonstration backend", err) },
      { status: 502 }
    );
  }
}
