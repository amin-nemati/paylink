-- Up Migration
ALTER TABLE payment_attempt ADD COLUMN customer_name_snapshot text;

UPDATE payment_attempt a SET customer_name_snapshot = c.name
FROM payment_link l JOIN customer c ON c.business_id = l.business_id AND c.id = l.customer_id
WHERE a.link_id = l.id;

CREATE OR REPLACE VIEW payment_attempt_status AS
  SELECT id, link_id, token, scenario, state, created_at, expires_at, finished_at, receipt_token, tracking_code,
    CASE WHEN state = 'processing' AND expires_at <= statement_timestamp()
      THEN 'abandoned' ELSE state END AS status,
    customer_name_snapshot
  FROM payment_attempt;

-- Down Migration
DROP VIEW payment_attempt_status;
ALTER TABLE payment_attempt DROP COLUMN customer_name_snapshot;
CREATE VIEW payment_attempt_status AS
  SELECT id, link_id, token, scenario, state, created_at, expires_at, finished_at, receipt_token, tracking_code,
    CASE WHEN state = 'processing' AND expires_at <= statement_timestamp()
      THEN 'abandoned' ELSE state END AS status
  FROM payment_attempt;
