import { NextRequest, NextResponse } from "next/server";
import { applySessionCookie, describeBackendError, fetchBackend } from "@/lib/server-backend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({ role: "admin" }));
    const backendRes = await fetchBackend("/api/demo/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: body.role || "admin",
        presentation_mode: Boolean(body.presentation_mode),
      }),
    });

    const data = await backendRes.json().catch(() => ({ detail: `Demo provisioning error (${backendRes.status})` }));
    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const res = NextResponse.json({ user: data.user }, { status: 200 });
    applySessionCookie(res, req, data.access_token);
    return res;
  } catch (err) {
    return NextResponse.json(
      { detail: describeBackendError("isolated demonstration backend", err) },
      { status: 502 }
    );
  }
}
