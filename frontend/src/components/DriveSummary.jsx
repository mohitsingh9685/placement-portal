import DeadlineTicks from "./DeadlineTicks.jsx";
import { Clock } from "./icons.js";
import { isDriveOpen, timeUntil } from "../utils/overview.js";
import { formatPortalDate } from "../utils/studentExperience.js";
import { cn } from "@/lib/utils";

export function DeadlinePanel({ company, now }) {
  const open = isDriveOpen(company, now), status = company.drive?.status, deadline = company.registrationDeadline || company.drive?.registrationDeadline;
  const heading = open ? "Applications close" : status === "DRAFT" ? "Not published yet" : "Applications closed";
  const headline = open ? timeUntil(deadline, now) : status === "DRAFT" ? "Draft" : status === "CLOSED" ? "Closed" : "Deadline passed";
  return <section aria-label="Deadline" className={cn("flex min-h-[210px] flex-col rounded-xl p-6", open ? "insight-surface text-brand-foreground" : "bg-card")}>
    <h2 className="flex items-center gap-2 text-[14px] leading-5"><Clock weight="fill" aria-hidden="true" className="h-4 w-4" />{heading}</h2>
    <p className="mt-6 text-[34px] font-normal leading-none tracking-[-0.03em]">{headline}</p>
    <p className="mt-2.5 text-[13px] leading-5">{deadline ? formatPortalDate(deadline) : "No deadline set"}</p>
    {open && <DeadlineTicks deadline={deadline} now={now} onBrand className="mt-auto h-7 justify-between" />}
  </section>;
}

export function RoundList({ stages, className }) {
  return <ol className={className}>{stages.map((stage, index) => <li key={stage.key} className="relative flex gap-4 pb-5 text-[14px] leading-5 last:pb-0">{index < stages.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[13px] top-7 w-px bg-border" />}<span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-[12px]">{index + 1}</span><span className="min-w-0 break-words pt-1">{stage.name}</span></li>)}</ol>;
}
