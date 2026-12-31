import { useState } from "react";
import API from "../api/axios.js";
import useAuth from "../auth/useAuth.js";
import useBatch from "../batch/useBatch.js";
import FilterBar from "../components/FilterBar.jsx";
import Navbar from "../components/Navbar.jsx";
import Notice from "../components/Notice.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import PlacedDialog from "../components/placed/PlacedDialog.jsx";
import PlacedPhoto from "../components/placed/PlacedPhoto.jsx";
import { Pencil, Plus, Trash } from "../components/icons.js";
import { focusRing, page as pageLayout, primaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import { cn } from "@/lib/utils";
import { branchLabel } from "../utils/academics.js";
import { plural } from "../utils/overview.js";
import { hasPermission } from "../utils/permissions.js";

const grid = "grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";
const tool = cn("flex h-9 w-9 items-center justify-center rounded-lg bg-card shadow-panel transition hover:bg-muted disabled:opacity-40", focusRing);

function Card({ person, busy, onEdit, onRemove }) {
  return <li className="relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-card">
    <PlacedPhoto name={person.name} src={person.photo} size={480} className="aspect-[1/0.92] w-full text-[44px]" />
    <div className="flex min-w-0 flex-1 flex-col p-3"><h2 title={person.name} className="truncate text-[15px] font-medium leading-5">{person.name}</h2><p title={person.company} className="mt-0.5 truncate text-[13px] leading-5">{person.company}</p>
      <p className="mt-2 flex items-center gap-2 text-[13px] leading-5"><span className="min-w-0 truncate text-muted-foreground">{branchLabel(person.branch)}</span><span title={person.package} className="tone-green tone-tint ml-auto max-w-[70%] shrink-0 truncate rounded-md px-2 py-0.5 font-medium"><span className="text-foreground">{person.package}</span></span></p></div>
    {onEdit && <div className="absolute right-2 top-2 flex gap-1.5"><button type="button" aria-label={`Edit ${person.name}`} disabled={busy} onClick={onEdit} className={tool}><Pencil weight="fill" className="h-4 w-4" /></button><button type="button" aria-label={`Remove ${person.name}`} disabled={busy} onClick={onRemove} className={cn(tool, "text-destructive")}><Trash weight="fill" className="h-4 w-4" /></button></div>}
  </li>;
}

// The same page for everyone; the placement team also gets the buttons.
export default function PlacedStudents() {
  const { user } = useAuth(), { batch } = useBatch(), manage = hasPermission(user, "updates.manage");
  const [text, setText] = useState(""), search = useDebouncedValue(text), [page, setPage] = useState(1), [dialog, setDialog] = useState(null), [busy, setBusy] = useState(false), [message, setMessage] = useState(null);
  const list = usePagedQuery("/placed", { search, page, limit: 24, ...(batch ? { passingYear: batch } : {}) }), data = list.data, loading = list.loading || search !== text;
  function finished(done) { setDialog(null); setMessage({ text: done }); list.refresh(); }
  async function remove(person) {
    if (!window.confirm(`Remove ${person.name} from placed students?`)) return;
    setBusy(true); setMessage(null);
    try { await API.delete(`/placed/${person._id}`); if (data?.entries.length === 1 && page > 1) setPage(page - 1); finished(`${person.name} removed.`); }
    catch (error) { setMessage({ text: error.response?.data?.message || "That didn’t work. Try again.", error: true }); }
    finally { setBusy(false); }
  }
  return <div className="app-shell"><Navbar />
    <main className={pageLayout}>
      <PageHeader title="Placed students" kicker={!search && list.last?.total ? plural(list.last.total, "student") : ""}>{manage && <button type="button" onClick={() => setDialog({})} className={primaryButton}><Plus weight="bold" className="h-4 w-4" />Add student</button>}</PageHeader>
      <FilterBar label="Find placed students" search={text} onSearch={value => { setText(value); setPage(1); }} placeholder="Name, company or branch" className="mb-3.5" />
      {list.error && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{list.error} <button type="button" onClick={list.refresh} className="underline">Try again</button></p>}
      {message?.error ? <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{message.text}</p> : message && <Notice onDismiss={() => setMessage(null)}>{message.text}</Notice>}
      <section aria-label="Placed students" aria-busy={loading} className="fill -mx-2 px-2 pb-3">
        {loading ? <div role="status" className={grid}><span className="sr-only">Loading placed students…</span>{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-[280px] rounded-xl" />)}</div>
          : data?.entries.length > 0 ? <ul className={grid}>{data.entries.map(person => <Card key={person._id} person={person} busy={busy} onEdit={manage ? () => setDialog({ entry: person }) : undefined} onRemove={() => remove(person)} />)}</ul>
            : !list.error && <div className="rounded-xl bg-card px-6 py-12 text-center"><h2 className="text-[18px] font-normal tracking-[-0.02em]">{search ? "No match" : batch ? "No one from this batch yet" : "No one here yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{search ? "Try another name, company or branch." : manage ? "Add a placed student. They also appear on every student’s Overview." : "Placed students will appear here."}</p></div>}
      </section>
      {!loading && (data?.pages || 1) > 1 && <Pagination data={data} page={page} onPage={next => { setPage(next); window.scrollTo({ top: 0 }); }} loading={Boolean(list.error)} label="students" />}
    </main>
    {dialog && <PlacedDialog entry={dialog.entry} canPick={hasPermission(user, "applications.view")} onClose={() => setDialog(null)} onDone={finished} />}
  </div>;
}
