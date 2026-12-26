-- Up Migration
ALTER TABLE payment_attempt ADD COLUMN business_id uuid, ADD COLUMN display_id integer;

WITH numbered AS (
  SELECT a.id, l.business_id,
    99999 + row_number() OVER (PARTITION BY l.business_id ORDER BY a.created_at, a.id) AS display_id
  FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
)
UPDATE payment_attempt AS attempt SET business_id = numbered.business_id, display_id = numbered.display_id
FROM numbered WHERE attempt.id = numbered.id;

ALTER TABLE payment_attempt
  ALTER COLUMN business_id SET NOT NULL,
  ALTER COLUMN display_id SET NOT NULL,
  ADD CONSTRAINT payment_attempt_business_link FOREIGN KEY (business_id, link_id) REFERENCES payment_link(business_id, id) ON DELETE CASCADE,
  ADD CONSTRAINT payment_attempt_display_id_range CHECK (display_id BETWEEN 100000 AND 999999),
  ADD CONSTRAINT payment_attempt_display_id_unique UNIQUE (business_id, display_id) DEFERRABLE;

CREATE FUNCTION assign_payment_attempt_display_id() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  SELECT business_id INTO NEW.business_id FROM payment_link WHERE id = NEW.link_id;
  PERFORM pg_advisory_xact_lock(hashtextextended('payment-attempt-display-id:' || NEW.business_id, 0));
  SELECT COALESCE(max(display_id), 99999) + 1 INTO NEW.display_id
  FROM payment_attempt WHERE business_id = NEW.business_id;
  RETURN NEW;
END
$$;

CREATE TRIGGER payment_attempt_assign_display_id BEFORE INSERT ON payment_attempt
FOR EACH ROW EXECUTE FUNCTION assign_payment_attempt_display_id();

CREATE FUNCTION order_payment_attempt_display_ids() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Historical demo attempts may predate attempts that already have a number.
  WITH affected AS (
    SELECT DISTINCT added.business_id FROM inserted_attempts added
    WHERE EXISTS (
      SELECT 1 FROM payment_attempt previous
      WHERE previous.business_id = added.business_id AND previous.created_at > added.created_at
        AND previous.display_id < added.display_id
    )
  ), numbered AS (
    SELECT id, 99999 + row_number() OVER (PARTITION BY business_id ORDER BY created_at, display_id) AS display_id
    FROM payment_attempt JOIN affected USING (business_id)
  )
  UPDATE payment_attempt AS attempt SET display_id = numbered.display_id
  FROM numbered WHERE attempt.id = numbered.id AND attempt.display_id <> numbered.display_id;
  RETURN NULL;
END
$$;

CREATE TRIGGER payment_attempt_order_display_ids AFTER INSERT ON payment_attempt
REFERENCING NEW TABLE AS inserted_attempts
FOR EACH STATEMENT EXECUTE FUNCTION order_payment_attempt_display_ids();

-- Down Migration
DROP TRIGGER payment_attempt_order_display_ids ON payment_attempt;
DROP TRIGGER payment_attempt_assign_display_id ON payment_attempt;
DROP FUNCTION order_payment_attempt_display_ids();
DROP FUNCTION assign_payment_attempt_display_id();
ALTER TABLE payment_attempt DROP COLUMN display_id, DROP COLUMN business_id;
