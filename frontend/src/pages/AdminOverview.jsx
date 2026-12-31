import { useState } from "react";
import { Link } from "react-router-dom";
import useAuth from "../auth/useAuth.js";
import useBatch from "../batch/useBatch.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import ChartCard, { NumberCard } from "../components/overview/ChartCard.jsx";
import { AreaChart, BarChart, Donut, Legend } from "../components/overview/Graphs.jsx";
import OverviewLayout, { ChartRow, NumberRow } from "../components/overview/OverviewLayout.jsx";
import FilterSelect from "../components/FilterSelect.jsx";
import FitList from "../components/FitList.jsx";
import { Briefcase, Buildings, ChartBar, GraduationCap, PaperPlane, Plus, Stack, TrendUp, Users, WarningCircle } from "../components/icons.js";
import { focusRing, outlineButton, primaryButton } from "../components/styles.js";
import { cn } from "@/lib/utils";
import { branchLabel } from "../utils/academics.js";
import { adminCompanyDestination } from "../utils/adminCompanyNavigation.js";
import { hasPermission } from "../utils/permissions.js";
import { adminTasks, greeting, isDriveOpen, plural, sumCounts } from "../utils/overview.js";
import { formatDay } from "../utils/support.js";

const STAGES = [["In review", ["APPLIED"], "amber"], ["Shortlisted", ["SHORTLISTED"], "violet"], ["Interview", ["INTERVIEW"], "coral"], ["Selected", ["SELECTED", "OFFERED"], "pink"], ["Placed", ["PLACED"], "green"], ["Closed", ["REJECTED", "WITHDRAWN"], "mute"]];
const number = value => value == null ? "–" : value.toLocaleString("en-IN");
const monthName = (key, style = "short") => formatDay(`${key}-01`, { month: style });

export default function AdminOverview() {
  const { user } = useAuth(), [now] = useState(() => Date.now()), { batch } = useBatch(), [filters, setFilters] = useState({ course: "", branch: "" }), cohort = { ...filters, passingYear: batch };
  const can = permission => hasPermission(user, permission);
  const canReport = can("reports.view"), canApplicants = can("applications.view"), canPublish = can("companies.manage"), canStudents = can("students.manage"), canQueries = can("queries.manage");
  const report = usePagedQuery(canReport ? "/reports/overview" : null, cohort), branches = usePagedQuery(canReport ? "/reports/groups" : null, { ...cohort, group: "branch", limit: 50 });
  const trend = usePagedQuery(canReport ? "/reports/activity" : null, cohort), options = usePagedQuery(canReport ? "/reports/options" : null);
  const applicants = usePagedQuery(canApplicants ? "/application/admin/all" : null, { limit: 1, passingYear: batch }), companies = usePagedQuery("/company", { sort: "latest", limit: 50, passingYear: batch });
  const queries = usePagedQuery(canQueries ? "/admin/queries" : null, { status: "OPEN", limit: 1, passingYear: batch }, 60000);

  const list = companies.data?.companies || [], open = list.filter(company => isDriveOpen(company, now)), filtered = Boolean(filters.course || filters.branch);
  const change = key => value => setFilters(current => ({ ...current, [key]: value }));
  const select = (key, label, all, values, show = value => value) => <FilterSelect label={label} value={filters[key]} options={[["", all], ...values.map(value => [String(value), show(value)])]} onChange={change(key)} className="h-9 max-sm:flex-1" />;
  // Tasks describe the whole batch, so a report for one course or branch is left out of them.
  const tasks = adminTasks({ report: filtered ? null : report.data, requestCount: canApplicants ? applicants.data?.requestCount ?? 0 : null, queries: queries.data, companies: list, now });

  const months = trend.data?.months || [], branchRows = Object.values((branches.data?.groups || []).reduce((all, { _id, students, placed }) => {
    const name = branchLabel(_id.branch) || "Not set", row = all[name] ||= { name, students: 0, placed: 0 };
    row.students += students; row.placed += placed; return all;
  }, {})).sort((a, b) => b.students - a.students).slice(0, 7);
  const busiest = [...list].filter(company => company.applicationCount != null).sort((a, b) => b.applicationCount - a.applicationCount).slice(0, 8), most = Math.max(1, ...busiest.map(company => company.applicationCount));

  const attention = <ChartCard icon={WarningCircle} tone="coral" title="Needs attention" query={companies.loading || companies.error ? companies : applicants}><ul className="mt-2 flex flex-1 flex-col justify-evenly">{tasks.map(task => <li key={task.id}><Link to={task.to} className={cn("-mx-2 flex items-center gap-3 rounded-lg px-2 py-1 text-[15px] leading-6 hover:bg-muted", focusRing)}>
    <span className={cn(`tone-${task.count ? task.tone : "mute"} flex h-8 min-w-8 items-center justify-center rounded-lg px-1.5 text-[14px] font-medium`, task.count ? "tone-tint" : "bg-muted text-muted-foreground")}>{number(task.count)}</span><span className={cn("truncate", !task.count && "text-muted-foreground")}>{task.title}</span></Link></li>)}</ul></ChartCard>;
  const byCompany = <ChartCard icon={Buildings} tone="amber" title="Applications by company" to="/admin/companies" query={companies}>{busiest.length ? <FitList className="mt-3">{busiest.map(company => { const to = adminCompanyDestination(company, user)?.to, body = <><span className="truncate">{company.companyName}</span><span aria-hidden="true" className="h-3.5 overflow-hidden rounded-full bg-muted"><span style={{ width: `${company.applicationCount / most * 100}%` }} className="grow-x tone-amber tone-fill block h-full rounded-full" /></span><span className="text-right font-medium">{number(company.applicationCount)}</span></>;
    const style = "-mx-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(28px,auto)] items-center gap-3 rounded-lg px-2 py-1 text-[14px] leading-5"; return <li key={company._id}>{to ? <Link to={to} className={cn(style, focusRing, "hover:bg-muted")}>{body}</Link> : <div className={style}>{body}</div>}</li>; })}</FitList> : <p className="m-auto text-[14px] text-muted-foreground">No drives yet</p>}</ChartCard>;
  const stages = canApplicants && <ChartCard icon={Stack} tone="violet" title="Applications by stage" query={applicants}>{applicants.data && <Donut value={number(applicants.data.totalApplications)} caption="total" parts={STAGES.map(([label, statuses, tone]) => ({ label, tone, value: sumCounts(applicants.data.counts, statuses) }))} />}</ChartCard>;

  return <OverviewLayout title={`${greeting(now)}, ${user?.name?.split(" ")[0] || "admin"}`} actions={<>
    {canReport && options.data && <>{select("course", "Course", "All courses", options.data.courses)}{select("branch", "Branch", "All branches", options.data.branches, branchLabel)}</>}
    {canStudents && <Link to="/admin/students?add=1" className={outlineButton}><Users weight="fill" className="h-4 w-4" />Add students</Link>}{canPublish && <Link to="/create-company" className={primaryButton}><Plus weight="bold" className="h-4 w-4" />Create drive</Link>}</>}>
    <NumberRow>
      {canReport && <NumberCard icon={Users} tone="violet" value={number(report.data?.students)} label="Students" to="/admin/reports" />}
      {canReport && <NumberCard icon={GraduationCap} tone="green" value={number(report.data?.placementRate)} suffix={report.data ? "%" : ""} label={report.data ? `${number(report.data.placed)} placed` : "Placed"} to="/admin/reports" />}
      {canApplicants && <NumberCard icon={PaperPlane} tone="amber" value={number(report.data?.applications ?? applicants.data?.totalApplications)} label="Applications" to={canReport ? "/admin/reports" : "/admin/companies"} />}
      <NumberCard icon={Briefcase} tone="coral" value={companies.data ? number(open.length) : "–"} label="Open drives" to="/admin/companies" />
      {!canReport && <NumberCard icon={Buildings} tone="violet" value={companies.data ? number(companies.data.totalCompanies ?? list.length) : "–"} label="Companies" to="/admin/companies" />}
    </NumberRow>
    {canReport && <ChartRow className="lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <ChartCard icon={TrendUp} tone="violet" title="Applications" note="Last 7 months" query={trend}>{months.length > 0 && <AreaChart tone="violet" label="Applications each month" points={months.map(({ month, applications, offers }) => ({ id: month, label: monthName(month), value: applications, tip: `${monthName(month, "long")}: ${plural(applications, "application")}, ${plural(offers, "offer")}` }))} />}</ChartCard>
      <ChartCard icon={ChartBar} tone="green" title="Placed by branch" note={<Legend items={[["Placed", "green"], ["Not placed", "mute"]]} />} query={branches}>{branchRows.length ? <BarChart label="Students placed in each branch" items={branchRows.map(({ name, students, placed }) => ({ id: name, label: name, tip: `${name}: ${placed} of ${students} placed`, parts: [{ label: "Placed", value: placed, tone: "green" }, { label: "Not placed", value: students - placed, tone: "mute" }] }))} /> : <p className="m-auto text-[14px] text-muted-foreground">No students yet</p>}</ChartCard>
    </ChartRow>}
    <ChartRow className="lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">{stages}{byCompany}{attention}</ChartRow>
  </OverviewLayout>;
}
