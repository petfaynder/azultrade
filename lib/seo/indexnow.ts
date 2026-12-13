import "server-only";
import { SITE_URL } from "@/lib/site-config";

export async function submitUrlsToIndexNow(urls: string[]): Promise<{
  ok: boolean;
  submitted: number;
  status?: number;
}> {
  const key = (process.env.INDEXNOW_KEY || "").trim();
  if (!key || urls.length === 0) {
    return { ok: false, submitted: 0 };
  }

  const host = new URL(SITE_URL).hostname;
  const fullUrls = urls.map((u) =>
    u.startsWith("http") ? u : `${SITE_URL}${u.startsWith("/") ? u : `/${u}`}`
  );

  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host,
        key,
        keyLocation: `${SITE_URL}/${key}.txt`,
        urlList: fullUrls.slice(0, 100),
      }),
    });

    return { ok: res.ok, submitted: fullUrls.length, status: res.status };
  } catch {
    return { ok: false, submitted: 0 };
  }
}
