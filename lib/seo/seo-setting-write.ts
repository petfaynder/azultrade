import type { Prisma } from "@prisma/client";

/**
 * Atomic PostgreSQL upsert for SiteSetting JSON keys.
 * Used inside Prisma transactions to acquire row-level locks on budget & review records.
 */
export function writeSeoSetting(
  db: Pick<Prisma.TransactionClient, "$executeRaw">,
  key: string,
  value: object
) {
  const json = JSON.stringify(value);
  return db.$executeRaw`
    INSERT INTO "SiteSetting" ("key", "group", "valueJson", "createdAt", "updatedAt")
    VALUES (${key}, 'SEO', ${json}::jsonb, NOW(), NOW())
    ON CONFLICT ("key") DO UPDATE
      SET "valueJson" = EXCLUDED."valueJson",
          "updatedAt" = NOW()
  `;
}
