-- Expand-and-contract Phase 1 (Sprint 2): scrub response_claims.created_at to a constant epoch
-- so image/traffic-only rollback to main (48a38fd) stays compatible without recording timestamps.
-- Phase 2 (Sprint 3) drops the trigger, function, and column after Sprint 2 becomes the main baseline.
-- Set default and install trigger before backfilling so concurrent inserts during deploy cannot escape scrubbing.
ALTER TABLE "response_claims"
ALTER COLUMN "created_at" SET DEFAULT TIMESTAMP '1970-01-01 00:00:00';

CREATE OR REPLACE FUNCTION scrub_response_claim_created_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."created_at" := TIMESTAMP '1970-01-01 00:00:00';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS response_claims_scrub_created_at ON "response_claims";

CREATE TRIGGER response_claims_scrub_created_at
BEFORE INSERT OR UPDATE ON "response_claims"
FOR EACH ROW
EXECUTE FUNCTION scrub_response_claim_created_at();

UPDATE "response_claims"
SET "created_at" = TIMESTAMP '1970-01-01 00:00:00'
WHERE "created_at" <> TIMESTAMP '1970-01-01 00:00:00';
