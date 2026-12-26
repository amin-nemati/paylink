import { database } from "./db.ts";
import { isExpiryHours, normalizeDigits } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

export async function updateBusinessSettings(seller: Seller, displayName: string | null, expiryHours: number | null) {
  const name = displayName?.trim() ?? null;
  if ((name !== null && (!name || name.length > 100)) || (expiryHours !== null && !isExpiryHours(expiryHours))) {
    throw new Error("Invalid business settings");
  }

  const { rowCount } = await database().query(
    `UPDATE business SET display_name = coalesce($3, display_name), default_expiry_hours = coalesce($4, default_expiry_hours)
     WHERE id = $1 AND owner_id = $2`,
    [seller.businessId, seller.ownerId, name, expiryHours],
  );
  return rowCount === 1;
}

export async function getBusinessConfiguration(seller: Seller) {
  const { rows: [configuration] } = await database().query<{
    checkout_message: string; notify_success: boolean; notify_failure: boolean;
  }>(`SELECT checkout_message, notify_success, notify_failure FROM business WHERE id = $1 AND owner_id = $2`,
    [seller.businessId, seller.ownerId]);
  return configuration;
}

export async function getBusinessProfile(seller: Seller) {
  const { rows: [profile] } = await database().query<{
    national_id: string | null;
  }>(`SELECT national_id FROM business WHERE id = $1 AND owner_id = $2`,
  [seller.businessId, seller.ownerId]);
  return profile;
}

export async function saveBusinessProfile(seller: Seller, profile: {
  ownerName: string; displayName: string; nationalId: string;
}) {
  const ownerName = profile.ownerName.trim();
  const displayName = profile.displayName.trim();
  const nationalId = normalizeDigits(profile.nationalId.trim());
  if (!ownerName || ownerName.length > 100) return "owner";
  if (!displayName || displayName.length > 100) return "business";
  if (nationalId && !/^[0-9]{10}$/.test(nationalId)) return "nationalId";

  const { rowCount } = await database().query(
    `WITH updated AS (
       UPDATE business SET display_name = $3, national_id = $4
       WHERE id = $1 AND owner_id = $2 RETURNING owner_id
     )
     UPDATE "user" SET name = $5, "updatedAt" = clock_timestamp()
     WHERE id IN (SELECT owner_id FROM updated)`,
    [seller.businessId, seller.ownerId, displayName, nationalId || null, ownerName],
  );
  return rowCount === 1 ? "saved" : "missing";
}

export async function saveBusinessConfiguration(seller: Seller, settings:
  { message: string } | { success: boolean; failure: boolean },
) {
  const scope = [seller.businessId, seller.ownerId];
  if ("message" in settings && settings.message.length > 180) return false;
  const result = "message" in settings
    ? await database().query("UPDATE business SET checkout_message = $3 WHERE id = $1 AND owner_id = $2", [...scope, settings.message])
    : await database().query("UPDATE business SET notify_success = $3, notify_failure = $4 WHERE id = $1 AND owner_id = $2",
      [...scope, settings.success, settings.failure]);
  return result.rowCount === 1;
}
