-- News written or corrected on the site. Additive: two new tables, nothing existing is touched.
CREATE TABLE "NewsDeskStory" (
  "id" VARCHAR(8) NOT NULL,
  "origin" VARCHAR(8) NOT NULL,
  "status" VARCHAR(10),
  "publishAt" TIMESTAMP(3),
  "indexable" BOOLEAN,
  "telegram" BOOLEAN,
  "document" JSONB,
  "base" JSONB,
  "address" JSONB,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "creatorId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "NewsDeskStory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "NewsDeskStory_creatorId_createdAt_idx" ON "NewsDeskStory"("creatorId", "createdAt");

CREATE TABLE "NewsDeskVersion" (
  "id" TEXT NOT NULL,
  "storyId" VARCHAR(8) NOT NULL,
  "revision" INTEGER NOT NULL,
  "action" VARCHAR(20) NOT NULL,
  "actorId" TEXT NOT NULL,
  "snapshot" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NewsDeskVersion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "NewsDeskVersion_storyId_revision_key" ON "NewsDeskVersion"("storyId", "revision");
ALTER TABLE "NewsDeskVersion" ADD CONSTRAINT "NewsDeskVersion_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "NewsDeskStory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
