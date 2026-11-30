-- Up Migration
CREATE TABLE business (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL UNIQUE REFERENCES "user"(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (btrim(display_name) <> ''),
  default_expiry_hours integer NOT NULL DEFAULT 72 CHECK (default_expiry_hours > 0)
);

-- Signup creates the business in the same database operation as the owner.
CREATE FUNCTION create_owner_business() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO business (owner_id, display_name) VALUES (NEW.id, NEW."businessName");
  RETURN NEW;
END;
$$;
CREATE TRIGGER create_owner_business AFTER INSERT ON "user"
  FOR EACH ROW EXECUTE FUNCTION create_owner_business();

CREATE TABLE customer (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES business(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (btrim(name) <> ''),
  contact text,
  UNIQUE (business_id, id)
);

CREATE TABLE payment_link (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES business(id) ON DELETE CASCADE,
  customer_id uuid,
  token text NOT NULL UNIQUE,
  title text NOT NULL CHECK (btrim(title) <> ''),
  description text,
  amount_toman bigint NOT NULL CHECK (amount_toman BETWEEN 1 AND 9007199254740991),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'paid', 'cancelled')),
  archived_at timestamptz,
  FOREIGN KEY (business_id, customer_id) REFERENCES customer(business_id, id),
  CHECK (expires_at > created_at)
);
CREATE INDEX payment_link_business_created_idx ON payment_link(business_id, created_at DESC);

CREATE TABLE payment_attempt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL REFERENCES payment_link(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  scenario text NOT NULL CHECK (scenario IN ('success', 'failure', 'abandon')),
  state text NOT NULL DEFAULT 'processing'
    CHECK (state IN ('processing', 'success', 'failure', 'abandoned')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  finished_at timestamptz,
  receipt_token text UNIQUE,
  tracking_code text UNIQUE,
  CHECK (expires_at > created_at),
  CHECK ((state = 'processing' AND finished_at IS NULL) OR (state <> 'processing' AND finished_at IS NOT NULL)),
  CHECK (
    (state = 'success' AND receipt_token IS NOT NULL AND tracking_code IS NOT NULL)
    OR (state <> 'success' AND receipt_token IS NULL AND tracking_code IS NULL)
  )
);
CREATE UNIQUE INDEX payment_attempt_one_success ON payment_attempt(link_id) WHERE state = 'success';
CREATE INDEX payment_attempt_link_created_idx ON payment_attempt(link_id, created_at DESC);

-- Deadlines take effect on reads even when there is no request or worker at expiry.
CREATE VIEW payment_link_status AS
  SELECT payment_link.*,
    CASE WHEN state = 'pending' AND expires_at <= statement_timestamp()
      THEN 'expired' ELSE state END AS status
  FROM payment_link;

CREATE VIEW payment_attempt_status AS
  SELECT payment_attempt.*,
    CASE WHEN state = 'processing' AND expires_at <= statement_timestamp()
      THEN 'abandoned' ELSE state END AS status
  FROM payment_attempt;

-- Down Migration
DROP VIEW payment_attempt_status, payment_link_status;
DROP TABLE payment_attempt, payment_link, customer;
DROP TRIGGER create_owner_business ON "user";
DROP FUNCTION create_owner_business();
DROP TABLE business;
