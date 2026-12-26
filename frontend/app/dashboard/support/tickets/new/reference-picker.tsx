"use client";

import { useState, useTransition } from "react";
import { formatInteger, formatTime } from "@/app/ui/format";
import { ChevronDownIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { SheetContent } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { ticketOptions, type TicketCategory } from "@/lib/ticket-options";
import { loadTicketReferences } from "../../actions";

type Results = Awaited<ReturnType<typeof loadTicketReferences>>;

export function ReferencePicker({ category }: { category: TicketCategory }) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Results["rows"][number]>();
  const [result, setResult] = useState<Results>();
  const [page, setPage] = useState(1);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const title = ticketOptions[category].picker;

  function load(next: number) {
    setError(false);
    startTransition(async () => {
      try {
        setResult(await loadTicketReferences(category, next));
        setPage(next);
      } catch {
        setError(true);
      }
    });
  }

  const content = <>
    <DialogHeader className="shrink-0 text-start pe-10"><DialogTitle>{title}</DialogTitle></DialogHeader>
    <div className="min-h-0 overflow-auto" aria-busy={pending}>
      {pending ? <p role="status" className="p-4 text-sm">در حال بارگذاری…</p>
        : error ? <Button type="button" variant="outline" onClick={() => load(page)}>تلاش دوباره</Button>
        : result?.rows.length ? (
          <table className="w-full table-fixed text-start text-xs">
            <thead className="sticky top-0 bg-muted">
              <tr>
                <th scope="col" className="w-10 p-2"><span className="sr-only">انتخاب</span></th>
                <th scope="col" className="p-2 text-start">عنوان</th>
                <th scope="col" className="w-[25%] p-2 text-start">مبلغ (تومان)</th>
                <th scope="col" className="w-[28%] p-2 text-start">تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map(row => {
                const label = `${row.title} · ${formatInteger(row.amount)} تومان`;
                function choose() { setSelected(row); setOpen(false); }
                return (
                  <tr key={row.id} className="cursor-pointer border-b border-border hover:bg-muted" onClick={choose}>
                    <td className="p-2 text-center">
                      <input type="radio" name="ticket-reference-option" checked={selected?.id === row.id}
                        aria-label={`انتخاب ${label}، ${formatTime(row.created_at)}`}
                        onChange={choose} className="size-4 cursor-pointer accent-primary" />
                    </td>
                    <td className="wrap-anywhere p-2">{row.title}</td>
                    <td className="wrap-anywhere p-2">{formatInteger(row.amount)}</td>
                    <td className="p-2">{formatTime(row.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : result && <p className="p-4 text-sm text-muted-foreground">موردی برای انتخاب وجود ندارد.</p>}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      {selected && <Button type="button" variant="ghost" onClick={() => { setSelected(undefined); setOpen(false); }}>پاک کردن انتخاب</Button>}
      {Boolean(result && result.pages > 1) && <div className="ms-auto flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={pending || page <= 1} onClick={() => load(page - 1)}>قبلی</Button>
        <span className="text-xs">{formatInteger(String(page))} از {formatInteger(String(result?.pages ?? 1))}</span>
        <Button type="button" variant="outline" size="sm" disabled={pending || page >= (result?.pages ?? 1)} onClick={() => load(page + 1)}>بعدی</Button>
      </div>}
    </div>
  </>;

  return <div className="grid gap-2">
    <Label htmlFor="ticket-reference-trigger" id="ticket-reference-label">{title}</Label>
    <input type="hidden" name="reference" value={selected?.id ?? ""} />
    <Dialog open={open} onOpenChange={next => { setOpen(next); if (next) load(page); }}>
      <DialogTrigger asChild>
        <Button id="ticket-reference-trigger" type="button" variant="outline" aria-labelledby="ticket-reference-label"
          className="h-10 w-full justify-between border-input font-normal shadow-none dark:bg-[#161B22]">
          <span className={selected ? "truncate" : "text-placeholder"}>
            {selected ? `${selected.title} · ${formatInteger(selected.amount)} تومان · ${formatTime(selected.created_at)}` : title}
          </span>
          <ChevronDownIcon aria-hidden className="text-muted-foreground" />
        </Button>
      </DialogTrigger>
      {mobile ? <SheetContent side="bottom" aria-describedby={undefined}
        className="h-dvh rounded-none p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{content}</SheetContent>
        : <DialogContent aria-describedby={undefined} className="flex max-h-[85dvh] flex-col sm:max-w-3xl">{content}</DialogContent>}
    </Dialog>
  </div>;
}
