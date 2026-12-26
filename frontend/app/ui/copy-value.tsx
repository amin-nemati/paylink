"use client";

import { Copy } from "lucide-react";
import { useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function CopyValue({ value, label, button, inline = false, inputClassName }: {
  value: string; label: string; button: string; inline?: boolean; inputClassName?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("کپی شد.");
    } catch {
      input.current?.focus();
      input.current?.select();
      setMessage("مقدار انتخاب شد. آن را با گزینه کپی مرورگر بردارید.");
    }
  }

  return (
    <div>
      <label htmlFor={id} className={cn("mb-2 block text-sm", !inline && "font-semibold")}>{label}</label>
      <div className={cn("flex items-center gap-2", !inline && "flex-wrap")}>
        <input id={id} ref={input} dir="ltr" readOnly value={value}
          className={cn("min-w-0 flex-1 text-sm", inline
            ? "h-10 w-full truncate rounded-lg border border-[#E2E8F0] bg-background px-3 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/40 dark:border-[#262E38] dark:bg-[#161B22]"
            : "input basis-44 border-neutral/65 bg-base-100", inputClassName)} />
        <button type="button" onClick={copy} className={inline
          ? "btn h-10 shrink-0 border-0 bg-[#F1F5F9] px-3 text-[#0F172B] shadow-none hover:bg-[#E2E8F0] max-md:w-10 max-md:px-0 dark:bg-[#262E38] dark:text-white dark:hover:bg-[#344050]"
          : "btn btn-secondary"}>
          <Copy size={16} aria-hidden="true" />{inline ? <span className="max-md:sr-only">{button}</span> : button}
        </button>
      </div>
      <p role="status" className={cn("text-xs text-neutral", inline && !message ? "sr-only" : "mt-1", !inline && "min-h-5")}>{message}</p>
    </div>
  );
}
