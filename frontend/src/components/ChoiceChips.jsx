import { cn } from "@/lib/utils";

// Small toggles in a wrapping row. `multiple` keeps a list; otherwise one value is chosen.
export default function ChoiceChips({ legend, hint, options, value, onChange, multiple = false, name, className }) {
  const chosen = key => multiple ? value.includes(key) : value === key;
  const pick = key => onChange(multiple ? chosen(key) ? value.filter(item => item !== key) : [...value, key] : key);
  return <fieldset className={cn("min-w-0", className)}><legend className="text-[13px] leading-5">{legend}{hint && <span className="ml-2 text-muted-foreground">{hint}</span>}</legend>
    <div className="mt-1.5 flex flex-wrap gap-1">{options.map(([key, label]) => <label key={key} className={cn("cursor-pointer rounded-lg px-3 py-1.5 text-[13px] leading-5 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40", chosen(key) ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-border")}>
      <input type={multiple ? "checkbox" : "radio"} name={name} value={key} checked={chosen(key)} onChange={() => pick(key)} className="sr-only" />{label}</label>)}</div>
  </fieldset>;
}
