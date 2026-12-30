import StageTrack from "./StageTrack.jsx";
import { ArrowUpRight } from "./icons.js";
import { cn } from "@/lib/utils";
import { IN_PROGRESS, initials, SELECTED } from "../utils/overview.js";
import { applicationStatus, formatPortalDate } from "../utils/studentExperience.js";

const label = "text-[12px] leading-5 text-muted-foreground lg:sr-only";
export const applicantColumns = "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_64px_minmax(0,1.15fr)_96px_40px]";

export default function ApplicantRow({ application: app, showRole, selectable, selected, onSelect, onOpen }) {
  const snapshot = app.effectiveSnapshot || app.snapshot || {}, name = snapshot.name || "Unknown student", title = app.snapshot?.roleTitle || app.role?.title;
  const status = applicationStatus(app.status), round = app.currentStageName || "Applied", canSelect = selectable && IN_PROGRESS.includes(app.status);
  const pending = app.requests?.some(request => request.status === "PENDING");
  return <li className={cn("group relative grid grid-cols-2 items-start gap-x-4 gap-y-3.5 px-4 py-3 transition-colors hover:bg-muted/60 lg:py-1.5 lg:items-center lg:gap-x-6", applicantColumns, selected && "ring-2 ring-inset ring-primary")}>
    <div className="col-span-2 flex min-w-0 items-center gap-4 pr-10 lg:col-span-1 lg:pr-0">
      {selectable ? <label className={cn("relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[14px] transition-colors focus-within:ring-2 focus-within:ring-ring", canSelect && "cursor-pointer", selected ? "bg-primary" : "bg-muted")}>
        {canSelect && <input type="checkbox" aria-label={`Select ${snapshot.name || snapshot.email}`} checked={selected} onChange={event => onSelect(event.target.checked)} className={cn("peer absolute inset-0 m-auto h-[18px] w-[18px] cursor-pointer accent-brand transition-opacity", selected ? "" : "opacity-0 focus-visible:opacity-100 group-hover:opacity-100 max-lg:opacity-100")} />}
        <span aria-hidden="true" className={cn(canSelect && (selected ? "hidden" : "max-lg:hidden peer-focus-visible:invisible group-hover:invisible"))}>{initials(name)}</span>
      </label> : <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-[14px]">{initials(name)}</span>}
      <div className="min-w-0"><h3 className="truncate text-[14px] leading-5"><button type="button" aria-haspopup="dialog" onClick={onOpen} title={name} className="max-w-full truncate text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring">{name}</button></h3>
        <p title={snapshot.email} className="truncate text-[13px] leading-5 text-muted-foreground">{snapshot.email}</p></div>
    </div>
    <dl className="contents">
      <div className="min-w-0"><dt className={label}>{showRole ? "Role" : "Academics"}</dt><dd title={showRole ? title : `${snapshot.course || "—"} · ${snapshot.branch || "—"}`} className="text-[14px] leading-5"><span className="block truncate">{showRole ? title : [snapshot.course, snapshot.branch].filter(Boolean).join(" · ") || "—"}</span><span className="block truncate text-[13px] text-muted-foreground">{showRole ? [snapshot.course, snapshot.branch].filter(Boolean).join(" · ") : snapshot.enrollmentNo || "No roll number"}</span></dd></div>
      <div className="min-w-0"><dt className={label}>CGPA</dt><dd className="text-[16px] leading-5">{snapshot.cgpa ?? "—"}</dd></div>
      <div className="min-w-0 max-lg:col-span-2"><dt className="sr-only">Round</dt><dd><StageTrack application={app} /><span className="mt-1.5 flex items-center justify-between gap-3 text-[13px] leading-5"><span title={round} className="truncate">{SELECTED.includes(app.status) || !IN_PROGRESS.includes(app.status) || round === status ? status : round}</span>{pending ? <span className="shrink-0 text-warning">Request</span> : round !== status && <span className="shrink-0 truncate text-muted-foreground">{IN_PROGRESS.includes(app.status) ? status : round}</span>}</span></dd></div>
      <div className="min-w-0"><dt className={label}>Applied</dt><dd title={formatPortalDate(app.appliedAt)} className="text-[14px] leading-5 text-muted-foreground">{formatPortalDate(app.appliedAt).split(",")[0]}</dd></div>
    </dl>
    <span aria-hidden="true" className="absolute right-3 top-5 flex h-10 w-10 items-center justify-center transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 lg:static"><ArrowUpRight weight="bold" className="h-4 w-4" /></span>
  </li>;
}
