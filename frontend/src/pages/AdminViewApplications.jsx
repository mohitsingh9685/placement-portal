import { useState } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import API from "../api/axios.js";
import useFitRows from "../hooks/useFitRows.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import Pagination from "../components/Pagination.jsx";
import Navbar from "../components/Navbar.jsx";
import AdminApplicationRequests from "../components/AdminApplicationRequests.jsx";
import Notice from "../components/Notice.jsx";
import AttendanceSheet from "../components/attendance/AttendanceSheet.jsx";
import AdminApplicantDialog from "../components/AdminApplicantDialog.jsx";
import ApplicantRow, { applicantColumns } from "../components/ApplicantRow.jsx";
import BackLink from "../components/BackLink.jsx";
import DriveStatus from "../components/DriveStatus.jsx";
import FilterBar from "../components/FilterBar.jsx";
import FilterSelect from "../components/FilterSelect.jsx";
import RecruitmentWorkspace from "../components/RecruitmentWorkspace.jsx";
import SaveBar from "../components/SaveBar.jsx";
import StatusStrip from "../components/StatusStrip.jsx";
import { Pencil, Trash } from "../components/icons.js";
import { focusRing, outlineButton, page as pageLayout, panel, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useAuth from "../auth/useAuth.js";
import useBatch from "../batch/useBatch.js";
import { cn } from "@/lib/utils";
import { hasPermission } from "../utils/permissions.js";
import { IN_PROGRESS, plural } from "../utils/overview.js";

const details = app => app.effectiveSnapshot || app.snapshot || {};
const Rows = ({ label }) => <div role="status" className="grid gap-1.5"><span className="sr-only">{label}</span>{Array.from({ length: 6 }, (_, index) => <div key={index} className="flex items-center gap-4 px-4 py-2.5"><Skeleton className="h-9 w-9 rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-32" /></div></div>)}</div>;

export default function AdminViewApplications() {
  const { id } = useParams(), [params] = useSearchParams(), roleId = params.get("roleId") || "";
  return <ApplicationView key={`${id}:${roleId}`} id={id} roleId={roleId} />;
}

function ApplicationView({ id, roleId }) {
  const { user } = useAuth(), { batch } = useBatch(), navigate = useNavigate(), [now] = useState(() => Date.now());
  const [params, setParams] = useSearchParams();
  const canCompanies = hasPermission(user, "companies.manage"), canResumes = hasPermission(user, "resumes.view"), canRounds = hasPermission(user, "rounds.manage"), canExport = hasPermission(user, "applications.export"), canAttendance = hasPermission(user, "attendance.manage");
  const [search, setSearch] = useState(""), [sort, setSort] = useState("latest"), [stage, setStage] = useState(""), [status, setStatus] = useState("ALL"), [selection, setSelection] = useState({}), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [page, setPage] = useState(1), [requestPage, setRequestPage] = useState(1), [requestStatus, setRequestStatus] = useState("PENDING");
  const [inspection, setInspection] = useState(null), [notice, setNotice] = useState(""), [savedCompany, setSavedCompany] = useState(null);
  const term = useDebouncedValue(search), path = `/application/admin/company/${id}`;
  const roleQuery = { passingYear: batch, ...(roleId ? { roleId } : {}) };
  const pageSize = useFitRows(49, 340), list = usePagedQuery(path, { ...roleQuery, page, limit: pageSize, search: term, sort, stage, status });
  const requests = usePagedQuery(path, { ...roleQuery, page: requestPage, limit: 5, requests: requestStatus });
  const companyQuery = usePagedQuery(`/company/${id}`), company = companyQuery.data || savedCompany;
  const [savedTotals, setSavedTotals] = useState(null);
  if (list.data && list.data !== savedTotals) setSavedTotals(list.data);
  const totals = list.data || savedTotals;
  const apps = list.data?.applications || [], selected = selection.key === list.key && term === search ? selection.ids : [];
  function setSelected(ids) { setSelection({ key: list.key, ids }); }
  function resetFilters() { setSearch(""); setSort("latest"); setStage(""); setStatus("ALL"); setPage(1); setSelection({}); }
  const role = company?.roles.find(row => String(row._id) === roleId);
  const stages = role?.stages?.length ? role.stages : company?.drive?.stages || [];
  function reload() { setSavedCompany(company); list.refresh(); requests.refresh(); companyQuery.refresh(); setSelection({}); }
  const loading = companyQuery.loading && !company, listLoading = list.loading || term !== search;
  const multipleRoles = company?.roles.length > 1, changed = Boolean(search || stage || status !== "ALL" || sort !== "latest");
  const pendingRequests = totals?.requestCount || 0;
  const sections = [["applicants", "Applicants"], ["requests", "Requests"], ...(canAttendance ? [["attendance", "Attendance"]] : []), ...(canRounds ? [["results", "Publish results"], ["history", "Past results"]] : []), ...(canExport ? [["export", "Export"]] : [])];
  const wanted = params.get("view"), section = sections.some(([key]) => key === wanted) ? wanted : "applicants";
  function setSection(key) { setParams(old => { const next = new URLSearchParams(old); if (key === "applicants") next.delete("view"); else next.set("view", key); return next; }, { replace: true }); }
  function chooseRole(next) { const query = new URLSearchParams({ ...(next ? { roleId: next } : {}), ...(section !== "applicants" ? { view: section } : {}) }).toString(); navigate(`/admin/company/${id}/applications${query ? `?${query}` : ""}`); }
  const canSelect = Boolean(canRounds && role), selectable = apps.filter(app => IN_PROGRESS.includes(app.status)).map(app => app._id);
  async function removeCompany() {
    if (!window.confirm("Delete this drive? Drives with applications must be closed instead.")) return;
    setBusy(true);
    try { await API.delete(`/company/${id}`); navigate("/admin/companies"); } catch (err) { setError(err.response?.data?.message || "Could not delete company."); } finally { setBusy(false); }
  }

  return <div className="app-shell"><Navbar />
    <main aria-label="Manage applications" className={pageLayout}>
      <BackLink to={multipleRoles ? `/admin/company/${id}/roles` : "/admin/companies"}>{multipleRoles ? `${company.companyName} roles` : "All companies"}</BackLink>
      {(error || companyQuery.error) && <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{error || companyQuery.error}<button type="button" className="ml-3 underline" onClick={() => { setError(""); companyQuery.refresh(); }}>Retry</button></p>}
      {loading ? <div className="pt-10"><Skeleton className="mb-8 h-12 w-72 max-w-full" /><Rows label="Loading applications…" /></div> : company && <>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-2.5 pt-1">
          <div className="flex min-w-0 max-w-full flex-row-reverse flex-wrap-reverse items-baseline justify-end gap-x-3"><p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5"><DriveStatus company={company} now={now} className="text-[13px]" />{role ? [role.jobType, role.location].filter(Boolean).join(" · ") : plural(company.roles.length, "role")}</p><h1 className="break-words text-[22px] font-normal leading-8 tracking-[-0.025em]">{company.companyName}</h1></div>
          <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full">
            <FilterSelect label="Role" value={roleId} options={[["", "All roles"], ...company.roles.map(row => [row._id, `${row.title}${row.isActive === false ? " (inactive)" : ""}`])]} onChange={chooseRole} className="max-w-full text-[14px] max-sm:w-full" />
            {canCompanies && <><Link className={cn(outlineButton, "max-sm:flex-1")} to={`/admin/edit-company/${id}`}><Pencil weight="fill" className="h-4 w-4" />Edit drive</Link><button type="button" disabled={busy} className={cn(outlineButton, "text-destructive max-sm:flex-1")} onClick={removeCompany}><Trash weight="fill" className="h-4 w-4" />Delete</button></>}
          </div>
        </header>

        <div className="mb-1.5 flex shrink-0 items-center justify-between gap-4">
          <nav aria-label="Recruitment tools" className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none] max-sm:-mx-3 max-sm:px-3">{sections.map(([key, title]) => <button key={key} type="button" aria-pressed={section === key} aria-controls={`recruitment-${key}`} onClick={() => { setNotice(""); setSection(key); }} className={cn("flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] leading-5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5", section === key ? "bg-primary text-primary-foreground" : "hover:bg-card")}>{title}{key === "requests" && pendingRequests > 0 && <span className="rounded-[5px] bg-brand px-1.5 text-[12px] leading-[18px] text-brand-foreground"><span className="sr-only">Awaiting review: </span>{pendingRequests}</span>}</button>)}</nav>
          {user.role === "super_admin" && <Link to="/admin/accounts#placement-rules" className={cn("hidden shrink-0 rounded text-[13px] text-muted-foreground underline-offset-4 hover:underline lg:block", focusRing)}>Placement rules</Link>}
        </div>

        <section id="recruitment-applicants" aria-label="Applicant list" hidden={section !== "applicants"} className="fill-stack">
          {notice && <Notice onDismiss={() => setNotice("")}>{notice}</Notice>}
          <StatusStrip counts={totals?.counts} total={totals?.totalApplications || 0} value={status} onChange={value => { setStatus(value); setPage(1); }} />
          <FilterBar label="Applicant filters" search={search} onSearch={value => { setSearch(value); setPage(1); setSelected([]); }} placeholder="Name, email or roll number" changed={changed} onReset={resetFilters}>
            <FilterSelect label="Current round" value={stage} options={[["", "All rounds"], ...stages.map(row => [row.key, row.name])]} onChange={value => { setStage(value); setPage(1); setSelected([]); }} className="w-full lg:w-auto" />
            <FilterSelect label="Sort applicants" value={sort} options={[["latest", "Newest first"], ["oldest", "Oldest first"], ["name", "Name A–Z"], ["high", "Highest CGPA first"], ["low", "Lowest CGPA first"]]} onChange={value => { setSort(value); setPage(1); }} className="w-full lg:w-auto" />
          </FilterBar>
          <div className="flex shrink-0 items-center px-4 pb-1 pt-2 text-[12px] text-muted-foreground">
            <div aria-hidden="true" className={cn("hidden w-full gap-x-6 lg:grid", applicantColumns)}><span>Student</span><span>{role ? "Academics" : "Role"}</span><span>CGPA</span><span>Round</span><span>Applied</span></div>
            {canSelect && selectable.length > 0 && !listLoading && <button type="button" className={cn("shrink-0 rounded text-[12px] text-foreground underline-offset-4 hover:underline lg:absolute lg:right-[50px]", focusRing)} onClick={() => setSelected(selected.length === selectable.length ? [] : selectable)}>{selected.length === selectable.length ? "Clear page" : "Select page"}</button>}
          </div>
          {list.error && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{list.error} <button type="button" onClick={list.refresh} className="underline">Retry</button></p>}
          <div aria-busy={listLoading} className="fill rounded-xl bg-card">{listLoading ? <Rows label="Loading applicants…" /> : apps.length > 0 ? <ul className="divide-y divide-border">{apps.map(app => <ApplicantRow key={app._id} application={app} showRole={!role} selectable={canSelect} selected={selected.includes(app._id)} onSelect={on => setSelected(on ? [...selected, app._id] : selected.filter(value => value !== app._id))} onOpen={() => setInspection(app)} />)}</ul>
            : !list.error && <div className={cn(panel, "py-12 text-center")}><h2 className="text-[18px] font-normal tracking-[-0.02em]">{changed ? "No applicants match" : batch ? "No applicants from this batch" : "No applications yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{changed ? "Try another status or search." : "Students who apply appear here."}</p>{changed && <button type="button" onClick={resetFilters} className={cn(secondaryButton, "mt-6")}>Show everyone</button>}</div>}</div>
          {!listLoading && (list.data?.pages || 1) > 1 && <Pagination data={list.data} page={page} onPage={setPage} loading={Boolean(list.error)} label="applications" />}
          {selected.length > 0 && <SaveBar message={`${plural(selected.length, "applicant")} selected`}><button type="button" className={secondaryButton} onClick={() => setSelected([])}>Clear</button><button type="button" className={primaryButton} onClick={() => { setSection("results"); window.scrollTo({ top: 0 }); }}>Add to results</button></SaveBar>}
        </section>

        <section id="recruitment-requests" aria-label="Student requests" hidden={section !== "requests"} className="fill-stack">
          <div role="group" aria-label="Show requests" className="mb-1.5 flex shrink-0 gap-0.5 rounded-xl bg-card p-1.5">{[["PENDING", "Awaiting review"], ["ANY", "All requests"]].map(([key, title]) => <button key={key} type="button" aria-pressed={requestStatus === key} onClick={() => { setRequestStatus(key); setRequestPage(1); }} className={cn("rounded-lg px-3.5 py-2 text-[13px] leading-5 transition-colors", focusRing, requestStatus === key ? "bg-muted" : "text-muted-foreground hover:text-foreground")}>{title}</button>)}</div>
          {requests.error && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{requests.error} <button type="button" className="underline" onClick={requests.refresh}>Retry</button></p>}
          {requests.loading ? <Rows label="Loading requests…" /> : requests.data?.applications.length ? <div className="fill"><AdminApplicationRequests applications={requests.data.applications} canManage={hasPermission(user, "applications.manage")} canViewResumes={canResumes} onUpdated={reload} /></div> : !requests.error && <div className={cn(panel, "py-12 text-center")}><h2 className="text-[18px] font-normal tracking-[-0.02em]">{requestStatus === "PENDING" ? "Nothing to review" : "No requests yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">Corrections and withdrawals from students appear here.</p></div>}
          {(requests.data?.pages || 1) > 1 && <Pagination data={requests.data} page={requestPage} onPage={setRequestPage} loading={requests.loading} label="applications with requests" />}
        </section>

        {section === "attendance" && <section id="recruitment-attendance" aria-label="Attendance" className="fill-stack"><AttendanceSheet company={company} roleId={roleId} batch={batch} /></section>}

        <div className="fill" hidden={!["results", "history", "export"].includes(section)}><RecruitmentWorkspace batch={batch} company={company} role={role} user={user} section={section} selectedEmails={apps.filter(app => selected.includes(app._id)).map(app => details(app).email)} onChooseRole={chooseRole} onUpdated={reload} /></div>
      </>}
    </main>
    {inspection && <AdminApplicantDialog application={inspection} user={user} onClose={() => setInspection(null)} onUpdated={outcome => { setNotice(`${outcome} for ${details(inspection).name || details(inspection).email}.`); setInspection(null); reload(); }} />}
  </div>;
}
