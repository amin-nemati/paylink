-- Up Migration
ALTER TABLE settlement ADD COLUMN display_id integer;

WITH numbered AS (
  SELECT id, 999 + row_number() OVER (PARTITION BY business_id ORDER BY created_at, id) AS display_id
  FROM settlement
)
UPDATE settlement AS settlement_row SET display_id = numbered.display_id
FROM numbered WHERE settlement_row.id = numbered.id;

ALTER TABLE settlement
  ALTER COLUMN display_id SET NOT NULL,
  ADD CONSTRAINT settlement_display_id_range CHECK (display_id BETWEEN 1000 AND 999999),
  ADD CONSTRAINT settlement_display_id_unique UNIQUE (business_id, display_id) DEFERRABLE;

CREATE FUNCTION assign_settlement_display_id() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('settlement-display-id:' || NEW.business_id, 0));
  SELECT COALESCE(max(display_id), 999) + 1 INTO NEW.display_id
  FROM settlement WHERE business_id = NEW.business_id;
  RETURN NEW;
END
$$;

CREATE TRIGGER settlement_assign_display_id BEFORE INSERT ON settlement
FOR EACH ROW EXECUTE FUNCTION assign_settlement_display_id();

CREATE FUNCTION order_settlement_display_ids() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Historical demo inserts can precede settlements already assigned a number.
  WITH affected AS (
    SELECT DISTINCT added.business_id FROM inserted_settlements added
    WHERE EXISTS (
      SELECT 1 FROM settlement previous
      WHERE previous.business_id = added.business_id AND previous.created_at > added.created_at
        AND previous.display_id < added.display_id
    )
  ), numbered AS (
    SELECT id, 999 + row_number() OVER (PARTITION BY business_id ORDER BY created_at, display_id) AS display_id
    FROM settlement JOIN affected USING (business_id)
  )
  UPDATE settlement AS settlement_row SET display_id = numbered.display_id
  FROM numbered WHERE settlement_row.id = numbered.id AND settlement_row.display_id <> numbered.display_id;
  RETURN NULL;
END
$$;

CREATE TRIGGER settlement_order_display_ids AFTER INSERT ON settlement
REFERENCING NEW TABLE AS inserted_settlements
FOR EACH STATEMENT EXECUTE FUNCTION order_settlement_display_ids();

-- Down Migration
DROP TRIGGER settlement_order_display_ids ON settlement;
DROP TRIGGER settlement_assign_display_id ON settlement;
DROP FUNCTION order_settlement_display_ids();
DROP FUNCTION assign_settlement_display_id();
ALTER TABLE settlement DROP COLUMN display_id;

