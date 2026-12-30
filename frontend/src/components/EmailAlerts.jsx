import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../api/axios.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "./ui/dropdown-menu.jsx";
import { Check, PaperPlane } from "./icons.js";
import { outlineButton } from "./styles.js";
import { cn } from "@/lib/utils";

const TOPICS = [
  ["applications", "Results and interviews", "Sent right away"],
  ["queries", "Query replies", "Sent right away"],
  ["drives", "New drives and deadlines", "Once a day"],
  ["notices", "Notices and events", "Once a day"],
];

// Which updates also arrive by email. Every change is saved at once.
export default function EmailAlerts() {
  const settings = usePagedQuery("/student/email-alerts"), [params] = useSearchParams();
  const [open, setOpen] = useState(params.has("emails")), [changed, setChanged] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const data = changed || settings.data;

  async function toggle(topic, on) {
    if (busy) return;
    const before = data, topics = { ...data.topics, [topic]: on };
    setBusy(true); setError(""); setChanged({ ...data, topics });
    try { setChanged((await API.put("/student/email-alerts", topics)).data); }
    catch { setChanged(before); setError("Not saved. Please try again."); }
    finally { setBusy(false); }
  }

  return <DropdownMenu open={open} onOpenChange={setOpen}>
    <DropdownMenuTrigger className={outlineButton}><PaperPlane weight="fill" className="h-4 w-4" />Email alerts</DropdownMenuTrigger>
    <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className="w-[300px] max-w-[calc(100vw-24px)] rounded-xl p-2">
      {settings.error ? <p role="alert" className="p-2 text-[14px] leading-5">{settings.error} <button type="button" onClick={settings.refresh} className="underline underline-offset-4">Try again</button></p>
        : !data ? <p role="status" className="p-2 text-[14px] leading-5 text-muted-foreground">Loading…</p> : <>
          <p className="break-words px-2 pb-2 pt-1 text-[13px] leading-5 text-muted-foreground">{data.enabled ? `Sent to ${data.email}` : "Your college hasn’t turned emails on yet. Your choices are kept for when it does."}</p>
          {TOPICS.map(([topic, label, hint]) => { const on = data.topics[topic]; return <DropdownMenuCheckboxItem key={topic} checked={on} onSelect={event => event.preventDefault()} onCheckedChange={next => toggle(topic, next)} className="gap-3 rounded-lg px-2 py-2 [&>span:first-child]:hidden">
            <span aria-hidden="true" className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-md border", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{on && <Check weight="bold" className="h-3 w-3" />}</span>
            <span className="text-[14px] leading-5">{label}<span className="block text-[13px] text-muted-foreground">{hint}</span></span></DropdownMenuCheckboxItem>; })}
          {error && <p role="alert" className="p-2 text-[13px] text-destructive">{error}</p>}
        </>}
    </DropdownMenuContent>
  </DropdownMenu>;
}
