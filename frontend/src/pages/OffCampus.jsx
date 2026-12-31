import { useState } from "react";
import API from "../api/axios.js";
import useAuth from "../auth/useAuth.js";
import useBatch from "../batch/useBatch.js";
import FilterBar from "../components/FilterBar.jsx";
import Navbar from "../components/Navbar.jsx";
import Notice from "../components/Notice.jsx";
import OffCampusForm from "../components/offcampus/OffCampusForm.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import { ArrowUpRight, Pencil, Plus, Trash } from "../components/icons.js";
import { focusRing, iconButton, page as pageLayout, primaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import { cn } from "@/lib/utils";
import { branchLabel } from "../utils/academics.js";
import { siteName } from "../utils/offCampus.js";
import { initials, plural } from "../utils/overview.js";
import { hasPermission } from "../utils/permissions.js";
import { toneFor } from "../utils/placed.js";
import { audienceLabel, audienceOf } from "../utils/support.js";

const grid = "grid gap-3.5 md:grid-cols-2 xl:grid-cols-3";
const day = value => new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
function audienceText(entry) {
  const audience = audienceOf(entry), text = audienceLabel({ ...audience, branches: audience.branches.map(branchLabel) });
  return text === "All students" ? text : `For ${text}`;
}

function Card({ entry, ended, busy, onEdit, onRemove }) {
  const [open, setOpen] = useState(false), long = entry.details.length > 110 || entry.details.includes("\n");
  return <li className="flex min-w-0 flex-col rounded-xl bg-card p-4">
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className={`tone-${toneFor(entry.company)} tone-tint flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[15px] font-medium`}>{initials(entry.company)}</span>
      <div className="min-w-0 flex-1"><h2 title={entry.company} className="truncate text-[15px] font-medium leading-[22px]">{entry.company}</h2><p title={entry.role} className="truncate text-[13px] leading-5 text-muted-foreground">{entry.role || siteName(entry.link)}</p></div>
      {entry.package && <span title={entry.package} className="tone-green tone-tint max-w-[45%] shrink-0 truncate rounded-md px-2 py-0.5 text-[13px] font-medium leading-5"><span className="text-foreground">{entry.package}</span></span>}
    </div>
    {entry.details && <div className="mt-3 text-[13px] leading-5"><p className={cn("whitespace-pre-line break-words", !open && "line-clamp-2")}>{entry.details}</p>{long && <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className={cn("mt-0.5 rounded text-muted-foreground underline underline-offset-2", focusRing)}>{open ? "Less" : "More"}</button>}</div>}
    {onEdit && <p title={audienceText(entry)} className="mt-3 truncate text-[13px] leading-5 text-muted-foreground">{audienceText(entry)}</p>}
    <div className="mt-auto flex items-center gap-1 pt-3.5">
      <span className="min-w-0 flex-1 truncate text-[13px] leading-5">{entry.lastDate ? `${ended ? "Ended" : "Apply by"} ${day(entry.lastDate)}` : <span className="text-muted-foreground">No last date</span>}</span>
      {onEdit && <><button type="button" aria-label={`Edit ${entry.company}`} disabled={busy} onClick={onEdit} className={iconButton}><Pencil weight="fill" className="h-4 w-4" /></button><button type="button" aria-label={`Delete ${entry.company}`} disabled={busy} onClick={onRemove} className={cn(iconButton, "text-destructive")}><Trash weight="fill" className="h-4 w-4" /></button></>}
      <a href={entry.link} target="_blank" rel="noopener noreferrer" title={siteName(entry.link)} aria-label={`${onEdit ? "Open link for" : "Apply to"} ${entry.company} on ${siteName(entry.link)}, new tab`} className={primaryButton}>{onEdit ? "Open" : "Apply"}<ArrowUpRight weight="bold" className="h-3.5 w-3.5" /></a>
    </div>
  </li>;
}

// The same page for everyone. Applying happens on the company's site, so nothing here is tracked.
export default function OffCampus() {
  const { user } = useAuth(), { batch } = useBatch(), manage = hasPermission(user, "companies.manage");
  const [text, setText] = useState(""), search = useDebouncedValue(text), [page, setPage] = useState(1), [show, setShow] = useState(""), [form, setForm] = useState(null), [busy, setBusy] = useState(false), [message, setMessage] = useState(null);
  const list = usePagedQuery("/off-campus", { search, page, limit: 24, ...(manage ? { show, passingYear: batch } : {}) }), data = list.data, loading = list.loading || search !== text;
  function finished(done) { setForm(null); setMessage({ text: done }); list.refresh(); }
  async function remove(entry) {
    if (!window.confirm(`Delete ${entry.company} from off-campus?`)) return;
    setBusy(true); setMessage(null);
    try { await API.delete(`/off-campus/${entry._id}`); if (data?.entries.length === 1 && page > 1) setPage(page - 1); finished(`${entry.company} deleted.`); }
    catch (error) { setMessage({ text: error.response?.data?.message || "That didn’t work. Try again.", error: true }); }
    finally { setBusy(false); }
  }
  return <div className="app-shell"><Navbar />
    <main className={pageLayout}>
      <PageHeader title="Off-campus" kicker={manage ? !search && data ? plural(data.total, "company", "companies") : "" : "Apply on the company’s own site"}>{manage && <>
        <div role="group" aria-label="Show" className="flex gap-0.5">{[["", "Open"], ["ENDED", "Ended"]].map(([key, label]) => <button key={key} type="button" aria-pressed={show === key} onClick={() => { setShow(key); setPage(1); }} className={cn("rounded-lg px-3 py-2 text-[13px] leading-5 transition-colors", focusRing, show === key ? "bg-primary text-primary-foreground" : "hover:bg-card")}>{label}</button>)}</div>
        <button type="button" onClick={() => setForm({})} className={primaryButton}><Plus weight="bold" className="h-4 w-4" />Add company</button></>}</PageHeader>
      <FilterBar label="Find off-campus companies" search={text} onSearch={value => { setText(value); setPage(1); }} placeholder="Company or role" className="mb-3.5" />
      {list.error && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{list.error} <button type="button" onClick={list.refresh} className="underline">Try again</button></p>}
      {message?.error ? <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{message.text}</p> : message && <Notice onDismiss={() => setMessage(null)}>{message.text}</Notice>}
      <section aria-label="Off-campus companies" aria-busy={loading} className="fill -mx-2 px-2 pb-3">
        {loading ? <div role="status" className={grid}><span className="sr-only">Loading off-campus companies…</span>{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-[150px] rounded-xl" />)}</div>
          : data?.entries.length > 0 ? <ul className={grid}>{data.entries.map(entry => <Card key={entry._id} entry={entry} ended={show === "ENDED"} busy={busy} onEdit={manage ? () => setForm({ entry }) : undefined} onRemove={() => remove(entry)} />)}</ul>
            : !list.error && <div className="rounded-xl bg-card px-6 py-12 text-center"><h2 className="text-[18px] font-normal tracking-[-0.02em]">{search ? "No match" : show ? "Nothing has ended" : "No off-campus companies yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{search ? "Try another company or role." : show ? "Companies move here after their last date." : manage ? "Add a company and its link. Students apply on its site." : "New ones will appear here."}</p></div>}
      </section>
      {!loading && (data?.pages || 1) > 1 && <Pagination data={data} page={page} onPage={next => { setPage(next); window.scrollTo({ top: 0 }); }} loading={Boolean(list.error)} label="companies" />}
    </main>
    {form && <OffCampusForm entry={form.entry} onClose={() => setForm(null)} onSaved={finished} />}
  </div>;
}
