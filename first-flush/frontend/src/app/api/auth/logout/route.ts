import { NextRequest, NextResponse } from "next/server";
import { fetchBackend } from "@/lib/server-backend";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = req.cookies.get("ff_session")?.value;
  if (token) {
    await fetchBackend("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }
  const res = NextResponse.json({ message: "Signed out" }, { status: 200 });
  res.cookies.delete("ff_session");
  return res;
}
