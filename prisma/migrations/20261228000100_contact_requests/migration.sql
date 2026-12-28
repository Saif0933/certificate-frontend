CREATE TABLE "ContactRequest" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "emailedAt" TIMESTAMP(3),
    CONSTRAINT "ContactRequest_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ContactRequest_userId_fkey" FOREIGN KEY ("userId")
        REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "ContactRequest_userId_createdAt_idx" ON "ContactRequest"("userId", "createdAt");
