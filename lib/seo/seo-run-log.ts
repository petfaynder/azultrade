import { prisma, isDatabaseConfigured } from "@/lib/db";
import {
  beginStepAiTrace,
  endStepAiTrace,
  type StepAiModelStat,
} from "@/lib/ai/litellm-client";

export interface SeoRunStepRecord {
  name: string;
  label: string;
  status: "OK" | "WARN" | "FAILED";
  durationMs: number;
  detail?: string;
  error?: string;
  aiModels?: StepAiModelStat[];
}

export interface SeoRunRecord {
  id: string;
  task: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  status: "OK" | "WARN" | "FAILED";
  steps: SeoRunStepRecord[];
}

export interface SeoRunHandle {
  id: string;
  task: string;
  startedMs: number;
  startedAt: string;
  steps: SeoRunStepRecord[];
}

const LOG_KEY = "seo.run_logs.v2";
const SENTINEL_LOG_KEY = "seo.sentinel_logs.v2";

let activeShift: { task: string; startedMs: number } | null = null;

export function tryAcquireShift(task: string):
  | { ok: true }
  | { ok: false; runningTask: string; sinceMinutes: number } {
  if (activeShift && Date.now() - activeShift.startedMs < 45 * 60_000) {
    return {
      ok: false,
      runningTask: activeShift.task,
      sinceMinutes: Math.max(1, Math.round((Date.now() - activeShift.startedMs) / 60_000)),
    };
  }
  activeShift = { task, startedMs: Date.now() };
  return { ok: true };
}

export function releaseShift(task: string): void {
  if (activeShift?.task === task) activeShift = null;
}

export function beginRun(task: string): SeoRunHandle {
  const now = Date.now();
  return {
    id: `run-${task}-${now}`,
    task,
    startedMs: now,
    startedAt: new Date(now).toISOString(),
    steps: [],
  };
}

export async function runLoggedStep<T>(
  run: SeoRunHandle,
  name: string,
  label: string,
  fn: () => Promise<T>,
  fallback: T,
  summarize?: (result: T) => string
): Promise<T> {
  const t0 = Date.now();
  beginStepAiTrace();
  try {
    const res = await fn();
    const aiModels = endStepAiTrace();
    const maybeErr =
      res && typeof res === "object" && "error" in res && typeof (res as { error?: unknown }).error === "string"
        ? ((res as { error?: string }).error || "").trim()
        : "";
    const hadAiFailures = aiModels.some((m) => m.fail > 0);
    run.steps.push({
      name,
      label,
      status: maybeErr || hadAiFailures ? "WARN" : "OK",
      durationMs: Date.now() - t0,
      detail: summarize ? summarize(res) : undefined,
      ...(maybeErr ? { error: maybeErr.slice(0, 320) } : {}),
      ...(aiModels.length ? { aiModels } : {}),
    });
    return res;
  } catch (err) {
    const aiModels = endStepAiTrace();
    const msg = err instanceof Error ? err.message : String(err);
    run.steps.push({
      name,
      label,
      status: "FAILED",
      durationMs: Date.now() - t0,
      error: msg.slice(0, 360),
      ...(aiModels.length ? { aiModels } : {}),
    });
    return fallback;
  }
}

export async function finishRun(run: SeoRunHandle): Promise<SeoRunRecord> {
  const finishedMs = Date.now();
  const hasFail = run.steps.some((s) => s.status === "FAILED");
  const hasWarn = run.steps.some((s) => s.status === "WARN");
  const record: SeoRunRecord = {
    id: run.id,
    task: run.task,
    startedAt: run.startedAt,
    finishedAt: new Date(finishedMs).toISOString(),
    durationMs: finishedMs - run.startedMs,
    status: hasFail ? "FAILED" : hasWarn ? "WARN" : "OK",
    steps: run.steps,
  };

  if (isDatabaseConfigured()) {
    const settingKey = run.task === "seo_sentinel" ? SENTINEL_LOG_KEY : LOG_KEY;
    const maxKeep = run.task === "seo_sentinel" ? 24 : 30;
    try {
      const existing = await prisma.siteSetting.findUnique({ where: { key: settingKey } });
      const prev = Array.isArray(existing?.valueJson)
        ? (existing!.valueJson as unknown as SeoRunRecord[])
        : [];
      const next = [record, ...prev.filter((r) => r.id !== record.id)].slice(0, maxKeep);
      await prisma.siteSetting.upsert({
        where: { key: settingKey },
        create: { key: settingKey, group: "SEO", valueJson: next as unknown as object },
        update: { valueJson: next as unknown as object },
      });

      await prisma.seoRunLog
        .create({
          data: {
            shiftType: run.task.toUpperCase(),
            status: record.status === "FAILED" ? "FAILED" : "COMPLETED",
            startedAt: new Date(run.startedAt),
            finishedAt: new Date(record.finishedAt),
            durationMs: record.durationMs,
            stepsJson: record.steps as unknown as object,
            summaryText: record.steps
              .map((s) => `${s.label}: ${s.status}${s.detail ? ` (${s.detail})` : ""}`)
              .join(" | ")
              .slice(0, 2000),
            errorMessage:
              record.steps
                .filter((s) => s.error)
                .map((s) => `${s.name}: ${s.error}`)
                .join(" | ")
                .slice(0, 1000) || null,
          },
        })
        .catch(() => {});
    } catch {
      // ignore log persistence failure
    }
  }

  return record;
}

export async function readRunLogs(): Promise<{
  runs: SeoRunRecord[];
  sentinelRuns: SeoRunRecord[];
}> {
  if (!isDatabaseConfigured()) return { runs: [], sentinelRuns: [] };
  try {
    const [rRow, sRow] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: LOG_KEY } }),
      prisma.siteSetting.findUnique({ where: { key: SENTINEL_LOG_KEY } }),
    ]);
    return {
      runs: Array.isArray(rRow?.valueJson) ? (rRow!.valueJson as unknown as SeoRunRecord[]) : [],
      sentinelRuns: Array.isArray(sRow?.valueJson)
        ? (sRow!.valueJson as unknown as SeoRunRecord[])
        : [],
    };
  } catch {
    return { runs: [], sentinelRuns: [] };
  }
}
