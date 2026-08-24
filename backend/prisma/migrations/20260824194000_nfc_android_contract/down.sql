DROP SEQUENCE IF EXISTS "nfc_card_code_seq";

DROP TABLE IF EXISTS "nfc_reconfiguration_requests";

ALTER TABLE "nfc_configuration_logs" DROP CONSTRAINT IF EXISTS "nfc_configuration_logs_previous_user_id_fkey";
ALTER TABLE "nfc_configuration_logs" DROP CONSTRAINT IF EXISTS "nfc_configuration_logs_new_user_id_fkey";
ALTER TABLE "nfc_configuration_logs" DROP CONSTRAINT IF EXISTS "nfc_configuration_logs_tag_id_fkey";
ALTER TABLE "nfc_configuration_logs"
  ADD CONSTRAINT "nfc_configuration_logs_tag_id_fkey"
  FOREIGN KEY ("tag_id") REFERENCES "nfc_cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
DROP INDEX IF EXISTS "nfc_configuration_logs_tag_id_created_at_idx";
DROP INDEX IF EXISTS "nfc_configuration_logs_operator_id_created_at_idx";
ALTER TABLE "nfc_configuration_logs"
  DROP COLUMN IF EXISTS "previous_user_id",
  DROP COLUMN IF EXISTS "new_user_id",
  DROP COLUMN IF EXISTS "reason",
  DROP COLUMN IF EXISTS "request_id",
  DROP COLUMN IF EXISTS "metadata";

ALTER TABLE "nfc_cards" DROP CONSTRAINT IF EXISTS "nfc_cards_configured_by_id_fkey";
DROP INDEX IF EXISTS "nfc_cards_public_token_key";
DROP INDEX IF EXISTS "nfc_cards_status_idx";
ALTER TABLE "nfc_cards"
  DROP COLUMN IF EXISTS "public_token",
  DROP COLUMN IF EXISTS "legacy_public_id_enabled",
  DROP COLUMN IF EXISTS "configured_by_id",
  DROP COLUMN IF EXISTS "version",
  DROP COLUMN IF EXISTS "written_at",
  DROP COLUMN IF EXISTS "unlinked_at";

UPDATE "nfc_cards" SET "status" = 'UNREGISTERED'
WHERE "status" IN ('PENDING_WRITE', 'PENDING_RECONFIGURATION', 'WRITE_FAILED');
ALTER TYPE "CardStatus" RENAME TO "CardStatus_expanded";
CREATE TYPE "CardStatus" AS ENUM ('UNREGISTERED', 'ACTIVE', 'BLOCKED', 'UNLINKED');
ALTER TABLE "nfc_cards" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "nfc_cards" ALTER COLUMN "status" TYPE "CardStatus" USING "status"::text::"CardStatus";
ALTER TABLE "nfc_cards" ALTER COLUMN "status" SET DEFAULT 'UNREGISTERED';
DROP TYPE "CardStatus_expanded";

UPDATE "nfc_configuration_logs" SET "action" = CASE
  WHEN "action" = 'LINK' THEN 'REGISTERED'::"NfcLogAction"
  WHEN "action" = 'WRITE_CONFIRMED' THEN 'ACTIVATED'::"NfcLogAction"
  WHEN "action" = 'WRITE_FAILED' THEN 'REGISTERED'::"NfcLogAction"
  WHEN "action" = 'RECONFIGURE_REQUESTED' THEN 'RECONFIGURED'::"NfcLogAction"
  ELSE "action"
END;
ALTER TYPE "NfcLogAction" RENAME TO "NfcLogAction_expanded";
CREATE TYPE "NfcLogAction" AS ENUM ('REGISTERED', 'RECONFIGURED', 'UNLINKED', 'BLOCKED', 'ACTIVATED');
ALTER TABLE "nfc_configuration_logs" ALTER COLUMN "action" TYPE "NfcLogAction" USING "action"::text::"NfcLogAction";
DROP TYPE "NfcLogAction_expanded";
DROP TYPE IF EXISTS "ReconfigurationStatus";
