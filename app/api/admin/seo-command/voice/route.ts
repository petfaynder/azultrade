import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { callLiteLlmWhisperTr } from "@/lib/ai/litellm-client";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const audio = formData.get("audio");
    if (!(audio instanceof Blob)) {
      return NextResponse.json(
        { ok: false, error: "Ses dosyası bulunamadı." },
        { status: 400 }
      );
    }
    if (audio.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "Ses kaydı 15 MB sınırını aşıyor." },
        { status: 413 }
      );
    }

    const result = await callLiteLlmWhisperTr(audio, "voice-rule.webm");
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "Whisper-TR çözümlemesi başarısız." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, text: result.text });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Ses işleme hatası." },
      { status: 500 }
    );
  }
}
