CREATE TABLE IF NOT EXISTS "PortalRequestWindow" (
  "id" TEXT PRIMARY KEY,
  "hits" INTEGER NOT NULL,
  "expires" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "PortalRequestWindow_expires_idx"
  ON "PortalRequestWindow" ("expires");
