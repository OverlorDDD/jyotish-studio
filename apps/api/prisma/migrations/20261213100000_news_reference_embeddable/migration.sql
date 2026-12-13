-- Additive and fail-closed for existing reference metadata.
ALTER TABLE "NewsReference" ADD COLUMN "embeddable" BOOLEAN NOT NULL DEFAULT false;
