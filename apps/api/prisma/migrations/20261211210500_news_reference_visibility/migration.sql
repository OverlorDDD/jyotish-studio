-- Additive SCD30 reference formats are never counted as external text articles.
CREATE TABLE "NewsReference" (
 "id" VARCHAR(160) NOT NULL PRIMARY KEY,
 "sourceKey" VARCHAR(128) NOT NULL,
 "format" VARCHAR(16) NOT NULL,
 "url" VARCHAR(2048) NOT NULL,
 "title" VARCHAR(300) NOT NULL,
 "publisher" VARCHAR(200) NOT NULL,
 "topic" VARCHAR(32) NOT NULL,
 "dateLabel" VARCHAR(32) NOT NULL,
 "datePrecision" VARCHAR(16) NOT NULL,
 "publishedAt" TIMESTAMP(3),
 "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "checkedAt" TIMESTAMP(3) NOT NULL,
 "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "NewsReference_format_topic_expiresAt_idx" ON "NewsReference"("format","topic","expiresAt");
CREATE INDEX "NewsReference_sourceKey_idx" ON "NewsReference"("sourceKey");
CREATE TABLE "NewsVisibilityObservation" (
 "articleId" TEXT NOT NULL,
 "locale" VARCHAR(2) NOT NULL,
 "topic" VARCHAR(32) NOT NULL,
 "publisherDate" TIMESTAMP(3) NOT NULL,
 "firstObservedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "NewsVisibilityObservation_pkey" PRIMARY KEY ("articleId","locale")
);
CREATE INDEX "NewsVisibilityObservation_publisherDate_topic_idx" ON "NewsVisibilityObservation"("publisherDate","topic");
CREATE INDEX "NewsVisibilityObservation_firstObservedAt_idx" ON "NewsVisibilityObservation"("firstObservedAt");

CREATE TABLE "NewsDailyMetric" (
 "day" VARCHAR(10) NOT NULL,
 "topic" VARCHAR(32) NOT NULL,
 "firstRunAt" TIMESTAMP(3) NOT NULL,
 "lastRunAt" TIMESTAMP(3) NOT NULL,
 "runs" INTEGER NOT NULL DEFAULT 1,
 "candidateCount" INTEGER NOT NULL,
 "visibleBoth" INTEGER NOT NULL,
 "videoCurrent" INTEGER NOT NULL,
 "researchCurrent" INTEGER NOT NULL,
 "socialCurrent" INTEGER NOT NULL,
 "status" VARCHAR(40) NOT NULL,
 CONSTRAINT "NewsDailyMetric_pkey" PRIMARY KEY ("day","topic")
);
