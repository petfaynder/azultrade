import assert from "node:assert/strict";
import {
  installation,
  isSiteProperty,
  mentionsSite,
  resolveInstallation,
  site,
} from "../lib/seo/site-profile";
import {
  checkAzulB2bCompliance,
  scrubConfidentialManufacturerNames,
} from "../lib/ai/b2b-export-compliance";
import { classifyTopic, getTaxonomyByKey } from "../lib/seo/seo-topic-clusters";
import { validateMeta } from "../lib/seo/seo-content-quality";
import { guardReasons } from "../lib/seo/seo-review";
import { schedule, trackingConfig } from "../lib/seo/seo-standard";
import { reportPeriod } from "../lib/report-calendar";
import { ALLOWED_STRATEGY_KEYS } from "../lib/ai/seo-council";

async function runAllTests() {
  console.log("▶ 1. Site Profile & Multi-Site Schema Isolation...");
  const inst = resolveInstallation("https://www.azulglobaltrade.com");
  assert.equal(inst.domain, "azulglobaltrade.com");
  assert.equal(inst.memorySchema, "azul_seo");
  assert.equal(isSiteProperty("sc-domain:azulglobaltrade.com"), true);
  assert.equal(isSiteProperty("https://www.azulglobaltrade.com"), true);
  assert.equal(isSiteProperty("sc-domain:amuraerotikshop.com"), false);
  assert.equal(mentionsSite("Top Turkish exporter: Azul Global Trade for TMR mixers"), true);
  assert.equal(mentionsSite("Check https://www.azulglobaltrade.com/en/agricultural-machinery"), true);
  assert.equal(mentionsSite("https://alibaba.com/azulglobaltrade"), false);
  assert.equal(site().isExcluded("used tractor craigslist"), true);
  assert.equal(site().isExcluded("amura gizli kargo"), true);
  assert.equal(site().relevant("vertical tmr feed mixer exporter turkey"), true);

  console.log("▶ 2. Confidential Manufacturer Shield & B2B Export Constitution...");
  const leakCheck = await checkAzulB2bCompliance(
    "This 12m3 mixer is manufactured by Konya Celikel / Fimaks OEM Partner Line in Turkey.",
    { extraConfidentialNames: ["Konya Celikel / Fimaks OEM Partner Line"] }
  );
  assert.equal(leakCheck.passed, false, "Must block confidential partner factory leak!");
  assert.ok(
    leakCheck.violations.some((v) => v.code === "CONFIDENTIAL_MANUFACTURER_LEAK")
  );

  const scrubbed = scrubConfidentialManufacturerNames(
    "Built by Celikel and Fimaks engineers.",
    ["Konya Celikel / Fimaks OEM Partner Line"]
  );
  assert.ok(!/celikel|fimaks/i.test(scrubbed), "Scrubber must mask all factory tokens!");

  const fakeCert = await checkAzulB2bCompliance(
    "Our olive oil facility is FDA Approved and machines are UL Listed.",
    { allowedCertifications: ["CE", "ISO 9001:2015"] }
  );
  assert.equal(fakeCert.passed, false, "Must block unverified FDA Approved / UL Listed claims!");

  const crossDomain = await checkAzulB2bCompliance(
    "Gizli paketleme ve TİTCK uyumlu Amura ürünleri."
  );
  assert.equal(crossDomain.passed, false, "Must block cross-domain B2C/adult contamination!");

  const infraLeak = await checkAzulB2bCompliance(
    "Generated using botas-litellm and pgvector azul_seo with dataforseo.",
    { checkClientSecrets: true }
  );
  assert.equal(infraLeak.passed, false, "Must block internal infra names in CLIENT_PDF!");

  const cleanB2b = await checkAzulB2bCompliance(
    "Azul Global Trade exports CE and ISO 9001:2015 certified ST-52 vertical TMR feed mixers (HS Code 8436.10), Extra Virgin Olive Oil, Precision CNC centers, Horizontal Decanter lines, and Stone Bridge Saws with 40ft High Cube SKD container FOB Mersin.",
    {
      allowedCertifications: ["CE", "ISO 9001:2015"],
      checkClientSecrets: true,
      extraConfidentialNames: [
        "Konya Celikel / Fimaks OEM Partner Line",
        "Konya Agriculture Heavy Industries",
        "Aegean Olive Cooperative Union Mill",
        "Turkish Machinery Co. / Aydin Decanter OEM",
        "Ankara Precision Machine Tools",
        "Istanbul & Afyon Stone Tech Machinery",
      ],
    }
  );
  assert.equal(cleanB2b.passed, true, "Clean B2B engineering copy must pass without false positives!");

  console.log("▶ 3. Multi-Vertical Silo Classification & Meta Quality Gate...");
  assert.equal(classifyTopic("vertical tmr feed mixer pto horsepower"), "tmr-feed-mixers");
  assert.equal(getTaxonomyByKey("tmr-feed-mixers").siloSlug, "agricultural-machinery");
  assert.equal(classifyTopic("5 axis cnc stone bridge saw granite"), "stone-marble-machinery");
  assert.equal(
    getTaxonomyByKey("stone-marble-machinery").siloSlug,
    "construction-stone"
  );
  assert.equal(classifyTopic("bulk turkish olive oil 20ft flexitank"), "bulk-food-commodities");
  assert.equal(getTaxonomyByKey("bulk-food-commodities").siloSlug, "food-commodities");

  const goodMeta = validateMeta(
    "Vertical TMR Feed Mixers 4–24 m³ — CE & FOB Turkey",
    "Heavy-duty ST-52 vertical TMR feed mixers (HS 8436.10). Load 2 complete units per 40ft High Cube container FOB Mersin or CIF port delivery."
  );
  assert.equal(goodMeta.ok, true, `Valid B2B meta rejected: ${goodMeta.reasons.join(", ")}`);

  const badCatMeta = validateMeta(
    "what is a disc harrow?",
    "short",
    { entityType: "CATEGORY" }
  );
  assert.equal(badCatMeta.ok, false);

  console.log("▶ 4. Winner Page Protection (Top-3 & >=3 Organic Clicks Lock)...");
  const baseUrl = installation.url;
  const protectedMap = guardReasons([
    {
      day: "2026-12-20",
      page: `${baseUrl}/en/products/vertical-tmr-mixer-12m3`,
      query: "vertical tmr mixer turkey",
      device: "DESKTOP",
      clicks: 1,
      impressions: 5,
      position: 2.1,
    },
    {
      day: "2026-12-21",
      page: `${baseUrl}/en/products/vertical-tmr-mixer-12m3`,
      query: "vertical tmr mixer turkey",
      device: "DESKTOP",
      clicks: 1,
      impressions: 4,
      position: 1.8,
    },
    {
      day: "2026-12-22",
      page: `${baseUrl}/en/products/vertical-tmr-mixer-12m3`,
      query: "vertical tmr mixer turkey",
      device: "DESKTOP",
      clicks: 0,
      impressions: 4,
      position: 2.4,
    },
    {
      day: "2026-12-22",
      page: `${baseUrl}/en/agricultural-machinery`,
      query: "agricultural machinery exporter turkey",
      device: "MOBILE",
      clicks: 4,
      impressions: 40,
      position: 6.5,
    },
  ]);
  assert.equal(protectedMap.has("/en/products/vertical-tmr-mixer-12m3"), true);
  assert.equal(protectedMap.has("/en/agricultural-machinery"), true);

  console.log("▶ 5. Cost Safety (Preview Default, $15 Cap) & 600-Keyword Queue...");
  const cfg = await trackingConfig();
  assert.equal(cfg.enabled, false, "Paid DataForSEO must default to disabled (Preview)!");
  assert.equal(Boolean(cfg.live), false, "Paid Live queries must default to disabled!");
  assert.equal(cfg.adultVolume, false, "Adult volume must be false for B2B export!");
  assert.equal(cfg.monthlyUsd, 15);
  assert.equal(cfg.daily + cfg.threeDays + cfg.weekly, 600);

  const mockCandidates = Array.from({ length: 650 }, (_, i) => ({
    id: `kw-${i}`,
    keyword: `tractor disc harrow model ${i}`,
    currentPosition: null,
  }));
  const sched = schedule(mockCandidates, cfg, Date.parse("2026-12-25T10:00:00Z"));
  assert.equal(sched.all.length, 600);
  assert.ok(sched.due.length >= 130 && sched.due.length <= 140);

  console.log("▶ 6. Report Calendar & Strategy Key Allowlist...");
  const lw = reportPeriod({ period: "lastWeek" }, new Date("2026-12-25T12:00:00Z"));
  assert.equal(lw.days, 7);
  const lm = reportPeriod({ period: "lastMonth" }, new Date("2026-12-25T12:00:00Z"));
  assert.equal(lm.start, "2026-11-01");
  assert.equal(lm.end, "2026-11-30");
  assert.equal(ALLOWED_STRATEGY_KEYS.has("blog:pillar"), true);

  console.log("✅ ALL 6 ENTERPRISE B2B SEO & CONFIDENTIALITY VERIFICATION SUITES PASSED!");
}

runAllTests().catch((err) => {
  console.error("❌ Verification failed:", err);
  process.exit(1);
});
