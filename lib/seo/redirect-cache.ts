import { prisma, isDatabaseConfigured } from "@/lib/db";

export type RedirectMap = Record<string, { id: string; toPath: string; statusCode: number }>;

let memCache: RedirectMap | null = null;
let memCacheExpiresAt = 0;

export function invalidateRedirectMapCache() {
  memCache = null;
  memCacheExpiresAt = 0;
}

export async function readActiveRedirectsMap(): Promise<RedirectMap> {
  if (!isDatabaseConfigured()) return {};
  const now = Date.now();
  if (memCache && now < memCacheExpiresAt) return memCache;

  const rows = await prisma.urlRedirect.findMany({
    where: { isActive: true },
    select: { id: true, fromPath: true, toPath: true, statusCode: true },
    take: 2000,
  });

  const nextMap: RedirectMap = {};
  for (const row of rows) {
    const key =
      row.fromPath.length > 1 && row.fromPath.endsWith("/")
        ? row.fromPath.slice(0, -1)
        : row.fromPath;
    nextMap[key] = {
      id: row.id,
      toPath: row.toPath,
      statusCode: row.statusCode === 302 ? 302 : 301,
    };
  }

  memCache = nextMap;
  memCacheExpiresAt = now + 180_000;
  return nextMap;
}
