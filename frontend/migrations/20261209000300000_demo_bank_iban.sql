-- Up Migration
ALTER TABLE business_bank_account
  ADD COLUMN demo_iban text CHECK (demo_iban IS NULL OR (
    is_simulated AND demo_iban ~ '^IR[0-9]{24}$' AND right(demo_iban, 4) = iban_tail
  ));

-- Down Migration
ALTER TABLE business_bank_account DROP COLUMN demo_iban;
