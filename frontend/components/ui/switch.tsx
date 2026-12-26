import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: Omit<ComponentProps<"input">, "type" | "role">) {
  return <input {...props} type="checkbox" role="switch" className={cn(
    "h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-[url('/settings/switch-off.svg')] bg-cover align-middle checked:bg-[url('/settings/switch-on.svg')] focus-visible:outline-2 focus-visible:outline-offset-2 forced-colors:appearance-auto",
    className,
  )} />;
}
