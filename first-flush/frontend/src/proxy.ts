import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/digital-twin",
  "/daily-monitoring",
  "/forecast-intelligence",
  "/rainclock",
  "/unexpected-rainfall",
  "/requests",
  "/recovery",
  "/analytics",
  "/profile",
  "/settings",
];

const AUTH_REDIRECT_PUBLIC_ROUTES = new Set([
  "/",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
]);

function getJwtSecret(): Uint8Array {
  const raw = (
    process.env.BACKEND_JWT_SECRET ||
    "first-flush-local-dev-secret-key-change-in-production-2026"
  )
    .trim()
    .replace(/^["']|["']$/g, "");
  return new TextEncoder().encode(raw);
}

async function hasValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, getJwtSecret(), { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get("ff_session")?.value;
  const isAuthenticated = await hasValidSession(token);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL("/sign-in", req.nextUrl);
    loginUrl.searchParams.set("next", pathname);
    const res = NextResponse.redirect(loginUrl);
    if (token) {
      res.cookies.delete("ff_session");
    }
    return res;
  }

  if (AUTH_REDIRECT_PUBLIC_ROUTES.has(pathname) && isAuthenticated) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|images|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)",
  ],
};
