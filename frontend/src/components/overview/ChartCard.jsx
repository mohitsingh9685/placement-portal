import { Link } from "react-router-dom";
import { ArrowUpRight } from "../icons.js";
import { focusRing } from "../styles.js";
import { cn } from "@/lib/utils";

function IconTile({ icon, tone, className }) {
  const Icon = icon;
  return <span aria-hidden="true" className={cn(`tone-${tone} tone-tint flex h-9 w-9 shrink-0 items-center justify-center rounded-lg`, className)}><Icon weight="fill" className="h-[18px] w-[18px]" /></span>;
}

export function NumberCard({ icon, tone, value, suffix, label, to }) {
  return <Link to={to} className={cn("flex items-center gap-4 rounded-xl bg-card p-4 transition-transform hover:-translate-y-0.5", focusRing)}>
    <IconTile icon={icon} tone={tone} className="h-12 w-12 [&_svg]:h-6 [&_svg]:w-6" />
    <span className="min-w-0"><span className="block text-[30px] font-medium leading-8 tracking-[-0.03em]">{value}{suffix && <span className="text-[18px] leading-none">{suffix}</span>}</span><span className="block truncate text-[14px] leading-5 text-muted-foreground">{label}</span></span>
  </Link>;
}

export default function ChartCard({ icon, tone, title, note, to, query, className, children }) {
  return <section aria-label={title} className={cn("flex min-h-[250px] min-w-0 flex-col rounded-xl bg-card p-4 lg:min-h-0", className)}>
    <header className="flex shrink-0 items-center gap-3"><IconTile icon={icon} tone={tone} /><h2 className="min-w-0 truncate text-[16px] font-medium leading-6 tracking-[-0.01em]">{title}</h2>
      <span className="ml-auto flex shrink-0 items-center gap-1 text-[14px] text-muted-foreground">{note}{to && <Link to={to} aria-label={`Open ${title}`} className={cn("-mr-1 rounded-md p-2 text-foreground hover:bg-muted", focusRing)}><ArrowUpRight weight="bold" className="h-3.5 w-3.5" /></Link>}</span></header>
    {query?.error ? <p role="alert" className="m-auto text-[14px] text-muted-foreground">{query.error} <button type="button" onClick={query.refresh} className="text-foreground underline underline-offset-4">Try again</button></p>
      : query?.loading ? <div role="status" className="mt-4 min-h-[120px] flex-1 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"><span className="sr-only">Loading…</span></div> : children}
  </section>;
}
