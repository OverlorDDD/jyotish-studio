-- Additive only: public expert profiles and their diplomas.
-- CreateEnum
CREATE TYPE "ExpertProfileStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'PUBLISHED', 'PAUSED');

-- CreateEnum
CREATE TYPE "ExpertDiplomaStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateTable
CREATE TABLE "ExpertProfile" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "ExpertProfileStatus" NOT NULL DEFAULT 'DRAFT',
    "nameUk" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "bioUk" TEXT NOT NULL,
    "bioEn" TEXT NOT NULL,
    "practiceSince" INTEGER,
    "specialties" TEXT[],
    "languages" TEXT[],
    "offers" JSONB NOT NULL DEFAULT '[]',
    "photo" BYTEA,
    "commissionPercent" INTEGER NOT NULL DEFAULT 30,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "editedAt" TIMESTAMP(3),
    "reviewNote" TEXT,

    CONSTRAINT "ExpertProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpertDiploma" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "profileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "school" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "file" BYTEA NOT NULL,
    "mime" TEXT NOT NULL,
    "status" "ExpertDiplomaStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "ExpertDiploma_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExpertProfile_userId_key" ON "ExpertProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ExpertProfile_slug_key" ON "ExpertProfile"("slug");

-- CreateIndex
CREATE INDEX "ExpertProfile_status_publishedAt_idx" ON "ExpertProfile"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "ExpertDiploma_profileId_idx" ON "ExpertDiploma"("profileId");

-- AddForeignKey
ALTER TABLE "ExpertProfile" ADD CONSTRAINT "ExpertProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpertDiploma" ADD CONSTRAINT "ExpertDiploma_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ExpertProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
