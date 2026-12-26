import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * خطِ زمانِ عمودی برای تاریخچهٔ یک رکورد (سفارش، هزینه، تیکت): هر رویداد
 * یک نشانگر، یک عنوان، توضیح و زمان دارد و خطِ رابط نشانگرها را به هم وصل
 * می‌کند. جهت از dir صفحه می‌آید؛ همه‌چیز با ویژگی‌های منطقی چیده شده است.
 */
function Timeline({ className, ...props }: React.ComponentProps<"ol">) {
  return <ol data-slot="timeline" className={cn("flex flex-col", className)} {...props} />
}

/** یک رویداد. خطِ رابط از زیرِ نشانگر تا آیتمِ بعدی کشیده می‌شود و در آخرین آیتم نیست. */
function TimelineItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="timeline-item"
      className={cn(
        "relative flex gap-3 pb-6 last:pb-0",
        "before:absolute before:top-8 before:bottom-0 before:start-[calc(1rem-0.5px)] before:w-px before:bg-border last:before:hidden",
        className
      )}
      {...props}
    />
  )
}

const timelineIndicatorVariants = cva(
  "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full [&>svg]:size-4",
  {
    variants: {
      tone: {
        default: "bg-muted text-muted-foreground",
        primary: "bg-primary-subtle text-primary-subtle-foreground",
        success: "bg-success-subtle text-success-subtle-foreground dark:bg-[color-mix(in_oklab,var(--success)_18%,var(--card))] dark:text-success",
        warning: "bg-warning-subtle text-warning-subtle-foreground dark:bg-[color-mix(in_oklab,var(--warning)_18%,var(--card))] dark:text-warning",
        destructive: "bg-destructive-subtle text-destructive-subtle-foreground dark:bg-[color-mix(in_oklab,var(--destructive)_18%,var(--card))] dark:text-destructive",
        info: "bg-info-subtle text-info-subtle-foreground dark:bg-[color-mix(in_oklab,var(--info)_18%,var(--card))] dark:text-info",
      },
    },
    defaultVariants: { tone: "default" },
  }
)

type TimelineIndicatorProps = React.ComponentProps<"span"> & VariantProps<typeof timelineIndicatorVariants>

/** نشانگر: یک آیکون یا، وقتی فرزندی ندهید، یک نقطهٔ ساده. رنگ با tone. */
function TimelineIndicator({ className, tone, children, ...props }: TimelineIndicatorProps) {
  return (
    <span
      aria-hidden
      data-slot="timeline-indicator"
      data-tone={tone ?? "default"}
      className={cn(timelineIndicatorVariants({ tone }), className)}
      {...props}
    >
      {children ?? <span className="size-2.5 rounded-full bg-current" />}
    </span>
  )
}

function TimelineContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="timeline-content"
      className={cn("flex min-w-0 flex-1 flex-col gap-0.5 pt-1", className)}
      {...props}
    />
  )
}

function TimelineTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="timeline-title" className={cn("text-sm font-medium", className)} {...props} />
}

function TimelineDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="timeline-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

/** زمانِ رویداد. برای ماشین‌خوان‌بودن dateTime بدهید؛ متنِ نمایشی را خودتان قالب‌بندی کنید (مثلاً تاریخ شمسی). */
function TimelineTime({ className, ...props }: React.ComponentProps<"time">) {
  return (
    <time
      data-slot="timeline-time"
      className={cn("text-xs text-muted-foreground tabular-nums", className)}
      {...props}
    />
  )
}

export {
  Timeline,
  TimelineContent,
  TimelineDescription,
  TimelineIndicator,
  TimelineItem,
  TimelineTime,
  TimelineTitle,
  timelineIndicatorVariants,
}
