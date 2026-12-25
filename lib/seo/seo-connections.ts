import { getGoogleAccessToken, type SeoProviderRuntimeConfig } from "./seo-data-providers";
import { isSiteProperty } from "./site-profile";
import { DAY, iso } from "./seo-daily";

export type Check = { ok: boolean; message: string };
export type AccountCheck = Check & { balanceUsd: number | null };
type Credentials = Pick<SeoProviderRuntimeConfig, "dataForSeoLogin" | "dataForSeoPassword">;
const failure = (message: string): Check => ({ ok: false, message });

export async function checkDataForSeo(cfg: Credentials, timeout = 10000): Promise<AccountCheck> {
  const fail = (message: string): AccountCheck => ({ ...failure(message), balanceUsd: null });
  if (!cfg.dataForSeoLogin?.trim() || !cfg.dataForSeoPassword?.trim()) {
    return fail("API kullanıcı adı veya API şifresi eksik.");
  }
  const auth = Buffer.from(cfg.dataForSeoLogin + ":" + cfg.dataForSeoPassword).toString("base64");
  try {
    const res = await fetch("https://api.dataforseo.com/v3/appendix/user_data", {
      method: "GET",
      headers: { Authorization: "Basic " + auth },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeout),
    });
    const body = await res.json().catch(() => null);
    const task = body?.tasks?.[0];
    const code = body?.status_code === 20000 ? task?.status_code : body?.status_code;
    if (code === 40207) return fail("Bu IP adresinin API erişimine izin verilmiyor.");
    if (code === 40104) return fail("DataForSEO hesabının doğrulanması gerekiyor.");
    if (code === 40100 || res.status === 401) return fail("API kimlik doğrulaması reddedildi.");
    if (code === 40200 || code === 40210) return fail("Sağlayıcı ödeme veya bakiye uyarısı verdi.");
    if (code === 40202 || code === 40209 || res.status === 429) return fail("API istek sınırı aşıldı.");
    if (!res.ok) return fail("DataForSEO HTTP " + res.status);
    if (code !== 20000 && Number.isInteger(code)) return fail("DataForSEO hata kodu " + code);
    const balance = task?.result?.[0]?.money?.balance;
    if (code !== 20000 || !Number.isFinite(balance)) return fail("Geçerli bir hesap özeti alınamadı.");
    return {
      ok: true,
      balanceUsd: balance,
      message:
        balance <= 0
          ? "Bağlandı. Ücretli işlemler için bakiye yok."
          : "Bağlandı. Hesap özeti alındı.",
    };
  } catch {
    return fail("Hesap sorgusunda bağlantı hatası veya zaman aşımı.");
  }
}

export async function checkSearchConsole(
  cfg: Pick<SeoProviderRuntimeConfig, "gscSiteUrl" | "gscServiceAccountJson">
): Promise<Check> {
  if (!isSiteProperty(cfg.gscSiteUrl)) return failure("Mülk site alan adıyla uyuşmuyor.");
  if (!cfg.gscServiceAccountJson) return failure("Servis hesabı eksik.");
  const token = await getGoogleAccessToken(cfg.gscServiceAccountJson, true);
  if (!token) {
    return failure("Google erişim belirteci alınamadı. Servis hesabını ve bağlantıyı kontrol edin.");
  }
  const url =
    "https://www.googleapis.com/webmasters/v3/sites/" +
    encodeURIComponent(cfg.gscSiteUrl) +
    "/searchAnalytics/query";
  try {
    const now = Date.now();
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate: iso(now - 14 * DAY),
        endDate: iso(now),
        dimensions: ["date"],
        type: "web",
        dataState: "final",
      }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
      redirect: "error",
    });
    if (res.status === 403) {
      return failure("Google erişimi reddetti. Mülk yetkisini ve API ayarlarını kontrol edin.");
    }
    if (!res.ok) return failure("Search Console HTTP " + res.status);
    const body = await res.json();
    const rows = body?.rows ?? [];
    if (
      !body ||
      body.error ||
      !Array.isArray(rows) ||
      (!rows.length && !body.responseAggregationType && !Array.isArray(body.rows)) ||
      rows.some(
        (r: { keys?: string[]; clicks?: number; impressions?: number }) =>
          !/^\d{4}-\d{2}-\d{2}$/.test(r?.keys?.[0] || "") ||
          !Number.isFinite(r.clicks) ||
          !Number.isFinite(r.impressions)
      )
    ) {
      return failure("Google geçersiz bir veri yanıtı döndürdü.");
    }
    const latest = rows
      .map((r: { keys: string[] }) => r.keys[0])
      .sort()
      .at(-1);
    return {
      ok: true,
      message: latest
        ? "Bağlandı. Son kesinleşmiş veri günü " + latest + "."
        : "Bağlandı. Bu dönemde kesinleşmiş veri bulunamadı.",
    };
  } catch {
    return failure("Search Console sorgusu tamamlanamadı.");
  }
}
