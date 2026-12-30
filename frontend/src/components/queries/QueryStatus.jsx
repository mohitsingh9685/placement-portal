import { queryStatus } from "../../utils/support.js";
import { cn } from "@/lib/utils";

// Green marks whoever has to act next; the words always say it too.
export default function QueryStatus({ status, staff = false, className }) {
  const turn = status === (staff ? "OPEN" : "ANSWERED");
  return <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[12px] leading-5", !turn && "text-muted-foreground", className)}>
    <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", turn ? "bg-brand ring-1 ring-foreground/20" : status === "RESOLVED" ? "bg-foreground" : status === "REJECTED" ? "bg-destructive" : "border-[1.5px] border-foreground/50")} />{queryStatus(status, staff)}
  </span>;
}
