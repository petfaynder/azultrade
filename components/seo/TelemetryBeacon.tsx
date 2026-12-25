"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const VISITOR_ID_KEY = "azul_vid_v1";
const SESSION_KEY = "azul_sid_v1";

function getOrCreateSessionKey(): string {
  try {
    let vid = localStorage.getItem(VISITOR_ID_KEY);
    if (!vid || !/^[a-z0-9]{6,18}$/i.test(vid)) {
      vid = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(VISITOR_ID_KEY, vid);
    }
    let sid = sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = `${vid}:${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 6)}`;
      sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return `anon:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }
}

/**
 * Renders null (zero DOM nodes, zero CSS, zero visual impact).
 * Captures lightweight session pageviews and 404 hits for SEO/GEO attribution.
 */
export function TelemetryBeacon() {
  const pathname = usePathname();
  const lastPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || pathname === "/login") return;
    if (lastPathRef.current === pathname) return;
    lastPathRef.current = pathname;

    try {
      const isNotFoundDom =
        typeof document !== "undefined" &&
        (/^404\s*:/i.test(document.title || "") ||
          Boolean(document.querySelector('meta[name="next-error"]')));

      if (isNotFoundDom) {
        fetch("/api/seo/log-404", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: pathname,
            referrer: typeof document !== "undefined" ? document.referrer || "" : "",
          }),
          keepalive: true,
        }).catch(() => {});
        return;
      }

      const params =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const utmSource = params?.get("utm_source") || "";
      const referrer =
        typeof document !== "undefined" && document.referrer
          ? (() => {
              try {
                const u = new URL(document.referrer);
                return u.hostname !== window.location.hostname ? document.referrer : "";
              } catch {
                return "";
              }
            })()
          : "";

      const payload = JSON.stringify({
        sessionKey: getOrCreateSessionKey(),
        path: pathname,
        ...(referrer ? { referrer } : {}),
        ...(utmSource ? { utmSource } : {}),
      });

      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        navigator.sendBeacon(
          "/api/analytics/ping",
          new Blob([payload], { type: "text/plain;charset=UTF-8" })
        );
      } else {
        fetch("/api/analytics/ping", {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // non-blocking
    }
  }, [pathname]);

  return null;
}
