"use client"

import * as React from "react"

const MOBILE_BREAKPOINT = 768

/**
 * آیا عرض صفحه در محدودهٔ موبایل است؟
 *
 * با useSyncExternalStore خوانده می‌شود، نه با useEffect؛ یعنی مقدار در همان
 * اولین رندرِ کلاینت درست است و رندر اضافه‌ای اتفاق نمی‌افتد. روی سرور
 * «دسکتاپ» فرض می‌شود، چون آنجا عرضی برای اندازه‌گیری وجود ندارد.
 */
export function useIsMobile(breakpoint: number = MOBILE_BREAKPOINT): boolean {
  const query = `(max-width: ${breakpoint - 1}px)`

  const subscribe = React.useCallback(
    (onStoreChange: () => void) => {
      const mediaQuery = window.matchMedia(query)
      mediaQuery.addEventListener("change", onStoreChange)
      return () => mediaQuery.removeEventListener("change", onStoreChange)
    },
    [query]
  )

  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  )
}
