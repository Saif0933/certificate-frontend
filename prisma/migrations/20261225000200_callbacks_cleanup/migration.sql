ALTER TABLE "CertificateApplication" ADD COLUMN "nextCallback" TIMESTAMP(3);
UPDATE "CertificateApplication" a SET "nextCallback"=f."next"
FROM (SELECT DISTINCT ON ("applicationId") "applicationId","next" FROM "ApplicationFollowUp"
ORDER BY "applicationId", "createdAt" DESC, id DESC) f WHERE f."applicationId"=a.id AND a.status='FOLLOW_UP_PENDING';
CREATE INDEX "CertificateApplication_status_nextCallback_idx" ON "CertificateApplication"("status","nextCallback");
CREATE TABLE "StorageCleanup" ("path" TEXT PRIMARY KEY,"dueAt" TIMESTAMP(3) NOT NULL);
CREATE INDEX "StorageCleanup_dueAt_idx" ON "StorageCleanup"("dueAt");
