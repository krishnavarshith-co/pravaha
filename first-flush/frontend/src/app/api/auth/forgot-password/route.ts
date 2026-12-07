import { NextRequest, NextResponse } from "next/server";
import { describeBackendError, fetchBackend } from "@/lib/server-backend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const backendRes = await fetchBackend("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await backendRes.json().catch(() => ({ detail: `Service error (${backendRes.status})` }));
    return NextResponse.json(data, { status: backendRes.status });
  } catch (err) {
    return NextResponse.json(
      { detail: describeBackendError("authentication service", err) },
      { status: 502 }
    );
  }
}
