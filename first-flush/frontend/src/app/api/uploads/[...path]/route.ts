import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> }
) {
  const token = req.cookies.get("ff_session")?.value;
  if (!token) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const { path } = await ctx.params;
  const targetUrl = `${BACKEND_URL}/uploads/${path.join("/")}`;

  try {
    const backendRes = await fetch(targetUrl, { cache: "no-store" });
    if (!backendRes.ok) {
      return new NextResponse("Not found", { status: backendRes.status });
    }
    const buf = await backendRes.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": backendRes.headers.get("content-type") || "application/octet-stream",
      },
    });
  } catch {
    return new NextResponse("Unavailable", { status: 502 });
  }
}
