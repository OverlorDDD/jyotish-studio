-- Additive; preserve existing completion, attempts and certificates.
ALTER TABLE "AcademyEnrollment" ADD COLUMN "learningState" JSONB NOT NULL DEFAULT '{}';
