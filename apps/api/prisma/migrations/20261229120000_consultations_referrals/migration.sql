-- Additive only: consultations and the referral programme.
-- CreateEnum
CREATE TYPE "ConsultationStatus" AS ENUM ('REQUESTED', 'PAID', 'ACCEPTED', 'DELIVERED', 'PROBLEM', 'COMPLETED', 'CANCELLED', 'REFUND_DUE', 'REFUNDED');

-- AlterTable
ALTER TABLE "BillingPartner" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "channel" TEXT,
ADD COLUMN     "userId" TEXT;

-- AlterTable
ALTER TABLE "BillingOrder" ADD COLUMN     "consultationId" TEXT;

-- CreateTable
CREATE TABLE "Consultation" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "customerId" TEXT NOT NULL,
    "expertProfileId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" "ConsultationStatus" NOT NULL DEFAULT 'REQUESTED',
    "locale" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "priceMinor" INTEGER NOT NULL,
    "expertShareMinor" INTEGER NOT NULL,
    "free" BOOLEAN NOT NULL DEFAULT false,
    "days" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "birth" JSONB NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "billingOrderId" TEXT,
    "startedAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "dueAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "answerText" TEXT,
    "answerUrl" TEXT,
    "problemNote" TEXT,
    "expertPaidAt" TIMESTAMP(3),

    CONSTRAINT "Consultation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferralBinding" (
    "userId" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferralBinding_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "ReferralVisit" (
    "partnerId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ReferralVisit_pkey" PRIMARY KEY ("partnerId","day")
);

-- CreateTable
CREATE TABLE "PartnerPayout" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "partnerId" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,

    CONSTRAINT "PartnerPayout_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Consultation_customerId_createdAt_idx" ON "Consultation"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "Consultation_expertProfileId_status_idx" ON "Consultation"("expertProfileId", "status");

-- CreateIndex
CREATE INDEX "Consultation_status_createdAt_idx" ON "Consultation"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ReferralBinding_partnerId_idx" ON "ReferralBinding"("partnerId");

-- CreateIndex
CREATE INDEX "PartnerPayout_partnerId_idx" ON "PartnerPayout"("partnerId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingPartner_userId_key" ON "BillingPartner"("userId");

-- CreateIndex
CREATE INDEX "BillingOrder_consultationId_idx" ON "BillingOrder"("consultationId");

-- AddForeignKey
ALTER TABLE "BillingPartner" ADD CONSTRAINT "BillingPartner_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingOrder" ADD CONSTRAINT "BillingOrder_consultationId_fkey" FOREIGN KEY ("consultationId") REFERENCES "Consultation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_expertProfileId_fkey" FOREIGN KEY ("expertProfileId") REFERENCES "ExpertProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralBinding" ADD CONSTRAINT "ReferralBinding_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralBinding" ADD CONSTRAINT "ReferralBinding_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "BillingPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralVisit" ADD CONSTRAINT "ReferralVisit_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "BillingPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerPayout" ADD CONSTRAINT "PartnerPayout_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "BillingPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
