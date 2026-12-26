import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * فهرستِ توصیفی: جفت‌های «برچسب: مقدار» برای جزئیاتِ یک رکورد (تاریخ، روش
 * پرداخت، پروژه). معنایی با dl/dt/dd ساخته شده تا صفحه‌خوان هر مقدار را با
 * برچسبش بخواند. چیدمان stacked برچسب را بالای مقدار می‌گذارد (شبکهٔ ۱ تا ۳
 * ستونه)، inline برچسب و مقدار را در دو سرِ یک ردیف.
 */
const descriptionListVariants = cva("", {
  variants: {
    layout: {
      stacked: "grid gap-x-4 gap-y-4",
      inline: "flex flex-col",
    },
    columns: { 1: "", 2: "", 3: "" },
    divided: { true: "", false: "" },
  },
  compoundVariants: [
    { layout: "stacked", columns: 1, className: "grid-cols-1" },
    { layout: "stacked", columns: 2, className: "grid-cols-2" },
    { layout: "stacked", columns: 3, className: "grid-cols-2 sm:grid-cols-3" },
    { layout: "inline", divided: true, className: "divide-y divide-border" },
  ],
  defaultVariants: { layout: "stacked", columns: 1, divided: false },
})

type DescriptionListProps = React.ComponentProps<"dl"> &
  Omit<VariantProps<typeof descriptionListVariants>, "columns"> & { columns?: 1 | 2 | 3 }

function DescriptionList({ className, layout, columns, divided, ...props }: DescriptionListProps) {
  return (
    <dl
      data-slot="description-list"
      data-layout={layout ?? "stacked"}
      className={cn(descriptionListVariants({ layout, columns, divided }), className)}
      {...props}
    />
  )
}

type DescriptionListItemProps = React.ComponentProps<"div"> & {
  /** در چیدمانِ چندستونه، آیتم تمام عرض را می‌گیرد (برای توضیحِ بلند). */
  full?: boolean
}

/** یک جفتِ برچسب و مقدار. div داخلِ dl در HTML مجاز است و گروه‌بندی را می‌دهد. */
function DescriptionListItem({ className, full, ...props }: DescriptionListItemProps) {
  return (
    <div
      data-slot="description-list-item"
      className={cn(
        "flex min-w-0 flex-col gap-1",
        "in-data-[layout=inline]:flex-row in-data-[layout=inline]:items-baseline in-data-[layout=inline]:justify-between in-data-[layout=inline]:gap-4 in-data-[layout=inline]:py-3 in-data-[layout=inline]:first:pt-0 in-data-[layout=inline]:last:pb-0",
        full && "col-span-full",
        className
      )}
      {...props}
    />
  )
}

function DescriptionListTerm({ className, ...props }: React.ComponentProps<"dt">) {
  return (
    <dt
      data-slot="description-list-term"
      className={cn("shrink-0 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function DescriptionListDetails({ className, ...props }: React.ComponentProps<"dd">) {
  return (
    <dd
      data-slot="description-list-details"
      className={cn("min-w-0 break-words text-foreground in-data-[layout=inline]:text-end", className)}
      {...props}
    />
  )
}

export {
  DescriptionList,
  DescriptionListDetails,
  DescriptionListItem,
  DescriptionListTerm,
  descriptionListVariants,
}
