-- Up Migration
CREATE TABLE settlement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES business(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  amount_toman bigint NOT NULL CHECK (amount_toman BETWEEN 1 AND 9007199254740991),
  destination text NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'success', 'failure')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  finished_at timestamptz,
  UNIQUE (business_id, request_id),
  CHECK ((state = 'pending') = (finished_at IS NULL))
);

CREATE UNIQUE INDEX payment_link_business_identity ON payment_link(business_id, id);

CREATE TABLE invoice (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES business(id) ON DELETE CASCADE,
  link_id uuid NOT NULL UNIQUE,
  request_id uuid NOT NULL,
  issuer_name text NOT NULL,
  customer_name text,
  items jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array'),
  note text,
  due_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  cancelled_at timestamptz,
  UNIQUE (business_id, request_id),
  FOREIGN KEY (business_id, link_id) REFERENCES payment_link(business_id, id) ON DELETE CASCADE
);
CREATE INDEX invoice_business_idx ON invoice(business_id);

-- Down Migration
DROP TABLE invoice;
DROP INDEX payment_link_business_identity;
DROP TABLE settlement;
