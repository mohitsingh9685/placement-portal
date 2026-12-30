import { Link } from "react-router-dom";
import DeadlineTicks from "./DeadlineTicks.jsx";
import DriveStatus from "./DriveStatus.jsx";
import { ArrowUpRight, Pencil } from "./icons.js";
import { focusRing, iconButton } from "./styles.js";
import { cn } from "@/lib/utils";
import { academicDescription } from "../utils/academics.js";
import { adminCompanyDestination } from "../utils/adminCompanyNavigation.js";
import { formatCompensation } from "../utils/compensation.js";
import { hasPermission } from "../utils/permissions.js";
import { initials, isDriveOpen, plural, timeUntil } from "../utils/overview.js";
import { formatPortalDate } from "../utils/studentExperience.js";

const label = "text-[12px] leading-5 text-muted-foreground lg:sr-only";
export const adminDriveColumns = "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)_minmax(0,1.05fr)_minmax(0,0.85fr)_104px_88px_84px]";
export const plainDriveColumns = "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)_minmax(0,1.05fr)_minmax(0,0.85fr)_88px_84px]";

export default function AdminDriveRow({ company, user, most, now, columns }) {
  const canView = hasPermission(user, "applications.view"), canManage = hasPermission(user, "companies.manage");
  const destination = adminCompanyDestination(company, user), roles = company.roles || [], active = roles.filter(role => role.isActive !== false);
  const several = roles.length > 1, open = isDriveOpen(company, now), compensation = formatCompensation(company), deadline = company.registrationDeadline;
  const cutoffs = active.map(role => role.eligibility?.minCgpa).filter(value => value != null);
  const cutoff = several ? new Set(cutoffs).size > 1 || cutoffs.length !== active.length ? "Varies by role" : cutoffs[0] : company.minCgpa ?? cutoffs[0];
  const academics = [...new Set(active.map(role => academicDescription(role.eligibility)))].join(" · ");
  const academicsByRole = active.map(role => `${several ? `${role.title}: ` : ""}${academicDescription(role.eligibility)}`).join("\n");
  const place = several ? roles.map(role => role.title).join(", ") : [roles[0]?.title || company.role || "Placement drive", roles[0]?.location].filter(Boolean).join(" · ");
  const applicants = `/admin/company/${company._id}/applications${roles.length === 1 ? `?roleId=${roles[0]._id}` : ""}`;

  return <li className={cn("group relative grid grid-cols-2 items-start gap-x-4 gap-y-3.5 rounded-xl bg-card p-5 lg:items-center lg:gap-x-6", columns)}>
    <div className="col-span-2 flex min-w-0 items-center gap-4 pr-20 lg:col-span-1 lg:pr-0">
      <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-[14px] transition-colors group-hover:bg-brand group-hover:text-brand-foreground">{initials(company.companyName)}</span>
      <div className="min-w-0"><h2 className="truncate text-[17px] font-normal leading-6">{destination ? <Link to={destination.to} title={destination.label} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring">{company.companyName}</Link> : company.companyName}</h2>
        <p title={place} className="truncate text-[13px] leading-5 text-muted-foreground">{several && <span className="text-foreground">{plural(roles.length, "role")} · </span>}{place}</p></div>
    </div>
    <dl className="contents">
      <div className="min-w-0"><dt className={label}>Compensation</dt><dd title={compensation} className="line-clamp-2 break-words text-[14px] leading-5">{compensation}</dd></div>
      <div className="min-w-0"><dt className={label}>Eligibility</dt><dd className="text-[14px] leading-5">{cutoff === "Varies by role" ? "CGPA varies by role" : cutoff ? `CGPA ${cutoff}` : "Any CGPA"}<span title={academicsByRole} className="block truncate text-[13px] text-muted-foreground">{academics || "No courses set"}</span></dd></div>
      <div className="min-w-0"><dt className={label}>Apply by</dt><dd className="text-[14px] leading-5">{open ? <span title={formatPortalDate(deadline)} className="flex items-center gap-3"><DeadlineTicks deadline={deadline} now={now} className="hidden xl:flex" /><span className="truncate">{timeUntil(deadline, now).replace(/^in /, "")}{deadline ? " left" : ""}</span></span> : <span title={deadline ? formatPortalDate(deadline) : undefined} className="text-muted-foreground">{deadline ? formatPortalDate(deadline).split(",")[0] : "Not set"}</span>}</dd></div>
      {canView && <div className="min-w-0"><dt className={label}>Applications</dt><dd><Link to={applicants} aria-label={`View ${plural(company.applicationCount || 0, "applicant")} for ${company.companyName}`} className={cn("relative z-10 -m-2 block rounded-md p-2 hover:bg-muted", focusRing)}>
        <span className="block text-[17px] leading-6">{(company.applicationCount ?? 0).toLocaleString("en-IN")}</span>
        <span aria-hidden="true" className="ticks mt-1 block h-[5px] w-full text-tick"><span style={{ width: `${(company.applicationCount || 0) / most * 100}%` }} className="block h-full bg-foreground" /></span>
      </Link></dd></div>}
      <div className="self-end lg:self-center lg:justify-self-start"><dt className="sr-only">Status</dt><dd><DriveStatus company={company} now={now} /></dd></div>
    </dl>
    <div className="absolute right-3 top-6 flex items-center justify-end lg:static">
      {canManage && <Link to={`/admin/edit-company/${company._id}`} aria-label={`Edit ${company.companyName} drive`} className={cn(iconButton, "relative z-10")}><Pencil weight="fill" className="h-4 w-4" /></Link>}
      {destination && <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"><ArrowUpRight weight="bold" className="h-4 w-4" /></span>}
    </div>
  </li>;
}
