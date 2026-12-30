import { Link } from "react-router-dom";
import DeadlineTicks from "./DeadlineTicks.jsx";
import { ArrowUpRight, Bookmark } from "./icons.js";
import { iconButton } from "./styles.js";
import { cn } from "@/lib/utils";
import { formatCompensation } from "../utils/compensation.js";
import { formatPortalDate } from "../utils/studentExperience.js";
import { initials, isDriveOpen, plural, timeUntil } from "../utils/overview.js";

const statusStyle = { Applied: "bg-primary text-primary-foreground", Eligible: "bg-brand text-brand-foreground", Open: "bg-brand text-brand-foreground", "Not eligible": "border border-border", Closed: "text-muted-foreground" };
const label = "text-[12px] leading-5 text-muted-foreground lg:sr-only";
export const driveColumns = "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_76px_minmax(0,1.05fr)_104px_84px]";

export default function OpportunityCard({ company, applied, guest, isSaved, saving, onSave, now }) {
  const roles = company.roles?.filter(role => role.isActive !== false) || [], role = roles[0];
  const open = isDriveOpen(company, now), several = roles.length > 1;
  const status = applied ? "Applied" : !open ? "Closed" : guest ? "Open" : company.eligible ? "Eligible" : "Not eligible";
  const compensation = formatCompensation(company);
  const cutoffs = roles.map(item => item.eligibility?.minCgpa).filter(value => value != null), lowest = cutoffs.length ? Math.min(...cutoffs) : company.minCgpa;
  const place = several ? roles.map(item => item.title).join(", ") : [role?.title || company.role || "Placement drive", role?.location].filter(Boolean).join(" · ");

  return <li className={cn("group relative grid grid-cols-2 items-center gap-x-4 gap-y-3.5 rounded-xl bg-card p-5 transition-colors lg:gap-x-6", driveColumns)}>
    <div className="flex min-w-0 items-center gap-4 col-span-2 pr-20 lg:col-span-1 lg:pr-0">
      <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-[14px] transition-colors group-hover:bg-brand group-hover:text-brand-foreground">{initials(company.companyName)}</span>
      <div className="min-w-0"><h2 className="truncate text-[17px] font-normal leading-6"><Link to={`/student/company/${company._id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring">{company.companyName}</Link></h2>
        <p title={place} className="truncate text-[13px] leading-5 text-muted-foreground">{several && <span className="text-foreground">{plural(roles.length, "role")} · </span>}{place}</p></div>
    </div>
    <dl className="contents">
      <div className="min-w-0"><dt className={label}>Compensation</dt><dd title={compensation} className="line-clamp-2 break-words text-[14px] leading-5">{compensation}</dd></div>
      <div className="min-w-0"><dt className={label}>Min. CGPA</dt><dd className="text-[14px] leading-5">{lowest ?? "Any"}{several && new Set(cutoffs).size > 1 && "+"}</dd></div>
      <div className="min-w-0"><dt className={label}>Apply by</dt><dd className="text-[14px] leading-5">{open ? <span title={formatPortalDate(company.registrationDeadline)} className="flex items-center gap-3"><DeadlineTicks deadline={company.registrationDeadline} now={now} className="hidden xl:flex" /><span className="truncate">{timeUntil(company.registrationDeadline, now).replace(/^in /, "")}{company.registrationDeadline ? " left" : ""}</span></span> : <span className="text-muted-foreground">{company.registrationDeadline ? formatPortalDate(company.registrationDeadline).split(",")[0] : "Closed"}</span>}</dd></div>
      <div className="self-end lg:self-center lg:justify-self-start"><dt className="sr-only">Status</dt><dd className={cn("inline-block whitespace-nowrap rounded-lg text-[13px] leading-5", status !== "Closed" && "px-2.5 py-1", statusStyle[status])}>{status}</dd></div>
    </dl>
    <div className="absolute right-3 top-6 flex items-center justify-end lg:static">
      {!guest && <button type="button" disabled={saving} aria-label={`${isSaved ? "Unsave" : "Save"} ${company.companyName}`} aria-pressed={isSaved} onClick={onSave} className={cn(iconButton, "relative z-10")}><Bookmark weight={isSaved ? "fill" : "regular"} className="h-[18px] w-[18px]" /></button>}
      <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"><ArrowUpRight weight="bold" className="h-4 w-4" /></span>
    </div>
  </li>;
}
