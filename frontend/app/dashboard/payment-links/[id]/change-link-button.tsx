"use client";

import { useActionState, useId, useRef } from "react";
import { confirmPaymentLinkChange } from "../actions";

export function ChangeLinkButton({ id, kind, title, description }: {
  id: string; kind: "cancel" | "archive"; title: string; description: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [error, action, pending] = useActionState(confirmPaymentLinkChange.bind(null, id, kind), "");

  return (
    <>
      <button type="button" className={`btn btn-outline ${kind === "cancel" ? "border-error-content text-error-content hover:bg-error" : ""}`}
        onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
        {title}
      </button>
      <dialog ref={dialog} className="modal" aria-labelledby={heading} aria-describedby={`${heading}-description`}>
        <div className="modal-box">
          <h2 id={heading} className="text-lg font-bold">{title}</h2>
          <p id={`${heading}-description`} className="mt-2 text-sm leading-loose">{description}</p>
          {error && <p role="alert" className="alert alert-error mt-4 text-sm">{error}</p>}
          <div className="modal-action flex-wrap">
            <form method="dialog">
              <button className="btn">انصراف</button>
            </form>
            <form action={action}>
              <button type="submit" className="btn btn-secondary" disabled={pending}>
                {pending ? "در حال ذخیره…" : "تأیید"}
              </button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}
