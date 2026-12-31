import { Link } from "react-router-dom";
import usePagedQuery from "../../hooks/usePagedQuery.js";
import { Lock } from "../icons.js";
import { focusRing } from "../styles.js";
import { cn } from "@/lib/utils";
import { blockLength } from "../../utils/attendance.js";

// Tells a blocked student before they spend time picking a drive. Shows nothing to everyone else.
export default function BlockBanner() {
  const block = usePagedQuery("/student/status").data?.block;
  if (!block) return null;
  return <Link to="/status" className={cn("mb-1.5 flex shrink-0 items-center gap-3 rounded-xl bg-primary px-4 py-2.5 text-[14px] leading-5 text-primary-foreground", focusRing)}><Lock weight="fill" aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1">You can’t apply for now · {blockLength(block)}</span><span className="shrink-0 underline underline-offset-4">See why</span></Link>;
}
