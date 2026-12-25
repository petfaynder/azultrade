import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { checkRateLimit } from "@/lib/security";
import { extractRequestAttribution } from "@/lib/seo/ai-attribution";

const contactFormSchema = z.object({
  full_name: z.string().min(2).max(190),
  email: z.string().email().max(190),
  company_name: z.string().max(190).optional(),
  country: z.string().max(120).optional(),
  phone_number: z.string().max(64).optional(),
  subject: z.string().min(4).max(250),
  message_content: z.string().min(10).max(4000),
  honeypot: z.string().max(0).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`contact:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many messages. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    if (body.honeypot) {
      return NextResponse.json({ message: "Message received!" }, { status: 201 });
    }

    const validation = contactFormSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ errors: validation.error.flatten().fieldErrors }, { status: 400 });
    }

    const d = validation.data;
    if (isDatabaseConfigured()) {
      const attribution = extractRequestAttribution(request);
      const saved = await prisma.contactMessage.create({
        data: {
          fullName: d.full_name,
          email: d.email,
          companyName: d.company_name || null,
          country: d.country || null,
          phoneNumber: d.phone_number || null,
          subject: d.subject,
          messageContent: d.message_content,
          ipAddress: ip.slice(0, 60),
          aiReferrerSource: attribution.aiReferrerSource,
          landingPage: attribution.landingPage,
        },
      });
      return NextResponse.json({ message: "Message sent successfully!", data: saved }, { status: 201 });
    }

    return NextResponse.json({ message: "Message received!" }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
