import { Check, Lock, WarningCircle } from "../icons.js";
import { cn } from "@/lib/utils";
import { STATUSES } from "../../utils/attendance.js";

const icons = { CLEAR: Check, WARNING: WarningCircle, SUGGESTED: WarningCircle, BLOCKED: Lock };
export default function StatusMark({ status, className }) {
  const Icon = icons[status], { label, tone } = STATUSES[status];
  return <span className={cn("inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[13px] leading-5", tone ? `tone-${tone} tone-tint` : "bg-primary text-primary-foreground", className)}><Icon weight={status === "CLEAR" ? "bold" : "fill"} aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span className={tone ? "text-foreground" : undefined}>{label}</span></span>;
}
