-- Up Migration
ALTER TABLE two_factor_email_enrollment ADD COLUMN disabling boolean NOT NULL DEFAULT false;

-- Down Migration
ALTER TABLE two_factor_email_enrollment DROP COLUMN disabling;
