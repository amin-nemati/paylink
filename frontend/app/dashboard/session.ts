import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getSeller } from "@/server/seller";

export const requireDashboardSeller = cache(async () => {
  const seller = await getSeller(await headers());
  if (!seller) redirect("/login");
  return seller;
});
