import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { extractJsonFromAiText, runAzulAI } from "@/lib/ai/azul-ai-engine";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { name, siloSlug, rawNotes } = await request.json();
    if (!name) {
      return NextResponse.json({ error: "Product name is required for AI enrichment." }, { status: 400 });
    }

    const aiCall = await runAzulAI({
      playbookKey: "product_b2b_enricher",
      siloSlug: siloSlug || "agricultural-machinery",
      expectJson: true,
      temperature: 0.3,
      maxTokens: 2800,
      userPrompt: `Generate a complete B2B export technical datasheet and customs specification JSON for:
PRODUCT NAME: ${name}
DIVISION (SILO): ${siloSlug || "agricultural-machinery"}
RAW NOTES: ${rawNotes || "Turkish export manufacturing quality"}

CRITICAL: Do NOT mention any internal factory name; use "Azul Global Trade — Verified Turkish OEM".
Return ONLY valid JSON:
{
  "hs_code": "8436.10.00",
  "moq": "1 Unit (2 Units per 40ft HC Container)",
  "container_capacity": "2 Complete Units per 40' High Cube (SKD)",
  "port_of_loading": "Mersin / Izmir Port, Turkey",
  "lead_time_days": "15 - 22 Business Days",
  "short_summary": "2-sentence procurement engineering summary",
  "rich_description": "<h3>Engineering & Export Overview</h3><p>...</p>",
  "features": ["Feature 1", "Feature 2", "Feature 3", "Feature 4"],
  "technical_specs": [
    { "title": "Capacity / Working Width", "value": "..." },
    { "title": "Steel / Material Grade", "value": "..." },
    { "title": "Power Requirement", "value": "..." },
    { "title": "HS Code", "value": "..." }
  ],
  "meta_title": "35-60 char B2B FOB/CIF title",
  "meta_description": "120-156 char B2B importer meta description",
  "primary_keyword": "...",
  "long_tail_keywords": ["...", "..."],
  "related_topics": ["...", "..."]
}`,
    });

    if (!aiCall.ok) {
      return NextResponse.json(
        { error: aiCall.error || "LiteLLM not configured yet." },
        { status: 502 }
      );
    }

    const parsed = extractJsonFromAiText(aiCall.text);
    if (!parsed) {
      return NextResponse.json({ error: "Could not parse AI datasheet JSON." }, { status: 500 });
    }

    return NextResponse.json({ ok: true, modelUsed: aiCall.modelUsed, enriched: parsed });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI enrichment failed" },
      { status: 500 }
    );
  }
}
