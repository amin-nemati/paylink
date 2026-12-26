"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Slot } from "@/lib/primitives/slot"

/**
 * محور variant سه سطح کنتراست است، نه رنگ. به‌جای کم‌کردن opacity روی
 * --border (که پس‌زمینهٔ پشتش را نشان می‌دهد و با تغییر جای Separator رنگش
 * عوض می‌شود)، دو پلهٔ توپرِ دیگر از همان رمپِ خاکستری پایه استفاده می‌کنند:
 * یک پله سبک‌تر از --border به‌سمت پس‌زمینه در هر دو تمِ روشن/تیره.
 */
const separatorVariants = cva(
  "shrink-0 data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px",
  {
    variants: {
      variant: {
        default: "bg-border",
        secondary: "bg-(--dig-slate-100) dark:bg-(--dig-slate-900)",
        tertiary: "bg-(--dig-slate-50) dark:bg-(--dig-slate-900)",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

type SeparatorProps = React.ComponentProps<"div"> &
  VariantProps<typeof separatorVariants> & {
    orientation?: "horizontal" | "vertical"
    decorative?: boolean
    /** رندر استایل‌ها روی فرزند مستقیم (مثلاً hr) به‌جای تگ div. */
    asChild?: boolean
  }

function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  variant = "default",
  asChild = false,
  ...props
}: SeparatorProps) {
  const Comp = asChild ? Slot : "div"

  return (
    <Comp
      data-slot="separator"
      data-orientation={orientation}
      data-variant={variant}
      role={decorative ? "none" : "separator"}
      aria-orientation={
        !decorative && orientation === "vertical" ? "vertical" : undefined
      }
      className={cn(separatorVariants({ variant, className }))}
      {...props}
    />
  )
}

export { Separator, separatorVariants, type SeparatorProps }
