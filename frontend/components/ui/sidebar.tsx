"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Slot } from "@/lib/primitives/slot"
import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { PanelLeftIcon, SearchIcon } from "@/components/icons"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const SIDEBAR_COOKIE_NAME = "sidebar_state"
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7
const SIDEBAR_WIDTH = "16rem"
const SIDEBAR_WIDTH_MOBILE = "18rem"
const SIDEBAR_WIDTH_ICON = "3rem"
const SIDEBAR_KEYBOARD_SHORTCUT = "b"

type SidebarContextProps = {
  state: "expanded" | "collapsed"
  open: boolean
  setOpen: (open: boolean) => void
  openMobile: boolean
  setOpenMobile: (open: boolean) => void
  isMobile: boolean
  toggleSidebar: () => void
}

const SidebarContext = React.createContext<SidebarContextProps | null>(null)

function useSidebar() {
  const context = React.useContext(SidebarContext)
  if (!context) {
    throw new Error("useSidebar باید داخل SidebarProvider استفاده شود.")
  }
  return context
}

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  keyboardShortcut = true,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  keyboardShortcut?: boolean
}) {
  const isMobile = useIsMobile()
  const [openMobile, setOpenMobile] = React.useState(false)

  // حالت باز/بسته می‌تواند کنترل‌شده باشد؛ اگر نبود، همین state داخلی است.
  const [_open, _setOpen] = React.useState(defaultOpen)
  const open = openProp ?? _open

  const setOpen = React.useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const openState = typeof value === "function" ? value(open) : value
      if (setOpenProp) {
        setOpenProp(openState)
      } else {
        _setOpen(openState)
      }

      // انتخاب کاربر در کوکی می‌ماند تا رفرش بعدی هم همان را ببیند.
      document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`
    },
    [setOpenProp, open]
  )

  const toggleSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open)
  }, [isMobile, setOpen])

  React.useEffect(() => {
    if (!keyboardShortcut) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault()
        toggleSidebar()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [keyboardShortcut, toggleSidebar])

  const state = open ? "expanded" : "collapsed"

  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({
      state,
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggleSidebar,
    }),
    [state, open, setOpen, isMobile, openMobile, toggleSidebar]
  )

  return (
    <SidebarContext.Provider value={contextValue}>
      <div
        data-slot="sidebar-wrapper"
        style={
          {
            "--sidebar-width": SIDEBAR_WIDTH,
            "--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
            ...style,
          } as React.CSSProperties
        }
        className={cn(
          "group/sidebar-wrapper flex min-h-svh w-full has-data-[variant=inset]:bg-sidebar",
          className
        )}
        {...props}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  )
}

/**
 * رنگِ نوار. default روشن، dark جوهرِ تیره (در هر دو تم)، brand رنگِ مکمل.
 * متغیرهای پایهٔ تم روی خودِ نوار بازتعریف می‌شوند تا همهٔ اجزای داخلش
 * (آیتمِ فعال، برچسب‌ها، کارت، ورودی) خودکار هماهنگ شوند.
 */
const SIDEBAR_TONES = {
  // فعالِ روشن: خاکستری‌آبیِ sidebar-accent (هم‌خانوادهٔ muted)، نه primary-subtleِ تقریباً سفید.
  default: "[--primary-subtle-foreground:var(--foreground)] [--primary-subtle:var(--sidebar-accent)]",
  dark: "[--background:var(--dig-graphite-900)] [--border:var(--dig-graphite-800)] [--card:var(--dig-graphite-900)] [--foreground:var(--dig-white)] [--input:var(--dig-graphite-700)] [--muted-foreground:var(--dig-graphite-400)] [--muted:var(--dig-graphite-900)] [--primary-subtle-foreground:var(--dig-white)] [--primary-subtle:var(--dig-graphite-800)] [--sidebar-accent-foreground:var(--dig-white)] [--sidebar-accent:var(--dig-graphite-900)] [--sidebar-border:var(--dig-graphite-800)] [--sidebar-foreground:var(--dig-graphite-200)] [--sidebar-indicator:var(--brand-secondary-400)] [--sidebar:var(--dig-graphite-950)]",
  brand:
    "[--background:var(--brand-secondary-800)] [--border:var(--brand-secondary-600)] [--card:var(--brand-secondary-800)] [--foreground:var(--dig-white)] [--input:var(--brand-secondary-500)] [--muted-foreground:var(--brand-secondary-200)] [--muted:var(--brand-secondary-800)] [--primary-subtle-foreground:var(--dig-white)] [--primary-subtle:var(--brand-secondary-600)] [--sidebar-accent-foreground:var(--dig-white)] [--sidebar-accent:var(--brand-secondary-800)] [--sidebar-border:var(--brand-secondary-600)] [--sidebar-foreground:var(--brand-secondary-50)] [--sidebar-indicator:var(--dig-white)] [--sidebar:var(--brand-secondary-700)]",
} as const

type SidebarTone = keyof typeof SIDEBAR_TONES

function Sidebar({
  side = "start",
  variant = "sidebar",
  collapsible = "offcanvas",
  tone = "default",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** رنگِ نوار: روشن (پیش‌فرض)، تیره یا رنگِ مکمل. */
  tone?: SidebarTone
  /** لبه‌ای که نوار به آن می‌چسبد؛ منطقی است، پس در RTL خودش راست می‌شود. */
  side?: "start" | "end"
  variant?: "sidebar" | "floating" | "inset"
  collapsible?: "offcanvas" | "icon" | "none"
}) {
  const { isMobile, state, openMobile, setOpenMobile } = useSidebar()

  if (collapsible === "none" && !isMobile) {
    return (
      <div
        data-slot="sidebar"
        data-tone={tone}
        className={cn(
          "flex h-full w-(--sidebar-width) flex-col bg-sidebar text-sidebar-foreground",
          SIDEBAR_TONES[tone],
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile} {...props}>
        <SheetContent
          showCloseButton={false}
          data-sidebar="sidebar"
          data-slot="sidebar"
          data-mobile="true"
          side={side}
          data-tone={tone}
          className={cn("w-(--sidebar-width) bg-sidebar p-0 text-sidebar-foreground", SIDEBAR_TONES[tone])}
          style={
            {
              "--sidebar-width": SIDEBAR_WIDTH_MOBILE,
            } as React.CSSProperties
          }
        >
          <SheetHeader className="sr-only">
            <SheetTitle>نوار کناری</SheetTitle>
            <SheetDescription>نمایش ناوبری اصلی روی موبایل.</SheetDescription>
          </SheetHeader>
          <div className="flex h-full w-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <div
      className={cn("group peer hidden text-sidebar-foreground md:block", SIDEBAR_TONES[tone])}
      data-tone={tone}
      data-state={state}
      data-collapsible={state === "collapsed" ? collapsible : ""}
      data-variant={variant}
      data-side={side}
      data-slot="sidebar"
    >
      {/* این عنصر فقط جا باز می‌کند تا محتوای کنارش با انیمیشن جابه‌جا شود. */}
      <div
        data-slot="sidebar-gap"
        className={cn(
          "relative w-(--sidebar-width) bg-transparent transition-[width] duration-200 ease-linear",
          "group-data-[collapsible=offcanvas]:w-0",
          variant === "floating" || variant === "inset"
            ? "group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]"
            : "group-data-[collapsible=icon]:w-(--sidebar-width-icon)"
        )}
      />
      <div
        data-slot="sidebar-container"
        inert={state === "collapsed" && collapsible === "offcanvas"}
        className={cn(
          "fixed inset-y-0 z-(--z-sticky) hidden h-svh w-(--sidebar-width) transition-[inset-inline-start,inset-inline-end,width] duration-200 ease-linear md:flex",
          side === "start"
            ? "start-0 group-data-[collapsible=offcanvas]:start-[calc(var(--sidebar-width)*-1)]"
            : "end-0 group-data-[collapsible=offcanvas]:end-[calc(var(--sidebar-width)*-1)]",
          variant === "floating" || variant === "inset"
            ? "p-2 group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]"
            : "group-data-[collapsible=icon]:w-(--sidebar-width-icon) " +
                (side === "start" ? "group-data-[side=start]:border-e" : "group-data-[side=end]:border-s"),
          className
        )}
        {...props}
      >
        <div
          data-sidebar="sidebar"
          data-slot="sidebar-inner"
          className="flex h-full w-full flex-col bg-sidebar group-data-[variant=floating]:rounded-lg group-data-[variant=floating]:border group-data-[variant=floating]:border-sidebar-border group-data-[variant=floating]:shadow-card"
        >
          {children}
        </div>
      </div>
    </div>
  )
}

function SidebarTrigger({
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { isMobile, open, openMobile, toggleSidebar } = useSidebar()

  return (
    <Button
      type="button"
      aria-expanded={isMobile ? openMobile : open}
      aria-haspopup={isMobile ? "dialog" : undefined}
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon"
      className={cn("size-10", className)}
      onClick={(event) => {
        onClick?.(event)
        toggleSidebar()
      }}
      {...props}
    >
      <PanelLeftIcon className="rtl:rotate-180" />
      <span className="sr-only">باز و بسته کردن نوار کناری</span>
    </Button>
  )
}

function SidebarRail({ className, ...props }: React.ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar()

  return (
    <button
      data-sidebar="rail"
      data-slot="sidebar-rail"
      aria-label="باز و بسته کردن نوار کناری"
      tabIndex={-1}
      onClick={toggleSidebar}
      title="باز و بسته کردن نوار کناری"
      className={cn(
        "absolute inset-y-0 z-20 hidden w-4 -translate-x-1/2 cursor-pointer rtl:translate-x-1/2 transition-all ease-linear group-data-[side=start]:-end-4 group-data-[side=end]:start-0 after:absolute after:inset-y-0 after:start-1/2 after:w-[2px] hover:after:bg-sidebar-border sm:flex",
        className
      )}
      {...props}
    />
  )
}

function SidebarInset({ asChild = false, className, ...props }: React.ComponentProps<"main"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "main"
  return (
    <Comp
      data-slot="sidebar-inset"
      className={cn(
        "relative flex w-full flex-1 flex-col bg-background",
        "md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ms-0 md:peer-data-[variant=inset]:rounded-xl md:peer-data-[variant=inset]:shadow-card md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ms-2",
        className
      )}
      {...props}
    />
  )
}

function SidebarInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <Input
      data-slot="sidebar-input"
      data-sidebar="input"
      className={cn("h-8 w-full bg-background shadow-none", className)}
      {...props}
    />
  )
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      className={cn("flex flex-col gap-2 p-2", className)}
      {...props}
    />
  )
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      data-sidebar="footer"
      className={cn("flex flex-col gap-2 p-2", className)}
      {...props}
    />
  )
}

function SidebarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      className={cn("mx-2 w-auto bg-sidebar-border", className)}
      {...props}
    />
  )
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-2 overflow-auto group-data-[collapsible=icon]:overflow-hidden",
        className
      )}
      {...props}
    />
  )
}

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      className={cn("relative flex w-full min-w-0 flex-col p-2", className)}
      {...props}
    />
  )
}

function SidebarGroupLabel({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "div"

  return (
    <Comp
      data-slot="sidebar-group-label"
      data-sidebar="group-label"
      className={cn(
        "flex h-8 shrink-0 items-center rounded-md px-3 text-xs font-medium text-muted-foreground outline-hidden ring-sidebar-ring transition-[margin,opacity] duration-200 ease-linear focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0",
        "group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0",
        className
      )}
      {...props}
    />
  )
}

function SidebarGroupContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn("w-full text-sm", className)}
      {...props}
    />
  )
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      className={cn("flex w-full min-w-0 flex-col gap-0.5", className)}
      {...props}
    />
  )
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn("group/menu-item relative", className)}
      {...props}
    />
  )
}

const sidebarMenuButtonVariants = cva(
  "peer/menu-button flex w-full items-center gap-3 overflow-hidden rounded-lg px-3 py-2 text-start text-sm outline-hidden ring-sidebar-ring transition-[width,height,padding] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:text-placeholder group-has-data-[sidebar=menu-action]/menu-item:pe-8 aria-disabled:pointer-events-none aria-disabled:text-placeholder data-[active=true]:bg-primary-subtle data-[active=true]:font-semibold data-[active=true]:text-primary-subtle-foreground relative data-[active=true]:before:absolute data-[active=true]:before:inset-y-2 data-[active=true]:before:start-0 data-[active=true]:before:w-[3px] data-[active=true]:before:rounded-full data-[active=true]:before:bg-(--sidebar-indicator,var(--primary)) group-data-[collapsible=icon]:data-[active=true]:before:hidden data-[state=open]:hover:bg-sidebar-accent data-[state=open]:hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2.5! [&>span:last-child]:truncate [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-muted-foreground hover:[&>svg]:text-sidebar-accent-foreground data-[active=true]:[&>svg]:text-primary-subtle-foreground",
  {
    variants: {
      variant: {
        default: "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        outline:
          "bg-background shadow-[0_0_0_1px_var(--sidebar-border)] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-[0_0_0_1px_var(--sidebar-accent)]",
      },
      size: {
        default: "h-10 text-sm",
        sm: "h-8 text-sm",
        lg: "h-12 text-sm group-data-[collapsible=icon]:p-0!",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function SidebarMenuButton({
  asChild = false,
  isActive = false,
  variant = "default",
  size = "default",
  tooltip,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean
  isActive?: boolean
  /** متن راهنما؛ فقط وقتی نوار جمع‌شده و روی دسکتاپ است نمایش داده می‌شود. */
  tooltip?: string | React.ComponentProps<typeof TooltipContent>
} & VariantProps<typeof sidebarMenuButtonVariants>) {
  const Comp = asChild ? Slot : "button"
  const { isMobile, state } = useSidebar()

  const button = (
    <Comp
      data-slot="sidebar-menu-button"
      data-sidebar="menu-button"
      data-size={size}
      data-active={isActive}
      className={cn(sidebarMenuButtonVariants({ variant, size }), className)}
      {...props}
    />
  )

  if (!tooltip) return button

  const tooltipProps =
    typeof tooltip === "string" ? { children: tooltip } : tooltip

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent
        side="left"
        align="center"
        hidden={state !== "collapsed" || isMobile}
        {...tooltipProps}
      />
    </Tooltip>
  )
}

function SidebarMenuAction({
  className,
  asChild = false,
  showOnHover = false,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean
  showOnHover?: boolean
}) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="sidebar-menu-action"
      data-sidebar="menu-action"
      className={cn(
        "absolute top-1.5 end-1 flex aspect-square w-5 items-center justify-center rounded-md p-0 text-sidebar-foreground outline-hidden ring-sidebar-ring transition-transform hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 peer-hover/menu-button:text-sidebar-accent-foreground [&>svg]:size-4 [&>svg]:shrink-0",
        "peer-data-[size=sm]/menu-button:top-1 peer-data-[size=default]/menu-button:top-1.5 peer-data-[size=lg]/menu-button:top-2.5",
        "group-data-[collapsible=icon]:hidden",
        showOnHover &&
          "peer-data-[active=true]/menu-button:text-sidebar-accent-foreground group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 data-[state=open]:opacity-100 md:opacity-0",
        className
      )}
      {...props}
    />
  )
}

const SIDEBAR_BADGE_TONES = {
  default: "bg-sidebar-accent text-sidebar-foreground peer-hover/menu-button:text-sidebar-accent-foreground peer-data-[active=true]/menu-button:text-sidebar-accent-foreground",
  // رنگی‌ها با hover و فعال‌شدنِ آیتم رنگِ متن‌شان را از دست نمی‌دهند.
  // قرمزِ توپرِ ثابت با متنِ سفید در هر دو تم؛ destructiveِ تمِ تیره روشن است و عددِ ریز رویش خوانا نمی‌ماند.
  destructive: "bg-[var(--dig-red-600)] text-[var(--dig-white)]",
  primary: "bg-primary text-primary-foreground",
  accent: "bg-brand-secondary text-brand-secondary-foreground",
} as const

function SidebarMenuBadge({
  className,
  tone = "default",
  ...props
}: React.ComponentProps<"div"> & {
  /** default خاکستری (شمارنده)، destructive برای هشدار، primary/accent برای تأکید. */
  tone?: keyof typeof SIDEBAR_BADGE_TONES
}) {
  return (
    <div
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      data-tone={tone}
      className={cn(
        "pointer-events-none absolute end-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums select-none",
        SIDEBAR_BADGE_TONES[tone],
        "peer-data-[size=sm]/menu-button:top-1.5 peer-data-[size=default]/menu-button:top-2.5 peer-data-[size=lg]/menu-button:top-3.5",
        "group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  )
}

function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: React.ComponentProps<"div"> & { showIcon?: boolean }) {
  // عرض متنوع ولی قطعی: از شناسهٔ یکتای همین نمونه ساخته می‌شود، نه از
  // Math.random. پس اسکلت‌ها یک‌شکل نیستند و سرور و کلاینت هم یک چیز
  // می‌سازند (تصادفی بودن یعنی ناهماهنگی در هیدریشن).
  const id = React.useId()
  const width = React.useMemo(() => {
    let hash = 0
    for (const character of id) {
      hash = (hash * 31 + character.charCodeAt(0)) % 40
    }
    return `${hash + 50}%`
  }, [id])

  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      className={cn("flex h-8 items-center gap-2 rounded-md px-2", className)}
      {...props}
    >
      {showIcon && <Skeleton className="size-4 rounded-md" />}
      <Skeleton
        className="h-4 max-w-(--skeleton-width) flex-1"
        style={{ "--skeleton-width": width } as React.CSSProperties}
      />
    </div>
  )
}

function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      className={cn(
        // خطِ خط‌چین از وسطِ آیکونِ آیتمِ والد پایین می‌آید: px-3 دکمه + نصفِ آیکونِ ۲۰ پیکسلی.
        "ms-[calc(--spacing(3)+0.625rem-0.5px)] me-3.5 flex min-w-0 flex-col gap-1 border-s border-dashed border-sidebar-border ps-4 pe-2.5 py-0.5",
        "group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  )
}

function SidebarMenuSubItem({
  className,
  ...props
}: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-sub-item"
      data-sidebar="menu-sub-item"
      className={cn("group/menu-sub-item relative", className)}
      {...props}
    />
  )
}

function SidebarMenuSubButton({
  asChild = false,
  size = "md",
  isActive = false,
  className,
  ...props
}: React.ComponentProps<"a"> & {
  asChild?: boolean
  size?: "sm" | "md"
  isActive?: boolean
}) {
  const Comp = asChild ? Slot : "a"

  return (
    <Comp
      data-slot="sidebar-menu-sub-button"
      data-sidebar="menu-sub-button"
      data-size={size}
      data-active={isActive}
      className={cn(
        "flex h-9 min-w-0 -translate-x-px items-center gap-2 overflow-hidden rounded-lg px-3 text-sidebar-foreground outline-hidden ring-sidebar-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:text-placeholder aria-disabled:pointer-events-none aria-disabled:text-placeholder data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground [&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-sidebar-accent-foreground",
        size === "sm" && "text-xs",
        size === "md" && "text-sm",
        "group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  )
}

/** برندِ بالای نوار: کاشیِ لوگو، نام و زیرعنوان؛ در حالتِ جمع فقط لوگو. */
function SidebarBrand({
  className,
  logo,
  title,
  subtitle,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & { logo: React.ReactNode; title: React.ReactNode; subtitle?: React.ReactNode }) {
  return (
    <div data-slot="sidebar-brand" className={cn("flex min-w-0 items-center gap-3 p-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0", className)} {...props}>
      {/* در حالتِ جمع، کاشیِ لوگو هم‌اندازهٔ دکمه‌های منو (۳۲) تا از ریلِ ۴۸ پیکسلی بیرون نزند. */}
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-foreground text-background group-data-[collapsible=icon]:size-8 [&_svg]:size-5">{logo}</span>
      <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
        <span className="truncate text-sm font-bold text-sidebar-foreground">{title}</span>
        {subtitle && <span className="truncate text-xs text-muted-foreground">{subtitle}</span>}
      </div>
    </div>
  )
}

/** جست‌وجوی نوار با میان‌برِ صفحه‌کلید؛ در حالتِ جمع پنهان. */
function SidebarSearch({
  className,
  shortcut = "⌘K",
  ...props
}: React.ComponentProps<"input"> & { shortcut?: React.ReactNode }) {
  return (
    <label
      data-slot="sidebar-search"
      className={cn(
        "flex h-9 items-center gap-2 rounded-lg border border-sidebar-border bg-background px-2.5 text-sm text-muted-foreground focus-within:border-foreground",
        // حالتِ جمع: فقط آیکونِ جست‌وجو در مربعِ ۳۲ پیکسلی.
        "group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:[&>input]:hidden group-data-[collapsible=icon]:[&>kbd]:hidden",
        className
      )}
    >
      <SearchIcon aria-hidden className="size-4 shrink-0" />
      <input className="min-w-0 flex-1 bg-background text-foreground outline-none placeholder:text-muted-foreground" {...props} />
      {shortcut && (
        <kbd dir="ltr" className="rounded border border-sidebar-border px-1.5 font-sans text-[10px] leading-4">
          {shortcut}
        </kbd>
      )}
    </label>
  )
}

/** کارتِ کمک یا پیشنهاد در پایینِ نوار؛ در حالتِ جمع پنهان. */
function SidebarCard({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-card"
      className={cn(
        "flex flex-col gap-2 rounded-xl border border-sidebar-border bg-background p-3 text-sm group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  )
}

/** کاربرِ پایینِ نوار: آواتار، نام، زیرعنوان و اقدامِ اختیاری؛ در حالتِ جمع فقط آواتار. */
function SidebarUser({
  className,
  avatar,
  name,
  description,
  action,
  ...props
}: React.ComponentProps<"div"> & { avatar: React.ReactNode; name: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div
      data-slot="sidebar-user"
      className={cn("flex min-w-0 items-center gap-3 rounded-xl p-2 group-data-[collapsible=icon]:p-0", className)}
      {...props}
    >
      <span className="shrink-0">{avatar}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 group-data-[collapsible=icon]:hidden">
        <span className="truncate text-sm font-semibold text-sidebar-foreground">{name}</span>
        {description && <span className="truncate text-xs text-muted-foreground">{description}</span>}
      </div>
      {action && <span className="shrink-0 group-data-[collapsible=icon]:hidden">{action}</span>}
    </div>
  )
}

export {
  Sidebar,
  SidebarBrand,
  SidebarCard,
  SidebarSearch,
  SidebarUser,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
}
