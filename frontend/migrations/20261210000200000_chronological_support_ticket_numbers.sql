-- Up Migration
ALTER TABLE support_ticket DROP CONSTRAINT support_ticket_business_id_number_key;

WITH valid_numbers AS (
  SELECT number, row_number() OVER (ORDER BY number) AS position
  FROM generate_series(2123, 9999) AS number
  WHERE support_ticket_number_is_valid(number)
), numbered_tickets AS (
  SELECT id, 17 + sum((1 + floor(random() * 3))::int) OVER (
    PARTITION BY business_id ORDER BY created_at, id
  ) AS position
  FROM support_ticket
)
UPDATE support_ticket AS ticket SET number = valid_numbers.number
FROM numbered_tickets JOIN valid_numbers USING (position)
WHERE ticket.id = numbered_tickets.id;

ALTER TABLE support_ticket ADD UNIQUE (business_id, number);

CREATE OR REPLACE FUNCTION assign_support_ticket_number() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  lower_number bigint;
  upper_number bigint;
BEGIN
  PERFORM 1 FROM business WHERE id = NEW.business_id FOR NO KEY UPDATE;
  SELECT max(number) FILTER (WHERE created_at <= NEW.created_at),
         min(number) FILTER (WHERE created_at > NEW.created_at)
    INTO lower_number, upper_number
    FROM support_ticket WHERE business_id = NEW.business_id;

  SELECT candidate.number INTO NEW.number
  FROM (
    SELECT number FROM generate_series(2123, 9999) AS number
    WHERE number > COALESCE(lower_number, 2122) AND number < COALESCE(upper_number, 10000)
      AND support_ticket_number_is_valid(number)
    ORDER BY CASE WHEN upper_number IS NULL THEN number ELSE -number END
    -- Reserve the first 17 valid numbers for backdated demo tickets.
    OFFSET CASE WHEN lower_number IS NULL AND upper_number IS NULL THEN 17 ELSE 0 END
    LIMIT CASE WHEN upper_number IS NULL THEN 3 ELSE 1 END
  ) AS candidate
  ORDER BY random() LIMIT 1;
  RETURN NEW;
END
$$;

-- Down Migration
CREATE OR REPLACE FUNCTION assign_support_ticket_number() RETURNS trigger LANGUAGE plpgsql AS $$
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
