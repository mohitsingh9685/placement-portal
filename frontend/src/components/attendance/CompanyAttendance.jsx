import MarkChip from "./MarkChip.jsx";
import { cn } from "@/lib/utils";
import { shortDate } from "../../utils/attendance.js";
import { applicationStatus } from "../../utils/studentExperience.js";

// Every company a student applied to, with how they did in each round they reached.
export default function CompanyAttendance({ companies, className }) {
  return <ul className={cn("divide-y divide-border", className)}>{companies.map(item => <li key={item._id} className="grid gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:items-center">
    <div className="min-w-0"><h3 className="flex items-center gap-2 text-[15px] leading-5"><span className="truncate">{item.companyName}</span>{item.missed && <span className="tone-coral tone-tint shrink-0 rounded px-1.5 text-[12px] leading-5"><span className="text-foreground">Missed</span></span>}</h3>
      <p className="mt-0.5 truncate text-[13px] leading-5 text-muted-foreground">{[item.role, applicationStatus(item.status), `Applied ${shortDate(item.appliedAt)}`].filter(Boolean).join(" · ")}</p></div>
    <dl className="flex min-w-0 flex-wrap gap-x-5 gap-y-2">{item.rounds.map(round => <div key={round.key} className="min-w-0"><dt className="truncate text-[12px] leading-4 text-muted-foreground">{round.name}</dt><dd className="mt-1"><MarkChip mark={round.mark} title={round.mark ? [round.byName && `By ${round.byName}`, shortDate(round.at)].filter(Boolean).join(", ") : undefined} /></dd></div>)}</dl>
  </li>)}</ul>;
}
