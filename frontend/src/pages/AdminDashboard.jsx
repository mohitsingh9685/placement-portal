import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Pagination from "../components/Pagination.jsx";
import PageHeader from "../components/PageHeader.jsx";
import FilterBar from "../components/FilterBar.jsx";
import FilterSelect from "../components/FilterSelect.jsx";
import Segmented from "../components/Segmented.jsx";
import AdminDriveRow, { adminDriveColumns, plainDriveColumns } from "../components/AdminDriveRow.jsx";
import { Plus } from "../components/icons.js";
import { filterInput, page as pageLayout, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useAcademicPrograms from "../hooks/useAcademicPrograms.js";
import useFitRows from "../hooks/useFitRows.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useAuth from "../auth/useAuth.js";
import useBatch from "../batch/useBatch.js";
import { hasPermission } from "../utils/permissions.js";
import { branchLabel } from "../utils/academics.js";
import { plural } from "../utils/overview.js";
import { cn } from "@/lib/utils";

const defaultFilters = { search: "", role: "", course: "", branch: "", cgpa: "", status: "", sort: "latest" };
export default function AdminDashboard() {
  const [params] = useSearchParams(), search = params.get("search") || "";
  return <CompanyList key={search} initialSearch={search} />;
}
function CompanyList({ initialSearch }) {
  const { user } = useAuth(), { batch } = useBatch(), [now] = useState(() => Date.now());
  const [filters, setFilters] = useState({ ...defaultFilters, search: initialSearch.slice(0, 100) }), [page, setPage] = useState(1);
  const { programs, error: programsError, retry } = useAcademicPrograms();
  const pageSize = useFitRows(62, 240, 12), query = useDebouncedValue(filters), list = usePagedQuery("/company", { ...query, passingYear: batch, page, limit: pageSize });
  const loading = list.loading || query !== filters;
  const canView = hasPermission(user, "applications.view"), canManage = hasPermission(user, "companies.manage");
  function filter(key, value) { setFilters(old => ({ ...old, [key]: value, ...(key === "course" ? { branch: "" } : {}) })); setPage(1); }
  function resetFilters() { setFilters({ ...defaultFilters }); setPage(1); }
  const companies = list.data?.companies || [], total = list.data?.summary.companies, changed = Object.keys(defaultFilters).some(key => filters[key] !== defaultFilters[key]);
  const most = Math.max(1, ...companies.map(company => company.applicationCount || 0));
  const branches = [...new Set(programs.filter(program => !filters.course || program.course === filters.course).flatMap(program => program.branches))];
  const choose = (key, label, options) => <FilterSelect label={label} value={filters[key]} options={options} onChange={value => filter(key, value)} className="w-full lg:w-auto" />;
  const columns = canView ? adminDriveColumns : plainDriveColumns;

  return <div className="app-shell"><Navbar />
    <main aria-label="Companies" className={pageLayout}>
      <PageHeader title="Companies" kicker={total == null ? "" : changed && list.data?.total !== total ? `${list.data.total.toLocaleString("en-IN")} of ${plural(total, "company", "companies")}` : plural(total, "company", "companies")}>
        <Segmented label="Drive status" className="max-sm:w-full" value={filters.status} onChange={value => filter("status", value)} options={[["", "All"], ["PUBLISHED", "Published"], ...(canManage ? [["DRAFT", "Drafts"]] : []), ["CLOSED", "Closed"]]} />
        {canManage && <Link to="/create-company" className={cn(primaryButton, "bg-brand text-brand-foreground max-sm:w-full sm:ml-3")}><Plus weight="bold" className="h-4 w-4" />Create drive</Link>}
      </PageHeader>

      <FilterBar label="Company filters" search={filters.search} onSearch={value => filter("search", value)} placeholder="Company, role or branch" changed={changed} onReset={resetFilters} className="mb-1.5">
        <input aria-label="Role title" value={filters.role} maxLength={100} onChange={event => filter("role", event.target.value)} placeholder="Role title" className={cn(filterInput, "lg:w-32")} />
        {choose("course", "Course", [["", "All courses"], ...programs.map(program => [program.course, program.course])])}
        {choose("branch", "Branch", [["", "All branches"], ...branches.map(branch => [branch, branchLabel(branch)])])}
        {choose("cgpa", "Minimum CGPA cutoff", [["", "Any CGPA cutoff"], ["6-7", "CGPA 6 to below 7"], ["7-8", "CGPA 7 to below 8"], ["8+", "CGPA 8 and above"]])}
        <FilterSelect label="Sort" value={filters.sort} options={[["latest", "Newest first"], ["a-z", "Company name"], ["deadline", "Deadline soonest"]]} onChange={value => filter("sort", value)} className="w-full lg:w-auto" />
      </FilterBar>
      {programsError && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 p-4 text-[13px] text-destructive">{programsError} <button type="button" onClick={retry} className="underline">Retry</button></p>}
      {list.error && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{list.error} <button type="button" onClick={list.refresh} className="ml-2 underline">Try again</button></p>}

      {(loading || companies.length > 0) && <div aria-hidden="true" className={cn("hidden shrink-0 gap-x-6 px-4 pb-1 pt-2 text-[12px] text-muted-foreground lg:grid", columns)}><span>Company</span><span>Compensation</span><span>Eligibility</span><span>Apply by</span>{canView && <span>Applications</span>}<span>Status</span></div>}
      <section aria-label="Company list" className="fill rounded-xl bg-card" aria-busy={loading}>
        {loading ? <div role="status" className="grid gap-1.5"><span className="sr-only">Loading companies…</span>{Array.from({ length: 6 }, (_, index) => <div key={index} className="flex items-center gap-4 px-4 py-2.5"><Skeleton className="h-9 w-9 rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-32" /></div></div>)}</div>
          : companies.length > 0 ? <ul className="divide-y divide-border lg:flex lg:h-full lg:flex-col">{companies.map(company => <AdminDriveRow key={company._id} company={company} user={user} most={most} now={now} columns={columns} />)}</ul>
            : !list.error && <div className="px-6 py-12 text-center"><h2 className="text-[18px] font-normal tracking-[-0.02em]">{changed ? "No companies match these filters" : batch ? "No companies for this batch yet" : "No companies yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{changed ? "Try removing a filter or two." : canManage ? "Create a drive to add the first one." : "Companies appear here once a drive is published."}</p>{changed && <button type="button" onClick={resetFilters} className={cn(secondaryButton, "mt-6")}>Show all companies</button>}</div>}
      </section>
      {!loading && (list.data?.pages || 1) > 1 && <Pagination data={list.data} page={page} onPage={next => { setPage(next); window.scrollTo({ top: 0 }); }} loading={loading} label="companies" />}
    </main>
  </div>;
}
