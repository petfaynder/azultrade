"use client";
import { useState } from "react";
import type { ReportMetricsV2 as Metrics } from "@/lib/seo/ai-report";
import type { Metric } from "@/lib/seo/report-search";

const num = (n?: number | null) =>
  n == null ? "—" : n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const date = (s?: string | null) => (s ? s.split("-").reverse().join(".") : "—");
const pct = (x?: number | null) => (x == null ? "—" : "%" + num(x));
const change = (x: number | null) => (x == null ? "—" : (x > 0 ? "+" : "") + num(x));
const cells = (x?: Metric | null) => [
  num(x?.clicks),
  num(x?.impressions),
  pct(x?.ctr),
  num(x?.position),
];
const headings = ["Tık", "Gösterim", "TO", "Ort. sıra"];
const tableClass =
  "w-full text-right text-xs tabular-nums print:text-[9px] [&_td]:px-2 [&_td]:py-2 [&_td]:align-top [&_tr]:border-b [&_tr]:border-slate-100 [&_td:first-child]:text-left [&_th:first-child]:text-left [&_th]:px-2 [&_th]:py-2 [&_th]:bg-slate-100 print:[&_tr]:break-inside-avoid";

type Term = Metrics["keywords"][number];
const signal = (r: Term) =>
  r.now && !r.prev
    ? "Yalnız bu dönem"
    : r.prev && !r.now
      ? "Yalnız önceki"
      : !r.now
        ? "GSC kaydı yok"
        : r.delta == null
          ? "—"
          : r.delta > 0
            ? "Yükseldi"
            : r.delta < 0
              ? "Geriledi"
              : "Sabit";

const lower = (s: string) => s.toLowerCase();

function download(rows: Term[], start: string, end: string) {
  const cell = (value: unknown) => {
    let text = String(value ?? "");
    if (typeof value === "string" && /^\s*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const content = [
    [
      "Sorgu",
      "Hedef",
      "Durum",
      ...headings,
      ...headings.map((h) => "Önceki " + h),
      "Sıra farkı",
      "GSC sayfası",
      "Hedef URL",
      "Aylık hacim",
      "Bağımsız sıra",
      "Ölçüm tarihi",
      "Kaynak",
      "Ölçülen URL",
      "Görüldüğü gün",
      "İlk 10 gün sayısı",
      "İlk 3 gün sayısı",
    ],
    ...rows.map((r) => [
      r.name,
      r.tracked ? "Evet" : "Hayır",
      signal(r),
      ...cells(r.now),
      ...cells(r.prev),
      r.delta,
      r.path,
      r.target,
      r.volume,
      r.rank?.position,
      r.rank?.day,
      r.rank?.source,
      r.rank?.url,
      r.frequency?.seen,
      r.frequency?.top10,
      r.frequency?.top3,
    ]),
  ];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF" + content.map((row) => row.map(cell).join(";")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    })
  );
  link.download = "azul-seo-" + start + "-" + end + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function Table({ titles, rows }: { titles: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className={tableClass}>
        <thead>
          <tr>
            {titles.map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={j === 0 ? "max-w-[18rem] [overflow-wrap:anywhere]" : ""}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="py-3 text-xs">Bu dönemde ölçüm bulunamadı.</p>}
    </div>
  );
}

export function ReportOverview({ data: m }: { data: Metrics }) {
  const { summary: s, previous: p } = m;
  const kpi = (x: Metrics["summary"]) => [
    date(x.start) + " – " + date(x.end),
    ...cells(x.totals),
    num(x.ranks?.total),
    num(x.ranks?.top10),
    num(x.ranks?.top3),
  ];
  return (
    <section className="space-y-3 text-xs leading-relaxed">
      <h2 className="text-lg font-bold">Google arama performansı</h2>
      <Table titles={["Dönem", ...headings, "Sorgu", "İlk 10", "İlk 3"]} rows={[kpi(s), kpi(p)]} />
      {[s, p].map((x, i) => (
        <p key={i}>
          {i ? "Önceki dönem" : "Seçili dönem"} • {x.days} gün verisi{" "}
          {x.days > 0 && "(" + date(x.first) + " – " + date(x.through) + ")"}{" "}
          {x.partial && (
            <strong className="text-amber-800"> • {date(x.partial)} itibarıyla geçici</strong>
          )}
        </p>
      ))}
      {m.notes.map((n) => (
        <p key={n} className="text-amber-800">
          {n}
        </p>
      ))}
      <h3 className="font-bold">Site ziyareti &amp; B2B İhracat Talepleri • Türkiye saati</h3>
      <Table
        titles={["Dönem", "Tekil", "Oturum", "Google yönlendirmesi", "Sayfa görüntüleme"]}
        rows={[m.traffic, m.previousTraffic].map((t, i) => [
          i ? "Önceki" : "Seçili",
          num(t.unique),
          num(t.sessions),
          num(t.google),
          num(t.views),
        ])}
      />
      <div className="rounded-xl bg-slate-50 p-4 space-y-1">
        <p>
          Dönem içi B2B RFQ Proforma Talebi: <b>{num(m.b2bRfqCount)}</b> • Alıcı İletişim Mesajı:{" "}
          <b>{num(m.b2bBuyerMessagesCount)}</b> • Yapay zekâ yönlendirmeli RFQ:{" "}
          <b>{num(m.aiAttributedOrders)}</b>
        </p>
        <p>
          İlk 10’da en az üç gösterim alan <b>{num(s.ranks?.solid10)}</b> sorgu • 10–20. sıra adayları:{" "}
          <b>{num(s.ranks?.near)}</b> sorgu
        </p>
        <p>
          Bağımsız yapay zekâ yoklaması • {m.geoProbeCount} ölçüm, marka anılma oranı{" "}
          {pct(m.geoMentionRatePercent)}
        </p>
        <p>
          Son denetimde açık bulgu {num(m.openIssues)} • Önceki teknik puan{" "}
          {num(m.prevSiteHealthScore)} • Dönemde {m.technicalActionsCount} SEO işlemi
        </p>
      </div>
    </section>
  );
}

export function ReportDetails({ data: m }: { data: Metrics }) {
  const [filter, setFilter] = useState("observed");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("impressions");

  const tests: Record<string, (t: Term) => boolean> = {
    observed: (t) => !!t.now,
    all: () => true,
    tracked: (t) => t.tracked,
    unseen: (t) => t.tracked && !t.now,
    stable: (t) => (t.frequency?.top10 ?? 0) >= 3,
    three: (t) => !!t.now?.position && t.now.position <= 3,
    ten: (t) => !!t.now?.position && t.now.position <= 10,
    near: (t) => !!t.now?.position && t.now.position > 10 && t.now.position <= 20,
    up: (t) => (t.delta ?? 0) > 0,
    down: (t) => (t.delta ?? 0) < 0,
    first: (t) => !!t.now && !t.prev,
    lost: (t) => !!t.prev && !t.now,
    noClick: (t) => !!t.now && t.now.impressions > 0 && t.now.clicks === 0,
    independent: (t) => !!t.rank,
  };
  const label: Record<string, string> = {
    observed: "Google’da görünen",
    all: "Tüm sorgular ve hedefler",
    tracked: "Takip listesi",
    unseen: "Google kaydı olmayan hedef",
    stable: "En az 3 gün ilk 10",
    three: "İlk 3",
    ten: "İlk 10",
    near: "İlk 10 adayı (10–20]",
    up: "Yükselen",
    down: "Gerileyen",
    first: "Yalnız bu dönem",
    lost: "Yalnız önceki dönem",
    noClick: "Tıklama yok",
    independent: "Bağımsız ölçüm",
  };

  const rows = m.keywords
    .filter(
      (t) =>
        tests[filter](t) &&
        lower(t.name + " " + t.path + " " + t.target).includes(lower(query.trim()))
    )
    .sort((a, b) =>
      sort === "position"
        ? (a.now?.position ?? Infinity) - (b.now?.position ?? Infinity)
        : sort === "clicks"
          ? (b.now?.clicks ?? -1) - (a.now?.clicks ?? -1)
          : sort === "delta"
            ? (b.delta ?? -Infinity) - (a.delta ?? -Infinity)
            : (b.now?.impressions ?? -1) - (a.now?.impressions ?? -1)
    );
  const peak = Math.max(1, ...m.daily.map((d) => d.impressions));

  return (
    <div className="space-y-7 text-xs leading-relaxed">
      {m.daily.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-base font-bold">Günlük görünürlük</h2>
          <div className="flex h-24 items-end gap-px" aria-label="Günlük gösterim sayısı">
            {m.daily.map((d) => (
              <div
                key={d.day}
                title={date(d.day) + " • " + d.impressions + " gösterim • " + d.clicks + " tık"}
                style={{ height: Math.max(1, (100 * d.impressions) / peak) + "%" }}
                className={
                  "flex-1 rounded-t " +
                  (m.summary.partial && d.day >= m.summary.partial ? "bg-amber-500" : "bg-blue-600")
                }
              />
            ))}
          </div>
          <div className="max-h-80 overflow-auto print:max-h-none print:overflow-visible">
            <Table titles={["Tarih", ...headings]} rows={m.daily.map((d) => [date(d.day), ...cells(d)])} />
          </div>
        </section>
      )}

      {m.devices.length > 0 && (
        <section>
          <h2 className="mb-2 text-base font-bold">Cihaza göre sonuçlar</h2>
          <Table
            titles={["Cihaz", ...headings, "Önceki tık", "Önceki gösterim"]}
            rows={m.devices.map((r) => [
              ({ MOBILE: "Mobil", DESKTOP: "Bilgisayar", TABLET: "Tablet" } as Record<string, string>)[
                r.name
              ] || r.name,
              ...cells(r.now),
              num(r.prev?.clicks),
              num(r.prev?.impressions),
            ])}
          />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Sorgular ve B2B hedef kelimeler</h2>
        <div className="flex flex-wrap gap-2 print:hidden [&>*]:rounded-lg [&>*]:border [&>*]:border-slate-200 [&>*]:p-2">
          <input
            type="search"
            placeholder="Kelime veya adres ara"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            {Object.entries(label).map(([k, v]) => (
              <option key={k} value={k}>
                {v} ({m.keywords.filter((t) => tests[k](t)).length})
              </option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="impressions">Gösterim</option>
            <option value="clicks">Tıklama</option>
            <option value="position">En iyi sıra</option>
            <option value="delta">Sıra artışı</option>
          </select>
          <button type="button" onClick={() => download(rows, m.range.start, m.range.end)}>
            CSV indir ({rows.length})
          </button>
        </div>

        <div className="max-h-[38rem] overflow-auto print:max-h-none print:overflow-visible">
          <table className={tableClass}>
            <thead className="sticky top-0 print:static">
              <tr>
                {["Sorgu ve sayfa", ...headings, "Fark", "Hacim", "Bağımsız"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td className="min-w-44 max-w-64 [overflow-wrap:anywhere] print:min-w-0">
                    <b>{r.name}</b>
                    <div className="text-[10px] text-slate-500">
                      {signal(r)} {r.tracked ? "• Hedef" : ""}
                    </div>
                    {r.path && <div>{r.path}</div>}
                    {r.target && r.target !== r.path && (
                      <div className="text-slate-500">Hedef • {r.target}</div>
                    )}
                  </td>
                  {cells(r.now).map((v, i) => (
                    <td key={i}>
                      {v}
                      <div className="text-slate-500">{cells(r.prev)[i]}</div>
                    </td>
                  ))}
                  <td>{change(r.delta)}</td>
                  <td>{num(r.volume)}</td>
                  <td>
                    {r.rank ? (
                      <>
                        {r.rank.position ?? "Bulunamadı"}
                        <div className="text-[10px]">
                          {date(r.rank.day)}
                          <br />
                          {r.rank.source}
                        </div>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <p className="py-3">
              Bu filtrede kayıt yok. Tüm B2B hedefleri görmek için &ldquo;Tüm sorgular ve hedefler&rdquo; seçin.
            </p>
          )}
        </div>
      </section>

      {m.pages.length > 0 && (
        <section>
          <h2 className="mb-2 text-base font-bold">Google’da görünen sayfalar</h2>
          <div className="max-h-96 overflow-auto print:max-h-none print:overflow-visible">
            <Table
              titles={["Adres", ...headings, "Önceki tık", "Önceki sıra"]}
              rows={m.pages.map((r) => [
                r.name,
                ...cells(r.now),
                num(r.prev?.clicks),
                num(r.prev?.position),
              ])}
            />
          </div>
        </section>
      )}

      {Object.keys(m.actions).length > 0 && (
        <section>
          <h2 className="text-base font-bold">Otonom işlem dökümü</h2>
          <Table
            titles={["İşlem", "Adet"]}
            rows={Object.entries(m.actions).map(([k, v]) => [k, String(v)])}
          />
        </section>
      )}
    </div>
  );
}
