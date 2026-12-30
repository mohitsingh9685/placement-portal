import { useState } from "react";
import { Link } from "react-router-dom";
import useAuth from "../auth/useAuth.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import OverviewLayout, { PanelRow } from "../components/overview/OverviewLayout.jsx";
import Panel, { PanelEmpty, PanelError } from "../components/overview/Panel.jsx";
import DriveTiles from "../components/overview/DriveTiles.jsx";
import { BigNumber, Gauge, SegmentBar, Stat, TickColumns } from "../components/overview/Charts.jsx";
import { Buildings, ChartBar, CheckCircle, GraduationCap, Handshake, Lightning, PaperPlane, Plus, UserCircle, Users } from "../components/icons.js";
import FilterSelect from "../components/FilterSelect.jsx";
import { Skeleton } from "../components/ui/skeleton.jsx";
import { hasPermission } from "../utils/permissions.js";
import { branchLabel } from "../utils/academics.js";
import { applicationStatus } from "../utils/studentExperience.js";
import { adminCompanyDestination } from "../utils/adminCompanyNavigation.js";
import { IN_PROGRESS, SELECTED, adminInsights, byDeadline, isDriveOpen, percent, plural, sumCounts, timeAgo, timeUntil } from "../utils/overview.js";

const STAGES = ["APPLIED", "SHORTLISTED", "INTERVIEW", "SELECTED", "OFFERED", "PLACED", "REJECTED", "WITHDRAWN"];
const SHORT = { SHORTLISTED: "Shortlist", WITHDRAWN: "Withdrew" };
const chip = "inline-flex items-center gap-2 rounded-lg bg-muted px-3.5 py-2.5 text-[13px] transition-colors hover:bg-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";
const Waiting = () => <div role="status" className="mt-6 space-y-3"><span className="sr-only">Loading…</span><Skeleton className="h-8 w-1/2" /><Skeleton className="h-16 w-full" /></div>;
const Body = ({ query, children }) => query.error ? <PanelError query={query} /> : query.loading ? <Waiting /> : children(query.data);

const cohortFilter = "min-w-0 flex-1 gap-1.5 px-2.5 sm:min-w-[112px] sm:flex-none sm:gap-2 sm:px-4";

export default function AdminOverview() {
  const { user } = useAuth(), [now] = useState(() => Date.now());
  const [cohort, setCohort] = useState({ course: "", branch: "", passingYear: "" });
  const can = permission => hasPermission(user, permission);
  const canReport = can("reports.view"), canApplicants = can("applications.view"), canPublish = can("companies.manage"), canStudents = can("students.manage");
  const report = usePagedQuery(canReport ? "/reports/overview" : null, cohort);
  const branches = usePagedQuery(canReport ? "/reports/groups" : null, { ...cohort, group: "branch", limit: 50 });
  const options = usePagedQuery(canReport ? "/reports/options" : null);
  const applicants = usePagedQuery(canApplicants ? "/application/admin/all" : null, { limit: 1 });
  const companies = usePagedQuery("/company", { sort: "latest", limit: 50 });
  const activity = usePagedQuery("/auth/activity");

  const list = companies.data?.companies || [], open = list.filter(company => isDriveOpen(company, now)).sort(byDeadline);
  const drafts = list.filter(company => company.drive?.status === "DRAFT"), soon = open.filter(company => company.registrationDeadline && new Date(company.registrationDeadline) - now < 2 * 86400000);
  const totals = applicants.data?.counts, totalApplications = applicants.data?.totalApplications || 0;
  // The insights describe the whole college, so they only use the unfiltered report.
  const filtered = Boolean(cohort.course || cohort.branch || cohort.passingYear);
  const ready = !companies.loading && (!canApplicants || !applicants.loading) && (!canReport || filtered || !report.loading);
  const change = key => value => setCohort(current => ({ ...current, [key]: value }));
  const tasks = [
    applicants.data?.requestCount > 0 && { id: "requests", count: applicants.data.requestCount, title: "Student requests to review", detail: "Corrections and withdrawals waiting for a decision", to: "/admin/companies" },
    soon.length > 0 && { id: "soon", count: soon.length, title: `${soon.length === 1 ? "Drive closes" : "Drives close"} within 48 hours`, detail: `${soon[0].companyName} is first, ${timeUntil(soon[0].registrationDeadline, now)}`, to: "/admin/companies" },
    drafts.length > 0 && { id: "drafts", count: drafts.length, title: `${drafts.length === 1 ? "Draft" : "Drafts"} not published`, detail: "Students can’t see these yet", to: "/admin/companies" },
    !filtered && report.data?.incompleteProfiles > 0 && { id: "profiles", count: report.data.incompleteProfiles, title: "Incomplete student profiles", detail: "These students can’t apply until they finish", to: "/admin/reports" },
  ].filter(Boolean);
  const rows = (branches.data?.groups || []).map(group => ({ ...group, name: `${branchLabel(group._id.branch)}`, course: group._id.course })).sort((a, b) => b.students - a.students);
  const best = rows.filter(row => row.placed > 0).sort((a, b) => b.placementRate - a.placementRate || b.students - a.students)[0];
  const tiles = (open.length ? open : list).slice(0, 3);

  const side = <Panel icon={Lightning} title="Needs attention" className="xl:min-h-[520px]">
    {companies.loading ? <Waiting /> : companies.error ? <PanelError query={companies} /> : tasks.length ? <ul className="mt-5 space-y-1">{tasks.map((task, index) => <li key={task.id}><Link to={task.to} className="-mx-2 grid grid-cols-[40px_minmax(0,1fr)] items-center gap-x-4 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
      <span aria-hidden="true" className={`flex h-10 w-10 items-center justify-center rounded-lg text-[14px] ${index === 0 ? "bg-brand text-brand-foreground" : "bg-muted"}`}>{task.count > 99 ? "99+" : task.count}</span>
      <span className="min-w-0"><span className="block text-[14px] leading-5"><span className="sr-only">{task.count} </span>{task.title}</span><span className="block text-[13px] leading-5 text-muted-foreground">{task.detail}</span></span>
    </Link></li>)}</ul> : <div className="mt-6 flex items-center gap-4"><span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand text-brand-foreground"><CheckCircle weight="fill" className="h-5 w-5" /></span><p className="text-[14px]">All clear. Nothing is waiting on you.</p></div>}
    <h3 className="mt-9 text-[14px] text-muted-foreground">Your recent activity</h3>
    {activity.loading ? <Waiting /> : activity.error ? <PanelError query={activity} /> : activity.data?.activities.length ? <ul className="mt-4 space-y-3.5">{activity.data.activities.map((item, index) => <li key={item.id} className="grid grid-cols-[8px_minmax(0,1fr)_auto] items-start gap-x-3 text-[14px] leading-5"><span aria-hidden="true" className={`mt-1.5 h-2 w-2 rounded-full ${index ? "bg-tick" : "bg-foreground"}`} /><span className="line-clamp-2 break-words">{item.description}</span><time dateTime={item.createdAt} className="text-[12px] text-muted-foreground">{timeAgo(item.createdAt, now)}</time></li>)}</ul> : <p className="mt-4 text-[13px] text-muted-foreground">Your changes will be listed here.</p>}
    <div className="mt-auto flex flex-wrap gap-1.5 pt-8">
      {canPublish && <Link to="/create-company" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-[13px] text-primary-foreground transition-opacity hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Plus weight="bold" className="h-3.5 w-3.5" />Add company</Link>}
      {canStudents && <Link to="/admin/students?add=1" className={chip}><Users weight="fill" className="h-4 w-4" />Add students</Link>}
      {canReport && <Link to="/admin/reports" className={chip}><ChartBar weight="fill" className="h-4 w-4" />Reports</Link>}
    </div>
  </Panel>;

  const drivesPanel = <Panel icon={Buildings} title="Drives" to="/admin/companies"><Body query={companies}>{data => <>
    <BigNumber value={data.summary.companies} className="mt-7" />
    <div className="mt-5 flex justify-between gap-3"><Stat value={open.length} label="Open" tone="brand" /><Stat value={drafts.length} label="Drafts" tone="ink" align="right" /></div>
    <div className="mt-auto pt-3"><SegmentBar label="Drives" total={list.length} rest="Closed" segments={[{ label: "Open", value: open.length, tone: "brand" }, { label: "Drafts", value: drafts.length, tone: "ink" }]} /></div>
  </>}</Body></Panel>;

  return <OverviewLayout kicker={canReport ? filtered ? [cohort.course, cohort.branch && branchLabel(cohort.branch), cohort.passingYear && `Class of ${cohort.passingYear}`].filter(Boolean).join(" · ") : "All registered students" : `Welcome back, ${user?.name?.split(" ")[0] || "admin"}`} side={side}
    insights={ready ? adminInsights({ report: filtered ? null : report.data, applications: applicants.data, companies: list, now }) : null}
    controls={canReport && options.data && <><FilterSelect className={cohortFilter} label="Course" value={cohort.course} options={[["", "All courses"], ...options.data.courses.map(name => [name, name])]} onChange={change("course")} />
      <FilterSelect className={cohortFilter} label="Branch" value={cohort.branch} options={[["", "All branches"], ...options.data.branches.map(name => [name, branchLabel(name)])]} onChange={change("branch")} />
      <FilterSelect className={cohortFilter} label="Graduating year" value={cohort.passingYear} options={[["", "All years"], ...options.data.years.map(year => [year, year])]} onChange={change("passingYear")} /></>}>
    <PanelRow wide={!canReport}>{canReport ? <>
      <Panel icon={GraduationCap} title="Placement rate" to="/admin/reports"><Body query={report}>{data => <>
        <BigNumber value={data.placementRate} suffix="%" decimals={Number.isInteger(data.placementRate) ? 0 : 1} className="mt-7" />
        <div className="mt-5 flex justify-between gap-3"><Stat value={data.placed} label="Placed" tone="brand" /><Stat value={data.unplaced} label="Not placed" align="right" /></div>
        <div className="mt-auto pt-3"><SegmentBar label="Students" total={data.students} rest="Not placed" segments={[{ label: "Placed", value: data.placed, tone: "brand" }]} /></div>
      </>}</Body></Panel>
      <Panel icon={UserCircle} title="Completed profiles" to="/admin/reports" className="overflow-hidden pb-3"><Body query={report}>{data => { const done = data.students - data.incompleteProfiles, share = percent(done, data.students); return <>
        <div className="mt-4 flex justify-between gap-3"><Stat value={done} label="Complete" /><Stat value={data.incompleteProfiles} label="Incomplete" align="right" /></div>
        <div className="mx-auto mt-auto w-full max-w-[262px]"><Gauge value={share} label={`${share}% of student profiles are complete`}><BigNumber value={share} suffix="%" decimals={Number.isInteger(share) ? 0 : 1} /></Gauge></div>
      </>; }}</Body></Panel>
      <Panel icon={Handshake} title="Offers recorded" to="/admin/reports" className="sm:col-span-2 md:col-span-1"><Body query={report}>{data => <>
        <BigNumber value={data.recordedOffers} className="mt-7" />
        <div className="mt-5 flex justify-between gap-3"><Stat value={data.accepted + data.joined} label="Accepted" tone="brand" /><Stat value={data.issued} label="Awaiting reply" tone="ink" align="right" /></div>
        <div className="mt-auto pt-3"><SegmentBar label="Offers" total={data.recordedOffers} rest="Declined or revoked" segments={[{ label: "Accepted", value: data.accepted + data.joined, tone: "brand" }, { label: "Awaiting reply", value: data.issued, tone: "ink" }]} /></div>
      </>}</Body></Panel>
    </> : <>{drivesPanel}{canApplicants && <Panel icon={PaperPlane} title="Applications"><Body query={applicants}>{() => <>
        <BigNumber value={totalApplications} className="mt-7" />
        <div className="mt-5 flex justify-between gap-3"><Stat value={sumCounts(totals, IN_PROGRESS)} label="In progress" tone="brand" /><Stat value={sumCounts(totals, SELECTED)} label="Selected" tone="ink" align="right" /></div>
        <div className="mt-auto pt-3"><SegmentBar label="Applications" total={totalApplications} rest="Rejected or withdrawn" segments={[{ label: "In progress", value: sumCounts(totals, IN_PROGRESS), tone: "brand" }, { label: "Selected", value: sumCounts(totals, SELECTED), tone: "ink" }]} /></div>
      </>}</Body></Panel>}</>}</PanelRow>
    {(canApplicants || canReport) && <div className={canApplicants && canReport ? "grid gap-1.5 md:grid-cols-2" : "grid gap-1.5"}>
      {canApplicants && <Panel icon={PaperPlane} title="Application pipeline" className="min-h-[290px]"><Body query={applicants}>{() => totalApplications ? <>
        <div className="mt-5 grid grid-cols-3 gap-2"><Stat value={sumCounts(totals, IN_PROGRESS)} label="In progress" tone="ink" /><div className="text-center"><p className="truncate text-[12px] leading-5 text-muted-foreground">All applications</p><BigNumber value={totalApplications} /></div><Stat value={sumCounts(totals, SELECTED)} label="Selected" tone="brand" align="right" /></div>
        <div className="mt-auto pt-4"><TickColumns showValues height={92} label="Applications at each stage" items={STAGES.map(status => ({ id: status, value: totals[status] || 0, label: SHORT[status] || applicationStatus(status), tone: SELECTED.includes(status) ? "brand" : IN_PROGRESS.includes(status) ? "ink" : "soft", tip: `${applicationStatus(status)}: ${plural(totals[status] || 0, "application")}` }))} /></div>
      </> : <PanelEmpty>No applications yet. They’ll appear here once students start applying.</PanelEmpty>}</Body></Panel>}
      {canReport && <Panel icon={Users} title="Placement by branch" to="/admin/reports" className="min-h-[290px]"><Body query={branches}>{() => rows.length ? <>
        <div className="mt-5 grid grid-cols-3 gap-2"><Stat value={rows.reduce((sum, row) => sum + row.placed, 0)} label="Placed" tone="ink" /><div className="text-center"><p className="truncate text-[12px] leading-5 text-muted-foreground">{best ? `Highest: ${best.name}` : "Highest rate"}</p><BigNumber value={best?.placementRate || 0} suffix="%" decimals={Number.isInteger(best?.placementRate || 0) ? 0 : 1} /></div><Stat value={rows.reduce((sum, row) => sum + row.students, 0)} label="Students" tone="soft" align="right" /></div>
        <div className="mt-auto pt-6"><TickColumns showLabels={rows.length <= 8} height={104} label="Students and placed students in each branch" items={rows.map(row => ({ id: `${row.course}-${row.name}`, value: row.students, part: row.placed, label: row.name, tone: "soft", tip: `${[row.course, row.name].filter(Boolean).join(" ")}: ${row.placed} of ${row.students} placed (${row.placementRate}%)` }))} /></div>
      </> : <PanelEmpty>No registered students match this selection.</PanelEmpty>}</Body></Panel>}
    </div>}
    {!companies.loading && !companies.error && tiles.length > 0 && <DriveTiles companies={tiles} open={open.length > 0} to={company => adminCompanyDestination(company, user)?.to} now={now} />}
  </OverviewLayout>;
}
