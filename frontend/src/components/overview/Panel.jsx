import { Link } from "react-router-dom";
import { ArrowUpRight } from "../icons.js";
import { cn } from "@/lib/utils";

export default function Panel({ icon: Icon, title, to, linkLabel, action, className, children }) {
  return <section aria-label={title} className={cn("flex min-w-0 flex-col rounded-xl bg-card p-5", className)}>
    <header className="flex min-h-5 items-center gap-2.5">
      {Icon && <Icon weight="fill" aria-hidden="true" className="h-4 w-4 shrink-0" />}
      <h2 className="min-w-0 truncate text-[14px] leading-5 text-muted-foreground">{title}</h2>
      {to ? <Link to={to} aria-label={linkLabel || `Open ${title}`} className="-m-2 ml-auto rounded-md p-2 transition-transform hover:-translate-y-px hover:translate-x-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"><ArrowUpRight weight="bold" className="h-3.5 w-3.5" /></Link> : action && <div className="ml-auto">{action}</div>}
    </header>
    {children}
  </section>;
}
export const PanelError = ({ query }) => <p role="alert" className="my-auto py-6 text-[13px] text-muted-foreground">{query.error} <button type="button" onClick={query.refresh} className="text-foreground underline underline-offset-4">Try again</button></p>;
export const PanelEmpty = ({ children }) => <p className="my-auto py-6 text-[13px] leading-5 text-muted-foreground">{children}</p>;
