-- Up Migration
ALTER TABLE support_message DROP CONSTRAINT support_message_body_check;
ALTER TABLE support_message ADD CONSTRAINT support_message_body_check
  CHECK (length(body) <= 2000 AND (sender = 'owner' OR length(body) > 0));

CREATE TABLE support_message_attachment (
  message_id uuid PRIMARY KEY REFERENCES support_message(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 180),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 768000)
);

-- Down Migration
UPDATE support_message SET body = 'پیوست پیام' WHERE body = '';
DROP TABLE support_message_attachment;
ALTER TABLE support_message DROP CONSTRAINT support_message_body_check;
ALTER TABLE support_message ADD CONSTRAINT support_message_body_check CHECK (length(body) BETWEEN 1 AND 2000);
