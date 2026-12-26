"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { toEnDigits, toFaDigits } from "@/lib/persian"
import { useControllableState } from "@/lib/primitives/use-controllable-state"
import { MinusIcon } from "@/components/icons"

/**
 * فیلد کد یک‌بارمصرف.
 *
 * هر رقم یک input واقعی و جداست تا چسباندن کد از پیامک، اتوفیل سیستم‌عامل،
 * حرکت بین خانه‌ها و پاک‌کردن با Backspace همان‌طور کار کند که کاربر انتظار
 * دارد؛ بدون وابستگی به هیچ پریمیتیو بیرونی.
 *
 * پیش‌فرضِ پاک‌سازی، ارقام فارسی و عربی را به لاتین تبدیل می‌کند و هر چیز
 * دیگری را دور می‌ریزد؛ یعنی کاربر می‌تواند ۱۲۳۴ تایپ کند ولی مقداری که به
 * سرور می‌رسد همیشه 1234 است. نمایش هم پیش‌فرض فارسی است (faDigits) و به
 * کیبورد کاربر بستگی ندارد؛ فقط مقدار ثبت‌شده لاتین می‌ماند.
 */
function sanitizeDigits(value: string): string {
  return toEnDigits(value).replace(/\D/g, "")
}

type ValidationType = "alpha" | "numeric" | "alphanumeric" | "none"

function isValidChar(char: string, validationType: ValidationType): boolean {
  if (validationType === "none") return true
  if (validationType === "numeric") return /^[0-9]$/.test(char)
  if (validationType === "alpha") return /^[a-zA-Z]$/.test(char)
  return /^[a-zA-Z0-9]$/.test(char)
}

/**
 * محور variant همان اسم‌گذاریِ separated در ToggleGroup را دوباره استفاده
 * می‌کند: separated خانه‌های جدا و گِرد با فاصله و پس‌زمینهٔ خاکستری خنثی است
 * (پیش‌فرض — پرکاربردترین حالت در طراحی‌ها)، connected یک نوار کادردار با
 * حاشیهٔ مشترک و سایه است، برای وقتی ظاهر سنتی/متصل لازم دارید. چون در
 * connected کادر هر خانه با همسایه‌اش مشترک است، خانه‌ها بدون فاصله
 * (InputOTPGroup) کنار هم می‌چسبند.
 *
 * در تم تیره bg و border روی یک توکن نشسته‌اند (dig-slate-800)؛ برای نوار
 * فشرده‌ی connected این یعنی حاشیهٔ بین خانه‌ها با پرشدگی همرنگ می‌شود و
 * خانه‌ها از هم قابل‌تشخیص نیستند. به‌جای نیم‌رنگ‌کردنِ پرشدگی (که پس‌زمینهٔ
 * پشت را نشان می‌دهد و با تغییر جای کامپوننت رنگش عوض می‌شود)، از
 * --background توپر استفاده می‌کنیم — در تم تیره یک پله تیره‌تر از
 * border/input است، پس خط حاشیه رویش دیده می‌شود بدون هیچ ترنسپرنسی.
 */
const inputOTPSlotVariants = cva(
  "relative flex size-[var(--control-h,calc(var(--spacing)*10))] items-center justify-center text-center font-sans text-lg font-medium tabular-nums transition-all outline-none focus-visible:z-10 focus-visible:border-foreground focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-foreground focus-visible:ring-0 focus-visible:shadow-[0_0_0_2px_color-mix(in_oklab,var(--color-foreground)_12%,var(--color-background))] aria-invalid:border-destructive aria-invalid:ring-destructive/20",
  {
    variants: {
      variant: {
        separated:
          "rounded-lg border border-input bg-background shadow-control hover:border-placeholder",
        connected:
          // هر خانه مرزِ کامل دارد و یک پیکسل روی همسایه می‌افتد (-ms-px)؛ خانهٔ
          // هاور/فوکوس با z بالاتر می‌آید رو، پس هر چهار ضلعش یک‌رنگ دیده می‌شود.
          // قبلاً هر خانه فقط border-e داشت و ضلعِ دیگرش مالِ همسایه بود، برای
          // همین فوکوس سه‌ضلعی و کج به نظر می‌رسید.
          "-ms-px border border-input bg-background shadow-control first:ms-0 first:rounded-s-lg last:rounded-e-lg hover:z-[5] hover:border-placeholder",
        /** خانه‌های توپرِ خاکستری بدون سایه؛ برای فرمِ کم‌صدا روی کارت سفید. مرز تا هاور هم‌رنگِ پرشدگی است. */
        filled:
          "rounded-lg border border-muted bg-muted hover:border-border focus-visible:bg-background",
      },
    },
    defaultVariants: {
      variant: "separated",
    },
  }
)
type InputOTPVariant = NonNullable<
  VariantProps<typeof inputOTPSlotVariants>["variant"]
>

type InputOTPContextValue = {
  value: string
  setValue: (value: string) => void
  sanitizeValue: (value: string) => string
  validationType: ValidationType
  type: "text" | "password"
  disabled: boolean
  readOnly: boolean
  invalid: boolean
  variant: InputOTPVariant
  faDigits: boolean
  rootId?: string
  containerRef: React.RefObject<HTMLDivElement | null>
}
const InputOTPContext = React.createContext<InputOTPContextValue | null>(null)

function InputOTP({
  className,
  value,
  defaultValue = "",
  onValueChange,
  sanitizeValue = sanitizeDigits,
  validationType = "none",
  type = "text",
  disabled = false,
  readOnly = false,
  invalid = false,
  variant = "separated",
  faDigits = true,
  autoSubmit = false,
  onComplete,
  name,
  form,
  id,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "onChange"> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  sanitizeValue?: (value: string) => string
  validationType?: ValidationType
  type?: "text" | "password"
  disabled?: boolean
  readOnly?: boolean
  /** خطا را روی همهٔ خانه‌ها یک‌جا می‌نشاند؛ کد یک مقدار واحد است، نه شش مقدار جدا. */
  invalid?: boolean
  /** separated (پیش‌فرض) خانه‌های جدا و کادردار است؛ connected نوار کادردار و سایه‌دار متصل؛ filled خانه‌های توپرِ خاکستری بدون کادر. */
  variant?: InputOTPVariant
  /**
   * نمایش ارقام به فارسی؛ مقدارِ ثبت‌شده همیشه لاتین می‌ماند (مثل faDigits
   * در Input). پیش‌فرض روشن است و به کیبورد یا لوکیل کاربر بستگی ندارد —
   * چه با کیبورد فارسی تایپ شود چه لاتین، نمایش همیشه فارسی است. برای
   * موارد خاص (کد پیامکی که عمداً می‌خواهید عیناً لاتین نشان داده شود)
   * با faDigits={false} خاموشش کنید.
   */
  faDigits?: boolean
  /** به‌محض کامل شدن کد، نزدیک‌ترین فرم را ارسال می‌کند. */
  autoSubmit?: boolean
  /** هر بار که همهٔ خانه‌ها پر شوند صدا زده می‌شود — با تایپ، چسباندن یا اتوفیل؛ صرف‌نظر از autoSubmit. */
  onComplete?: (value: string) => void
  name?: string
  form?: string
}) {
  const [isValue, setIsValue] = useControllableState<string>({
    value,
    defaultValue,
    onChange: onValueChange,
  })
  const containerRef = React.useRef<HTMLDivElement>(null)
  const autoId = React.useId()
  const rootId = id ?? autoId

  const setValue = React.useCallback(
    (next: string) => setIsValue(sanitizeValue(next)),
    [sanitizeValue, setIsValue]
  )

  // onComplete از یک ref خوانده می‌شود نه از آرایهٔ وابستگی: اکثر مصرف‌کننده‌ها
  // داخل onComplete خودشان state ست می‌کنند (نمایش «در حال بررسی…»)، که یعنی
  // هر بار رندر والد یک رفرنس تازه از این تابع می‌سازد. اگر آن رفرنس در
  // dependency باشد، افکت با هر رندر دوباره اجرا و onComplete را دوباره صدا
  // می‌زند — حلقهٔ بی‌پایان، حتی وقتی کد عوض نشده. افکت فقط باید با تغییر
  // خودِ کد اجرا شود.
  const onCompleteRef = React.useRef(onComplete)
  React.useEffect(() => {
    onCompleteRef.current = onComplete
  })

  React.useEffect(() => {
    const slotCount =
      containerRef.current?.querySelectorAll('[data-slot="input-otp-slot"]')
        .length ?? 0
    if (slotCount === 0 || isValue.length !== slotCount) return
    onCompleteRef.current?.(isValue)
    if (!autoSubmit) return
    const formEl = form
      ? document.getElementById(form)
      : containerRef.current?.closest("form")
    if (formEl instanceof HTMLFormElement) formEl.requestSubmit()
  }, [isValue, autoSubmit, form])

  const context = React.useMemo<InputOTPContextValue>(
    () => ({
      value: isValue,
      setValue,
      sanitizeValue,
      validationType,
      type,
      disabled,
      readOnly,
      invalid,
      variant,
      faDigits,
      rootId,
      containerRef,
    }),
    [
      isValue,
      setValue,
      sanitizeValue,
      validationType,
      type,
      disabled,
      readOnly,
      invalid,
      variant,
      faDigits,
      rootId,
    ]
  )

  return (
    <InputOTPContext.Provider value={context}>
      <div
        ref={containerRef}
        data-slot="input-otp"
        // کد همیشه چپ‌به‌راست خوانده و وارد می‌شود، حتی در صفحهٔ راست‌به‌چپ.
        dir="ltr"
        className={cn(
          // w-fit: بدون این، این div به‌عنوان یک بلاک تمام‌عرض والد را پر
          // می‌کرد و چون دیرش ltr است محتوا از چپ می‌چسبید — همان‌جا که
          // خواهرهای rtl (Label، متن خطا) از راست می‌چسبند، یعنی فیلد و متن
          // زیرش به‌جای هم‌تراز، از هم فاصله می‌گرفتند. با w-fit این باکس فقط
          // به‌اندازهٔ محتوایش عرض می‌گیرد و مثل هر بلاک دیگری در والدِ rtl از
          // راست جا می‌گیرد.
          "flex w-fit items-center gap-2 has-disabled:cursor-not-allowed",
          className
        )}
        {...props}
      >
        {children}
        {name && (
          <input
            type="hidden"
            name={name}
            form={form}
            value={isValue}
            disabled={disabled}
          />
        )}
      </div>
    </InputOTPContext.Provider>
  )
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">) {
  const context = React.useContext(InputOTPContext)
  return (
    <div
      data-slot="input-otp-group"
      className={cn(
        "flex items-center",
        // در variant=separated خانه‌ها کادر و گوشهٔ خودشان را دارند، پس برخلاف
        // connected به فاصله نیاز دارند نه به حاشیهٔ مشترکِ فشرده.
        context?.variant !== "connected" && "gap-2",
        className
      )}
      {...props}
    />
  )
}

function getSlots(container: HTMLElement | null): HTMLInputElement[] {
  if (!container) return []
  return Array.from(
    container.querySelectorAll<HTMLInputElement>(
      '[data-slot="input-otp-slot"]'
    )
  )
}

function InputOTPSlot({
  index,
  className,
  onChange,
  onKeyDown,
  onPaste,
  onFocus,
  ...props
}: React.ComponentProps<"input"> & { index: number }) {
  const context = React.useContext(InputOTPContext)
  const char = context?.value[index] ?? ""
  const displayChar =
    context?.type === "password" && char
      ? "•"
      : context?.faDigits
        ? toFaDigits(char)
        : char

  function fillFrom(raw: string) {
    if (!context) return
    const sanitized = context.sanitizeValue(raw)
    const slots = getSlots(context.containerRef.current)

    if (sanitized.length > 1) {
      // اتوفیل کد پیامک یا چسباندن: کل کد را از خانهٔ صفر جایگزین کن.
      context.setValue(sanitized.slice(0, slots.length))
      const nextIndex = Math.min(sanitized.length, slots.length - 1)
      slots[nextIndex]?.focus()
      return
    }

    const single = sanitized.slice(-1)
    if (single && !isValidChar(single, context.validationType)) return

    const chars = context.value.split("")
    chars[index] = single
    context.setValue(chars.join(""))

    if (single) slots[index + 1]?.focus()
  }

  return (
    <input
      id={index === 0 ? context?.rootId : undefined}
      data-slot="input-otp-slot"
      data-index={index}
      data-filled={char ? "true" : undefined}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      disabled={context?.disabled}
      readOnly={context?.readOnly}
      aria-invalid={context?.invalid || undefined}
      value={displayChar}
      onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
        onChange?.(event)
        if (event.defaultPrevented) return
        fillFrom(event.target.value)
      }}
      onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event)
        if (event.defaultPrevented || !context) return
        const slots = getSlots(context.containerRef.current)

        if (event.key === "Backspace") {
          event.preventDefault()
          const chars = context.value.split("")
          if (char) {
            chars[index] = ""
            context.setValue(chars.join(""))
          } else if (index > 0) {
            chars[index - 1] = ""
            context.setValue(chars.join(""))
            slots[index - 1]?.focus()
          }
        } else if (event.key === "Delete") {
          event.preventDefault()
          const chars = context.value.split("")
          chars[index] = ""
          context.setValue(chars.join(""))
        } else if (event.key === "ArrowLeft") {
          event.preventDefault()
          slots[index - 1]?.focus()
        } else if (event.key === "ArrowRight") {
          event.preventDefault()
          slots[index + 1]?.focus()
        }
      }}
      onPaste={(event: React.ClipboardEvent<HTMLInputElement>) => {
        onPaste?.(event)
        if (event.defaultPrevented) return
        event.preventDefault()
        fillFrom(event.clipboardData.getData("text"))
      }}
      onFocus={(event: React.FocusEvent<HTMLInputElement>) => {
        onFocus?.(event)
        event.currentTarget.select()
      }}
      className={cn(
        inputOTPSlotVariants({ variant: context?.variant }),
        className
      )}
      {...props}
    />
  )
}

function InputOTPSeparator({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-otp-separator"
      role="separator"
      className={cn("text-muted-foreground", className)}
      {...props}
    >
      <MinusIcon className="size-4" />
    </div>
  )
}

/** input مخفی برای ارسال کل کد در فرم — Root با دادن name خودش یکی می‌سازد؛ این فقط برای جاگذاری دستی است. */
function InputOTPHiddenInput({ ...props }: React.ComponentProps<"input">) {
  const context = React.useContext(InputOTPContext)
  return (
    <input type="hidden" value={context?.value ?? ""} readOnly {...props} />
  )
}

export {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator,
  InputOTPHiddenInput,
}
