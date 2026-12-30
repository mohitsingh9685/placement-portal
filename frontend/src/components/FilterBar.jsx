import { useId, useState } from "react";
import { Search, Sliders } from "./icons.js";
import { secondaryButton } from "./styles.js";
import { cn } from "@/lib/utils";

// Search plus a row of filters. Below `lg` the filters fold behind one button.
export default function FilterBar({ label, search, onSearch, placeholder, changed, onReset, resetLabel = "Reset filters", maxLength = 100, className, children }) {
  const [open, setOpen] = useState(false), id = useId();
  const reset = changed && <button type="button" aria-label={resetLabel} onClick={onReset} className={cn(secondaryButton, "px-3 text-[13px]")}>Reset</button>;
  return <section aria-label={label} className={cn("shrink-0 rounded-xl bg-card p-1.5", className)}>
    <div className="flex gap-1.5">
      <label className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 focus-within:ring-2 focus-within:ring-ring"><Search weight="bold" aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="sr-only">{placeholder}</span><input type="search" maxLength={maxLength} value={search} onChange={event => onSearch(event.target.value)} placeholder={placeholder} className="h-10 w-full min-w-0 bg-transparent text-[14px] outline-none" /></label>
      {children && <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-controls={id} className={cn(secondaryButton, "lg:hidden")}><Sliders weight="bold" className="h-4 w-4" />Filters</button>}
      <div className="hidden gap-1.5 lg:flex">{children}{reset}</div>
    </div>
    {children && open && <div id={id} className="grid grid-cols-2 gap-1.5 pt-2.5 sm:grid-cols-3 lg:hidden">{children}{reset}</div>}
  </section>;
}
