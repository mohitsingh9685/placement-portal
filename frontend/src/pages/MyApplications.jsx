import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import useFitRows from "../hooks/useFitRows.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import Pagination from "../components/Pagination.jsx";
import Navbar from "../components/Navbar.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StageTrack from "../components/StageTrack.jsx";
import { ArrowLeft, ArrowUpRight, Pencil, Search } from "../components/icons.js";
import { focusRing, iconButton, page as pageLayout, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import StudentApplicationDialog from "../components/StudentApplicationDialog.jsx";
import useAuth from "../auth/useAuth.js";
import useNotifications from "../notifications/useNotifications.js";
import { getGuestApplications } from "../utils/guestSession.js";
import { applicationProgress, applicationStatusColor } from "../utils/applicationProgress.js";
import { IN_PROGRESS, initials, plural, sumCounts } from "../utils/overview.js";
import { cn } from "@/lib/utils";
import { formatPortalDate, applicationStatus, mergeApplicationUpdates } from "../utils/studentExperience.js";

const STATUSES = ["ALL", "APPLIED", "SHORTLISTED", "INTERVIEW", "SELECTED", "OFFERED", "PLACED", "REJECTED", "WITHDRAWN"];

// `roomy` names every round on the track; used while the list is short enough to spare the height.
function ApplicationRow({ application: app, guest, onOpen, roomy }) {
  const progress = applicationProgress(app), companyName = app.company?.companyName || "Company";
  const pending = app.requests?.find(request => request.status === "PENDING");
  const outcome = applicationStatus(app.status);
  return <li id={`application-${app._id}`} className={cn("group relative grid items-center gap-x-10 gap-y-3 px-4 py-3 transition-colors hover:bg-muted/60 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_170px]", !roomy && "lg:py-1.5")}>
    <div className="flex min-w-0 items-center gap-4">
      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-[14px] transition-colors group-hover:bg-brand group-hover:text-brand-foreground">{initials(companyName)}</span>
      <div className="min-w-0"><h2 className="truncate text-[14px] font-normal leading-5"><button type="button" aria-haspopup="dialog" aria-label={`Open ${companyName} application details`} onClick={() => onOpen(app)} className="outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring">{companyName}</button></h2><p className="truncate text-[13px] leading-5 text-muted-foreground">{app.snapshot?.roleTitle || app.role?.title || app.company?.role || "Role"}</p></div>
    </div>
    <div className="min-w-0"><div className="mb-1 flex items-baseline justify-between gap-4"><p className="truncate text-[14px] leading-5">{progress.ended ? outcome : progress.name}</p><p className="shrink-0 text-[12px] leading-5 text-muted-foreground">{progress.ended ? `Reached ${progress.name}` : progress.position || (outcome === progress.name ? "" : outcome)}</p></div><StageTrack application={app} showNames={roomy && "row"} /></div>
    <div className="flex items-center justify-between gap-3 text-[13px] leading-5"><div><p className="text-[12px] text-muted-foreground">{pending ? "Request pending" : "Applied"}</p><p>{formatPortalDate(pending?.requestedAt || app.appliedAt).split(",")[0]}</p></div>
      <span className="flex items-center">{!guest && !progress.ended && !pending && <button type="button" onClick={() => onOpen(app, "requests")} aria-label={`Withdraw or correct ${companyName} application`} title="Withdraw or correct" className={cn(iconButton, "relative z-10")}><Pencil weight="fill" className="h-4 w-4" /></button>}<span aria-hidden="true" className="flex h-10 w-10 items-center justify-center transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"><ArrowUpRight weight="bold" className="h-4 w-4" /></span></span></div>
  </li>;
}

export default function MyApplications() {
  const { user } = useAuth(), guest = Boolean(user?.isGuest), inbox = useNotifications(), location = useLocation();
  const pageSize = useFitRows(55, 210, 8), [filter, setFilter] = useState("ALL"), [search, setSearch] = useState(""), [page, setPage] = useState(1);
  const [selection, setSelection] = useState({ locationKey: null, application: null, tab: "progress" });
  const term = useDebouncedValue(search), applicationId = /^#application-([a-f0-9]{24})$/i.exec(location.hash)?.[1];
  const list = usePagedQuery(guest ? null : "/application/my", applicationId ? { applicationId } : { status: filter, search: term, page, limit: pageSize }, 60000);
  const loading = list.loading || term !== search;
  const demo = guest ? getGuestApplications() : [];
  const demoFiltered = demo.filter(app => (filter === "ALL" || app.status === filter) && `${app.company?.companyName} ${app.company?.role}`.toLowerCase().includes(term.toLowerCase()));
  const data = guest ? { applications: demoFiltered.slice((page - 1) * pageSize, page * pageSize), total: demoFiltered.length, totalApplications: demo.length, pages: Math.max(1, Math.ceil(demoFiltered.length / pageSize)), limit: pageSize, counts: Object.fromEntries(Object.keys(applicationStatusColor).map(status => [status, demo.filter(app => app.status === status).length])) } : list.data;
  const cached = selection.locationKey === location.key ? selection.application : data?.applications.find(app => app._id === applicationId);
  const incoming = cached && data?.applications.find(app => app._id === cached._id);
  const selected = incoming ? mergeApplicationUpdates([cached], [incoming])[0] : cached;
  function openApplication(application, tab = "progress") { setSelection({ locationKey: location.key, application, tab }); }
  function closeApplication() { setSelection({ locationKey: location.key, application: null, tab: "progress" }); }
  function updateApplication(application) {
    setSelection(previous => ({ ...previous, locationKey: location.key, application, tab: "requests" }));
    list.refresh(); inbox.refresh();
  }

  const choose = status => { setFilter(status); setPage(1); };
  const reset = () => { setSearch(""); choose("ALL"); };
  return <div className="app-shell"><Navbar /><main className={pageLayout}>
    <PageHeader title="Applications" kicker={guest ? "Guest demo. Kept only in this browser tab" : data ? `${plural(sumCounts(data.counts, IN_PROGRESS), "application")} in progress` : ""}>
      {!applicationId && <label className="flex min-w-0 items-center gap-2.5 rounded-lg border border-border px-3 focus-within:ring-2 focus-within:ring-ring max-sm:flex-1"><Search weight="bold" aria-hidden="true" className="h-4 w-4" /><span className="sr-only">Search applications</span><input type="search" value={search} maxLength={100} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Company or role" className="h-10 w-full min-w-0 bg-transparent sm:w-[190px] text-[14px] outline-none" /></label>}
      <Link to="/drives" className={primaryButton}>Browse drives</Link>
    </PageHeader>

    {list.error && <div role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{list.error}<button type="button" onClick={list.refresh} className="ml-3 underline">Try again</button></div>}
    {applicationId ? <Link className="mb-2 inline-flex self-start items-center gap-2 text-[13px] hover:underline" to="/applications" onClick={reset}><ArrowLeft weight="bold" className="h-3.5 w-3.5" />All applications</Link>
      : <div role="group" aria-label="Filter by status" className="mb-1.5 grid shrink-0 grid-cols-3 gap-0.5 rounded-xl bg-card p-1.5 sm:grid-cols-5 lg:grid-cols-9">{STATUSES.map(status => {
        const count = data ? status === "ALL" ? data.totalApplications : data.counts[status] || 0 : null, current = filter === status;
        return <button key={status} type="button" onClick={() => choose(status)} aria-pressed={current} className={cn("flex items-baseline gap-2 rounded-lg px-3 py-1.5 text-left transition-colors", focusRing, current ? "bg-primary text-primary-foreground" : "hover:bg-muted")}><span className={cn("text-[18px] leading-6 tracking-[-0.02em]", !current && !count && "text-muted-foreground")}>{count ?? "–"}</span><span className={cn("truncate text-[13px] leading-5", !current && "text-muted-foreground")}>{status === "ALL" ? "All" : applicationStatus(status)}</span></button>;
      })}</div>}
    <section aria-label="Your applications" className="fill rounded-xl bg-card" aria-busy={loading}>
      {loading ? <div role="status" className="grid gap-1.5"><span className="sr-only">Loading applications…</span>{Array.from({ length: 4 }, (_, index) => <div key={index} className="flex items-center gap-4 px-4 py-2.5"><Skeleton className="h-9 w-9 rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-32" /></div></div>)}</div>
        : data?.applications.length ? <ul className="divide-y divide-border">{data.applications.map(app => <ApplicationRow key={app._id} application={app} guest={guest} onOpen={openApplication} roomy={data.applications.length <= 6} />)}</ul>
          : data && <div className="px-6 py-12 text-center"><h2 className="text-[18px] font-normal tracking-[-0.02em]">{data.totalApplications ? "Nothing matches" : "No applications yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{data.totalApplications ? "No application has this status or name." : "Once you apply, you can follow every round here."}</p>{data.totalApplications > 0 && <button type="button" onClick={reset} className={cn(secondaryButton, "mt-6")}>Show all</button>}</div>}
    </section>
    {!applicationId && !loading && (data?.pages || 1) > 1 && <Pagination data={data} page={page} onPage={setPage} loading={loading} label="applications" />}
  </main>
    {selected && <StudentApplicationDialog key={selected._id} application={selected} guest={guest} initialTab={selection.locationKey === location.key ? selection.tab : "progress"} onChange={updateApplication} onClose={closeApplication} />}
  </div>;
}
