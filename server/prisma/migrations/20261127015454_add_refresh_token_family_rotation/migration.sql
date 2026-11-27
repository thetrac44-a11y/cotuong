-- Safe non-destructive addition of refresh-token family rotation & reuse-detection columns (M3B.2)
ALTER TABLE "refresh_tokens"
ADD COLUMN "family_id" UUID,
ADD COLUMN "replaced_by_token_id" UUID,
ADD COLUMN "revoked_at" TIMESTAMPTZ(6);

-- Backfill any pre-existing refresh_tokens rows with their own id as family_id
UPDATE "refresh_tokens"
SET "family_id" = "id"
WHERE "family_id" IS NULL;

ALTER TABLE "refresh_tokens"
ALTER COLUMN "family_id" SET NOT NULL;

-- CreateIndex
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");
