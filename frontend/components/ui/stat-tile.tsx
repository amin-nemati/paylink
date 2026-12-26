import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { ChevronLeftIcon, TrendingDownIcon, TrendingUpIcon } from "@/components/icons"

/**
 * کارتِ آمار. سلسله‌مراتب: سرِ کارت (عنوان + اقدام)، عدد و تغییر کنارِ هم،
 * سپس توضیح یا نمایشِ کمکی (نوار، تقسیم، نمودارِ کوچک). کارت‌ها تخت‌اند:
 * حاشیهٔ روشن، بدونِ سایه.
 */
const statTileVariants = cva("flex flex-col gap-4 rounded-2xl p-5", {
  variants: {
    variant: {
      elevated: "border border-border bg-card text-card-foreground shadow-card",
      bordered: "border border-border bg-background",
      flat: "bg-muted",
      ghost: "",
    },
  },
  defaultVariants: { variant: "elevated" },
})

type StatTileProps = React.ComponentProps<"div"> & VariantProps<typeof statTileVariants>

function StatTile({ className, variant, ...props }: StatTileProps) {
  return (
    <div
      data-slot="stat-tile"
      data-variant={variant}
      className={cn(statTileVariants({ variant }), className)}
      {...props}
    />
  )
}

/** سرِ کارت: آیکون و عنوان در شروع، StatTileAction در پایان. */
function StatTileHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="stat-tile-header"
      className={cn("flex items-center gap-3 [&>[data-slot=stat-tile-action]]:ms-auto", className)}
      {...props}
    />
  )
}

function StatTileLabel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="stat-tile-label"
      className={cn("text-sm font-medium text-muted-foreground", className)}
      {...props}
    />
  )
}

const statTileIconVariants = cva(
  "flex size-10 shrink-0 items-center justify-center rounded-xl [&>svg]:size-5",
  {
    variants: {
      tone: {
        primary: "bg-primary-subtle text-primary-subtle-foreground",
        success: "bg-success-subtle text-success-subtle-foreground dark:bg-[color-mix(in_oklab,var(--success)_18%,var(--card))] dark:text-success",
        warning: "bg-warning-subtle text-warning-subtle-foreground dark:bg-[color-mix(in_oklab,var(--warning)_18%,var(--card))] dark:text-warning",
        destructive: "bg-destructive-subtle text-destructive-subtle-foreground dark:bg-[color-mix(in_oklab,var(--destructive)_18%,var(--card))] dark:text-destructive",
        info: "bg-info-subtle text-info-subtle-foreground dark:bg-[color-mix(in_oklab,var(--info)_18%,var(--card))] dark:text-info",
        accent: "bg-[color-mix(in_oklab,var(--brand-secondary)_14%,var(--card))] text-brand-secondary",
      },
    },
    defaultVariants: { tone: "primary" },
  }
)

/** کاشیِ آیکون؛ tone رنگِ ملایمِ پس‌زمینه و رنگِ آیکون را با هم تعیین می‌کند. در تمِ تیره ته‌رنگِ ملایم، نه زمینهٔ اشباع. */
function StatTileIcon({
  className,
  tone,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof statTileIconVariants>) {
  return (
    <span
      data-slot="stat-tile-icon"
      aria-hidden
      className={cn(statTileIconVariants({ tone }), className)}
      {...props}
    />
  )
}

/** اقدامِ گوشهٔ کارت (رفتن به جزئیات)؛ پیش‌فرض یک فلشِ جهت‌دار. */
function StatTileAction({ className, children, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      data-slot="stat-tile-action"
      type="button"
      className={cn(
        // ۴۰ پیکسل برای لمس.
        "inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground [&_svg]:size-4",
        className
      )}
      {...props}
    >
      {children ?? <ChevronLeftIcon className="ltr:rotate-180" />}
    </button>
  )
}

/** ردیفِ عدد: StatTileValue و StatTileTrend کنارِ هم، روی خطِ پایه. */
function StatTileContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="stat-tile-content"
      className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1", className)}
      {...props}
    />
  )
}

function StatTileValue({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="stat-tile-value"
      className={cn(
        // بدونِ tracking: فاصلهٔ حروف روی فارسی ممنوع است.
        "text-start text-3xl leading-tight font-bold text-foreground tabular-nums",
        className
      )}
      {...props}
    >
      {/* bdi جهت را از خودِ مقدار می‌گیرد: «۲٬۵۰۰ تومان» راست‌به‌چپ و «+12.5%»
          چپ‌به‌راست؛ dir="ltr" ثابت واحدِ فارسی را به ابتدای عدد می‌برد. */}
      <bdi>{children}</bdi>
    </div>
  )
}

/** واحدِ کوچکِ کنارِ عدد، مثل «تومان» یا «٪». */
function StatTileUnit({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="stat-tile-unit" className={cn("ms-1 text-sm font-medium text-muted-foreground", className)} {...props} />
}

/** خطِ توضیح زیرِ عدد؛ <strong> داخلش با رنگِ متن برجسته می‌شود. */
function StatTileDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="stat-tile-description"
      className={cn("text-sm leading-6 text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground", className)}
      {...props}
    />
  )
}

const trendVariants = cva("inline-flex w-fit items-center gap-1 font-semibold", {
  variants: {
    direction: {
      up: "",
      down: "",
      neutral: "",
    },
    appearance: {
      pill: "rounded-full px-2 py-0.5 text-xs",
      text: "text-sm",
    },
  },
  compoundVariants: [
    { direction: "up", appearance: "pill", class: "bg-success-subtle text-success-subtle-foreground" },
    { direction: "down", appearance: "pill", class: "bg-destructive-subtle text-destructive-subtle-foreground" },
    { direction: "neutral", appearance: "pill", class: "bg-muted text-muted-foreground" },
    { direction: "up", appearance: "text", class: "text-success" },
    { direction: "down", appearance: "text", class: "text-destructive" },
    { direction: "neutral", appearance: "text", class: "text-muted-foreground" },
  ],
  defaultVariants: { direction: "neutral", appearance: "pill" },
})

type StatTileTrendProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** درصد یا مقدار تغییر؛ عدد مثبت/منفی جهت را خودکار تعیین می‌کند مگر direction صریح بدهید. */
  value: number
  direction?: "up" | "down" | "neutral"
  /** آیا رنگ باید معکوس شود؛ مثلاً برای «نرخ خروج» که کاهش‌اش خبر خوب است. */
  invertColor?: boolean
  /** متن کمکی بعد از عدد، مثل «نسبت به ماه قبل». */
  label?: React.ReactNode
  formatValue?: (value: number) => string
  /** pill (پیش‌فرض) قرصِ رنگیِ ملایم؛ text فقط متنِ رنگی. */
  appearance?: "pill" | "text"
}

function StatTileTrend({
  className,
  value,
  direction,
  invertColor = false,
  label,
  formatValue,
  appearance = "pill",
  ...props
}: StatTileTrendProps) {
  const resolvedDirection = direction ?? (value > 0 ? "up" : value < 0 ? "down" : "neutral")
  const isGood =
    resolvedDirection === "neutral"
      ? "neutral"
      : invertColor
        ? resolvedDirection === "up"
          ? "down"
          : "up"
        : resolvedDirection

  const Icon = resolvedDirection === "up" ? TrendingUpIcon : resolvedDirection === "down" ? TrendingDownIcon : null

  const text = formatValue ? formatValue(value) : `${value > 0 ? "+" : ""}${value}%`

  return (
    <div
      data-slot="stat-tile-trend"
      data-direction={resolvedDirection}
      className={cn("flex items-center gap-1.5", className)}
      {...props}
    >
      <span className={cn(trendVariants({ direction: isGood, appearance }))}>
        {/* آیکون پشتِ عدد (پایانِ خط در راست‌به‌چپ). */}
        <span dir="ltr">{text}</span>
        {Icon && <Icon className="size-3.5" />}
      </span>
      {label && <span className="text-xs text-muted-foreground">{label}</span>}
    </div>
  )
}

/** نوارِ پیشرفتِ ساده؛ value درصد (۰ تا ۱۰۰). */
function StatTileBar({
  className,
  value,
  color = "var(--success)",
  ...props
}: React.ComponentProps<"div"> & { value: number; color?: string }) {
  return (
    <div
      data-slot="stat-tile-bar"
      role="presentation"
      className={cn("h-2 w-full overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--input)_70%,var(--muted))]", className)}
      {...props}
    >
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  )
}

type Segment = { value: number; color: string; label?: React.ReactNode }

/**
 * نوارِ تقسیم‌شده (مثلاً سهمِ بازدید و خرید)؛ هر بخش به نسبتِ value عرض
 * می‌گیرد و بینِ بخش‌ها فاصله است تا مرزها بدونِ رنگ هم دیده شوند.
 */
function StatTileSegments({
  className,
  segments,
  ...props
}: React.ComponentProps<"div"> & { segments: Segment[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1
  return (
    <div data-slot="stat-tile-segments" role="presentation" className={cn("flex h-2.5 w-full gap-1.5", className)} {...props}>
      {segments.map((segment, index) => (
        <span
          key={index}
          className="h-full rounded-full"
          style={{ flexGrow: segment.value / total, flexBasis: 0, background: segment.color }}
        />
      ))}
    </div>
  )
}

/**
 * نمودارِ ستونیِ کوچک با برچسب؛ highlight (پیش‌فرض آخرین ستون) رنگِ اصلی
 * می‌گیرد و بقیه خاکستری‌اند، تا چشم مستقیم روی دورهٔ فعلی برود.
 */
function StatTileChart({
  className,
  data,
  highlight,
  color = "var(--primary)",
  ...props
}: React.ComponentProps<"div"> & {
  data: { label: React.ReactNode; value: number }[]
  highlight?: number
  color?: string
}) {
  const max = Math.max(...data.map((item) => item.value), 1)
  const active = highlight ?? data.length - 1
  return (
    <div data-slot="stat-tile-chart" role="presentation" className={cn("flex h-28 items-end gap-2", className)} {...props}>
      {data.map((item, index) => (
        <div key={index} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
          <span
            className="w-full max-w-10 rounded-md"
            style={{
              height: `${Math.max(8, (item.value / max) * 100)}%`,
              background: index === active ? color : "color-mix(in oklab, var(--input) 55%, var(--muted))",
            }}
          />
          <span className={cn("text-xs", index === active ? "font-semibold text-foreground" : "text-muted-foreground")}>
            {item.label}
          </span>
        </div>
      ))}
    </div>
  )
}

/**
 * نمودارِ خطیِ کوچک با سطحِ گرادیانی و نقطهٔ پایانی. راست‌به‌چپ: قدیمی‌ترین
 * مقدار در راست، جدیدترین در چپ.
 */
function StatTileSparkline({
  className,
  values,
  color = "var(--success)",
  ...props
}: Omit<React.ComponentProps<"svg">, "values"> & { values: number[]; color?: string }) {
  const id = React.useId()
  const width = 240
  const height = 56
  const min = Math.min(...values)
  const max = Math.max(...values)
  const coords = values.map((value, index) => {
    const x = width - (index / Math.max(1, values.length - 1)) * width
    const y = height - 6 - ((value - min) / (max - min || 1)) * (height - 14)
    return [x, y] as const
  })
  const line = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")
  const area = `M${coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L")} L0,${height} L${width},${height} Z`
  const [lastX, lastY] = coords[coords.length - 1] ?? [0, 0]
  return (
    <svg
      data-slot="stat-tile-sparkline"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden
      className={cn("h-14 w-full", className)}
      style={{ color }}
      {...props}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity={0.22} />
          <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={lastX} cy={lastY} r={3.5} fill="var(--card)" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** نوارِ قطعه‌قطعه تا هدف (مثلاً «۴۲٪ تا هدف»)؛ هر قطعه یا پر است یا خالی. */
function StatTileMeter({
  className,
  value,
  segments = 20,
  color = "var(--primary)",
  ...props
}: React.ComponentProps<"div"> & { value: number; segments?: number; color?: string }) {
  const filled = Math.round((Math.max(0, Math.min(100, value)) / 100) * segments)
  return (
    <div data-slot="stat-tile-meter" role="presentation" className={cn("flex h-8 w-full gap-1", className)} {...props}>
      {Array.from({ length: segments }, (_, index) => (
        <span
          key={index}
          className="h-full flex-1 rounded-sm"
          style={{ background: index < filled ? color : "color-mix(in oklab, var(--input) 55%, var(--muted))" }}
        />
      ))}
    </div>
  )
}

/**
 * عقربهٔ نیم‌دایرهٔ قطعه‌قطعه؛ children وسطِ کمان می‌نشیند (عدد و برچسب).
 * پر شدن از شروعِ خط (راست در راست‌به‌چپ) است.
 */
function StatTileGauge({
  className,
  value,
  segments = 14,
  color = "var(--success)",
  children,
  ...props
}: React.ComponentProps<"div"> & { value: number; segments?: number; color?: string }) {
  const filled = Math.round((Math.max(0, Math.min(100, value)) / 100) * segments)
  const r = 80
  const cx = 100
  const cy = 96
  // فاصلهٔ واقعی بینِ قطعه‌ها (ربعِ هر گام) و سرِ صاف؛ سرِ گرد قطعه‌ها را به هم می‌چسباند.
  const step = Math.PI / segments
  const gap = step * 0.14
  return (
    <div data-slot="stat-tile-gauge" className={cn("relative mx-auto w-full max-w-60", className)} {...props}>
      <svg viewBox="0 0 200 104" aria-hidden className="w-full rtl:-scale-x-100">
        {/* هر قطعه یک مستطیلِ گرد (rx=2) مماس بر کمان، نه خطی با سرِ گرد. */}
        {Array.from({ length: segments }, (_, index) => {
          const angle = Math.PI - (index + 0.5) * step
          const x = cx + r * Math.cos(angle)
          const y = cy - r * Math.sin(angle)
          const length = 2 * r * Math.sin((step - gap * 2) / 2)
          return (
            <rect
              key={index}
              x={(x - length / 2).toFixed(2)}
              y={(y - 8).toFixed(2)}
              width={length.toFixed(2)}
              height={16}
              rx={3}
              transform={`rotate(${(90 - (angle * 180) / Math.PI).toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})`}
              fill={index < filled ? color : "color-mix(in oklab, var(--input) 55%, var(--muted))"}
            />
          )
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-0.5">{children}</div>
    </div>
  )
}

/** حلقهٔ دونات با چند بخش؛ children وسطِ حلقه (مجموع و برچسب). */
function StatTileRing({
  className,
  segments,
  children,
  ...props
}: React.ComponentProps<"div"> & { segments: Segment[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1
  // هر بخش یک برشِ حلقه است با پرشدگی و خطِ هم‌رنگِ ۵ واحدی (linejoin گرد)؛
  // گوشه‌ها ~۳ پیکسل گرد می‌شوند. هندسه نیم‌خط کوچک‌تر است تا ضخامت ثابت بماند.
  const stroke = 5
  const outer = 45 - stroke / 2
  const inner = 33 + stroke / 2
  // خطِ دورِ هر برش نیمی از عرضش را به داخلِ فاصله می‌برد؛ همان را جبران می‌کنیم
  // تا فاصلهٔ دیده‌شده بینِ بخش‌ها حدودِ ۶ درجه بماند.
  const gapDeg = segments.length > 1 ? 6 + ((stroke / ((outer + inner) / 2)) * 180) / Math.PI : 0
  const fractions = segments.map((segment) => segment.value / total)
  const starts = fractions.map((_, index) => fractions.slice(0, index).reduce((sum, f) => sum + f, 0))
  const point = (radius: number, deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180
    return `${(50 + radius * Math.cos(rad)).toFixed(2)},${(50 + radius * Math.sin(rad)).toFixed(2)}`
  }
  return (
    <div data-slot="stat-tile-ring" className={cn("relative mx-auto aspect-square w-full max-w-44", className)} {...props}>
      <svg viewBox="0 0 100 100" aria-hidden className="size-full rtl:-scale-x-100">
        {segments.map((segment, index) => {
          const a0 = starts[index] * 360 + gapDeg / 2
          const a1 = (starts[index] + fractions[index]) * 360 - gapDeg / 2
          if (a1 <= a0) return null
          const large = a1 - a0 > 180 ? 1 : 0
          const d = `M${point(outer, a0)} A${outer},${outer} 0 ${large} 1 ${point(outer, a1)} L${point(inner, a1)} A${inner},${inner} 0 ${large} 0 ${point(inner, a0)} Z`
          return (
            <path key={index} d={d} fill={segment.color} stroke={segment.color} strokeWidth={stroke} strokeLinejoin="round" />
          )
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">{children}</div>
    </div>
  )
}

/** فهرستِ ردیف‌های «برچسب، نوار، درصد»؛ برای قیف یا سهمِ چند مرحله. */
function StatTileList({
  className,
  items,
  color = "var(--success)",
  ...props
}: React.ComponentProps<"ul"> & { items: { label: React.ReactNode; value: number; display?: React.ReactNode }[]; color?: string }) {
  return (
    <ul data-slot="stat-tile-list" className={cn("flex flex-col gap-3 text-sm", className)} {...props}>
      {items.map((item, index) => (
        <li key={index} className="grid grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-3">
          <span className="truncate text-muted-foreground">{item.label}</span>
          <StatTileBar value={item.value} color={color} className="h-1.5" />
          <span className="text-end font-medium tabular-nums">{item.display ?? item.value}</span>
        </li>
      ))}
    </ul>
  )
}

export {
  StatTile,
  StatTileHeader,
  StatTileLabel,
  StatTileIcon,
  StatTileAction,
  StatTileContent,
  StatTileValue,
  StatTileUnit,
  StatTileDescription,
  StatTileTrend,
  StatTileBar,
  StatTileSegments,
  StatTileChart,
  StatTileSparkline,
  StatTileMeter,
  StatTileGauge,
  StatTileRing,
  StatTileList,
  statTileVariants,
  type StatTileProps,
}
