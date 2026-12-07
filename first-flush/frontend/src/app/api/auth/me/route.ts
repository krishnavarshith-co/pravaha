import { NextRequest, NextResponse } from "next/server";
import { fetchBackend } from "@/lib/server-backend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const token = req.cookies.get("ff_session")?.value;
  if (!token) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }

  try {
    const backendRes = await fetchBackend("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!backendRes.ok) {
      const res = NextResponse.json({ authenticated: false, user: null }, { status: 200 });
      if (backendRes.status === 401) {
        res.cookies.delete("ff_session");
      }
      return res;
    }

    const user = await backendRes.json();
    return NextResponse.json({ authenticated: true, user }, { status: 200 });
  } catch {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }
}
