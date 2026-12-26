-- Up Migration
CREATE FUNCTION support_ticket_number_is_valid(value bigint) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT value BETWEEN 2123 AND 9999
    AND value::text !~ '([0-9]).*\1'
    AND value::text !~ '(01|10|12|21|23|32|34|43|45|54|56|65|67|76|78|87|89|98)'
$$;

ALTER TABLE support_ticket ALTER COLUMN number DROP IDENTITY;
ALTER TABLE support_ticket DROP CONSTRAINT support_ticket_business_id_number_key;

WITH valid_numbers AS MATERIALIZED (
  SELECT number FROM generate_series(2123, 9999) AS number
  WHERE support_ticket_number_is_valid(number)
), numbered_tickets AS (
  SELECT id, business_id, row_number() OVER (PARTITION BY business_id ORDER BY id) AS position
  FROM support_ticket
), shuffled_numbers AS (
  SELECT business_id, number, row_number() OVER (PARTITION BY business_id ORDER BY random()) AS position
  FROM (SELECT DISTINCT business_id FROM support_ticket) AS owners CROSS JOIN valid_numbers
)
UPDATE support_ticket AS ticket SET number = shuffled_numbers.number
FROM numbered_tickets JOIN shuffled_numbers USING (business_id, position)
WHERE ticket.id = numbered_tickets.id;

ALTER TABLE support_ticket
  ADD UNIQUE (business_id, number),
  ADD CONSTRAINT support_ticket_number_check CHECK (support_ticket_number_is_valid(number));

CREATE FUNCTION assign_support_ticket_number() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM business WHERE id = NEW.business_id FOR NO KEY UPDATE;
  SELECT candidate.number INTO NEW.number
  FROM generate_series(2123, 9999) AS candidate(number)
  WHERE support_ticket_number_is_valid(candidate.number)
    AND NOT EXISTS (
      SELECT 1 FROM support_ticket WHERE business_id = NEW.business_id AND number = candidate.number
    )
  ORDER BY random() LIMIT 1;
  RETURN NEW;
END
$$;

CREATE TRIGGER support_ticket_assign_number BEFORE INSERT ON support_ticket
FOR EACH ROW WHEN (NEW.number IS NULL) EXECUTE FUNCTION assign_support_ticket_number();

-- Down Migration
DROP TRIGGER support_ticket_assign_number ON support_ticket;
DROP FUNCTION assign_support_ticket_number();
ALTER TABLE support_ticket
  DROP CONSTRAINT support_ticket_number_check,
  ALTER COLUMN number ADD GENERATED ALWAYS AS IDENTITY;
SELECT setval(pg_get_serial_sequence('support_ticket', 'number'), COALESCE(max(number), 1), max(number) IS NOT NULL)
FROM support_ticket;
DROP FUNCTION support_ticket_number_is_valid(bigint);
