import { cn } from "@/lib/utils";

// A checkbox with its label and an optional hint; the whole row is clickable.
export default function CheckRow({ label, hint, checked, onChange, className, ...props }) {
  return <label className={cn("flex min-w-0 cursor-pointer items-start gap-3 text-[14px] leading-5 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50", className)}><input type="checkbox" checked={Boolean(checked)} onChange={event => onChange(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" {...props} /><span className="min-w-0 break-words">{label}{hint && <span className="block text-[13px] text-muted-foreground">{hint}</span>}</span></label>;
}
