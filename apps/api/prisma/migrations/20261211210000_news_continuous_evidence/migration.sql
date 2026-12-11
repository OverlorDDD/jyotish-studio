-- Additive SCD30 source telemetry; existing articles, identities and certificates untouched.
CREATE TABLE "NewsSourceState" (
 "key" VARCHAR(128) NOT NULL PRIMARY KEY,
 "lastAttemptAt" TIMESTAMP(3) NOT NULL,
 "lastSuccessAt" TIMESTAMP(3),
 "lastPublisherDate" TIMESTAMP(3),
 "retryUntil" TIMESTAMP(3),
 "lastStatus" VARCHAR(24) NOT NULL,
 "lastError" VARCHAR(300),
 "rawCount" INTEGER NOT NULL DEFAULT 0,
 "freshCount" INTEGER NOT NULL DEFAULT 0,
 "acceptedCount" INTEGER NOT NULL DEFAULT 0,
 "failureStreak" INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX "NewsSourceState_lastAttemptAt_idx" ON "NewsSourceState"("lastAttemptAt");
CREATE TABLE "NewsCandidateEvidence" (
 "sourceKey" VARCHAR(128) NOT NULL,
 "urlHash" VARCHAR(64) NOT NULL,
 "url" VARCHAR(2048) NOT NULL,
 "title" VARCHAR(300) NOT NULL,
 "topicHint" VARCHAR(32) NOT NULL,
 "publishedAt" TIMESTAMP(3) NOT NULL,
 "publishedAccuracy" VARCHAR(16) NOT NULL,
 "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "lastSeenAt" TIMESTAMP(3) NOT NULL,
 "decision" VARCHAR(80) NOT NULL DEFAULT 'pending',
 "actualTopic" VARCHAR(32),
 CONSTRAINT "NewsCandidateEvidence_pkey" PRIMARY KEY ("sourceKey","urlHash")
);
CREATE INDEX "NewsCandidateEvidence_publishedAt_sourceKey_idx" ON "NewsCandidateEvidence"("publishedAt","sourceKey");
CREATE INDEX "NewsCandidateEvidence_lastSeenAt_idx" ON "NewsCandidateEvidence"("lastSeenAt");
CREATE INDEX "NewsCandidateEvidence_urlHash_idx" ON "NewsCandidateEvidence"("urlHash");
