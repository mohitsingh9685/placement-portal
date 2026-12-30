import { cn } from "@/lib/utils";
export default function AccessMark({ disabled, className }) {
  return <span className={cn("inline-flex items-center gap-2 whitespace-nowrap text-[14px] leading-5", disabled && "text-muted-foreground", className)}><span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0 rounded-[3px]", disabled ? "border-[1.5px] border-tick" : "bg-brand")} />{disabled ? "Disabled" : "Active"}</span>;
}
