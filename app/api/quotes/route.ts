import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { getProduct } from "@/lib/database";
import { checkRateLimit } from "@/lib/security";
import { extractRequestAttribution } from "@/lib/seo/ai-attribution";

const quoteItemSchema = z.object({
  product_id: z.string().optional(),
  product_name: z.string().optional(),
  product_slug: z.string().optional(),
  hs_code: z.string().optional(),
  quantity: z.number().int().min(1).max(100000),
  unit: z.string().max(32).optional(),
  notes: z.string().max(500).optional(),
});

const createQuoteSchema = z.object({
  customer_name: z.string().min(2, "Name is required").max(190),
  customer_email: z.string().email("Invalid email address").max(190),
  company_name: z.string().max(190).optional(),
  company_website: z.string().max(255).optional(),
  phone_number: z.string().max(64).optional(),
  whatsapp_number: z.string().max(64).optional(),
  destination_country: z.string().max(120).optional(),
  destination_port: z.string().max(150).optional(),
  preferred_incoterm: z.enum(["FOB", "CIF", "CFR", "EXW", "DDP", "CIP", "FCA"]).optional(),
  container_preference: z.string().max(64).optional(),
  locale: z.string().max(12).optional(),
  message: z.string().max(3000).optional(),
  honeypot: z.string().max(0).optional(), // Spam trap
  items: z.array(quoteItemSchema).min(1, "At least one item is required in the RFQ"),
});

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`rfq:${ip}`, 6, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    if (body.honeypot) {
      return NextResponse.json({ message: "Quote request submitted", quoteId: "RFQ-IGNORED" }, { status: 201 });
    }

    const validation = createQuoteSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const d = validation.data;
    const referenceCode = `RFQ-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

    const resolvedItems = await Promise.all(
      d.items.map(async (it) => {
        const prod = it.product_id ? await getProduct(it.product_id, false) : null;
        return {
          productId: prod?.id || null,
          productName: it.product_name || prod?.name || "Custom Export Inquiry",
          productSlug: it.product_slug || prod?.slug || null,
          hsCode: it.hs_code || prod?.hs_code || null,
          quantity: it.quantity,
          unit: it.unit || "Units",
          notes: it.notes || null,
        };
      })
    );

    if (isDatabaseConfigured()) {
      const attribution = extractRequestAttribution(request);
      const created = await prisma.quote.create({
        data: {
          referenceCode,
          customerName: d.customer_name,
          customerEmail: d.customer_email,
          companyName: d.company_name || null,
          companyWebsite: d.company_website || null,
          phoneNumber: d.phone_number || null,
          whatsappNumber: d.whatsapp_number || d.phone_number || null,
          destinationCountry: d.destination_country || null,
          destinationPort: d.destination_port || null,
          preferredIncoterm: d.preferred_incoterm || "CIF",
          containerPreference: d.container_preference || null,
          locale: d.locale || "en",
          message: d.message || null,
          ipAddress: ip.slice(0, 60),
          aiReferrerSource: attribution.aiReferrerSource,
          landingPage: attribution.landingPage,
          items: {
            create: resolvedItems.map((ri) => ({
              productId: ri.productId,
              productName: ri.productName,
              productSlug: ri.productSlug,
              hsCode: ri.hsCode,
              quantity: ri.quantity,
              unit: ri.unit,
              notes: ri.notes,
            })),
          },
        },
      });

      return NextResponse.json(
        {
          message: "Proforma & RFQ request submitted successfully.",
          quoteId: created.id,
          referenceCode: created.referenceCode,
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      {
        message: "RFQ formatted (Database offline — please also confirm via WhatsApp Export Desk).",
        quoteId: referenceCode,
        referenceCode,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("RFQ API Error:", error);
    return NextResponse.json({ error: "Failed to submit RFQ request." }, { status: 500 });
  }
}
