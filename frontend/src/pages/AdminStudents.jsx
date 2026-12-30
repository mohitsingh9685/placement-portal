import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../api/axios.js";
import AccessMark from "../components/AccessMark.jsx";
import FilterBar from "../components/FilterBar.jsx";
import FilterSelect from "../components/FilterSelect.jsx";
import Navbar from "../components/Navbar.jsx";
import Notice from "../components/Notice.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import Segmented from "../components/Segmented.jsx";
import StudentEmailImport from "../components/StudentEmailImport.jsx";
import RosterStudentDialog from "../components/RosterStudentDialog.jsx";
import { Plus } from "../components/icons.js";
import { filterInput, page as pageLayout, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useAcademicPrograms from "../hooks/useAcademicPrograms.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useFitRows from "../hooks/useFitRows.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import useAuth from "../auth/useAuth.js";
import { cn } from "@/lib/utils";
import { branchLabel } from "../utils/academics.js";
import { initials, plural } from "../utils/overview.js";
import { hasPermission } from "../utils/permissions.js";

const label = "text-[12px] leading-5 text-muted-foreground lg:sr-only";
const columns = "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_72px_64px_minmax(0,0.8fr)_84px_92px]", viewColumns = "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_72px_64px_minmax(0,0.8fr)_84px]";

function StudentRow({ entry, canManage, busy, onOpen, onToggle }) {
  const student = entry.student, name = student?.name || entry.name, disabled = entry.isActive === false;
  return <li className={cn("group relative grid grid-cols-2 items-start gap-x-4 gap-y-3 px-4 py-3 transition-colors hover:bg-muted/60 lg:py-1.5 lg:items-center lg:gap-x-6", canManage ? columns : viewColumns)}>
    <div className="col-span-2 flex min-w-0 items-center gap-4 lg:col-span-1">
      <span aria-hidden="true" className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-[14px]", !student && "text-muted-foreground")}>{initials(name || entry.email)}</span>
      <div className="min-w-0 flex-1"><h2 className="truncate text-[14px] font-normal leading-5">{student ? <button type="button" aria-label={`View ${name || entry.email} details`} aria-haspopup="dialog" title={name || entry.email} onClick={onOpen} className="max-w-full truncate text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring">{name || entry.email}</button> : <span title={name || entry.email}>{name || entry.email}</span>}</h2>{name && <p title={entry.email} className="truncate text-[13px] leading-5 text-muted-foreground">{entry.email}</p>}</div>
    </div>
    <dl className="contents">
      <div className="min-w-0"><dt className={label}>Course and branch</dt><dd className="truncate text-[14px] leading-5">{student ? [student.course, student.branch && branchLabel(student.branch)].filter(Boolean).join(" · ") || "—" : entry.branch ? branchLabel(entry.branch) : "—"}</dd></div>
      <div className="min-w-0"><dt className={label}>Class of</dt><dd className="text-[14px] leading-5">{student?.passingYear || entry.passingYear || "—"}</dd></div>
      <div className="min-w-0"><dt className={label}>CGPA</dt><dd className="text-[14px] leading-5">{student?.cgpa ?? "—"}</dd></div>
      <div className="min-w-0"><dt className={label}>Profile</dt><dd className={cn("text-[14px] leading-5", !student?.profileCompleted && "text-muted-foreground")}>{!student ? "Not signed in yet" : student.profileCompleted ? "Complete" : "Incomplete"}</dd></div>
      <div className="self-center"><dt className="sr-only">Access</dt><dd><AccessMark disabled={disabled} /></dd></div>
    </dl>
    {canManage && <button type="button" aria-label={`${disabled ? "Enable" : "Disable"} access for ${entry.email}`} disabled={busy} onClick={onToggle} className={cn(secondaryButton, "relative z-10 justify-self-end px-3 py-2 text-[13px]")}>{disabled ? "Enable" : "Disable"}</button>}
  </li>;
}

export default function AdminStudents() {
  const { user } = useAuth(), [params, setParams] = useSearchParams();
  const { programs, error: programError, retry: retryPrograms } = useAcademicPrograms();
  const canManage = hasPermission(user, "students.manage");
  const [search, setSearch] = useState(""), [year, setYear] = useState(""), [branch, setBranch] = useState("");
  const [active, setActive] = useState(""), [page, setPage] = useState(1);
  const [actionError, setActionError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(null), adding = canManage && params.get("add") === "1";
  const setAdding = value => setParams(value ? { add: "1" } : {}, { replace: true });
  const term = useDebouncedValue(search), classOf = useDebouncedValue(year);
  const pageSize = useFitRows(47, 240, 12), list = usePagedQuery("/admin/roster", { page, limit: pageSize, search: term, passingYear: /^\d{4}$/.test(classOf) ? classOf : "", branch, active });
  const data = list.data, loading = list.loading || search !== term || year !== classOf;
  const branches = [...new Set(programs.flatMap(program => program.branches))], changed = Boolean(search || year || branch || active);
  const filter = setter => value => { setter(value); setPage(1); };
  function resetFilters() { setSearch(""); setYear(""); setBranch(""); setActive(""); setPage(1); }
  function imported() { setPage(1); list.refresh(); }
  async function update(entry) {
    if (busy) return;
    setBusy(true); setActionError(""); setNotice("");
    const isActive = entry.isActive === false;
    try {
      await API.patch(`/admin/roster/${entry._id}`, { revision: entry.revision || 0, isActive });
      if (data?.entries.length === 1 && page > 1) setPage(page - 1);
      list.refresh(); setNotice(`Access ${isActive ? "enabled" : "disabled"} for ${entry.email}.`);
    } catch (failure) { setActionError(failure.response?.data?.message || "Update failed. Refresh and try again."); }
    finally { setBusy(false); }
  }

  return <div className="app-shell"><Navbar />
    <main className={pageLayout}>
      <PageHeader title="Students" kicker={!data ? "" : changed ? `${plural(data.total, "student")} found` : `${plural(data.total, "student")} on the college list`}>
        <Segmented label="Access" className="max-sm:w-full" value={active} onChange={filter(setActive)} options={[["", "All"], ["true", "Active"], ["false", "Disabled"]]} />
        {canManage && <button type="button" onClick={() => setAdding(true)} className={cn(primaryButton, "bg-brand text-brand-foreground max-sm:w-full sm:ml-3")}><Plus weight="bold" className="h-4 w-4" />Add students</button>}
      </PageHeader>
      <FilterBar label="Student filters" search={search} onSearch={filter(setSearch)} placeholder="Name, email or roll number" changed={changed} onReset={resetFilters} className="mb-1.5">
        <input aria-label="Graduating year" inputMode="numeric" maxLength={4} value={year} onChange={event => filter(setYear)(event.target.value.replace(/\D/g, ""))} placeholder="Graduating year" className={cn(filterInput, "lg:w-36")} />
        <FilterSelect label="Branch" value={branch} options={[["", "All branches"], ...branches.map(value => [value, branchLabel(value)])]} onChange={filter(setBranch)} className="w-full lg:w-auto" />
      </FilterBar>
      {(list.error || actionError || programError) && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{actionError || list.error || programError}<button type="button" onClick={() => { setActionError(""); list.refresh(); if (programError) retryPrograms(); }} className="ml-3 underline">Refresh</button></p>}
      {notice && <Notice onDismiss={() => setNotice("")}>{notice}</Notice>}

      {(loading || data?.entries.length > 0) && <div aria-hidden="true" className={cn("hidden shrink-0 gap-x-6 px-4 pb-1 pt-2 text-[12px] text-muted-foreground lg:grid", canManage ? columns : viewColumns)}><span>Student</span><span>Course and branch</span><span>Class of</span><span>CGPA</span><span>Profile</span><span>Access</span></div>}
      <section aria-label="Student list" className="fill rounded-xl bg-card" aria-busy={loading}>
        {loading ? <div role="status" className="grid gap-1.5"><span className="sr-only">Loading students…</span>{Array.from({ length: 8 }, (_, index) => <div key={index} className="flex items-center gap-4 px-4 py-2.5"><Skeleton className="h-9 w-9 rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-36" /></div></div>)}</div>
          : data?.entries.length > 0 ? <ul className="divide-y divide-border">{data.entries.map(entry => <StudentRow key={entry._id} entry={entry} canManage={canManage} busy={busy} onOpen={() => setSelected(entry)} onToggle={() => update(entry)} />)}</ul>
            : !list.error && <div className="px-6 py-12 text-center"><h2 className="text-[18px] font-normal tracking-[-0.02em]">{changed ? "No students match these filters" : "No students yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{changed ? "Try removing a filter or two." : "Add college emails so students can sign in."}</p>{changed && <button type="button" onClick={resetFilters} className={cn(secondaryButton, "mt-6")}>Show all students</button>}</div>}
      </section>
      {!loading && (data?.pages || 1) > 1 && <Pagination data={{ ...data, limit: pageSize }} page={page} onPage={next => { setPage(next); window.scrollTo({ top: 0 }); }} loading={Boolean(list.error)} label="students" />}
    </main>
    {selected && <RosterStudentDialog entry={selected} onClose={() => setSelected(null)} />}
    {adding && <StudentEmailImport onImported={imported} onClose={() => setAdding(false)} />}
  </div>;
}
