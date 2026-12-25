import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, isValidLocale } from "@/lib/site-config";
import {
  AZUL_AI_REF_COOKIE,
  AZUL_LANDING_COOKIE,
  detectAiReferrer,
} from "@/lib/seo/ai-attribution";

const ADMIN_SESSION_COOKIE = "azul_admin_session";

// Block only non-search junk scrapers; Google, Bing, Yandex, ChatGPT (OAI-SearchBot/ChatGPT-User/GPTBot),
// ClaudeBot, PerplexityBot, Google-Extended, DataForSeoBot, AhrefsBot & SemrushBot remain 100% open.
const BLOCKED_JUNK_BOTS =
  /Bytespider|PetalBot|DotBot|MJ12bot|BLEXBot|Barkrowler|SeekportBot|ZoominfoBot/i;

type CachedRedirectEntry = { id: string; toPath: string; statusCode: number };
let redirectCache: Record<string, CachedRedirectEntry> = {};
let redirectCacheExpiresAt = 0;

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

async function getCachedRedirects(
  origin: string
): Promise<Record<string, CachedRedirectEntry>> {
  const now = Date.now();
  if (now < redirectCacheExpiresAt) return redirectCache;
  redirectCacheExpiresAt = now + 180_000;

  const localPort = process.env.PORT || "3000";
  const candidates = [
    `http://127.0.0.1:${localPort}/api/seo/redirects`,
    `${origin}/api/seo/redirects`,
  ];

  for (const url of candidates) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 160);
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as {
          redirects?: Record<string, CachedRedirectEntry>;
        };
        if (json.redirects && typeof json.redirects === "object") {
          redirectCache = json.redirects;
          break;
        }
      }
    } catch {
      // never delay storefront response on cold start
    }
  }
  return redirectCache;
}

function attachSeoHeadersAndAttribution(
  request: NextRequest,
  response: NextResponse,
  options?: { isAdminOrAuth?: boolean }
): NextResponse {
  const host = request.headers.get("host") || "";
  const isPreviewHost = host.includes(".sslip.io") || host.includes(".nip.io");

  if (isPreviewHost || options?.isAdminOrAuth) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  if (!options?.isAdminOrAuth) {
    const aiSource = detectAiReferrer(
      request.headers.get("referer"),
      request.nextUrl.searchParams.get("utm_source")
    );
    if (aiSource) {
      response.headers.set("X-Azul-Ai-Source", aiSource);
      response.cookies.set(AZUL_AI_REF_COOKIE, aiSource, {
        httpOnly: false,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    if (!request.cookies.get(AZUL_LANDING_COOKIE)?.value) {
      response.cookies.set(AZUL_LANDING_COOKIE, request.nextUrl.pathname.slice(0, 240), {
        httpOnly: false,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
  }

  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ua = request.headers.get("user-agent") || "";

  if (ua && BLOCKED_JUNK_BOTS.test(ua)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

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
    return attachSeoHeadersAndAttribution(request, NextResponse.next(), {
      isAdminOrAuth: true,
    });
  }

  if (pathname === "/login") {
    const isAuthed = await hasValidAdminCookie(request);
    if (isAuthed) {
      const adminUrl = request.nextUrl.clone();
      adminUrl.pathname = "/admin";
      return NextResponse.redirect(adminUrl);
    }
    return attachSeoHeadersAndAttribution(request, NextResponse.next(), {
      isAdminOrAuth: true,
    });
  }

  // 3.5 Active 301/302 UrlRedirect table check
  if (!pathname.includes(".")) {
    const normalizedPath =
      pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
    const redirects = await getCachedRedirects(request.nextUrl.origin);
    const match = redirects[normalizedPath] || redirects[pathname];
    if (match && match.toPath && match.toPath !== normalizedPath) {
      const localPort = process.env.PORT || "3000";
      fetch(`http://127.0.0.1:${localPort}/api/seo/redirects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-redirect-hit": "1",
        },
        body: JSON.stringify({ id: match.id }),
      }).catch(() => {});

      const targetUrl = match.toPath.startsWith("http")
        ? match.toPath
        : new URL(match.toPath, request.url).toString();
      return NextResponse.redirect(targetUrl, match.statusCode === 302 ? 302 : 301);
    }
  }

  // 4. Multilingual 5-Locale Routing (/en, /ar, /fr, /es, /ru)
  const segments = pathname.split("/").filter(Boolean);
  const firstSegment = segments[0];

  if (isValidLocale(firstSegment)) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-azul-locale", firstSegment);
    const res = NextResponse.next({
      request: { headers: requestHeaders },
    });
    return attachSeoHeadersAndAttribution(request, res);
  }

  // 308 Permanent Redirect bare paths (/, /products/..., /blog/..., /about, etc.) -> /en/...
  const targetUrl = request.nextUrl.clone();
  targetUrl.pathname = pathname === "/" ? `/${DEFAULT_LOCALE}` : `/${DEFAULT_LOCALE}${pathname}`;
  return attachSeoHeadersAndAttribution(request, NextResponse.redirect(targetUrl, 308));
}

export const config = {
  matcher: [
    "/api/admin/:path*",
    "/((?!_next/static|_next/image|favicon.ico|api/health|api/cron|api/seo/redirects|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|pdf)$).*)",
  ],
};
