import QueryStatus from "./QueryStatus.jsx";
import { Skeleton } from "../ui/skeleton.jsx";
import { categoryLabel } from "../../utils/support.js";
import { timeAgo } from "../../utils/overview.js";
import { cn } from "@/lib/utils";

export default function QueryList({ queries, loading, staff = false, selected, onSelect, now }) {
  if (loading) return <div role="status" className="divide-y divide-border"><span className="sr-only">Loading queries…</span>{Array.from({ length: 6 }, (_, index) => <div key={index} className="space-y-2 px-4 py-3"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>)}</div>;
  return <ul className="divide-y divide-border">{queries.map(query => { const on = query._id === selected; return <li key={query._id}>
    <button type="button" aria-current={on || undefined} onClick={() => onSelect(query._id)} className={cn("block w-full px-4 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", on ? "bg-muted shadow-[inset_3px_0_0_hsl(var(--foreground))]" : "hover:bg-muted/60")}>
      <span className="flex items-baseline justify-between gap-3"><span className="truncate text-[14px] leading-5">{query.subject}</span><time dateTime={query.updatedAt} className="shrink-0 text-[12px] leading-5 text-muted-foreground">{timeAgo(query.updatedAt, now)}</time></span>
      <span className="mt-0.5 flex items-center justify-between gap-3"><span className="truncate text-[12px] leading-5 text-muted-foreground">{[staff && query.studentName, categoryLabel(query.category), query.company?.companyName, staff && (query.assigneeName || "Unassigned")].filter(Boolean).join(" · ")}</span><QueryStatus status={query.status} staff={staff} /></span>
    </button>
  </li>; })}</ul>;
}
