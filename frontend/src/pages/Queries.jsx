import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../api/axios.js";
import PageHeader from "../components/PageHeader.jsx";
import Segmented from "../components/Segmented.jsx";
import QueryForm from "../components/queries/QueryForm.jsx";
import QueryLayout from "../components/queries/QueryLayout.jsx";
import QueryStatus from "../components/queries/QueryStatus.jsx";
import QueryThread from "../components/queries/QueryThread.jsx";
import { Pencil, Plus, Trash } from "../components/icons.js";
import { field, iconButton, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useFitRows from "../hooks/useFitRows.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import useQueryRecord from "../hooks/useQueryRecord.js";
import { cn } from "@/lib/utils";
import { plural } from "../utils/overview.js";
import { categoryLabel, queryReference } from "../utils/support.js";

function Conversation({ id, onChanged, onDeleted }) {
  const { query, error: loadError, refresh, setSaved } = useQueryRecord("/student/queries", id);
  const [editing, setEditing] = useState(false), [confirming, setConfirming] = useState(false), [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function run(work) {
    setBusy(true); setError("");
    try { await work(); } catch (failure) { setError(failure.response?.data?.message || "That didn’t work. Try again."); if (failure.response?.status === 409) refresh(); }
    finally { setBusy(false); }
  }
  if (loadError) return <p role="alert" className="p-4 text-[14px] text-destructive">{loadError} <button type="button" onClick={refresh} className="underline">Try again</button></p>;
  if (!query) return <div role="status" className="space-y-3 p-4"><span className="sr-only">Loading query…</span><Skeleton className="h-6 w-1/2" /><Skeleton className="h-24" /></div>;
  if (editing && query.editable) return <QueryForm query={query} onCancel={() => setEditing(false)} onSaved={data => { setSaved(data); setEditing(false); onChanged(); }} />;
  const send = event => { event.preventDefault(); if (busy || message.trim().length < 2) return; run(async () => { const { data } = await API.post(`/student/queries/${id}/replies`, { revision: query.revision, message }); setSaved(data); setMessage(""); onChanged(); }); };
  return <>
    <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3">
      <div className="min-w-0"><h2 className="break-words text-[18px] leading-6 tracking-[-0.02em]">{query.subject}</h2><p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[12px] leading-5 text-muted-foreground"><QueryStatus status={query.status} /><span>{[queryReference(query), categoryLabel(query.category), query.company?.companyName, query.assigneeName && `With ${query.assigneeName}`].filter(Boolean).join(" · ")}</span></p></div>
      {confirming ? <div role="alertdialog" aria-label="Delete this query?" className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 text-[13px]"><span className="mr-1">Delete this query?</span><button type="button" autoFocus disabled={busy} onClick={() => setConfirming(false)} className={secondaryButton}>Keep it</button><button type="button" disabled={busy} onClick={() => run(async () => { await API.delete(`/student/queries/${id}`); onDeleted(); })} className={cn(primaryButton, "bg-destructive text-destructive-foreground")}>Delete</button></div>
        : <div className="flex shrink-0 gap-0.5">{query.editable && <button type="button" onClick={() => setEditing(true)} title="Edit" aria-label="Edit query" className={iconButton}><Pencil weight="fill" className="h-4 w-4" /></button>}<button type="button" onClick={() => setConfirming(true)} title="Delete" aria-label="Delete query" className={iconButton}><Trash weight="fill" className="h-4 w-4" /></button></div>}
    </header>
    <QueryThread query={query} />
    {query.status === "REJECTED" ? <p className="shrink-0 border-t border-border px-4 py-3 text-[13px] text-muted-foreground">This query was declined and is closed. Raise a new one if you still need help.</p>
      : <form onSubmit={send} className="shrink-0 border-t border-border p-3"><label className="sr-only" htmlFor="follow-up">Reply</label><div className="flex items-end gap-1.5"><textarea id="follow-up" rows={2} maxLength={3000} disabled={busy} value={message} onChange={event => { setMessage(event.target.value); setError(""); }} placeholder={query.status === "RESOLVED" ? "Not solved? Replying reopens this query" : "Add something or reply"} className={cn(field, "resize-none")} /><button disabled={busy || message.trim().length < 2} className={primaryButton}>{busy ? "Sending…" : "Send"}</button></div></form>}
    {error && <p role="alert" className="shrink-0 px-4 pb-3 text-[13px] text-destructive">{error}</p>}
  </>;
}

export default function Queries() {
  const [params, setParams] = useSearchParams(), [status, setStatus] = useState(""), [page, setPage] = useState(1), [now] = useState(() => Date.now());
  const limit = useFitRows(63, 200), list = usePagedQuery("/student/queries", { status, page, limit }, 60000);
  const data = list.data || list.last, asking = params.get("new") === "1", open = params.get("open") || "";
  const selected = open || data?.queries[0]?._id || "", show = value => setParams(value, { replace: true });
  const waiting = data?.counts.OPEN || 0, answered = data?.counts.ANSWERED || 0;
  const composing = asking || (data && !selected);
  return <QueryLayout list={list} selected={composing ? "" : selected} opened={Boolean(asking || open)} onSelect={id => show({ open: id })} onBack={() => show({})} page={page} onPage={setPage} now={now}
    empty={status ? "No queries here." : "Questions you send to the placement team are listed here with their replies."}
    header={<PageHeader title="Queries" kicker={data ? answered ? `${plural(answered, "reply", "replies")} to read` : waiting ? `${waiting} waiting for a reply` : "" : ""}>
      <Segmented label="Show queries" value={status} onChange={value => { setStatus(value); setPage(1); show({}); }} options={[["", "All"], ["ACTIVE", "Open"], ["CLOSED", "Closed"]]} />
      <button type="button" onClick={() => show({ new: "1" })} className={cn(primaryButton, "bg-brand text-brand-foreground")}><Plus weight="bold" className="h-4 w-4" />New query</button></PageHeader>}>
    {composing ? <QueryForm key={params.get("company") || "new"} companyId={params.get("company") || ""} about={params.get("about") === "attendance" ? "ATTENDANCE" : ""} onCancel={asking && data?.queries.length ? () => show({}) : null} onSaved={query => { setStatus(""); setPage(1); list.refresh(); show({ open: query._id }); }} />
      : selected ? <Conversation key={selected} id={selected} onChanged={list.refresh} onDeleted={() => { list.refresh(); show({}); }} /> : null}
  </QueryLayout>;
}
