"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintReceiptButton() {
  return (
    <Button type="button" variant="outline" color="default" className="h-11 min-w-0 px-2 shadow-none dark:bg-[#161B22]"
      onClick={() => window.print()}>
      <Printer aria-hidden /> چاپ رسید
    </Button>
  );
}
