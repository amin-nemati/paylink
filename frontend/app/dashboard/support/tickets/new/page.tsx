import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { requireDashboardSeller } from "../../../session";
import { NewTicketForm } from "./new-ticket-form";

export const metadata: Metadata = { title: "ثبت تیکت جدید | پی‌لینک" };

export default async function NewTicketPage() {
  await requireDashboardSeller();

  return (
    <div className="grid min-w-0 gap-4 md:-mt-2">
      <Button asChild variant="ghost" className="justify-self-start px-0 has-[>svg]:px-0">
        <Link href="/dashboard/support/tickets"><ArrowRightIcon aria-hidden />بازگشت</Link>
      </Button>
      <NewTicketForm />
    </div>
  );
}
