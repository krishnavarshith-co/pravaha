import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

async function handleProxy(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> }
) {
  const { path } = await ctx.params;
  const token = req.cookies.get("ff_session")?.value;

  const targetUrl = new URL(`${BACKEND_URL}/api/${path.join("/")}`);
  req.nextUrl.searchParams.forEach((value, key) => {
    targetUrl.searchParams.append(key, value);
  });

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
    const backendRes = await fetch(targetUrl.toString(), {
      method: req.method,
      headers,
      body,
      cache: "no-store",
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
  } catch {
    return NextResponse.json(
      { detail: "Backend API service is unreachable." },
      { status: 502 }
    );
  }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
