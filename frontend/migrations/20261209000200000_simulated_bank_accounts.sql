-- Up Migration
ALTER TABLE business_bank_account ADD COLUMN is_simulated boolean NOT NULL DEFAULT false;

-- Down Migration
ALTER TABLE business_bank_account DROP COLUMN is_simulated;
