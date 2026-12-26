-- Up Migration
ALTER TABLE "user" ADD COLUMN "twoFactorEmail" text;

CREATE TABLE two_factor_email_enrollment (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  session_id text NOT NULL REFERENCES session(id) ON DELETE CASCADE,
  email text NOT NULL,
  code_digest text NOT NULL,
  sent_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0
);

-- Down Migration
DROP TABLE two_factor_email_enrollment;
ALTER TABLE "user" DROP COLUMN "twoFactorEmail";
