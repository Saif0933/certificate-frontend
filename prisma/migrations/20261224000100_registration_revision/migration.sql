BEGIN;
ALTER TABLE "CertificateApplication"
  ADD COLUMN "registrationRevision" INTEGER NOT NULL DEFAULT 0
  CHECK ("registrationRevision" >= 0);
CREATE INDEX "CertificateApplication_userId_updatedAt_idx"
  ON "CertificateApplication" ("userId", "updatedAt");
CREATE INDEX "CertificateApplication_assigneeId_updatedAt_idx"
  ON "CertificateApplication" ("assigneeId", "updatedAt");
COMMIT;
