-- Up Migration
ALTER TABLE payment_attempt ADD COLUMN notification_read_at timestamptz;

-- Down Migration
ALTER TABLE payment_attempt DROP COLUMN notification_read_at;
