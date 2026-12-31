import { useState } from "react";
import DetailDrawer from "./DetailDrawer.jsx";
import { primaryButton, secondaryButton } from "./styles.js";
import { cn } from "@/lib/utils";

// A form in the side panel. `note` sits beside the buttons until there is an error to show.
export default function FormDrawer({ id, title, kicker, note = "Students it applies to are notified.", save, body, onClose, onSaved, submit, children }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function send(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try { await save(body()); onSaved(); }
    catch (failure) { setError(failure.response?.data?.message || (failure instanceof RangeError ? failure.message : "This could not be saved. Try again.")); setBusy(false); }
  }
  return <DetailDrawer labelledBy={`${id}-title`} busy={busy} onClose={onClose} closeLabel="Close" kicker={kicker} title={title}>
    <form id={id} noValidate onSubmit={send} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6"><fieldset disabled={busy} className="space-y-4">{children}</fieldset></form>
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 sm:px-6"><p role={error ? "alert" : undefined} className={cn("min-w-0 flex-1 basis-52 text-[13px] leading-5", error ? "text-destructive" : "text-muted-foreground")}>{error || note}</p><div className="flex gap-1.5"><button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>Cancel</button><button form={id} disabled={busy} className={primaryButton}>{busy ? "Saving…" : submit}</button></div></footer>
  </DetailDrawer>;
}
