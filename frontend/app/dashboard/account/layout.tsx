import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

export default function AccountLayout({ children }: LayoutProps<"/dashboard/account">) {
  return (
    <div className="grid min-w-0 content-start gap-6 sm:gap-8">
      <Button asChild variant="ghost" className="justify-self-start px-0 has-[>svg]:px-0">
        <Link href="/dashboard"><ArrowRightIcon aria-hidden className="size-5" /> بازگشت</Link>
      </Button>
      <div className="mx-auto w-full max-w-[720px] min-w-0">{children}</div>
    </div>
  );
}
