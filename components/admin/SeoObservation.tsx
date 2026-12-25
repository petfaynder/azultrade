"use client";

import type { seoOverview } from "@/lib/seo/seo-overview";
import type { Tracking } from "@/lib/seo/seo-standard";

export type Overview = Awaited<ReturnType<typeof seoOverview>>;

const kinds: Record<string, string> = {
  ROLLBACK: "Geri alma incelemesi",
  REDIRECT: "URL incelemesi",
  PROTECT: "Korumalı sayfa",
  CHECK: "Kontrol",
  CONFLICT: "Çakışma",
};

const usd = (v: number) => "$" + v.toFixed(3);

export function SeoObservation({ data }: { data: Overview }) {
  const { queue: q, search: s, suggestions } = data;
  const capacity = q ? q.cfg.daily + q.cfg.threeDays + q.cfg.weekly : 0;

  return (
    <section className="space-y-3 rounded-2xl border border-[#e4e7ec] bg-white p-4 text-xs text-[#344054]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#101828]">Ölçüm ve sayfa koruması</h2>
        <span className="rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-900">
          Yalnızca öneri · Geri alma, başarılı sayfalar ve yönlendirmeler otomatik bozulmaz
        </span>
      </div>

      <details className="rounded-xl border border-blue-200 bg-blue-50/40 p-3">
        <summary className="cursor-pointer font-bold text-blue-700">
          İnceleme önerileri · {suggestions.length} kayıt
        </summary>
        {data.suggestionError && (
          <p className="text-red-700">İnceleme önerileri okunamadı. Bağlantıyı kontrol edin.</p>
        )}
        <p className="my-2">
          Her tür için en son güncellenen 25 öneri listelenir. Hiçbiri canlı sayfaya otomatik yıkıcı işlem uygulamaz.
        </p>
        <div className="max-h-72 divide-y divide-blue-100 overflow-y-auto">
          {suggestions.map((r) => (
            <article key={r.id} className="space-y-1 break-words py-3">
              <strong>
                {kinds[r.kind] || r.kind} · {new Date(r.at).toLocaleString("tr-TR")}
              </strong>
              <p className="break-all font-mono">
                {r.url}
                {r.related ? " → " + r.related : ""}
              </p>
              <p>{r.reason}</p>
              <p className="font-medium text-blue-800">{r.suggestion}</p>
            </article>
          ))}
          {suggestions.length === 0 && (
            <p className="py-2 text-slate-500">Şu anda bekleyen inceleme uyarısı bulunmuyor.</p>
          )}
        </div>
      </details>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="font-bold">
            Search Console ·{" "}
            {s ? s.asOf + " itibarıyla " + s.days + " kesinleşmiş gün" : "Günlük seri bekleniyor"}
          </h3>
          {s && (
            <>
              <table className="w-full text-right tabular-nums">
                <thead>
                  <tr>
                    <th className="text-left">Dönem</th>
                    <th>Tık</th>
                    <th>Fark</th>
                    <th>Gösterim</th>
                    <th>TO</th>
                    <th>Konum</th>
                  </tr>
                </thead>
                <tbody>
                  {s.periods.map(({ length, current, previous }) => {
                    const change = current && previous ? current.clicks - previous.clicks : null;
                    return (
                      <tr className="border-t border-[#eaecf0]" key={length}>
                        <td className="py-2 text-left">{length} gün</td>
                        <td>{current?.clicks ?? "—"}</td>
                        <td>{change == null ? "—" : (change > 0 ? "+" : "") + change}</td>
                        <td>{current?.impressions ?? "—"}</td>
                        <td>{current?.impressions ? "%" + (current.ctr * 100).toFixed(1) : "—"}</td>
                        <td>{current?.position?.toFixed(1) || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p>
                Son 7 günde en az 10 gösterim · İlk 3 / 10 / 20{" "}
                <strong>{s.ranks?.join(" / ") ?? "Veri bekleniyor"}</strong>
              </p>
              <p>
                Google yapay zekâ ·{" "}
                {s.ai?.current
                  ? s.ai.current.clicks +
                    " tık / " +
                    s.ai.current.impressions +
                    " gösterim (7 gün, toplama dahil)"
                  : "Yeterli veri yok"}
              </p>
              {s.partial && <p className="text-amber-800">Bazı dökümler API satır sınırına ulaştı.</p>}
              <details>
                <summary className="cursor-pointer font-semibold">
                  Tıklama farkları ve URL çakışmaları
                </summary>
                <p className="my-2">Önceki haftaya göre tıklama farkı</p>
                {(
                  [
                    ["Cihaz", s.device],
                    ["Sayfa", s.pages],
                    ["Sorgu", s.queries],
                  ] as const
                ).map(([name, items]) => (
                  <div key={String(name)} className="my-2">
                    <strong>{String(name)}</strong>
                    {items.map(([label, delta]) => (
                      <p key={label} className="break-all">
                        {label} · {delta > 0 ? "+" : ""}
                        {delta}
                      </p>
                    ))}
                    {!items.length && <p>Karşılaştırılabilir değişim yok.</p>}
                  </div>
                ))}
                <p className="mt-3 font-semibold">Birden çok URL görünen sorgular · {s.pairDays} gün</p>
                <p>Aynı arama niyetine hizmet edip etmediklerini kontrol edin. URL birleştirme kapalı.</p>
                {s.overlaps.map((o) => (
                  <p key={o.query} className="mt-1 break-all">
                    {o.query} · {o.first} / {o.second}
                  </p>
                ))}
              </details>
            </>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="font-bold">DataForSEO Standard · {q?.cfg.enabled ? "Etkin" : "Önizleme (0$ Harcama)"}</h3>
          {q ? (
            <>
              <p className="text-xl font-bold tabular-nums">
                {q.assigned} / {capacity}{" "}
                <span className="text-xs font-normal">hedef · bugün {q.due} sıra kontrolü planlandı</span>
              </p>
              <p>Her gün / 3 günde bir / haftalık · {q.groups.join(" / ")}</p>
              {capacity > q.assigned && (
                <p className="text-amber-800">{capacity - q.assigned} uygun etkin sorgu daha gerekiyor.</p>
              )}
              {q.notFound.length > 0 && (
                <p className="text-amber-800">
                  Etkin havuzda bulunmayan öncelikler · {q.notFound.join(", ")}
                </p>
              )}
              {q.deferred > 0 && (
                <p className="text-amber-800">Bugün bütçeye takılan görev sayısı · {q.deferred}</p>
              )}
              <p>
                Bekleyen {q.pending} · Bu ay sorunlu {q.failed}
              </p>
              <p>
                Bugün {usd(q.today)} · Bu ay {usd(q.month)} ·{" "}
                {q.cfg.monthlyUsd === null ? "Aylık sınır yok" : "Aylık sınır " + usd(q.cfg.monthlyUsd)}
              </p>
              <p className="text-[#667085]">
                Bildirilen ücret {usd(q.confirmed)}. Toplam, ayrılmış bütçeyi de içerir.
                {q.breakdown?.map((b) => (
                  <span key={b.kind} className="block">
                    {b.kind} · {usd(b.amount)}
                  </span>
                ))}
              </p>
              {q.errors.map((e, i) => (
                <p key={i} className="text-red-700">
                  {e.kind} · {e.state} · {e.note}
                </p>
              ))}
            </>
          ) : (
            <p className="text-amber-900">
              Kuyruk okunamadı. Veritabanı kurulumunu ve takip ayarlarını kontrol edin.
            </p>
          )}
          <p className="font-bold">Yapay zekâ · Son 28 gün, anılma / ölçüm</p>
          {(
            [
              ["web", "Web aramalı (ChatGPT)"],
              ["offline", "Web erişimsiz (Model bilgisi)"],
              ["overview", "Google AI Overview kaynakları"],
            ] as const
          ).map(([k, label]) => (
            <p key={k}>
              {label} · {data.geo[k].total ? data.geo[k].mentions + " / " + data.geo[k].total : "Ölçüm yok"}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TrackingForm({
  cfg,
  save,
  busy,
}: {
  cfg: Tracking;
  save: (tracking: Tracking) => void;
  busy: boolean;
}) {
  return (
    <form
      key={JSON.stringify(cfg)}
      className="space-y-3 border-b border-[#eaecf0] pb-4 text-xs"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save({
          daily: Number(f.get("daily")),
          threeDays: Number(f.get("threeDays")),
          weekly: Number(f.get("weekly")),
          monthlyUsd: f.get("monthlyUsd") === "" ? null : Number(f.get("monthlyUsd")),
          enabled: f.has("enabled"),
          live: f.has("live"),
          adultVolume: false,
          adaptiveDepth: f.has("adaptiveDepth"),
          strategic: String(f.get("strategic"))
            .split("\n")
            .map((v) => v.trim())
            .filter(Boolean),
        });
      }}
    >
      <h3 className="text-sm font-bold text-[#101828]">DataForSEO Standard sıra ve hacim takibi</h3>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["daily", "Her gün"],
            ["threeDays", "3 günde bir"],
            ["weekly", "7 günde bir"],
            ["monthlyUsd", "Aylık sınır (USD, boşsa sınırsız)"],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              required={k !== "monthlyUsd"}
              name={k}
              type="number"
              min={0}
              step={k === "monthlyUsd" ? 0.01 : 1}
              defaultValue={cfg[k] ?? ""}
              className="mt-1 w-full rounded border border-[#d0d5dd] p-2"
            />
          </label>
        ))}
      </div>
      <label className="block">
        Günlük grupta öncelikli stratejik B2B kelimeler (satır başına bir tane)
        <textarea
          name="strategic"
          defaultValue={cfg.strategic.join("\n")}
          className="mt-1 w-full rounded border border-[#d0d5dd] p-2"
        />
      </label>
      <label className="flex items-center gap-2">
        <input name="adaptiveDepth" type="checkbox" defaultChecked={cfg.adaptiveDepth} />
        <span>Sıraya göre 20, 30 veya 50 sonuç tara</span>
      </label>
      <label className="flex items-center gap-2 font-semibold">
        <input name="enabled" type="checkbox" defaultChecked={cfg.enabled} />
        <span>Ücretli DataForSEO Standard görevlerini aç</span>
      </label>
      <label className="flex items-center gap-2">
        <input name="live" type="checkbox" defaultChecked={cfg.live} />
        <span>Rakip, backlink ve web destekli ChatGPT GEO analizlerini ortak bütçeye dahil et</span>
      </label>
      <p className="text-[#667085]">
        Ana şalter kapalıyken (Önizleme modu) hiçbir ücretli DataForSEO isteği gönderilmez.
      </p>
      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-2 font-semibold text-white disabled:opacity-50"
      >
        Takip ayarlarını kaydet
      </button>
    </form>
  );
}
