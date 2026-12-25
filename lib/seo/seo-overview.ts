import { prisma, isDatabaseConfigured } from "@/lib/db";
import { queueSummary } from "./seo-standard";
import { searchSummary, DAY } from "./seo-daily";
import { listSuggestions } from "./seo-review";

export async function seoOverview() {
  if (!isDatabaseConfigured()) {
    return {
      search: null,
      queue: await queueSummary().catch(() => null),
      suggestions: [],
      suggestionError: false,
      geo: {
        web: { total: 0, mentions: 0 },
        offline: { total: 0, mentions: 0 },
        overview: { total: 0, mentions: 0 },
      },
      aiCount: 0,
      aiGross: 0,
      totalRfqs: 0,
      actions: 0,
      reviewLoss: 0,
      observing: 0,
      active: 0,
      keywords: 0,
    };
  }

  const [
    search,
    queue,
    suggestions,
    actionCounts,
    keywordCounts,
    probes,
    aiQuotes,
    aiMessages,
    totalRfqs,
  ] = await Promise.all([
    searchSummary().catch(() => null),
    queueSummary().catch(() => null),
    listSuggestions().catch(() => null),
    prisma.seoAutonomousAction.groupBy({ by: ["status"], _count: { _all: true } }).catch(() => []),
    prisma.seoKeywordTarget.groupBy({ by: ["status"], _count: { _all: true } }).catch(() => []),
    prisma.geoVisibilityProbe
      .groupBy({
        by: ["providerModel", "azulMentioned"],
        where: { createdAt: { gte: new Date(Date.now() - 28 * DAY) } },
        _count: { _all: true },
      })
      .catch(() => []),
    prisma.quote.count({ where: { aiReferrerSource: { not: null } } }).catch(() => 0),
    prisma.contactMessage.count({ where: { aiReferrerSource: { not: null } } }).catch(() => 0),
    prisma.quote.count().catch(() => 0),
  ]);

  const geo = {
    web: { total: 0, mentions: 0 },
    offline: { total: 0, mentions: 0 },
    overview: { total: 0, mentions: 0 },
  };
  for (const probe of probes) {
    const group =
      probe.providerModel === "chatgpt-web-search"
        ? geo.web
        : probe.providerModel === "google-ai-overview"
          ? geo.overview
          : probe.providerModel.includes("web'siz")
            ? geo.offline
            : null;
    if (!group) continue;
    group.total += probe._count._all;
    if (probe.azulMentioned) group.mentions += probe._count._all;
  }

  return {
    search,
    queue,
    suggestions: suggestions || [],
    suggestionError: suggestions === null,
    geo,
    aiCount: aiQuotes + aiMessages,
    aiGross: totalRfqs, // Total B2B RFQ Proforma requests tracked
    totalRfqs,
    actions: actionCounts.reduce((n, r) => n + r._count._all, 0),
    reviewLoss: actionCounts.find((r) => r.status === "REVIEW_LOSS")?._count._all || 0,
    observing: actionCounts.find((r) => r.status === "APPLIED_OBSERVING")?._count._all || 0,
    active: keywordCounts.find((r) => r.status === "ACTIVE")?._count._all || 0,
    keywords: keywordCounts.reduce((n, r) => n + r._count._all, 0),
  };
}
