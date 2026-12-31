import { useState } from "react";
import BlockDialog from "../components/attendance/BlockDialog.jsx";
import RulesDialog from "../components/attendance/RulesDialog.jsx";
import StatusMark from "../components/attendance/StatusMark.jsx";
import StudentStatusDrawer from "../components/attendance/StudentStatusDrawer.jsx";
import FilterBar from "../components/FilterBar.jsx";
import FilterSelect from "../components/FilterSelect.jsx";
import Navbar from "../components/Navbar.jsx";
import Notice from "../components/Notice.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import SaveBar from "../components/SaveBar.jsx";
import Segmented from "../components/Segmented.jsx";
import { Sliders } from "../components/icons.js";
import { filterInput, outlineButton, page as pageLayout, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useAuth from "../auth/useAuth.js";
import useAcademicPrograms from "../hooks/useAcademicPrograms.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useFitRows from "../hooks/useFitRows.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import { cn } from "@/lib/utils";
import { branchLabel } from "../utils/academics.js";
import { blockLength } from "../utils/attendance.js";
import { plural } from "../utils/overview.js";

const label = "text-[12px] leading-5 text-muted-foreground lg:sr-only";
const columns = "lg:grid-cols-[20px_minmax(0,1.4fr)_minmax(0,1.1fr)_72px_80px_minmax(120px,0.7fr)_minmax(0,1.2fr)_92px]";

function Row({ entry, rules, selected, onSelect, onOpen, onBlock }) {
  const blocked = entry.status === "BLOCKED", name = entry.name || entry.email, limit = Math.max(rules.suggestAt, 1);
  return <li className={cn("group relative grid grid-cols-3 items-center gap-x-4 gap-y-3 px-4 py-3 transition-colors hover:bg-muted/60 lg:gap-x-6 lg:py-1.5", columns, selected && "bg-muted/60")}>
    <input type="checkbox" aria-label={`Select ${name}`} checked={selected} onChange={onSelect} className="relative z-10 h-4 w-4 accent-primary max-lg:absolute max-lg:right-4 max-lg:top-5" />
    <div className="col-span-3 min-w-0 pr-8 lg:col-span-1 lg:pr-0"><h2 className="truncate text-[14px] font-normal leading-5"><button type="button" aria-haspopup="dialog" onClick={onOpen} className="max-w-full truncate text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring">{name}</button></h2><p className="truncate text-[13px] leading-5 text-muted-foreground">{entry.enrollmentNo || entry.email}{entry.disabled ? " · No access" : ""}</p></div>
    <dl className="contents">
      <div className="col-span-3 min-w-0 lg:col-span-1"><dt className="sr-only">Course and class</dt><dd className="truncate text-[14px] leading-5">{[entry.branch && branchLabel(entry.branch), entry.passingYear].filter(Boolean).join(" · ") || "—"}</dd></div>
      <div><dt className={label}>Applied</dt><dd className="text-[14px] leading-5">{entry.applied}</dd></div>
      <div><dt className={label}>Attended</dt><dd className="text-[14px] leading-5">{entry.attended}</dd></div>
      <div><dt className={label}>Missed</dt><dd className="flex items-center gap-3 text-[14px] leading-5"><span className="w-4">{entry.missed}</span>
        <span title={`${entry.misses} of ${limit} misses before a block is suggested`} className="flex gap-1"><span className="sr-only">{entry.misses} of {limit} before a block is suggested</span>{Array.from({ length: Math.min(limit, 10) }, (_, index) => <span key={index} aria-hidden="true" className={cn("h-2.5 w-2.5 rounded-[3px]", index < entry.misses ? `tone-${entry.misses >= rules.suggestAt ? "coral" : "amber"} tone-fill` : "bg-border")} />)}</span></dd></div>
      <div className="col-span-2 min-w-0 lg:col-span-1"><dt className="sr-only">Status</dt><dd className="flex min-w-0 items-center gap-2"><StatusMark status={entry.status} />{entry.block && <span title={entry.block.reason} className="truncate text-[13px] text-muted-foreground">{blockLength(entry.block)}</span>}</dd></div>
    </dl>
    <button type="button" aria-label={`${blocked ? "Unblock" : "Block"} ${name}`} onClick={onBlock} className={cn(secondaryButton, "relative z-10 justify-self-end px-3")}>{blocked ? "Unblock" : "Block"}</button>
  </li>;
}

export default function AdminStatus() {
  const { user } = useAuth(), { programs } = useAcademicPrograms();
  const [filters, setFilters] = useState({ search: "", passingYear: "", branch: "", status: "" }), [page, setPage] = useState(1), [chosen, setChosen] = useState({});
  const [open, setOpen] = useState(null), [action, setAction] = useState(null), [rulesOpen, setRulesOpen] = useState(false), [notice, setNotice] = useState("");
  const search = useDebouncedValue(filters.search), year = useDebouncedValue(filters.passingYear);
  const limit = useFitRows(47, 250, 12), list = usePagedQuery("/participation/students", { ...filters, search, passingYear: /^\d{4}$/.test(year) ? year : "", page, limit });
  const data = list.data, known = data || list.last, loading = list.loading || search !== filters.search || year !== filters.passingYear, changed = Boolean(filters.search || filters.passingYear || filters.branch || filters.status);
  const picked = Object.values(chosen), rules = known?.rules, count = status => known ? ` ${(status ? known.counts[status] || 0 : known.all).toLocaleString("en-IN")}` : "";
  const filter = patch => { setFilters(old => ({ ...old, ...patch })); setPage(1); setChosen({}); };
  const toggle = entry => setChosen(({ [entry._id]: old, ...rest }) => old ? rest : { ...rest, [entry._id]: entry });
  const allShown = data?.entries.length > 0 && data.entries.every(entry => chosen[entry._id]);
  function finished(message) { setAction(null); setRulesOpen(false); setOpen(null); setChosen({}); setNotice(message); list.refresh(); }

  return <div className="app-shell"><Navbar />
    <main className={pageLayout}>
      <PageHeader title="Student status" kicker={known?.counts.SUGGESTED ? `${plural(known.counts.SUGGESTED, "student")} to review` : ""}>
        <Segmented label="Status" className="max-sm:w-full" value={filters.status} onChange={status => filter({ status })} options={[["", `All${count("")}`], ["SUGGESTED", `Block suggested${count("SUGGESTED")}`], ["BLOCKED", `Blocked${count("BLOCKED")}`], ["WARNING", `Warning${count("WARNING")}`], ["CLEAR", `Clear${count("CLEAR")}`]]} />
        <button type="button" disabled={!rules} onClick={() => setRulesOpen(true)} className={cn(outlineButton, "max-sm:w-full sm:ml-3")}><Sliders weight="bold" className="h-4 w-4" />Rules</button>
      </PageHeader>
      <FilterBar label="Student filters" search={filters.search} onSearch={value => filter({ search: value })} placeholder="Name, email or roll number" changed={changed} onReset={() => filter({ search: "", passingYear: "", branch: "", status: "" })} className="mb-1.5">
        <input aria-label="Graduating year" inputMode="numeric" maxLength={4} value={filters.passingYear} onChange={event => filter({ passingYear: event.target.value.replace(/\D/g, "") })} placeholder="Graduating year" className={cn(filterInput, "lg:w-36")} />
        <FilterSelect label="Branch" value={filters.branch} options={[["", "All branches"], ...[...new Set(programs.flatMap(program => program.branches))].map(value => [value, branchLabel(value)])]} onChange={branch => filter({ branch })} className="w-full lg:w-auto" />
      </FilterBar>
      {list.error && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{list.error} <button type="button" onClick={list.refresh} className="underline">Try again</button></p>}
      {notice && <Notice onDismiss={() => setNotice("")}>{notice}</Notice>}
      {(loading || data?.entries.length > 0) && <div className={cn("hidden shrink-0 items-center gap-x-6 px-4 pb-1 pt-2 text-[12px] text-muted-foreground lg:grid", columns)}><input type="checkbox" aria-label="Select everyone on this page" disabled={!data} checked={Boolean(allShown)} onChange={() => setChosen(old => { const next = { ...old }; for (const entry of data.entries) if (allShown) delete next[entry._id]; else next[entry._id] = entry; return next; })} className="h-4 w-4 accent-primary" /><span>Student</span><span>Branch and class</span><span>Applied</span><span>Attended</span><span>Missed</span><span>Status</span></div>}
      <section aria-label="Students" className="fill rounded-xl bg-card" aria-busy={loading}>
        {loading ? <div role="status" className="grid gap-1.5 p-4"><span className="sr-only">Loading students…</span>{Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="h-9" />)}</div>
          : data?.entries.length > 0 ? <ul className="divide-y divide-border">{data.entries.map(entry => <Row key={entry._id} entry={entry} rules={rules} selected={Boolean(chosen[entry._id])} onSelect={() => toggle(entry)} onOpen={() => setOpen(entry)} onBlock={() => setAction({ students: [entry], unblock: entry.status === "BLOCKED" })} />)}</ul>
            : !list.error && <div className="px-6 py-12 text-center"><h2 className="text-[18px] font-normal tracking-[-0.02em]">{changed ? "No students here" : "No students yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{changed ? "Try another status or filter." : "Students appear here after they sign in."}</p></div>}
      </section>
      {!loading && (data?.pages || 1) > 1 && <Pagination data={data} page={page} onPage={next => { setPage(next); window.scrollTo({ top: 0 }); }} loading={Boolean(list.error)} label="students" />}
      {picked.length > 0 && <SaveBar message={`${plural(picked.length, "student")} selected`}><button type="button" onClick={() => setChosen({})} className={secondaryButton}>Clear</button><button type="button" disabled={!picked.some(entry => entry.status === "BLOCKED")} onClick={() => setAction({ students: picked, unblock: true })} className={secondaryButton}>Unblock</button><button type="button" disabled={!picked.some(entry => entry.status !== "BLOCKED") || picked.length > 200} onClick={() => setAction({ students: picked })} className={primaryButton}>Block</button></SaveBar>}
    </main>
    {open && <StudentStatusDrawer entry={open} onClose={() => setOpen(null)} onBlock={unblock => setAction({ students: [open], unblock })} />}
    {action && <BlockDialog students={action.students.map(({ _id, name, email }) => ({ _id, name: name || email }))} unblock={action.unblock} drives={rules?.drives} onClose={() => setAction(null)} onDone={finished} />}
    {rulesOpen && <RulesDialog rules={rules} canEdit={user.role === "super_admin"} onClose={() => setRulesOpen(false)} onSaved={finished} />}
  </div>;
}
