import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select.jsx";
import { cn } from "@/lib/utils";

// Radix selects cannot hold an empty value, so "" (no filter) travels as "all".
export default function FilterSelect({ label, value, options, onChange, className }) {
  return <Select value={value || "all"} onValueChange={next => onChange(next === "all" ? "" : next)}>
    <SelectTrigger aria-label={label} className={cn("h-10 w-auto gap-2 rounded-lg border-border bg-background px-3 text-[13px] shadow-none focus:ring-1", className)}><SelectValue /></SelectTrigger>
    <SelectContent>{options.map(([id, name]) => <SelectItem key={id || "all"} value={id ? String(id) : "all"}>{name}</SelectItem>)}</SelectContent>
  </Select>;
}
