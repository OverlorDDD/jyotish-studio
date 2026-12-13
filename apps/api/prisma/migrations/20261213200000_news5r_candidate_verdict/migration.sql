-- Additive only. Existing NewsArticle rows and publication policy are unchanged.
ALTER TABLE "NewsCandidateEvidence"
 ADD COLUMN "publisher" VARCHAR(200),
 ADD COLUMN "language" VARCHAR(16),
 ADD COLUMN "feedUrl" VARCHAR(2048),
 ADD COLUMN "categories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 ADD COLUMN "editorialDescription" VARCHAR(600),
 ADD COLUMN "metadataHash" VARCHAR(64),
 ADD COLUMN "archiveOnly" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "NewsCandidateVerdict" (
 "id" VARCHAR(64) NOT NULL,
 "sourceKey" VARCHAR(128) NOT NULL,
 "urlHash" VARCHAR(64) NOT NULL,
 "metadataHash" VARCHAR(64) NOT NULL,
 "rulesetVersion" VARCHAR(32) NOT NULL,
 "decision" VARCHAR(16) NOT NULL,
 "topic" VARCHAR(32),
 "contentKind" VARCHAR(24) NOT NULL,
 "validUntilDay" VARCHAR(10),
 "score" INTEGER NOT NULL,
 "evidence" JSONB NOT NULL,
 "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "NewsCandidateVerdict_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "NewsCandidateVerdict_sourceKey_urlHash_fkey" FOREIGN KEY ("sourceKey","urlHash") REFERENCES "NewsCandidateEvidence"("sourceKey","urlHash") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "NewsCandidateVerdict_sourceKey_urlHash_decidedAt_idx" ON "NewsCandidateVerdict"("sourceKey","urlHash","decidedAt");
CREATE INDEX "NewsCandidateVerdict_rulesetVersion_decision_decidedAt_idx" ON "NewsCandidateVerdict"("rulesetVersion","decision","decidedAt");

ALTER TABLE "NewsArticle"
 ADD COLUMN "editorialRuleset" VARCHAR(32),
 ADD COLUMN "editorialSourceKey" VARCHAR(128),
 ADD COLUMN "editorialKind" VARCHAR(24),
 ADD COLUMN "editorialValidUntilDay" VARCHAR(10);

ALTER TABLE "NewsReference"
 ADD COLUMN "editorialRuleset" VARCHAR(32),
 ADD COLUMN "editorialKind" VARCHAR(24),
 ADD COLUMN "editorialValidUntilDay" VARCHAR(10);
