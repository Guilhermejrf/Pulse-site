-- Separada da adição dos valores enum porque o PostgreSQL só permite usá-los após commit.
CREATE UNIQUE INDEX "nfc_cards_one_current_per_user"
  ON "nfc_cards"("user_id")
  WHERE "user_id" IS NOT NULL
    AND "status" IN ('PENDING_WRITE', 'ACTIVE', 'PENDING_RECONFIGURATION');
