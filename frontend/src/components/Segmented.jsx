import { focusRing } from "./styles.js";
import { cn } from "@/lib/utils";

// A short set of choices shown side by side; the black pill is the current one.
export default function Segmented({ label, options, value, onChange, className }) {
  return <div role="group" aria-label={label} className={cn("flex max-w-full overflow-x-auto [scrollbar-width:none]", className)}>{options.map(([key, name]) => <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={cn("whitespace-nowrap rounded-lg px-4 py-2.5 text-[14px] leading-5 transition-colors max-sm:flex-1 sm:px-5", focusRing, "focus-visible:-outline-offset-2", value === key ? "bg-primary text-primary-foreground" : "hover:bg-card")}>{name}</button>)}</div>;
}
