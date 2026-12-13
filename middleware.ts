import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, isValidLocale } from "@/lib/site-config";

const ADMIN_SESSION_COOKIE = "azul_admin_session";

function getEdgeJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  return new TextEncoder().encode(
    secret && secret.length >= 32
      ? secret
      : "azul-dev-local-jwt-secret-key-minimum-32-characters-long"
  );
}

async function hasValidAdminCookie(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getEdgeJwtSecret());
    return Boolean(payload.userId && payload.email && payload.role);
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Protect all /api/admin/* endpoints (also allow valid CRON_SECRET Bearer token)
  if (pathname.startsWith("/api/admin")) {
    const authHeader = request.headers.get("authorization") || "";
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    const isCron = cronSecret.length >= 16 && authHeader === `Bearer ${cronSecret}`;

    if (!isCron && !(await hasValidAdminCookie(request))) {
      return NextResponse.json(
        { error: "Unauthorized: Valid admin session required." },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // 1.5 Serve dynamic IndexNow root key verification file (/<INDEXNOW_KEY>.txt)
  const indexNowKey = (process.env.INDEXNOW_KEY || "azul7f9e3c2a1b4d8e6f0a5c9b2d4e8f").trim();
  if (pathname === `/${indexNowKey}.txt`) {
    return new NextResponse(indexNowKey, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  // 2. Skip remaining API, IndexNow key txt, llms.txt, sitemap, robots, uploads
  if (
    pathname.startsWith("/api/") ||
    pathname === "/llms.txt" ||
    pathname === "/robots.txt" ||
    pathname.startsWith("/sitemap") ||
    pathname.startsWith("/uploads/") ||
    pathname.endsWith(".txt") ||
    pathname.endsWith(".xml")
  ) {
    return NextResponse.next();
  }

  // 3. Admin UI & Login guard
  if (pathname.startsWith("/admin")) {
    const isAuthed = await hasValidAdminCookie(request);
    if (!isAuthed) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (pathname === "/login") {
    const isAuthed = await hasValidAdminCookie(request);
    if (isAuthed) {
      const adminUrl = request.nextUrl.clone();
      adminUrl.pathname = "/admin";
      return NextResponse.redirect(adminUrl);
    }
    return NextResponse.next();
  }

  // 4. Multilingual 5-Locale Routing (/en, /ar, /fr, /es, /ru)
  const segments = pathname.split("/").filter(Boolean);
  const firstSegment = segments[0];

  if (isValidLocale(firstSegment)) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-azul-locale", firstSegment);
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  // 308 Permanent Redirect bare paths (/, /products/..., /blog/..., /about, etc.) -> /en/...
  const targetUrl = request.nextUrl.clone();
  targetUrl.pathname = pathname === "/" ? `/${DEFAULT_LOCALE}` : `/${DEFAULT_LOCALE}${pathname}`;
  return NextResponse.redirect(targetUrl, 308);
}

export const config = {
  matcher: [
    "/api/admin/:path*",
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|pdf)$).*)",
  ],
};
