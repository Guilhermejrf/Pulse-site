-- Evolui o backend web para o contrato administrativo usado pelo PULSE NFC.

ALTER TYPE "CardStatus" ADD VALUE IF NOT EXISTS 'PENDING_WRITE';
ALTER TYPE "CardStatus" ADD VALUE IF NOT EXISTS 'PENDING_RECONFIGURATION';
ALTER TYPE "CardStatus" ADD VALUE IF NOT EXISTS 'WRITE_FAILED';

ALTER TYPE "NfcLogAction" ADD VALUE IF NOT EXISTS 'LINK';
ALTER TYPE "NfcLogAction" ADD VALUE IF NOT EXISTS 'WRITE_CONFIRMED';
ALTER TYPE "NfcLogAction" ADD VALUE IF NOT EXISTS 'WRITE_FAILED';
ALTER TYPE "NfcLogAction" ADD VALUE IF NOT EXISTS 'RECONFIGURE_REQUESTED';

CREATE TYPE "ReconfigurationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED');

ALTER TABLE "nfc_cards"
  ADD COLUMN "public_token" TEXT,
  ADD COLUMN "legacy_public_id_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "configured_by_id" TEXT,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "written_at" TIMESTAMP(3),
  ADD COLUMN "unlinked_at" TIMESTAMP(3);

UPDATE "nfc_cards" SET "uid" = UPPER(REGEXP_REPLACE("uid", '[[:space:]:-]', '', 'g'));

UPDATE "nfc_cards"
SET "public_token" = REPLACE(gen_random_uuid()::text, '-', ''),
    "legacy_public_id_enabled" = true,
    "written_at" = CASE WHEN "status" = 'ACTIVE' THEN "updated_at" ELSE NULL END;

UPDATE "nfc_cards"
SET "public_url" = REGEXP_REPLACE("public_url", '/p/[^/?#]+$', '/p/' || "public_token")
WHERE "public_url" ~ '/p/[^/?#]+$';

UPDATE "nfc_cards" AS card
SET "configured_by_id" = (
  SELECT log."operator_id"
  FROM "nfc_configuration_logs" AS log
  WHERE log."tag_id" = card."id"
  ORDER BY log."created_at" DESC
  LIMIT 1
)
WHERE EXISTS (
  SELECT 1 FROM "nfc_configuration_logs" AS log WHERE log."tag_id" = card."id"
);

ALTER TABLE "nfc_cards" ALTER COLUMN "public_token" SET NOT NULL;
CREATE UNIQUE INDEX "nfc_cards_public_token_key" ON "nfc_cards"("public_token");
CREATE INDEX "nfc_cards_status_idx" ON "nfc_cards"("status");
ALTER TABLE "nfc_cards"
  ADD CONSTRAINT "nfc_cards_configured_by_id_fkey"
  FOREIGN KEY ("configured_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "nfc_configuration_logs"
  ADD COLUMN "previous_user_id" TEXT,
  ADD COLUMN "new_user_id" TEXT,
  ADD COLUMN "reason" TEXT,
  ADD COLUMN "request_id" TEXT,
  ADD COLUMN "metadata" JSONB;

UPDATE "nfc_configuration_logs" SET "new_user_id" = "user_id" WHERE "user_id" IS NOT NULL;

ALTER TABLE "nfc_configuration_logs" DROP CONSTRAINT "nfc_configuration_logs_tag_id_fkey";
ALTER TABLE "nfc_configuration_logs"
  ADD CONSTRAINT "nfc_configuration_logs_tag_id_fkey"
  FOREIGN KEY ("tag_id") REFERENCES "nfc_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "nfc_configuration_logs_previous_user_id_fkey"
  FOREIGN KEY ("previous_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "nfc_configuration_logs_new_user_id_fkey"
  FOREIGN KEY ("new_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "nfc_configuration_logs_tag_id_created_at_idx"
  ON "nfc_configuration_logs"("tag_id", "created_at");
CREATE INDEX "nfc_configuration_logs_operator_id_created_at_idx"
  ON "nfc_configuration_logs"("operator_id", "created_at");

CREATE TABLE "nfc_reconfiguration_requests" (
  "id" TEXT NOT NULL,
  "tag_id" TEXT NOT NULL,
  "requested_by_id" TEXT NOT NULL,
  "approved_by_id" TEXT,
  "status" "ReconfigurationStatus" NOT NULL DEFAULT 'PENDING',
  "reason" TEXT,
  "approved_at" TIMESTAMP(3),
  "expires_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "nfc_reconfiguration_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "nfc_reconfiguration_requests_tag_id_status_idx"
  ON "nfc_reconfiguration_requests"("tag_id", "status");
ALTER TABLE "nfc_reconfiguration_requests"
  ADD CONSTRAINT "nfc_reconfiguration_requests_tag_id_fkey"
  FOREIGN KEY ("tag_id") REFERENCES "nfc_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "nfc_reconfiguration_requests_requested_by_id_fkey"
  FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "nfc_reconfiguration_requests_approved_by_id_fkey"
  FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE SEQUENCE "nfc_card_code_seq" START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
SELECT setval(
  'nfc_card_code_seq',
  COALESCE((
    SELECT MAX(CAST(SUBSTRING("public_identifier" FROM '^PULSE-([0-9]+)$') AS INTEGER))
    FROM "nfc_cards"
    WHERE "public_identifier" ~ '^PULSE-[0-9]+$'
  ), 0) + 1,
  false
);
