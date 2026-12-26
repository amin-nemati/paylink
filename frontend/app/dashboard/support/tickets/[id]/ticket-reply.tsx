"use client";

import { useActionState, useState } from "react";
import { PaperclipIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ticketAttachmentTypes, ticketAttachmentLimit } from "@/lib/ticket-options";
import type { PanelActionState } from "../../../panel-form";
import { updateTicket } from "../../actions";

export function TicketReply({ id }: { id: string }) {
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File>();
  const [fileError, setFileError] = useState("");
  const [state, submit, pending] = useActionState(async (previous: PanelActionState, form: FormData) => {
    if (file) form.set("attachment", file);
    const result = await updateTicket(id, "reply", previous, form);
    if (result.success) {
      setBody("");
      setFile(undefined);
    }
    return result;
  }, {});

  function chooseFile(next?: File) {
    const invalid = next && (!next.size || next.size > ticketAttachmentLimit || !ticketAttachmentTypes.includes(next.type));
    setFileError(invalid ? "پیوست باید JPG، PNG یا PDF و حداکثر ۷۵۰ کیلوبایت باشد." : "");
    setFile(invalid ? undefined : next);
  }

  return <form action={submit} className="grid gap-3 border-t border-border pt-4">
    <Label htmlFor="ticket-reply">متن پاسخ</Label>
    <Textarea id="ticket-reply" name="body" placeholder="پیام خود را بنویسید…" maxLength={2000}
      value={body} onValueChange={setBody} disabled={pending} className="min-h-24 shadow-none" />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-ring has-disabled:cursor-default">
        <input type="file" className="sr-only" accept={ticketAttachmentTypes.join(",")} disabled={pending}
          onChange={event => { if (event.target.files?.[0]) chooseFile(event.target.files[0]); event.target.value = ""; }} />
        <PaperclipIcon aria-hidden className="size-4" /> پیوست فایل
      </label>
      <Button type="submit" className="shadow-none" loading={pending} disabled={Boolean(fileError) || (!body.trim() && !file)}>ثبت پاسخ</Button>
    </div>
    {(file || fileError) && <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
      {file && <span className="wrap-anywhere">{file.name}</span>}
      {fileError && <p role="alert" className="text-destructive">{fileError}</p>}
      <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => chooseFile()}>حذف فایل</Button>
    </div>}
    {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
    {state.success && <p role="status" className="sr-only">{state.success}</p>}
  </form>;
}
