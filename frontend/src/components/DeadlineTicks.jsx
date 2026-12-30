import { timeUntil } from "../utils/overview.js";
import { cn } from "@/lib/utils";

const DAYS = 14;
// One line per day left, up to two weeks. The text beside it always states the time as well.
export default function DeadlineTicks({ deadline, now, className, onBrand = false }) {
  if (!deadline) return null;
  const left = Math.max(0, Math.min(DAYS, Math.ceil((new Date(deadline) - now) / 86400000)));
  return <span role="img" title="Each line is one day left, up to 14" aria-label={`Closes ${timeUntil(deadline, now)}`} className={cn("flex h-4 items-end gap-[3px]", className)}>
    {Array.from({ length: DAYS }, (_, index) => <span key={index} className={cn("w-[2px]", index < left ? cn("h-full", onBrand ? "bg-brand-foreground" : "bg-foreground") : cn("h-1/2", onBrand ? "bg-brand-foreground/25" : "bg-tick"))} />)}
  </span>;
}
