-- Up Migration
CREATE TABLE support_ticket_attachment (
  ticket_id uuid PRIMARY KEY REFERENCES support_ticket(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 180),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 768000)
);

-- Down Migration
DROP TABLE support_ticket_attachment;
