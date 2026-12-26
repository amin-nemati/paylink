-- Up Migration
ALTER TABLE business
  ADD COLUMN national_id text CHECK (national_id ~ '^[0-9]{10}$'),
  ADD COLUMN profile_description text NOT NULL DEFAULT '' CHECK (length(profile_description) <= 1000);

-- Down Migration
ALTER TABLE business DROP COLUMN national_id, DROP COLUMN profile_description;
