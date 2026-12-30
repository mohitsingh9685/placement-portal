import { cn } from "@/lib/utils";
import { IN_PROGRESS, SELECTED } from "../utils/overview.js";
import { applicationStatus } from "../utils/studentExperience.js";

const statuses = ["ALL", ...IN_PROGRESS, ...SELECTED, "REJECTED", "WITHDRAWN"];
const tone = status => SELECTED.includes(status) ? "bg-brand" : ["REJECTED", "WITHDRAWN"].includes(status) ? "bg-tick" : "bg-foreground";

// Counts by status that double as the status filter. Each bar is that status's share of all applications.
export default function StatusStrip({ counts, total, value, onChange }) {
  return <div role="group" aria-label="Filter by status" className="mb-1.5 grid shrink-0 grid-cols-3 gap-0.5 rounded-xl bg-card p-1.5 lg:grid-cols-9">
    {statuses.map(status => { const count = status === "ALL" ? total : counts?.[status] || 0, on = value === status; return <button key={status} type="button" aria-pressed={on} onClick={() => onChange(status)} className={cn("min-w-0 rounded-lg px-3 py-1.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", on ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
      <span className="flex items-baseline gap-2"><span className="text-[18px] leading-6 tracking-[-0.02em]">{counts ? count.toLocaleString("en-IN") : "–"}</span><span className={cn("truncate text-[13px] leading-5", !on && "text-muted-foreground")}>{status === "ALL" ? "All" : applicationStatus(status)}</span></span>
      <span aria-hidden="true" className={cn("ticks mt-1 block h-[5px]", on ? "text-primary-foreground/40" : "text-tick")}><span style={{ width: `${total ? count / total * 100 : 0}%` }} className={cn("block h-full", on ? SELECTED.includes(status) ? "bg-brand dark:bg-primary-foreground" : "bg-primary-foreground" : tone(status))} /></span>
    </button>; })}
  </div>;
}
