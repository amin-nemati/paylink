import { database } from "./db.ts";
import { isExpiryHours } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

export async function updateBusinessSettings(seller: Seller, displayName: string, expiryHours: number) {
  const name = displayName.trim();
  if (!name || !isExpiryHours(expiryHours)) throw new Error("Invalid business settings");

  const { rowCount } = await database().query(
    `UPDATE business SET display_name = $3, default_expiry_hours = $4
     WHERE id = $1 AND owner_id = $2`,
    [seller.businessId, seller.ownerId, name, expiryHours],
  );
  return rowCount === 1;
}
