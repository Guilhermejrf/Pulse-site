-- PULSE NFC initial schema. Generated from prisma/schema.prisma.
CREATE TYPE "Role" AS ENUM ('DONOR', 'HEMOPE_OPERATOR', 'ADMIN');
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "CardStatus" AS ENUM ('UNREGISTERED', 'ACTIVE', 'BLOCKED', 'UNLINKED');
CREATE TYPE "DonationType" AS ENUM ('WHOLE_BLOOD', 'PLATELETS', 'PLASMA');
CREATE TYPE "NfcLogAction" AS ENUM ('REGISTERED', 'RECONFIGURED', 'UNLINKED', 'BLOCKED', 'ACTIVATED');
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');

CREATE TABLE "users" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL, "password_hash" TEXT NOT NULL, "role" "Role" NOT NULL DEFAULT 'DONOR', "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE', "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "users_pkey" PRIMARY KEY ("id"));
CREATE TABLE "donor_profiles" ("id" TEXT NOT NULL, "user_id" TEXT NOT NULL, "blood_type" TEXT, "blood_type_public" BOOLEAN NOT NULL DEFAULT false, "donor_code" TEXT, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "donor_profiles_pkey" PRIMARY KEY ("id"));
CREATE TABLE "nfc_cards" ("id" TEXT NOT NULL, "uid" TEXT NOT NULL, "public_identifier" TEXT NOT NULL, "user_id" TEXT, "status" "CardStatus" NOT NULL DEFAULT 'UNREGISTERED', "public_url" TEXT NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "nfc_cards_pkey" PRIMARY KEY ("id"));
CREATE TABLE "nfc_configuration_logs" ("id" TEXT NOT NULL, "tag_id" TEXT NOT NULL, "user_id" TEXT, "operator_id" TEXT NOT NULL, "action" "NfcLogAction" NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "nfc_configuration_logs_pkey" PRIMARY KEY ("id"));
CREATE TABLE "donations" ("id" TEXT NOT NULL, "user_id" TEXT NOT NULL, "nfc_card_id" TEXT NOT NULL, "operator_id" TEXT NOT NULL, "hemocenter_name" TEXT NOT NULL DEFAULT 'HEMOPE', "donation_type" "DonationType" NOT NULL, "donation_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "idempotency_key" TEXT NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "donations_pkey" PRIMARY KEY ("id"));
CREATE TABLE "achievements" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT NOT NULL, "required_donations" INTEGER NOT NULL, "icon" TEXT, CONSTRAINT "achievements_pkey" PRIMARY KEY ("id"));
CREATE TABLE "user_achievements" ("id" TEXT NOT NULL, "user_id" TEXT NOT NULL, "achievement_id" TEXT NOT NULL, "unlocked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "user_achievements_pkey" PRIMARY KEY ("id"));
CREATE TABLE "campaigns" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT, "goal" INTEGER NOT NULL, "start_date" TIMESTAMP(3) NOT NULL, "end_date" TIMESTAMP(3) NOT NULL, "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT', CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id"));
CREATE TABLE "campaign_participants" ("id" TEXT NOT NULL, "campaign_id" TEXT NOT NULL, "user_id" TEXT NOT NULL, "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "campaign_participants_pkey" PRIMARY KEY ("id"));

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "donor_profiles_user_id_key" ON "donor_profiles"("user_id");
CREATE UNIQUE INDEX "donor_profiles_donor_code_key" ON "donor_profiles"("donor_code");
CREATE UNIQUE INDEX "nfc_cards_uid_key" ON "nfc_cards"("uid");
CREATE UNIQUE INDEX "nfc_cards_public_identifier_key" ON "nfc_cards"("public_identifier");
CREATE UNIQUE INDEX "donations_idempotency_key_key" ON "donations"("idempotency_key");
CREATE UNIQUE INDEX "achievements_name_key" ON "achievements"("name");
CREATE UNIQUE INDEX "user_achievements_user_id_achievement_id_key" ON "user_achievements"("user_id", "achievement_id");
CREATE UNIQUE INDEX "campaign_participants_campaign_id_user_id_key" ON "campaign_participants"("campaign_id", "user_id");

ALTER TABLE "donor_profiles" ADD CONSTRAINT "donor_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "nfc_cards" ADD CONSTRAINT "nfc_cards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "nfc_configuration_logs" ADD CONSTRAINT "nfc_configuration_logs_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "nfc_cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "nfc_configuration_logs" ADD CONSTRAINT "nfc_configuration_logs_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "donations" ADD CONSTRAINT "donations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "donations" ADD CONSTRAINT "donations_nfc_card_id_fkey" FOREIGN KEY ("nfc_card_id") REFERENCES "nfc_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "donations" ADD CONSTRAINT "donations_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_achievement_id_fkey" FOREIGN KEY ("achievement_id") REFERENCES "achievements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_participants" ADD CONSTRAINT "campaign_participants_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_participants" ADD CONSTRAINT "campaign_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
