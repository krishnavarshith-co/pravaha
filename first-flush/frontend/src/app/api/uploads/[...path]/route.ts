import { NextRequest, NextResponse } from "next/server";
import { fetchBackend } from "@/lib/server-backend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> }
) {
  const token = req.cookies.get("ff_session")?.value;
  if (!token) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const { path } = await ctx.params;

  try {
    const backendRes = await fetchBackend(`/uploads/${path.join("/")}`);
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
