import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { Store } from "express-rate-limit";

// Shared across serverless instances. Do not persist raw IPs or OTPs.
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export async function hit(db: PrismaClient, key: string, seconds: number) {
  const id = hash(key);
  const [row] = await db.$queryRaw<{ totalHits: number; resetTime: Date }[]>`
    INSERT INTO "PortalRequestWindow" ("id", "hits", "expires")
    VALUES (${id}, 1, NOW() + ${seconds} * INTERVAL '1 second')
    ON CONFLICT ("id") DO UPDATE SET
      "hits" = CASE WHEN "PortalRequestWindow"."expires" <= NOW()
        THEN 1 ELSE "PortalRequestWindow"."hits" + 1 END,
      "expires" = CASE WHEN "PortalRequestWindow"."expires" <= NOW()
        THEN EXCLUDED."expires" ELSE "PortalRequestWindow"."expires" END
    RETURNING "hits" AS "totalHits", "expires" AS "resetTime"
  `;
  if (Math.random() < 0.01)
    await db.$executeRaw`DELETE FROM "PortalRequestWindow" WHERE "expires" < NOW()`;
  return row;
}

export function databaseStore(db: PrismaClient, prefix: string): Store {
  return {
    prefix,
    increment: (key) => hit(db, prefix + key, 60),
    async decrement(key) {
      await db.$executeRaw`UPDATE "PortalRequestWindow" SET "hits" = GREATEST(0, "hits" - 1) WHERE "id" = ${hash(prefix + key)}`;
    },
    async resetKey(key) {
      await db.$executeRaw`DELETE FROM "PortalRequestWindow" WHERE "id" = ${hash(prefix + key)}`;
    },
  };
}
