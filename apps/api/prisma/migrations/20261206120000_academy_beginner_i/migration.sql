-- Additive Academy data only. No changes to existing user records.
CREATE TABLE "AcademyEnrollment" (
 "id" TEXT NOT NULL PRIMARY KEY, "userId" TEXT NOT NULL, "revision" TEXT NOT NULL,
 "completed" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "lastLesson" TEXT, "passedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AcademyEnrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AcademyEnrollment_userId_revision_key" ON "AcademyEnrollment"("userId","revision");
CREATE TABLE "AcademyExamAttempt" (
 "id" TEXT NOT NULL PRIMARY KEY, "enrollmentId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "submittedAt" TIMESTAMP(3), "correct" INTEGER,
 CONSTRAINT "AcademyExamAttempt_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "AcademyEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "AcademyExamAttempt_correct_check" CHECK ("correct" IS NULL OR ("correct" >= 0 AND "correct" <= 25))
);
CREATE INDEX "AcademyExamAttempt_enrollmentId_createdAt_idx" ON "AcademyExamAttempt"("enrollmentId","createdAt");
CREATE TABLE "AcademyEmailChallenge" (
 "id" TEXT NOT NULL PRIMARY KEY, "enrollmentId" TEXT NOT NULL, "email" VARCHAR(150) NOT NULL, "digest" VARCHAR(64) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expiresAt" TIMESTAMP(3) NOT NULL, "verifiedAt" TIMESTAMP(3), "attempts" INTEGER NOT NULL DEFAULT 0,
 CONSTRAINT "AcademyEmailChallenge_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "AcademyEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "AcademyEmailChallenge_enrollmentId_createdAt_idx" ON "AcademyEmailChallenge"("enrollmentId","createdAt");
CREATE INDEX "AcademyEmailChallenge_email_createdAt_idx" ON "AcademyEmailChallenge"("email","createdAt");
CREATE TABLE "AcademyCertificate" (
 "id" TEXT NOT NULL PRIMARY KEY, "enrollmentId" TEXT NOT NULL, "displayName" TEXT NOT NULL, "deliveryEmail" VARCHAR(150) NOT NULL, "publicName" BOOLEAN NOT NULL DEFAULT FALSE,
 "issuedAt" TIMESTAMP(3) NOT NULL, "revokedAt" TIMESTAMP(3), "pdf" BYTEA NOT NULL, "deliveryState" TEXT NOT NULL DEFAULT 'pending',
 "deliveryAttempts" INTEGER NOT NULL DEFAULT 0, "firstSendAt" TIMESTAMP(3), "lastSendAt" TIMESTAMP(3), "providerId" TEXT,
 CONSTRAINT "AcademyCertificate_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "AcademyEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AcademyCertificate_enrollmentId_key" ON "AcademyCertificate"("enrollmentId");
