import { writeSeoSetting } from "./seo-setting-write";
import { createHash } from "node:crypto";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { installation, activeProfile, isSiteProperty } from "./site-profile";
import { DAY, iso, readDays, combine, pagePath, type SearchPoint } from "./seo-daily";

export type Review = {
  kind: "ROLLBACK" | "PROTECT" | "REDIRECT" | "CONFLICT" | "CHECK";
  url: string;
  reason: string;
  suggestion: string;
  related?: string;
  actionId?: string;
};

const prefix = "seo.review." + installation.memorySchema + ".";

export async function suggest(input: Review) {
  if (!isDatabaseConfigured()) return;
  const key =
    prefix +
    input.kind +
    "." +
    createHash("sha256")
      .update(
        JSON.stringify([
          input.kind,
          input.url,
          input.related,
          input.actionId,
          input.kind === "PROTECT" ? input.suggestion.split(" • ")[0].slice(0, 32) : null,
        ])
      )
      .digest("hex")
      .slice(0, 40);
  const valueJson = {
    ...input,
    reason: input.reason.slice(0, 800),
    suggestion: input.suggestion.slice(0, 500),
  };
  await writeSeoSetting(prisma, key, valueJson);
}

export async function listSuggestions() {
  if (!isDatabaseConfigured()) return [];
  const groups = await Promise.all(
    ["ROLLBACK", "REDIRECT", "PROTECT", "CHECK", "CONFLICT"].map((kind) =>
      prisma.siteSetting.findMany({
        where: { key: { startsWith: prefix + kind + "." } },
        orderBy: { updatedAt: "desc" },
        take: 25,
      })
    )
  );
  const rows = groups.flat().sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  return rows.map((r) => ({ ...(r.valueJson as Review), id: r.key, at: r.updatedAt.toISOString() }));
}

export function guardReasons(rows: SearchPoint[]) {
  const reasons = new Map<string, string>();
  const groups = new Map<string, SearchPoint[]>();
  for (const row of rows) {
    const path = pagePath(row.page);
    if (!path) continue;
    const key = JSON.stringify([path, row.query]);
    const matches = groups.get(key) || [];
    matches.push(row);
    groups.set(key, matches);
  }
  for (const group of groups.values()) {
    const total = combine(group);
    const days = new Set(group.filter((r) => r.position > 0 && r.position <= 3).map((r) => r.day));
    const path = pagePath(group[0].page);
    if (days.size >= 3 && total.impressions >= 10 && total.position > 0 && total.position <= 3) {
      reasons.set(
        path,
        "İlk 3 • " +
          (group[0].query || "Sayfa") +
          " • " +
          days.size +
          " gün, " +
          total.impressions +
          " gösterim"
      );
    } else if (total.clicks >= 3 && !reasons.has(path)) {
      reasons.set(path, "Son hafta " + total.clicks + " organik tıklama. Başarılı içeriği koruyun.");
    }
  }
  return reasons;
}

async function loadProtection() {
  if (!isDatabaseConfigured()) {
    return { reason: "Veritabanı bağlantısı yok." };
  }
  const [days, pairs, actions, config, rankings] = await Promise.all([
    readDays("page", 7),
    readDays("pair", 7),
    prisma.seoAutonomousAction.findMany({
      where: { status: "APPLIED_OBSERVING" },
      select: { targetUrl: true },
    }),
    prisma.siteSetting.findUnique({ where: { key: "seo.autopilot" } }),
    prisma.seoRankSnapshot.findMany({
      where: {
        date: { gte: new Date(Date.now() - 7 * DAY) },
        position: { gt: 0, lte: 3 },
        source: { in: ["DATAFORSEO", "SERPBEAR"] },
        url: { not: null },
      },
      select: { url: true, date: true, keywordTargetId: true },
    }),
  ]);
  const settings = config?.valueJson as { mode?: string; gscSiteUrl?: string } | null;
  const mode = settings?.mode;
  if (
    !isSiteProperty(
      settings?.gscSiteUrl ?? (process.env.GSC_SITE_URL || "sc-domain:" + installation.domain)
    )
  ) {
    return { reason: "Search Console mülkü doğrulanamadı." };
  }
  if (config && mode && mode !== "FULL_AUTO") {
    return { reason: "Otomatik içerik değişiklikleri kapalı." };
  }
  if (
    days.length !== 7 ||
    pairs.length !== 7 ||
    days.some((d, i) => d.day !== pairs[i]?.day || d.truncated || pairs[i].truncated) ||
    Date.now() - Date.parse(days[0].day) > 5 * 86400000 ||
    !days.some((d) => d.points.length) ||
    !pairs.some((d) => d.points.length) ||
    Date.parse(days[0].day) > Date.now()
  ) {
    return { reason: "Koruma için yedi tam ve güncel GSC günü gerekiyor." };
  }
  const winnerReasons = guardReasons([...days, ...pairs].flatMap((d) => d.points));
  const rankDays = new Map<string, Set<string>>();
  for (const rank of rankings) {
    const path = pagePath(rank.url || "");
    if (!path) continue;
    const key = JSON.stringify([path, rank.keywordTargetId]);
    const dates = rankDays.get(key) || new Set<string>();
    dates.add(iso(rank.date.getTime()));
    rankDays.set(key, dates);
    if (dates.size >= 2 && !winnerReasons.has(path)) {
      winnerReasons.set(path, "Bağımsız sıra takibinde aynı sorguda iki ayrı gün ilk 3 görüldü.");
    }
  }
  const reasons = new Map(winnerReasons);
  for (const action of actions) {
    const path = pagePath(action.targetUrl);
    if (!reasons.has(path)) {
      reasons.set(path, "Aynı URL'de performans değerlendirmesi henüz tamamlanmadı.");
    }
  }
  return { reasons, winnerReasons };
}

const guards = new WeakMap<object, ReturnType<typeof loadProtection>>();
async function checkEdit(url: string, suggestion: string, claim: boolean, allowObserving = false) {
  const profile = activeProfile();
  const state =
    (profile && guards.get(profile)) ||
    loadProtection().catch(() => ({
      reason: "Koruma verileri okunamadı.",
      reasons: undefined,
      winnerReasons: undefined,
    }));
  if (profile) guards.set(profile, state);
  const protection = await state;
  const path = pagePath(url);
  const activeReasons = allowObserving ? protection.winnerReasons : protection.reasons;
  const reason = protection.reason || (!path && "Geçersiz site adresi.") || activeReasons?.get(path);
  if (reason) {
    await suggest({ kind: "PROTECT", url, reason, suggestion });
    return false;
  }
  if (claim && !allowObserving) {
    protection.reasons?.set(path, "Bu çalışmada sayfa için başka bir işlem seçildi.");
  }
  return true;
}

export function mayGenerate(url: string) {
  return checkEdit(url, "İçerik üretimi öncesinde korundu", false);
}
export function mayEdit(url: string, suggestion: string) {
  return checkEdit(url, suggestion, true);
}
export function mayAppendInternalLinks(url: string, suggestion: string) {
  return checkEdit(url, suggestion, false, true);
}

export async function reviewAction(actionId: string) {
  if (!isDatabaseConfigured()) return { ok: false, error: "Veritabanı kapalı." };
  const action = await prisma.seoAutonomousAction.findUnique({ where: { id: actionId } });
  if (!action) return { ok: false, error: "İşlem bulunamadı." };
  const fields = Object.keys((action.beforeJson as Record<string, unknown>) || {});
  await suggest({
    kind: "ROLLBACK",
    actionId,
    url: action.targetUrl,
    reason: "Elle inceleme istendi. " + action.actionType,
    suggestion: fields.length
      ? "Güncel değerleri eski sürümle karşılaştırın. Alanlar • " + fields.join(", ")
      : "Tam alan yedeği yok. Yayın geçmişini elle kontrol edin.",
  });
  return { ok: true, applied: false };
}

export async function evaluateObservations() {
  if (!isDatabaseConfigured()) return { evaluated: 0, advised: 0, waiting: 0 };
  const due = await prisma.seoAutonomousAction.findMany({
    where: {
      status: "APPLIED_OBSERVING",
      createdAt: { lte: new Date(Date.now() - 21 * DAY) },
      evaluateAfter: { lte: new Date() },
    },
    orderBy: { evaluateAfter: "asc" },
    take: 100,
  });
  if (!due.length) return { evaluated: 0, advised: 0, waiting: 0 };
  const history = await readDays("page", 180);
  const byDate = new Map(history.map((d) => [d.day, d]));
  const earliest = history[history.length - 1]?.day;
  let advised = 0;
  let waiting = 0;

  for (const action of due) {
    const path = pagePath(action.targetUrl);
    const day = action.createdAt.toLocaleDateString("sv-SE", { timeZone: "America/Los_Angeles" });
    const sample = (shift: number) => {
      const rows: SearchPoint[] = [];
      for (let i = 0; i < 14; i++) {
        const d = byDate.get(iso(Date.parse(day) + (shift + i) * DAY));
        if (!d || d.truncated) return null;
        rows.push(...d.points.filter((p) => pagePath(p.page) === path));
      }
      return combine(rows);
    };
    const pre = sample(-14);
    const post = sample(1);
    if (!path || !pre || !post || pre.impressions < 20 || post.impressions < 20) {
      const expired = Date.now() - action.createdAt.getTime() >= 35 * DAY;
      const outOfRange = history.length === 180 && earliest > iso(Date.parse(day) - 14 * DAY);
      if (expired && (!path || outOfRange || (pre && post))) {
        await suggest({
          kind: "CHECK",
          url: path || action.targetUrl,
          actionId: action.id,
          reason: "Önce ve sonra için karşılaştırılabilir gösterim bulunamadı.",
          suggestion:
            "Yayın tarihini, indeks durumunu ve sorgu verisini elle kontrol edin. Otomatik geri alma yapılmadı.",
        });
        await prisma.seoAutonomousAction.update({
          where: { id: action.id },
          data: { status: "REVIEW_NO_DATA", evaluatedAt: new Date() },
        });
        continue;
      }
      waiting++;
      await prisma.seoAutonomousAction.update({
        where: { id: action.id },
        data: { evaluateAfter: new Date(Date.now() + 7 * DAY) },
      });
      continue;
    }
    const decline =
      (pre.position > 0 && post.position >= pre.position + 5 && post.clicks <= pre.clicks) ||
      (pre.clicks >= 10 && post.clicks < pre.clicks * 0.65);
    const reason =
      "14 günlük önce / sonra • tıklama " +
      pre.clicks +
      " → " +
      post.clicks +
      ", konum " +
      pre.position.toFixed(1) +
      " → " +
      post.position.toFixed(1);
    if (decline) {
      await suggest({
        kind: "ROLLBACK",
        url: path,
        actionId: action.id,
        reason,
        suggestion:
          "Aynı dönemdeki site eğilimini, manuel değişiklikleri ve eski alanları kontrol edin. Nedensellik doğrulanmadı.",
      });
      advised++;
    }
    await prisma.seoAutonomousAction.update({
      where: { id: action.id },
      data: {
        status: decline ? "REVIEW_LOSS" : "REVIEWED",
        evaluatedAt: new Date(),
        evalPosition: post.position,
      },
    });
  }
  return { evaluated: due.length - waiting, advised, waiting };
}
