-- Up Migration
CREATE TABLE sandbox_key (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES business(id) ON DELETE CASCADE,
  name text NOT NULL,
  prefix text NOT NULL,
  secret_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX sandbox_key_business_idx ON sandbox_key(business_id);

CREATE TABLE sandbox_link (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES business(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  amount_toman bigint NOT NULL CHECK (amount_toman BETWEEN 1 AND 9007199254740991),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  paid_at timestamptz,
  UNIQUE (business_id, id)
);

CREATE TABLE sandbox_request (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES business(id) ON DELETE CASCADE,
  method text NOT NULL,
  status integer NOT NULL,
  duration_ms integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX sandbox_request_scope_idx ON sandbox_request(business_id, created_at DESC);

CREATE TABLE sandbox_webhook (
  business_id uuid PRIMARY KEY REFERENCES business(id) ON DELETE CASCADE,
  name text NOT NULL,
  enabled boolean NOT NULL,
  events text[] NOT NULL CHECK (events <@ ARRAY['link.created', 'link.paid']),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE sandbox_delivery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  link_id uuid NOT NULL,
  event text NOT NULL CHECK (event IN ('link.created', 'link.paid')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 2),
  status integer,
  sent_at timestamptz,
  received_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (business_id, link_id) REFERENCES sandbox_link(business_id, id) ON DELETE CASCADE,
  UNIQUE (business_id, link_id, event)
);

CREATE TABLE support_ticket (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES business(id) ON DELETE CASCADE,
  number bigint GENERATED ALWAYS AS IDENTITY,
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 120),
  category text NOT NULL CHECK (category IN ('links', 'transactions', 'settlements', 'invoices', 'account', 'developers')),
  reference_id uuid,
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'answered', 'closed')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (business_id, number)
);
CREATE INDEX support_ticket_scope_idx ON support_ticket(business_id, created_at DESC);
CREATE TABLE support_message (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_ticket(id) ON DELETE CASCADE,
  sender text NOT NULL CHECK (sender IN ('owner', 'demo')),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX support_message_ticket_idx ON support_message(ticket_id, created_at);

-- Down Migration
DROP TABLE support_message, support_ticket, sandbox_delivery, sandbox_webhook, sandbox_request, sandbox_link, sandbox_key;
