-- Up Migration
ALTER TABLE payment_link
  ADD COLUMN reference text,
  ADD COLUMN creation_request_id uuid,
  ADD COLUMN cancelled_at timestamptz;

CREATE UNIQUE INDEX payment_link_creation_request_idx
  ON payment_link(business_id, creation_request_id);

CREATE OR REPLACE VIEW payment_link_status AS
  SELECT id, business_id, customer_id, token, title, description, amount_toman,
    created_at, expires_at, state, archived_at,
    CASE WHEN state = 'pending' AND expires_at <= statement_timestamp()
      THEN 'expired' ELSE state END AS status,
    reference, cancelled_at
  FROM payment_link;

-- Down Migration
DROP VIEW payment_link_status;
DROP INDEX payment_link_creation_request_idx;
ALTER TABLE payment_link DROP COLUMN reference, DROP COLUMN creation_request_id, DROP COLUMN cancelled_at;
CREATE VIEW payment_link_status AS
  SELECT payment_link.*,
    CASE WHEN state = 'pending' AND expires_at <= statement_timestamp()
      THEN 'expired' ELSE state END AS status
  FROM payment_link;
