import { Link } from "react-router-dom";
import { ArrowUpRight } from "../icons.js";
import { initials, plural, timeUntil } from "../../utils/overview.js";
import { PanelRow } from "./OverviewLayout.jsx";

export default function DriveTiles({ companies, open, to, now }) {
  return <section aria-label={open ? "Closing soonest" : "Recent drives"}><PanelRow>
    {companies.map(company => {
      const destination = to(company), roles = company.roles?.filter(role => role.isActive !== false) || [];
      const body = <>
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-[13px] transition-colors group-hover:bg-brand group-hover:text-brand-foreground">{initials(company.companyName)}</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-[14px] leading-5">{company.companyName}</span><span className="block truncate text-[12px] leading-5 text-muted-foreground">{open ? `Closes ${timeUntil(company.registrationDeadline, now)}` : company.drive?.status === "DRAFT" ? "Draft" : "Closed"} · {roles.length === 1 ? roles[0].title : plural(roles.length, "role")}</span></span>
        {destination && <ArrowUpRight weight="bold" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 self-start" />}
      </>;
      const style = "group flex min-w-0 items-center gap-4 rounded-xl bg-card p-5";
      return destination ? <Link key={company._id} to={destination} className={`${style} focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring`}>{body}</Link> : <div key={company._id} className={style}>{body}</div>;
    })}
  </PanelRow></section>;
}
