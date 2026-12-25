// Reporting uses Istanbul civil days. Google daily dimensions keep Google's own date labels.
const DAY = 86400000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
const tr = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const turkeyDay = (date: Date) => tr.format(date);

const istanbulClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Istanbul",
  hour: "2-digit",
  hourCycle: "h23",
});
export const dayStart = (day: string) => {
  const utc = Date.parse(day);
  return new Date(utc - Number(istanbulClock.format(utc)) * 3600000);
};
export const shiftDay = (day: string, n: number) => iso(Date.parse(day) + n * DAY);
const valid = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && iso(Date.parse(s)) === s;
const count = (a: string, b: string) => 1 + (Date.parse(b) - Date.parse(a)) / DAY;

export type PeriodInput = { period?: string; start?: string; end?: string; days?: number };

export function reportPeriod(input: PeriodInput, now = new Date()) {
  const today = turkeyDay(now);
  const period = input.period ?? (input.days === undefined ? "lastMonth" : "rolling");
  const month = today.slice(0, 7) + "-01";
  const monday = shiftDay(today, -((new Date(today).getUTCDay() + 6) % 7));
  let start: string;
  let end: string;
  let previousStart: string | undefined;
  let previousEnd: string | undefined;

  switch (period) {
    case "thisWeek":
      start = monday;
      end = today;
      previousStart = shiftDay(monday, -7);
      previousEnd = shiftDay(today, -7);
      break;
    case "lastWeek":
      start = shiftDay(monday, -7);
      end = shiftDay(monday, -1);
      break;
    case "thisMonth":
    case "month":
    case "lastMonth": {
      end = period === "thisMonth" ? today : shiftDay(month, -1);
      if (period === "month") {
        const first = (input.start || "") + "-01";
        if (!valid(first) || first >= month) throw Error("Tamamlanmış bir ay seçin.");
        end = shiftDay(shiftDay(first, 32).slice(0, 7) + "-01", -1);
      }
      start = end.slice(0, 7) + "-01";
      previousEnd = shiftDay(start, -1);
      previousStart = previousEnd.slice(0, 7) + "-01";
      if (period === "thisMonth") {
        previousEnd = [previousEnd, shiftDay(previousStart, count(start, end) - 1)].sort()[0];
      }
      break;
    }
    case "rolling": {
      if (!Number.isInteger(input.days) || !input.days || input.days < 1 || input.days > 366) {
        throw Error("Gün sayısı 1–366 olmalı.");
      }
      start = shiftDay(today, 1 - input.days);
      end = today;
      break;
    }
    case "custom":
      start = input.start || "";
      end = input.end || "";
      if (!valid(start) || !valid(end) || end > today || start > end) {
        throw Error("Geçerli bir tarih aralığı seçin. Bitiş bugünden sonra olamaz.");
      }
      break;
    default:
      throw Error("Rapor dönemi geçersiz.");
  }

  const days = count(start, end);
  previousStart ??= shiftDay(start, -days);
  previousEnd ??= shiftDay(start, -1);
  const print = (s: string) => s.split("-").reverse().join(".");
  const title =
    period === "thisMonth" || period === "lastMonth" || period === "month"
      ? "Aylık"
      : period === "thisWeek" || period === "lastWeek"
        ? "Haftalık"
        : period === "custom"
          ? "Özel"
          : "Son " + days + " gün";

  return {
    period,
    start,
    end,
    days,
    previousStart,
    previousEnd,
    open: end === today,
    label: title + " · " + print(start) + " – " + print(end) + (end === today ? " (devam ediyor)" : ""),
  };
}

export type ReportPeriod = ReturnType<typeof reportPeriod>;
