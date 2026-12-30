import { isDriveOpen } from "../utils/overview.js";
import { cn } from "@/lib/utils";

const names = { DRAFT: "Draft", PUBLISHED: "Published", CLOSED: "Closed" };
// Green means students can apply right now; a published drive past its deadline is no longer green.
export default function DriveStatus({ company, now, className }) {
  const status = company.drive?.status, open = isDriveOpen(company, now);
  return <span className={cn("inline-flex items-center gap-2 whitespace-nowrap text-[14px] leading-5", status === "CLOSED" && "text-muted-foreground", className)}><span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0 rounded-[3px]", open ? "bg-brand" : status === "DRAFT" ? "border-[1.5px] border-foreground" : "bg-tick")} />{names[status] || status || "Draft"}</span>;
}
