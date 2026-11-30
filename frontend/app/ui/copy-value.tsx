"use client";

import { Copy } from "lucide-react";
import { useId, useRef, useState } from "react";

export function CopyValue({ value, label, button }: { value: string; label: string; button: string }) {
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
      setMessage("مقدار انتخاب شد. آن را با گزینهٔ کپی مرورگر بردارید.");
    }
  }

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold">{label}</label>
      <div className="flex flex-wrap items-center gap-2">
        <input id={id} ref={input} dir="ltr" readOnly value={value}
          className="input min-w-0 flex-1 basis-44 border-neutral/65 bg-base-100 font-mono text-sm" />
        <button type="button" onClick={copy} className="btn btn-secondary">
          <Copy size={16} aria-hidden="true" />{button}
        </button>
      </div>
      <p role="status" className="mt-1 min-h-5 text-xs text-neutral">{message}</p>
    </div>
  );
}
