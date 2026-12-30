import { secondaryButton } from "./styles.js";
import { cn } from "@/lib/utils";

export default function Pagination({ data, page, onPage, loading, label = "results", compact = false, nextLabel = "Next" }) {
  const pages = data?.pages || 1, total = data?.total ?? 0, limit = data?.limit || 20;
  const button = cn(secondaryButton, "text-[13px]", compact ? "px-3 py-1.5" : "bg-card px-3 py-1.5");
  return <nav aria-label={`${label} pages`} className={cn("flex flex-wrap items-center justify-between gap-3 text-[13px] leading-5", compact ? "mt-2" : "mt-2 shrink-0")}>
    <p aria-live="polite" className="text-muted-foreground">{loading ? "Loading…" : `${total ? Math.min((page - 1) * limit + 1, total) : 0}–${Math.min(page * limit, total)} of ${total} ${label}`}</p>
    <div className="flex items-center gap-1.5"><button type="button" disabled={loading || page <= 1} onClick={() => onPage(page > pages ? 1 : page - 1)} className={button}>Previous</button><span className="px-2">Page {page} of {pages}</span><button type="button" disabled={loading || page >= pages} onClick={() => onPage(page + 1)} className={button}>{nextLabel}</button></div>
  </nav>;
}
