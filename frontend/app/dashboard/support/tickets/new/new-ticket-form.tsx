"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckIcon, ChevronDownIcon, CloudUploadIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";
import { ticketAttachmentLimit, ticketAttachmentTypes, ticketOptions, type TicketCategory } from "@/lib/ticket-options";
import type { PanelActionState } from "../../../panel-form";
import { SettingsField } from "../../../settings/settings-form";
import { registerTicket } from "../../actions";
import { ReferencePicker } from "./reference-picker";

const categories = Object.entries(ticketOptions) as [TicketCategory, (typeof ticketOptions)[TicketCategory]][];

export function NewTicketForm() {
  const mobile = useIsMobile();
  const [category, setCategory] = useState<TicketCategory>("links");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File>();
  const [fileError, setFileError] = useState("");
  const [state, submit, pending] = useActionState((previous: PanelActionState, form: FormData) => {
    if (file) form.set("attachment", file);
    return registerTicket(previous, form);
  }, {});

  function chooseFile(next?: File) {
    const invalid = next && (next.size === 0 || next.size > ticketAttachmentLimit || !ticketAttachmentTypes.includes(next.type));
    setFileError(invalid ? "پیوست باید JPG، PNG یا PDF و حداکثر ۷۵۰ کیلوبایت باشد." : "");
    setFile(invalid ? undefined : next);
  }

  return (
    <form action={submit} aria-labelledby="new-ticket-title"
      className="mx-auto grid w-full max-w-[45rem] gap-4 rounded-xl border border-input bg-card p-4 sm:px-6 sm:pt-6 dark:[&_:is([data-slot=input-root],#ticket-category,[data-slot=textarea])]:bg-[#161B22]">
      <h1 id="new-ticket-title" className="mb-5 font-semibold [&&]:text-lg">ثبت تیکت جدید</h1>
      <SettingsField label="عنوان تیکت" name="subject" maxLength={120} />
      <div className="grid gap-2">
        <Label id="ticket-category-label" htmlFor="ticket-category">دسته تیکت</Label>
        <input type="hidden" name="category" value={category} />
        {mobile ? (
          <Sheet>
            <SheetTrigger asChild>
              <Button id="ticket-category" type="button" variant="outline" aria-labelledby="ticket-category-label"
                className="h-10 w-full justify-between border-input font-normal shadow-none">
                <span>{ticketOptions[category].label}</span>
                <ChevronDownIcon aria-hidden className="size-4 text-muted-foreground" />
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" aria-describedby={undefined} className="max-h-[85dvh] gap-0 rounded-t-2xl">
              <SheetHeader className="h-[53px] shrink-0 justify-center border-b border-input px-4 py-0 pe-14 text-start">
                <SheetTitle className="text-sm font-semibold">دسته تیکت</SheetTitle>
              </SheetHeader>
              <div className="grid min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {categories.map(([value, { label }]) => (
                  <SheetClose asChild key={value}>
                    <Button type="button" variant={category === value ? "flat" : "ghost"} aria-pressed={category === value}
                      className="h-[34px] w-full justify-between px-2 py-0 text-xs font-normal shadow-none has-[>svg]:px-2"
                      onClick={() => setCategory(value)}>
                      {label}
                      {category === value && <CheckIcon aria-hidden className="size-4 text-muted-foreground" />}
                    </Button>
                  </SheetClose>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        ) : (
          <Select value={category} onValueChange={value => setCategory(value as TicketCategory)}>
            <SelectTrigger id="ticket-category" className="h-10 w-full shadow-none" aria-labelledby="ticket-category-label" aria-required="true">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map(([value, { label }]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>
      <ReferencePicker key={category} category={category} />
      <div className="grid gap-2">
        <Label htmlFor="ticket-body">توضیحات (اختیاری)</Label>
        <Textarea id="ticket-body" name="body" className="min-h-[136px] shadow-none" maxLength={2000}
          value={body} onValueChange={setBody} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="ticket-file">انتخاب فایل</Label>
        <label className="relative grid min-h-44 cursor-pointer place-content-center justify-items-center gap-2 rounded-lg border border-dashed border-muted-foreground/60 p-4 text-center text-xs focus-within:ring-2 focus-within:ring-ring"
          onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); chooseFile(event.dataTransfer.files[0]); }}>
          <input id="ticket-file" type="file" accept={ticketAttachmentTypes.join(",")} className="sr-only"
            onChange={event => { chooseFile(event.target.files?.[0]); event.target.value = ""; }} />
          <CloudUploadIcon aria-hidden className="size-6 text-muted-foreground" />
          <span className="wrap-anywhere">{file?.name ?? <><span className="text-primary">برای آپلود کلیک کنید</span> یا بکشید و رها کنید</>}</span>
        </label>
        {(file || fileError) && <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => chooseFile()}>حذف فایل</Button>}
        {fileError && <p role="alert" className="text-sm text-destructive">{fileError}</p>}
      </div>
      {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        <Button asChild variant="outline" className="h-11 bg-transparent shadow-none max-md:flex-1">
          <Link href="/dashboard/support/tickets">انصراف</Link>
        </Button>
        <Button type="submit" className="h-11 shadow-none max-md:flex-1" loading={pending} disabled={Boolean(fileError)}>ثبت تیکت</Button>
      </div>
    </form>
  );
}
