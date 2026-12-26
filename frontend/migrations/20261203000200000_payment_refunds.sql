-- Up Migration
CREATE TABLE payment_refund (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES payment_attempt(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  amount_toman bigint NOT NULL CHECK (amount_toman BETWEEN 1 AND 9007199254740991),
  state text NOT NULL CHECK (state IN ('success', 'failure')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (attempt_id, request_id)
);

-- Down Migration
DROP TABLE payment_refund;
