import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Pagination from "../components/Pagination.jsx";
import PageHeader from "../components/PageHeader.jsx";
import BlockBanner from "../components/attendance/BlockBanner.jsx";
import FilterBar from "../components/FilterBar.jsx";
import FilterSelect from "../components/FilterSelect.jsx";
import OpportunityCard, { driveColumns } from "../components/OpportunityCard.jsx";
import { focusRing, page as pageLayout, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useAcademicPrograms from "../hooks/useAcademicPrograms.js";
import { branchLabel } from "../utils/academics.js";
import { plural } from "../utils/overview.js";
import { cn } from "@/lib/utils";
import useFitRows from "../hooks/useFitRows.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useSavedOpportunities from "../hooks/useSavedOpportunities.js";
import useAuth from "../auth/useAuth.js";
import { getGuestApplications } from "../utils/guestSession.js";
const defaultFilters = { search: "", course: "", branch: "", sort: "latest", eligibility: "", applied: "" };
// A new search from the navigation bar starts the list again with that search.
export default function Dashboard() {
  const [params] = useSearchParams(), search = params.get("search") || "";
  return <DriveList key={search} initialSearch={search} />;
}
function DriveList({ initialSearch }) {
  const { user } = useAuth(), guest = Boolean(user?.isGuest), saved = useSavedOpportunities();
  const [params, setParams] = useSearchParams(), savedOnly = !guest && params.get("saved") === "1";
  const [filters, setFilters] = useState({ ...defaultFilters, search: initialSearch.slice(0, 100) }), [page, setPage] = useState(1);
  const pageSize = useFitRows(62, 240), [now] = useState(() => Date.now()), { programs, error: programsError, retry } = useAcademicPrograms();
  const query = useDebouncedValue(filters), list = usePagedQuery(guest ? "/company/guest" : "/company", { ...query, page, limit: pageSize, ...(savedOnly ? { saved: "true" } : {}) });
  const loading = list.loading || query !== filters;
  function filter(key, value) { setFilters(old => ({ ...old, [key]: value, ...(key === "course" ? { branch: "" } : {}) })); setPage(1); }
  function setSavedOnly(value) {
    setPage(1);
    setParams(previous => { const next = new URLSearchParams(previous); if (value) next.set("saved", "1"); else next.delete("saved"); return next; }, { replace: true });
  }
  function resetFilters() {
    setFilters({ ...defaultFilters }); setPage(1);
    setParams(previous => { const next = new URLSearchParams(previous); next.delete("saved"); next.delete("search"); return next; }, { replace: true });
  }
  const saves = async company => { await saved.save(company._id, !saved.saved.some(item => item.company === company._id)); if (savedOnly) list.refresh(); };
  const companies = list.data?.companies || [], changed = savedOnly || Object.keys(defaultFilters).some(key => filters[key] !== defaultFilters[key]);
  const branches = [...new Set(programs.filter(program => !filters.course || program.course === filters.course).flatMap(program => program.branches))];
  const choose = (key, label, options) => <FilterSelect label={label} value={filters[key]} options={options} onChange={value => filter(key, value)} className="w-full lg:w-auto" />;
  const selects = <>
    {choose("course", "Course", [["", "All courses"], ...programs.map(program => [program.course, program.course])])}
    {choose("branch", "Branch", [["", "All branches"], ...branches.map(branch => [branch, branchLabel(branch)])])}
    {!guest && choose("eligibility", "Eligibility", [["", "Any eligibility"], ["true", "Eligible"], ["false", "Not eligible"]])}
    {!guest && choose("applied", "Application", [["", "Applied or not"], ["true", "Applied"], ["false", "Not applied"]])}
    <FilterSelect label="Sort" value={filters.sort} options={[["latest", "Newest first"], ["deadline", "Deadline soonest"], ["a-z", "Company name"]]} onChange={value => filter("sort", value)} className="w-full lg:w-auto" />
  </>;

  return <div className="app-shell"><Navbar />
    <main className={pageLayout}>
      <PageHeader title="Drives" kicker={guest ? "Guest demo. Applications stay in this browser tab" : list.data?.summary ? `${plural(list.data.summary.companies, "drive")}, ${list.data.summary.eligible.toLocaleString("en-IN")} open to you` : ""}>
        {!guest && [[false, "All drives"], [true, "Saved"]].map(([value, label]) => <button type="button" key={label} onClick={() => setSavedOnly(value)} aria-pressed={savedOnly === value} className={cn("rounded-lg px-3.5 py-2 text-[13px] leading-5 transition-colors", focusRing, savedOnly === value ? "bg-primary text-primary-foreground" : "hover:bg-card")}>{label}</button>)}
      </PageHeader>

      {!guest && <BlockBanner />}
      <FilterBar label="Filter drives" search={filters.search} onSearch={value => filter("search", value)} placeholder="Company, role or branch" changed={changed} onReset={resetFilters} className="mb-1.5">{selects}</FilterBar>
      {programsError && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 p-4 text-[13px] text-destructive">{programsError} <button type="button" onClick={retry} className="underline">Retry</button></p>}

      {(list.error || saved.error) && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{list.error || saved.error} <button type="button" onClick={() => { list.refresh(); if (saved.error) saved.reload(); }} className="ml-2 underline">Try again</button></p>}
      {(loading || companies.length > 0) && <div aria-hidden="true" className={cn("hidden shrink-0 gap-x-6 px-4 pb-1 pt-2 text-[12px] text-muted-foreground lg:grid", driveColumns)}><span>Company</span><span>Compensation</span><span>Min. CGPA</span><span>Apply by</span><span>Status</span></div>}
      <section aria-label="Placement drives" className="fill rounded-xl bg-card" aria-busy={loading}>
        {loading ? <div role="status" className="grid gap-1.5"><span className="sr-only">Loading drives…</span>{Array.from({ length: 6 }, (_, index) => <div key={index} className="flex items-center gap-4 px-4 py-2.5"><Skeleton className="h-9 w-9 rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-32" /></div></div>)}</div>
          : companies.length > 0 ? <ul className="divide-y divide-border lg:flex lg:h-full lg:flex-col">{companies.map(company => <OpportunityCard key={company._id} company={company} guest={guest} now={now}
            applied={guest ? getGuestApplications().some(application => application.company?._id === company._id) : company.applied}
            isSaved={saved.saved.some(item => item.company === company._id)} saving={saved.busy || saved.loading} onSave={() => saves(company)} />)}</ul>
            : !list.error && <div className="px-6 py-12 text-center"><h2 className="text-[18px] font-normal tracking-[-0.02em]">{savedOnly ? "No saved drives here" : changed ? "Nothing matches these filters" : "No drives yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{savedOnly ? "Use the bookmark on any drive to keep it here." : changed ? "Try removing a filter or two." : "New drives appear here as soon as they’re published."}</p>{changed && <button type="button" onClick={resetFilters} className={cn(secondaryButton, "mt-6")}>Show all drives</button>}</div>}
      </section>
      {!loading && (list.data?.pages || 1) > 1 && <Pagination data={list.data} page={page} onPage={next => { setPage(next); window.scrollTo({ top: 0 }); }} loading={loading} label="drives" />}
    </main>
  </div>;
}
