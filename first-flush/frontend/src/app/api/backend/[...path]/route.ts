import { NextRequest, NextResponse } from "next/server";
import { describeBackendError, fetchBackend } from "@/lib/server-backend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleProxy(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> }
) {
  const { path } = await ctx.params;
  const token = req.cookies.get("ff_session")?.value;

  const query = req.nextUrl.searchParams.toString();
  const targetPath = `/api/${path.join("/")}${query ? `?${query}` : ""}`;

  const headers = new Headers();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const contentType = req.headers.get("content-type");
  let body: BodyInit | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    if (contentType?.includes("multipart/form-data")) {
      body = await req.arrayBuffer();
      if (contentType) headers.set("Content-Type", contentType);
    } else {
      body = await req.text();
      if (contentType) headers.set("Content-Type", contentType);
    }
  }

  try {
    const backendRes = await fetchBackend(targetPath, {
      method: req.method,
      headers,
      body,
    });

    const responseBuffer = await backendRes.arrayBuffer();
    const resHeaders = new Headers();
    const respCt = backendRes.headers.get("content-type");
    if (respCt) resHeaders.set("Content-Type", respCt);

    const res = new NextResponse(responseBuffer, {
      status: backendRes.status,
      headers: resHeaders,
    });
    if (backendRes.status === 401) {
      res.cookies.delete("ff_session");
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      { detail: describeBackendError("backend API service", err) },
      { status: 502 }
    );
  }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
