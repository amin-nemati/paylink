import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Slot } from "@/lib/primitives/slot"
import { ExternalLinkIcon } from "@/components/icons"

/**
 * محور color مثل Button فقط --link را ست می‌کند؛ خودِ متن با
 * text-(color:--link) رنگ می‌گیرد. افزودن رنگ تازه = یک سطر.
 */
const linkVariants = cva(
  [
    "inline-flex w-fit items-center gap-1 rounded-sm text-(color:--link) underline-offset-4 outline-none transition-all",
    "hover:brightness-90 dark:hover:brightness-125",
    "focus-visible:ring-[3px] focus-visible:ring-ring/50",
    "aria-disabled:pointer-events-none aria-disabled:opacity-50",
  ],
  {
    variants: {
      color: {
        foreground: "[--link:var(--color-foreground)]",
        primary: "[--link:var(--color-primary)]",
        // رنگِ مکملِ برند؛ پیش‌فرضِ لینک تا از متنِ مشکیِ اطراف جدا شود.
        accent: "[--link:var(--color-brand-secondary)]",
        success: "[--link:var(--color-success)]",
        warning: "[--link:var(--color-warning)]",
        destructive: "[--link:var(--color-destructive)]",
      },
      underline: {
        none: "no-underline",
        hover: "no-underline hover:underline",
        always: "underline",
      },
      size: {
        sm: "text-sm",
        md: "text-base",
        lg: "text-lg",
      },
    },
    defaultVariants: {
      color: "accent",
      underline: "hover",
      size: "md",
    },
  }
)

type LinkProps = Omit<React.ComponentProps<"a">, "color"> &
  VariantProps<typeof linkVariants> & {
    asChild?: boolean
    isDisabled?: boolean
    /** target/rel خارجی و آیکون کوچک را خودکار اضافه می‌کند. */
    isExternal?: boolean
    showAnchorIcon?: boolean
  }

function Link({
  className,
  color = "accent",
  underline = "hover",
  size = "md",
  asChild = false,
  isDisabled = false,
  isExternal = false,
  showAnchorIcon,
  children,
  ...props
}: LinkProps) {
  const Comp = asChild ? Slot : "a"
  const withIcon = showAnchorIcon ?? isExternal

  return (
    <Comp
      data-slot="link"
      aria-disabled={isDisabled || undefined}
      tabIndex={isDisabled ? -1 : undefined}
      target={isExternal ? "_blank" : props.target}
      rel={isExternal ? "noopener noreferrer" : props.rel}
      className={cn(linkVariants({ color, underline, size, className }))}
      {...props}
    >
      {asChild ? children : (
        <>
          {children}
          {withIcon && <ExternalLinkIcon className="size-3.5" />}
        </>
      )}
    </Comp>
  )
}

export { Link, linkVariants, type LinkProps }
