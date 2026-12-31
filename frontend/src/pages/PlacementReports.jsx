import { useState } from "react";
import useBatch from "../batch/useBatch.js";
import FilterSelect from "../components/FilterSelect.jsx";
import Navbar from "../components/Navbar.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import Segmented from "../components/Segmented.jsx";
import { BigNumber, Gauge, SegmentBar, Stat, TickColumns } from "../components/overview/Charts.jsx";
import Panel from "../components/overview/Panel.jsx";
import { GraduationCap, Handshake, PaperPlane, UserCircle } from "../components/icons.js";
import { outlineButton, page as pageLayout, panel, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useFitRows from "../hooks/useFitRows.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import { cn } from "@/lib/utils";
import { branchLabel } from "../utils/academics.js";
import { initials, percent, plural } from "../utils/overview.js";
import { formatPortalDate } from "../utils/studentExperience.js";

const label = "text-[12px] leading-5 text-muted-foreground lg:sr-only";
const groupColumns = "lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_58px_48px_48px_44px_44px]";
const studentColumns = "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_44px_72px_44px_76px]";
const count = value => value.toLocaleString("en-IN");
const oneDecimal = value => Number.isInteger(value) ? 0 : 1;

function Failure({ query }) {
  return query.error && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{query.error} <button type="button" className="ml-2 underline" onClick={query.refresh}>Try again</button></p>;
}
const Waiting = ({ name, rows }) => <div role="status" className="divide-y divide-border border-t border-border"><span className="sr-only">Loading {name}…</span>{Array.from({ length: rows }, (_, index) => <div key={index} className="flex items-center gap-6 py-2.5"><Skeleton className="h-4 w-40" /><Skeleton className="h-4 flex-1" /></div>)}</div>;
const Empty = ({ children }) => <p className="border-t border-border py-14 text-center text-[14px] text-muted-foreground">{children}</p>;
const Cell = ({ name, children, className }) => <div className={cn("min-w-0", className)}><dt className={label}>{name}</dt><dd className="break-words text-[14px] leading-5">{children}</dd></div>;

// Placed is solid, everyone else is ticks. The bar's length is the group's size next to the largest group.
function ShareBar({ part, whole, most, text }) {
  return <span role="img" aria-label={text} title={text} style={{ width: `${Math.max(4, whole / most * 100)}%` }} className="flex h-[18px] items-end">
    {part > 0 && <span style={{ width: `${part / whole * 100}%` }} className="grow-x h-full shrink-0 bg-foreground" />}<span className="ticks h-[11px] flex-1 text-tick" />
  </span>;
}

function GroupRow({ row, group, most }) {
  const company = group === "company", whole = company ? row.applicants : row.students;
  const name = company ? row.companyName : group === "branch" ? row._id.branch ? branchLabel(row._id.branch) : "Branch not supplied" : row._id.year ? `Class of ${row._id.year}` : "Year not supplied";
  return <li className={cn("grid grid-cols-3 items-center gap-x-3 gap-y-2 py-1", groupColumns)}>
    <div className="col-span-3 min-w-0 lg:col-span-1"><h3 className="break-words text-[15px] font-normal leading-5">{name}</h3>{group === "branch" && row._id.course !== row._id.branch && <p className="text-[13px] leading-5 text-muted-foreground">{row._id.course || "Course not supplied"}</p>}{company && <p className="text-[13px] leading-5 text-muted-foreground">{plural(row.applications, "application")}</p>}</div>
    <div className="col-span-3 lg:col-span-1">{whole > 0 ? <ShareBar part={row.placed} whole={whole} most={most} text={`${name}: ${count(row.placed)} of ${count(whole)} placed`} /> : <span className="text-[13px] text-muted-foreground">{company ? "No applicants" : "No students"}</span>}</div>
    <dl className="contents">
      <Cell name={company ? "Applicants" : "Students"}>{count(whole)}</Cell><Cell name={company ? "Placed here" : "Placed"}>{count(row.placed)}</Cell>
      <Cell name="Rate">{company ? `${percent(row.placed, whole)}%` : `${row.placementRate}%`}</Cell>
      <Cell name="Recorded offers">{count(row.recordedOffers)}</Cell><Cell name="Active offers">{count(row.activeOffers)}</Cell>
    </dl>
  </li>;
}

function Totals({ query }) {
  const data = query.data;
  if (query.error) return <Failure query={query} />;
  if (!data) return <div role="status" className="mb-1.5 grid shrink-0 gap-1.5 sm:grid-cols-2 lg:grid-cols-4"><span className="sr-only">Loading totals…</span>{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-[150px] rounded-xl" />)}</div>;
  const complete = data.students - data.incompleteProfiles, share = percent(complete, data.students);
  const offers = [["issued", "Issued", "ink"], ["accepted", "Accepted", "brand"], ["joined", "Joined", "brand"], ["declined", "Declined", "soft"], ["revoked", "Revoked", "soft"]];
  return <section aria-label="Placement totals" className="mb-1.5 grid shrink-0 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
    <Panel icon={GraduationCap} title="Placement rate" className="min-h-[150px]">
      <BigNumber value={data.placementRate} suffix="%" decimals={oneDecimal(data.placementRate)} className="mt-1 text-[30px]" />
      <div className="mt-2 flex justify-between gap-3"><Stat value={data.placed} label="Placed" tone="brand" /><Stat value={data.unplaced} label="Unplaced" align="right" /></div>
      <div className="mt-auto pt-3"><SegmentBar label="Registered students" total={data.students} rest="Unplaced" segments={[{ label: "Placed", value: data.placed, tone: "brand" }]} /></div>
    </Panel>
    <Panel icon={UserCircle} title="Registered students" className="min-h-[150px] overflow-hidden pb-3">
      <div className="-mb-4 mt-2 flex justify-between gap-3"><Stat value={complete} label="Profile complete" /><Stat value={data.incompleteProfiles} label="Incomplete" align="right" /></div>
      <div className="mx-auto mt-auto w-full max-w-[170px]"><Gauge value={share} label={`${count(data.students)} registered students, ${share}% with a complete profile`}><BigNumber value={data.students} /><p className="text-center text-[12px] text-muted-foreground">{share}% complete</p></Gauge></div>
    </Panel>
    <Panel icon={PaperPlane} title="Applications" className="min-h-[150px]">
      <BigNumber value={data.applications} className="mt-1 text-[30px]" />
      <div className="mt-2 flex justify-between gap-3"><Stat value={data.recordedOffers} label="Led to an offer" tone="ink" /><Stat value={data.students ? (data.applications / data.students).toFixed(1) : "—"} label="Per student" align="right" /></div>
      <div className="mt-auto pt-3"><SegmentBar label="Applications" total={data.applications} rest="No offer" segments={[{ label: "Led to an offer", value: data.recordedOffers, tone: "ink" }]} /></div>
    </Panel>
    <Panel icon={Handshake} title="Offers" className="min-h-[150px]">
      <div className="mt-1 flex justify-between gap-3"><Stat value={data.recordedOffers} label="Recorded" /><Stat value={data.activeOffers} label="Active" align="right" /></div>
      <div className="mt-auto pt-3"><TickColumns showValues height={28} label="Offers by outcome" items={offers.map(([key, name, tone]) => ({ id: key, value: data[key], label: name, tone, tip: `${name}: ${plural(data[key], "offer")}` }))} /></div>
    </Panel>
  </section>;
}

function ReportContent({ cohort, overview }) {
  const [group, setGroup] = useState("branch"), [groupPage, setGroupPage] = useState(1), [companySearch, setCompanySearch] = useState("");
  const groupSize = useFitRows(43, 425, 7), studentSize = useFitRows(43, 425);
  const [search, setSearch] = useState(""), [placement, setPlacement] = useState(""), [studentPage, setStudentPage] = useState(1);
  const companyTerm = useDebouncedValue(companySearch), studentTerm = useDebouncedValue(search);
  const groups = usePagedQuery("/reports/groups", { ...cohort, group, page: groupPage, limit: groupSize, search: group === "company" ? companyTerm : "" });
  const students = usePagedQuery("/reports/students", { ...cohort, page: studentPage, limit: studentSize, search: studentTerm, placement });
  const groupLoading = groups.loading || (group === "company" && companySearch !== companyTerm);
  const studentLoading = students.loading || search !== studentTerm;
  const rows = groups.data?.groups || [], company = group === "company", most = Math.max(1, ...rows.map(row => company ? row.applicants : row.students));
  const searchBox = "h-9 min-w-0 rounded-lg border border-input bg-background px-3 text-[13px] outline-none focus:ring-2 focus:ring-ring";

  return <>
    <Totals query={overview} />
    <div className="fill-cols grid gap-1.5 xl:grid-cols-2">
    <section aria-labelledby="placement-summaries-heading" className={panel}>
      <header className="flex flex-wrap items-center justify-between gap-2 pb-2.5"><h2 id="placement-summaries-heading" className="text-[15px] font-normal leading-5">Placement by {group}</h2>
        <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full">{company && <input type="search" aria-label="Search companies" placeholder="Search companies" className={cn(searchBox, "max-sm:w-full sm:w-44")} maxLength={100} value={companySearch} onChange={event => { setCompanySearch(event.target.value); setGroupPage(1); }} />}
          <Segmented label="Summary grouping" className="[&>button:not([aria-pressed=true])]:hover:bg-muted max-sm:w-full" value={group} onChange={value => { setGroup(value); setGroupPage(1); }} options={[["branch", "Branch"], ...(cohort.passingYear ? [] : [["year", "Year"]]), ["company", "Company"]]} /></div>
      </header>
      <Failure query={groups} />
      <div aria-busy={groupLoading}>{groupLoading ? <Waiting name="placement summaries" rows={5} /> : rows.length > 0 ? <>
        <div aria-hidden="true" className={cn("hidden gap-x-3 pb-2 text-[12px] leading-4 text-muted-foreground lg:grid", groupColumns)}><span className="self-end">{company ? "Company" : group === "year" ? "Year" : "Branch"}</span><span className="flex items-center gap-4 self-end"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px] bg-foreground" />Placed</span><span className="flex items-center gap-1.5"><span className="ticks h-2 w-4 text-tick" />Everyone else</span></span><span className="self-end">{company ? "Applicants" : "Students"}</span><span className="self-end">{company ? "Placed here" : "Placed"}</span><span className="self-end">Rate</span><span className="self-end">Offers</span><span className="self-end">Active</span></div>
        <ul className="divide-y divide-border border-y border-border">{rows.map(row => <GroupRow key={JSON.stringify(row._id)} row={row} group={group} most={most} />)}</ul></> : !groups.error && <Empty>No records match these filters.</Empty>}</div>
      {company && <p className="mt-4 text-[13px] leading-5 text-muted-foreground">A student can appear under more than one company.</p>}
      {(groups.data?.pages || 1) > 1 && <Pagination compact data={groups.data} page={groupPage} onPage={setGroupPage} loading={groupLoading || Boolean(groups.error)} label={company ? "companies" : group === "year" ? "years" : "branches"} />}
    </section>

    <section aria-labelledby="placement-students-heading" className={panel}>
      <header className="flex flex-wrap items-center justify-between gap-2 pb-2.5"><h2 id="placement-students-heading" className="text-[15px] font-normal leading-5">Students</h2>
        <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full"><input type="search" aria-label="Search students" className={cn(searchBox, "max-sm:w-full sm:w-44")} maxLength={100} placeholder="Name, email or roll number" value={search} onChange={event => { setSearch(event.target.value); setStudentPage(1); }} />
          <Segmented label="Placement status" className="[&>button:not([aria-pressed=true])]:hover:bg-muted max-sm:w-full" value={placement} onChange={value => { setPlacement(value); setStudentPage(1); }} options={[["", "All"], ["PLACED", "Placed"], ["NOT_PLACED", "Unplaced"]]} /></div>
      </header>
      <Failure query={students} />
      <div aria-busy={studentLoading}>{studentLoading ? <Waiting name="students" rows={8} /> : students.data?.students.length > 0 ? <>
        <div aria-hidden="true" className={cn("hidden gap-x-3 pb-2 text-[12px] text-muted-foreground lg:grid", studentColumns)}><span>Student</span><span>Course and branch</span><span>Class of</span><span>Profile</span><span>Offers</span><span>Placement</span></div>
        <ul className="divide-y divide-border border-y border-border">{students.data.students.map(row => <li key={row._id} className={cn("grid grid-cols-2 items-center gap-x-3 gap-y-2 py-1", studentColumns)}>
          <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1"><span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-[13px]">{initials(row.name || row.email)}</span><div className="min-w-0"><h3 title={row.name} className="truncate text-[15px] font-normal leading-5">{row.name || "Name not supplied"}</h3><p title={row.email} className="truncate text-[13px] leading-5 text-muted-foreground">{row.email}</p></div></div>
          <dl className="contents"><Cell name="Course and branch">{[row.course, row.branch && branchLabel(row.branch)].filter(Boolean).join(" · ") || "—"}<span className="block text-[13px] text-muted-foreground">{row.enrollmentNo || "No roll number"}</span></Cell><Cell name="Class of">{row.passingYear || "—"}</Cell><Cell name="Profile"><span className={cn(!row.profileCompleted && "text-muted-foreground")}>{row.profileCompleted ? "Complete" : "Incomplete"}</span></Cell><Cell name="Active offers">{row.activeOffers}</Cell>
            <div><dt className={label}>Placement</dt><dd className={cn("flex items-center gap-2 text-[14px] leading-5", row.placementStatus !== "PLACED" && "text-muted-foreground")}><span aria-hidden="true" className={cn("h-2.5 w-2.5 rounded-[3px]", row.placementStatus === "PLACED" ? "bg-brand" : "bg-tick")} />{row.placementStatus === "PLACED" ? "Placed" : "Unplaced"}</dd></div></dl>
        </li>)}</ul></> : !students.error && <Empty>{search || placement ? "No students match. Try another search." : "No registered students in this selection."}</Empty>}</div>
      {(students.data?.pages || 1) > 1 && <Pagination compact data={students.data} page={studentPage} onPage={setStudentPage} loading={studentLoading || Boolean(students.error)} label="students" />}
    </section>
    </div>
  </>;
}

const everyone = { course: "", branch: "" };
export default function PlacementReports() {
  const { batch } = useBatch(), [filters, setFilters] = useState(everyone), cohort = { ...filters, passingYear: batch }, [version, setVersion] = useState(0);
  const options = usePagedQuery("/reports/options"), overview = usePagedQuery("/reports/overview", cohort);
  const changed = Object.values(filters).some(Boolean), report = overview.data;
  const choose = (key, name, values, all, show = value => value) => <FilterSelect key={key} label={name} value={filters[key]} options={[["", all], ...(options.data?.[values] || []).map(value => [String(value), show(value)])]} onChange={value => setFilters(old => ({ ...old, [key]: value }))} className="max-sm:w-full" />;
  return <div className="app-shell"><Navbar />
    <main className={pageLayout}>
      <PageHeader title="Reports" kicker={report ? `Registered students only. Updated ${formatPortalDate(report.asOf)}` : ""}>
        <section aria-label="Report filters" className="flex flex-wrap gap-1.5 max-sm:grid max-sm:w-full max-sm:grid-cols-2">
          {choose("course", "Course", "courses", "All courses")}{choose("branch", "Branch", "branches", "All branches", branchLabel)}
          {changed && <button type="button" onClick={() => setFilters(everyone)} aria-label="Reset report filters" className={secondaryButton}>Reset</button>}
          <button type="button" className={outlineButton} onClick={() => { overview.refresh(); setVersion(value => value + 1); }}>Refresh</button>
        </section>
      </PageHeader>
      <Failure query={options} />
      <ReportContent key={`${JSON.stringify(cohort)}:${version}`} cohort={cohort} overview={overview} />
    </main>
  </div>;
}
