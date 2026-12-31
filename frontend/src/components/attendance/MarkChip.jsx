import { Check, Minus, X } from "../icons.js";
import { cn } from "@/lib/utils";
import { MARKS, markLabel } from "../../utils/attendance.js";

const icons = { PRESENT: Check, ABSENT: X, EXCUSED: Minus };
// A mark is always an icon and a word, so it never depends on colour alone.
export default function MarkChip({ mark, title, blank = false, className }) {
  const Icon = icons[mark];
  if (!Icon) return <span title={title} className={cn("inline-flex h-7 items-center rounded-md border border-dashed border-tick px-2 text-[13px] leading-5 text-muted-foreground", className)}>{!blank && "Not marked"}</span>;
  return <span title={title} className={cn(`tone-${MARKS[mark].tone} tone-tint inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[13px] leading-5`, className)}><Icon weight="bold" aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span className="text-foreground">{markLabel(mark)}</span></span>;
}
