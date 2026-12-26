import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Slot } from "@/lib/primitives/slot"

const pageCanvasVariants = cva(
  "min-h-full bg-background text-foreground [--page-inline:1rem] sm:[--page-inline:1.5rem] lg:[--page-inline:2rem]",
  {
    variants: {
      tone: { plain: "bg-background", quiet: "bg-muted/60" },
    },
    defaultVariants: { tone: "quiet" },
  }
)

type PageCanvasProps = React.ComponentProps<"main"> & VariantProps<typeof pageCanvasVariants> & { asChild?: boolean }

function PageCanvas({ className, tone, asChild = false, ...props }: PageCanvasProps) {
  const Comp = asChild ? Slot : "main"
  return <Comp data-slot="page-canvas" className={cn(pageCanvasVariants({ tone }), className)} {...props} />
}

const pageContainerVariants = cva(
  "mx-auto flex w-full flex-col px-[var(--page-inline,1rem)] py-6 sm:py-8 lg:py-10",
  {
    variants: {
      width: {
        focused: "max-w-3xl",
        standard: "max-w-6xl",
        wide: "max-w-screen-2xl",
        fluid: "max-w-none",
      },
      density: {
        comfortable: "gap-8 lg:gap-10",
        standard: "gap-6 lg:gap-8",
        dense: "gap-4 lg:gap-6",
      },
    },
    defaultVariants: { width: "standard", density: "standard" },
  }
)

type PageContainerProps = React.ComponentProps<"div"> & VariantProps<typeof pageContainerVariants>

function PageContainer({ className, width, density, ...props }: PageContainerProps) {
  return <div data-slot="page-container" className={cn(pageContainerVariants({ width, density }), className)} {...props} />
}

function PageHeader({ className, ...props }: React.ComponentProps<"header">) {
  return <header data-slot="page-header" className={cn("flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6 lg:pb-6", className)} {...props} />
}

function PageHeading({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="page-heading" className={cn("min-w-0 max-w-3xl space-y-1.5", className)} {...props} />
}

function PageEyebrow({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="page-eyebrow" className={cn("text-xs leading-5 font-semibold text-primary", className)} {...props} />
}

function PageTitle({ className, ...props }: React.ComponentProps<"h1">) {
  return <h1 data-slot="page-title" className={cn("text-2xl leading-snug font-bold sm:text-3xl", className)} {...props} />
}

function PageDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="page-description" className={cn("max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7", className)} {...props} />
}

function PageActions({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="page-actions" className={cn("flex shrink-0 flex-wrap items-center gap-2 [&>[data-slot=button]]:max-sm:flex-1", className)} {...props} />
}

const pageGridVariants = cva("grid min-w-0 items-start", {
  variants: {
    layout: {
      single: "grid-cols-1 gap-6",
      aside: "grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8",
      balanced: "grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8",
    },
  },
  defaultVariants: { layout: "single" },
})

type PageGridProps = React.ComponentProps<"div"> & VariantProps<typeof pageGridVariants>

function PageGrid({ className, layout, ...props }: PageGridProps) {
  return <div data-slot="page-grid" data-layout={layout ?? "single"} className={cn(pageGridVariants({ layout }), className)} {...props} />
}

function PageMain({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="page-main" className={cn("min-w-0 space-y-6", className)} {...props} />
}

function PageAside({ className, ...props }: React.ComponentProps<"aside">) {
  return <aside data-slot="page-aside" className={cn("min-w-0 space-y-4 lg:sticky lg:top-6", className)} {...props} />
}

const pageSectionVariants = cva("min-w-0 space-y-4", {
  variants: {
    variant: {
      open: "",
      surface: "rounded-2xl border border-border/70 bg-card p-5 text-card-foreground shadow-card sm:p-6",
      accent: "rounded-2xl border border-primary/15 bg-primary-subtle p-5 text-foreground sm:p-6",
    },
  },
  defaultVariants: { variant: "open" },
})

type PageSectionProps = React.ComponentProps<"section"> & VariantProps<typeof pageSectionVariants>

function PageSection({ className, variant, ...props }: PageSectionProps) {
  return <section data-slot="page-section" data-variant={variant ?? "open"} className={cn(pageSectionVariants({ variant }), className)} {...props} />
}

function PageSectionHeader({ className, ...props }: React.ComponentProps<"header">) {
  return <header data-slot="page-section-header" className={cn("flex flex-wrap items-end justify-between gap-3", className)} {...props} />
}

function PageSectionTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 data-slot="page-section-title" className={cn("text-lg leading-snug font-semibold sm:text-xl", className)} {...props} />
}

const metricGridVariants = cva("grid grid-cols-1", {
  variants: {
    columns: {
      two: "gap-3 sm:grid-cols-2",
      three: "gap-3 sm:grid-cols-2 xl:grid-cols-3",
      four: "gap-3 sm:grid-cols-2 xl:grid-cols-4",
    },
  },
  defaultVariants: { columns: "four" },
})

type MetricGridProps = React.ComponentProps<"div"> & VariantProps<typeof metricGridVariants>

function MetricGrid({ className, columns, ...props }: MetricGridProps) {
  return <div data-slot="metric-grid" className={cn(metricGridVariants({ columns }), className)} {...props} />
}

function Workbench({ className, ...props }: React.ComponentProps<"section">) {
  return <section data-slot="workbench" className={cn("min-w-0 overflow-hidden rounded-xl border bg-card shadow-card", className)} {...props} />
}

function WorkbenchToolbar({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="workbench-toolbar" className={cn("flex flex-col gap-3 border-b bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4", className)} {...props} />
}

function WorkbenchContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="workbench-content" className={cn("min-w-0", className)} {...props} />
}

function WorkbenchFooter({ className, ...props }: React.ComponentProps<"footer">) {
  return <footer data-slot="workbench-footer" className={cn("flex flex-wrap items-center justify-between gap-3 border-t px-3 py-3 sm:px-4 sm:[&>[data-slot=pagination]]:mx-0 sm:[&>[data-slot=pagination]]:w-auto", className)} {...props} />
}

export {
  MetricGrid,
  PageActions,
  PageAside,
  PageCanvas,
  PageContainer,
  PageDescription,
  PageEyebrow,
  PageGrid,
  PageHeader,
  PageHeading,
  PageMain,
  PageSection,
  PageSectionHeader,
  PageSectionTitle,
  PageTitle,
  Workbench,
  WorkbenchContent,
  WorkbenchFooter,
  WorkbenchToolbar,
  metricGridVariants,
  pageCanvasVariants,
  pageContainerVariants,
  pageGridVariants,
  pageSectionVariants,
  type MetricGridProps,
  type PageCanvasProps,
  type PageContainerProps,
  type PageGridProps,
  type PageSectionProps,
}
