import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../api/axios.js";
import useAuth from "../auth/useAuth.js";
import useBatch from "../batch/useBatch.js";
import FilterSelect from "../components/FilterSelect.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Segmented from "../components/Segmented.jsx";
import QueryLayout from "../components/queries/QueryLayout.jsx";
import QueryStatus from "../components/queries/QueryStatus.jsx";
import QueryThread from "../components/queries/QueryThread.jsx";
import { Chat, Check, Lock, Search } from "../components/icons.js";
import { field, filterInput, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useFitRows from "../hooks/useFitRows.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import useQueryRecord from "../hooks/useQueryRecord.js";
import { cn } from "@/lib/utils";
import { branchLabel } from "../utils/academics.js";
import { categoryLabel, queryCategories, queryClosed, queryReference } from "../utils/support.js";

function Assign({ query, handlers, me, busy, onAssign }) {
  const current = query.assignee || "", [choice, setChoice] = useState(current), [note, setNote] = useState("");
  const changed = choice !== current;
  if (queryClosed(query)) return <p className="text-[13px] leading-5 text-muted-foreground">{query.assigneeName ? `Handled by ${query.assigneeName}` : "Not assigned"}</p>;
  return <div className="flex flex-wrap items-center gap-1.5">
    <FilterSelect label="Assigned to" value={choice} onChange={setChoice} options={[["", "Unassigned"], ...(current && !handlers.some(admin => admin._id === current) ? [[current, query.assigneeName]] : []), ...handlers.map(admin => [admin._id, admin._id === me ? `${admin.name} (you)` : admin.name])]} className="max-w-[220px]" />
    {changed && <><input aria-label="Note for the assignee" value={note} maxLength={1000} onChange={event => setNote(event.target.value)} placeholder="Note for them, optional" className={cn(filterInput, "w-52 placeholder:text-muted-foreground")} /><button type="button" disabled={busy} onClick={() => onAssign(choice || null, note)} className={primaryButton}>{choice ? "Assign" : "Unassign"}</button><button type="button" disabled={busy} onClick={() => setChoice(current)} className={secondaryButton}>Cancel</button></>}
  </div>;
}

function Conversation({ id, me, handlers, onChanged }) {
  const { query, error: loadError, refresh, setSaved } = useQueryRecord("/admin/queries", id);
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function run(request) {
    if (busy) return;
    setBusy(true); setError("");
    try { const { data } = await request(); setSaved(data); onChanged(); return true; }
    catch (failure) { setError(failure.response?.data?.message || "That didn’t work. Try again."); if (failure.response?.status === 409) { refresh(); onChanged(); } }
    finally { setBusy(false); }
  }
  if (loadError) return <p role="alert" className="p-4 text-[14px] text-destructive">{loadError} <button type="button" onClick={refresh} className="underline">Try again</button></p>;
  if (!query) return <div role="status" className="space-y-3 p-4"><span className="sr-only">Loading query…</span><Skeleton className="h-6 w-1/2" /><Skeleton className="h-24" /></div>;
  const student = query.student || {}, closed = queryClosed(query), ready = message.trim().length >= 2;
  const act = async action => { if (await run(() => API.post(`/admin/queries/${id}/responses`, { revision: query.revision, action, message }))) setMessage(""); };
  return <>
    <header className="flex shrink-0 flex-wrap items-start justify-between gap-x-6 gap-y-2 border-b border-border px-4 py-3">
      <div className="min-w-0 flex-1 basis-72"><h2 className="break-words text-[18px] leading-6 tracking-[-0.02em]">{query.subject}</h2>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[12px] leading-5 text-muted-foreground"><QueryStatus status={query.status} staff /><span>{[queryReference(query), categoryLabel(query.category), query.company?.companyName].filter(Boolean).join(" · ")}</span></p>
        <p className="break-words text-[13px] leading-5">{[query.studentName, student.enrollmentNo, [student.course, student.branch && branchLabel(student.branch)].filter(Boolean).join(" "), student.passingYear && `Class of ${student.passingYear}`].filter(Boolean).join(" · ")} <span className="text-muted-foreground">{[query.studentEmail, student.contactNo].filter(Boolean).join(" · ")}</span></p></div>
      <Assign key={`${query.assignee}:${query.revision}`} query={query} handlers={handlers} me={me} busy={busy} onAssign={(assignee, note) => run(() => API.put(`/admin/queries/${id}/assignee`, { revision: query.revision, assignee, note }))} />
    </header>
    <QueryThread query={query} staff />
    <div className="shrink-0 border-t border-border p-3">
      <label className="sr-only" htmlFor="staff-reply">Message</label>
      <textarea id="staff-reply" rows={2} maxLength={3000} disabled={busy} value={message} onChange={event => { setMessage(event.target.value); setError(""); }} placeholder={closed ? "Say why you’re reopening this, or leave a private note" : "Write to the student. The same message is used to reply, solve or reject"} className={cn(field, "resize-none")} />
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        {closed ? <button type="button" disabled={busy || !ready} onClick={() => act("REOPEN")} className={primaryButton}>Reopen query</button> : <>
          <button type="button" disabled={busy || !ready} onClick={() => act("REPLY")} className={primaryButton}><Chat weight="fill" className="h-4 w-4" />Reply</button>
          <button type="button" disabled={busy || !ready} onClick={() => act("RESOLVE")} className={cn(primaryButton, "bg-brand text-brand-foreground")}><Check weight="bold" className="h-4 w-4" />Reply and solve</button>
          <button type="button" disabled={busy || !ready} onClick={() => act("REJECT")} className={cn(secondaryButton, "text-destructive")}>Reject</button></>}
        <button type="button" disabled={busy || !ready} onClick={() => act("NOTE")} title="Only admins see private notes" className={cn(secondaryButton, "sm:ml-auto")}><Lock weight="fill" className="h-3.5 w-3.5" />Save as private note</button>
      </div>
      {error && <p role="alert" className="mt-2 text-[13px] leading-5 text-destructive">{error}</p>}
    </div>
  </>;
}

export default function AdminQueries() {
  const { user } = useAuth(), { batch } = useBatch(), [params, setParams] = useSearchParams(), [now] = useState(() => Date.now()), [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ status: "OPEN", category: "", assignee: "" }), [search, setSearch] = useState("");
  const term = useDebouncedValue(search), limit = useFitRows(63, 250), list = usePagedQuery("/admin/queries", { ...filters, search: term, passingYear: batch, page, limit }, 30000), handlers = usePagedQuery("/admin/query-handlers");
  const data = list.data || list.last, open = params.get("open") || "", selected = open || data?.queries[0]?._id || "", show = value => setParams(value, { replace: true });
  const filter = patch => { setFilters(old => ({ ...old, ...patch })); setPage(1); show({}); };
  const count = status => data?.counts[status] ? ` ${data.counts[status]}` : "";
  return <QueryLayout staff list={list} selected={selected} opened={Boolean(open)} onSelect={id => show({ open: id })} onBack={() => show({})} page={page} onPage={next => { setPage(next); show({}); }} now={now}
    empty={filters.status === "OPEN" && !filters.category && !filters.assignee && !term ? "No query is waiting for a reply." : "No queries match."}
    header={<PageHeader title="Queries" kicker={data ? `${data.unassigned} unassigned, ${data.assignedToMe} with you` : ""}>
      <Segmented label="Status" className="max-sm:w-full" value={filters.status} onChange={status => filter({ status })} options={[["OPEN", `Needs a reply${count("OPEN")}`], ["ANSWERED", `Waiting for student${count("ANSWERED")}`], ["RESOLVED", "Solved"], ["REJECTED", "Rejected"], ["", "All"]]} /></PageHeader>}
    filters={<div className="flex shrink-0 flex-wrap gap-1.5 border-b border-border p-2">
      <label className="flex min-w-0 flex-1 basis-36 items-center gap-2 px-2"><Search weight="bold" aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="sr-only">Search queries</span><input type="search" value={search} maxLength={100} onChange={event => { setSearch(event.target.value); setPage(1); show({}); }} placeholder="Student or subject" className="h-9 w-full min-w-0 bg-transparent text-[13px] outline-none" /></label>
      <FilterSelect label="Assigned to" value={filters.assignee} onChange={assignee => filter({ assignee })} options={[["", "Anyone"], ["ME", "Me"], ["NONE", "Unassigned"], ...(handlers.data?.admins || []).filter(admin => admin._id !== user._id).map(admin => [admin._id, admin.name])]} className="h-9 max-w-[140px]" />
      <FilterSelect label="Topic" value={filters.category} onChange={category => filter({ category })} options={[["", "All topics"], ...queryCategories]} className="h-9" />
    </div>}>
    {selected ? <Conversation key={selected} id={selected} me={user._id} handlers={handlers.data?.admins || []} onChanged={() => { list.refresh(); show({ open: selected }); }} /> : <p className="m-auto p-8 text-[14px] text-muted-foreground">{data ? "Pick a query to read and answer it." : ""}</p>}
  </QueryLayout>;
}
