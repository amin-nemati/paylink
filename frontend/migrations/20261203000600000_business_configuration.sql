-- Up Migration
ALTER TABLE business
  ADD COLUMN checkout_message text NOT NULL DEFAULT '' CHECK (length(checkout_message) <= 180),
  ADD COLUMN notify_success boolean NOT NULL DEFAULT true,
  ADD COLUMN notify_failure boolean NOT NULL DEFAULT false;

ALTER TABLE payment_attempt ADD COLUMN notify_in_panel boolean NOT NULL DEFAULT false;
UPDATE payment_attempt SET notify_in_panel = true WHERE state = 'success';
CREATE INDEX payment_attempt_panel_notification_idx ON payment_attempt(link_id, finished_at DESC) WHERE notify_in_panel;

CREATE TABLE business_bank_account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES business(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  iban_hash text NOT NULL,
  iban_tail text NOT NULL CHECK (iban_tail ~ '^[0-9]{4}$'),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'verified', 'rejected')),
  is_default boolean NOT NULL DEFAULT false CHECK (NOT is_default OR state = 'verified'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (business_id, iban_hash)
);
CREATE UNIQUE INDEX business_bank_account_default_idx ON business_bank_account(business_id) WHERE is_default;

ALTER TABLE settlement ADD COLUMN destination_name text;

-- Down Migration
ALTER TABLE settlement DROP COLUMN destination_name;
DROP TABLE business_bank_account;
ALTER TABLE payment_attempt DROP COLUMN notify_in_panel;
ALTER TABLE business DROP COLUMN checkout_message, DROP COLUMN notify_success, DROP COLUMN notify_failure;
