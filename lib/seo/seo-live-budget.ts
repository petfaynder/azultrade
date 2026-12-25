import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { getSeoAutopilotConfig } from "./seo-data-providers";
import { checkDataForSeo } from "./seo-connections";
import { trackingConfig, trackingDay, trackingKey, trackingSchema } from "./seo-standard";
import { writeSeoSetting } from "./seo-setting-write";
import { installation } from "./site-profile";

const services = {
  COMPETITOR: ["dataforseo_labs/google/ranked_keywords", 250000],
  BACKLINK: ["backlinks/backlinks", 250000],
  GEO_WEB: ["ai_optimization/chat_gpt/llm_responses", 250000],
} as const;

export async function paidLive(kind: keyof typeof services, init: RequestInit) {
  const cfg = await trackingConfig();
  if (!cfg.enabled || !cfg.live) throw Error("Ücretli Live sorguları kapalı.");
  const conn = await getSeoAutopilotConfig();
  if (conn.mode === "PAUSED") throw Error("SEO duraklatıldı.");
  const account = await checkDataForSeo(conn);
  const [endpoint, reserved] = services[kind];
  if (!account.ok) throw Error(account.message);
  const funds = Math.floor((account.balanceUsd ?? 0) * 1e6);
  const day = trackingDay(Date.now());
  const key = createHash("sha256")
    .update([installation.memorySchema, kind, day, String(init.body || "")].join("|"))
    .digest("hex");

  await prisma.$transaction(
    async (tx) => {
      await writeSeoSetting(tx, "seo.budget." + installation.memorySchema, {});
      const current = await tx.siteSetting.findUnique({ where: { key: trackingKey } });
      const limits = trackingSchema.parse(current?.valueJson);
      if (!limits.enabled || !limits.live) throw Error("Live sorguları kapatıldı.");
      const rows = await tx.seoProviderTask.findMany({
        where: { createdAt: { gte: new Date(day.slice(0, 7) + "-01T00:00:00+03:00") } },
        select: { key: true, reserved: true, charged: true, state: true },
      });
      if (rows.some((r) => r.key === key)) throw Error("Aynı Live sorgusu bugün zaten ayrıldı.");
      const used = rows.reduce((n, r) => n + (r.charged ?? r.reserved), 0);
      const pending = rows.reduce((n, r) => n + (r.state === "SUBMITTING" ? r.reserved : 0), 0);
      if (
        funds <= pending ||
        (limits.monthlyUsd !== null &&
          (reserved + used > Math.floor(limits.monthlyUsd * 1e6) || reserved + pending > funds))
      ) {
        throw Error("Live sorgusu için bakiye veya aylık bütçe yetersiz.");
      }
      await tx.seoProviderTask.create({
        data: { key, kind, state: "SUBMITTING", request: { day }, reserved },
      });
    },
    { isolationLevel: "ReadCommitted" }
  );

  try {
    const response = await fetch("https://api.dataforseo.com/v3/" + endpoint + "/live", {
      ...init,
      redirect: "error",
      signal: init.signal ?? AbortSignal.timeout(90000),
    });
    const result = await response.clone().json().catch(() => null);
    const task = result?.tasks?.[0];
    const amount = result?.cost ?? task?.cost;
    const charged = Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 1e6) : null;
    const ok = response.ok && task?.status_code === 20000 && Array.isArray(task.result);
    await prisma.seoProviderTask.update({
      where: { key },
      data: {
        charged,
        state: ok ? "DONE" : "FAILED",
        note: ok ? null : "HTTP " + response.status + " / DataForSEO " + (task?.status_code ?? "yanıt yok"),
      },
    });
    if (!ok) throw Error("HTTP " + response.status + " / DataForSEO " + (task?.status_code ?? "yanıt yok"));
    return response;
  } catch (err) {
    await prisma.seoProviderTask.updateMany({
      where: { key, state: "SUBMITTING" },
      data: { state: "UNKNOWN", note: "Live sonucu belirsiz. Rezervasyon korunuyor." },
    });
    throw err;
  }
}
