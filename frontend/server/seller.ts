import { getAuth } from "./auth.ts";
import { database } from "./db.ts";

const verifiedSeller = Symbol();

export type Seller = {
  [verifiedSeller]: true;
  businessId: string;
  ownerId: string;
  name: string;
  email: string;
  displayName: string;
  defaultExpiryHours: number;
};

export async function getSeller(headers: Headers): Promise<Seller | null> {
  const session = await getAuth().api.getSession({ headers });
  if (!session) return null;

  const { rows: [business] } = await database().query<{
    id: string;
    display_name: string;
    default_expiry_hours: number;
  }>(
    "SELECT id, display_name, default_expiry_hours FROM business WHERE owner_id = $1",
    [session.user.id],
  );
  if (!business) return null;

  return {
    [verifiedSeller]: true,
    businessId: business.id,
    ownerId: session.user.id,
    name: session.user.name,
    email: session.user.email,
    displayName: business.display_name,
    defaultExpiryHours: business.default_expiry_hours,
  };
}
