-- Up Migration
ALTER TABLE payment_link ADD COLUMN display_id integer;

WITH numbered AS (
  SELECT id, 999 + row_number() OVER (PARTITION BY business_id ORDER BY created_at, id) AS display_id
  FROM payment_link
)
UPDATE payment_link AS link SET display_id = numbered.display_id
FROM numbered WHERE link.id = numbered.id;

ALTER TABLE payment_link
  ALTER COLUMN display_id SET NOT NULL,
  ADD CONSTRAINT payment_link_display_id_range CHECK (display_id BETWEEN 1000 AND 9999),
  ADD CONSTRAINT payment_link_display_id_unique UNIQUE (business_id, display_id) DEFERRABLE;

CREATE FUNCTION assign_payment_link_display_id() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('payment-link-display-id:' || NEW.business_id, 0));
  SELECT COALESCE(max(display_id), 999) + 1 INTO NEW.display_id
  FROM payment_link WHERE business_id = NEW.business_id;
  RETURN NEW;
END
$$;

CREATE TRIGGER payment_link_assign_display_id BEFORE INSERT ON payment_link
FOR EACH ROW EXECUTE FUNCTION assign_payment_link_display_id();

CREATE FUNCTION order_payment_link_display_ids() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Historical demo inserts can precede links already assigned a number.
  WITH affected AS (
    SELECT DISTINCT added.business_id FROM inserted_links added
    WHERE EXISTS (
      SELECT 1 FROM payment_link previous
      WHERE previous.business_id = added.business_id AND previous.created_at > added.created_at
        AND previous.display_id < added.display_id
    )
  ), numbered AS (
    SELECT id, 999 + row_number() OVER (PARTITION BY business_id ORDER BY created_at, display_id) AS display_id
    FROM payment_link JOIN affected USING (business_id)
  )
  UPDATE payment_link AS link SET display_id = numbered.display_id
  FROM numbered WHERE link.id = numbered.id AND link.display_id <> numbered.display_id;
  RETURN NULL;
END
$$;

CREATE TRIGGER payment_link_order_display_ids AFTER INSERT ON payment_link
REFERENCING NEW TABLE AS inserted_links
FOR EACH STATEMENT EXECUTE FUNCTION order_payment_link_display_ids();

-- Down Migration
DROP TRIGGER payment_link_order_display_ids ON payment_link;
DROP TRIGGER payment_link_assign_display_id ON payment_link;
DROP FUNCTION order_payment_link_display_ids();
DROP FUNCTION assign_payment_link_display_id();
ALTER TABLE payment_link DROP COLUMN display_id;
