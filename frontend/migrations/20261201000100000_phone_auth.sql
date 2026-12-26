-- Up Migration
ALTER TABLE "user"
  ADD COLUMN "phoneNumber" text UNIQUE CHECK ("phoneNumber" ~ '^\+989[0-9]{9}$'),
  ADD COLUMN "phoneNumberVerified" boolean NOT NULL DEFAULT false,
  ADD CHECK (NOT "phoneNumberVerified" OR "phoneNumber" IS NOT NULL);

-- Down Migration
ALTER TABLE "user" DROP COLUMN "phoneNumberVerified", DROP COLUMN "phoneNumber";
