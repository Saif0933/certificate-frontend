-- Also support local installations already synchronized with prisma db push.
BEGIN;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "RegistrationPath" AS ENUM ('/new-registration', '/uam-migration', '/assisted-uam');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "SocialCategory" AS ENUM ('General', 'OBC', 'SC', 'ST');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "OrganisationType" AS ENUM ('Proprietorship', 'Hindu Undivided Family', 'Partnership', 'Co-operative Society', 'Private Limited Company', 'Public Limited Company', 'Self Help Group', 'Limited Liability Partnership', 'Society', 'Trust', 'Others');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "BusinessActivity" AS ENUM ('Manufacturing', 'Services', 'Trading');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "PaymentGateway" AS ENUM ('RAZORPAY', 'DEMO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "PaymentMethod" AS ENUM ('UPI', 'Debit Card', 'Credit Card');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- DropIndex
DROP INDEX IF EXISTS "CertificateApplication_userId_idx";

-- DropIndex
DROP INDEX IF EXISTS "PaymentOrder_applicationId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Payment_orderId_idx";

-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastLoginAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "CertificateService" ADD COLUMN IF NOT EXISTS "registrationPath" "RegistrationPath";

-- AlterTable
ALTER TABLE "CertificateApplication" ADD COLUMN IF NOT EXISTS "requestId" TEXT,
ALTER COLUMN "status" SET DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE "PaymentOrder" ADD COLUMN IF NOT EXISTS "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
ADD COLUMN IF NOT EXISTS "gateway" "PaymentGateway" NOT NULL DEFAULT 'RAZORPAY',
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "bankReference" TEXT,
ADD COLUMN IF NOT EXISTS "cardLast4" VARCHAR(4),
ADD COLUMN IF NOT EXISTS "cardholderName" VARCHAR(60),
ADD COLUMN IF NOT EXISTS "failureCode" TEXT,
ADD COLUMN IF NOT EXISTS "method" "PaymentMethod",
ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3),
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewRegistration" (
    "applicationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "termsAcceptedAt" TIMESTAMP(3) NOT NULL,
    "applicantName" TEXT NOT NULL,
    "mobile" VARCHAR(10) NOT NULL,
    "email" TEXT NOT NULL,
    "officeAddress" TEXT NOT NULL,
    "pincode" VARCHAR(6) NOT NULL,
    "state" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "socialCategory" "SocialCategory" NOT NULL,
    "organisationType" "OrganisationType" NOT NULL,
    "businessName" TEXT,
    "commencementDate" DATE,
    "mainActivity" "BusinessActivity",
    "additionalDetails" TEXT,
    "maleEmployees" INTEGER NOT NULL DEFAULT 0,
    "femaleEmployees" INTEGER NOT NULL DEFAULT 0,
    "otherEmployees" INTEGER NOT NULL DEFAULT 0,
    "uploadName" TEXT NOT NULL,
    "uploadMimeType" TEXT NOT NULL,
    "uploadData" BYTEA NOT NULL,

    CONSTRAINT "NewRegistration_pkey" PRIMARY KEY ("applicationId")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "UamMigration" (
    "applicationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "termsAcceptedAt" TIMESTAMP(3) NOT NULL,
    "applicantName" TEXT NOT NULL,
    "mobile" VARCHAR(10) NOT NULL,
    "email" TEXT NOT NULL,
    "uamNumber" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "changesRequested" BOOLEAN NOT NULL,
    "requestedUpdates" TEXT,

    CONSTRAINT "UamMigration_pkey" PRIMARY KEY ("applicationId")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AssistedUam" (
    "applicationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "termsAcceptedAt" TIMESTAMP(3) NOT NULL,
    "udyamRegistrationNumber" VARCHAR(19) NOT NULL,
    "applicantName" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "mobile" VARCHAR(10),
    "email" TEXT,

    CONSTRAINT "AssistedUam_pkey" PRIMARY KEY ("applicationId")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "UamMigration_uamNumber_idx" ON "UamMigration"("uamNumber");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AssistedUam_udyamRegistrationNumber_idx" ON "AssistedUam"("udyamRegistrationNumber");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "CertificateService_registrationPath_key" ON "CertificateService"("registrationPath");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CertificateApplication_userId_serviceId_status_idx" ON "CertificateApplication"("userId", "serviceId", "status");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "CertificateApplication_userId_requestId_key" ON "CertificateApplication"("userId", "requestId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Payment_orderId_createdAt_idx" ON "Payment"("orderId", "createdAt");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "NewRegistration" ADD CONSTRAINT "NewRegistration_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "CertificateApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "UamMigration" ADD CONSTRAINT "UamMigration_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "CertificateApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "AssistedUam" ADD CONSTRAINT "AssistedUam_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "CertificateApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

COMMIT;
