-- Up Migration
ALTER TABLE customer
  ADD COLUMN email text,
  ADD COLUMN reference text,
  ADD COLUMN note text,
  ADD COLUMN created_at timestamptz,
  ADD COLUMN archived_at timestamptz;

ALTER TABLE customer ALTER COLUMN created_at SET DEFAULT clock_timestamp();
CREATE UNIQUE INDEX customer_business_reference_idx ON customer(business_id, lower(reference)) WHERE reference IS NOT NULL;
CREATE INDEX payment_link_customer_idx ON payment_link(business_id, customer_id) WHERE customer_id IS NOT NULL;

-- Down Migration
DROP INDEX payment_link_customer_idx;
DROP INDEX customer_business_reference_idx;
ALTER TABLE customer DROP COLUMN email, DROP COLUMN reference, DROP COLUMN note, DROP COLUMN created_at, DROP COLUMN archived_at;
