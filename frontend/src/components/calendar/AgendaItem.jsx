import { Link } from "react-router-dom";
import eventIcon from "./eventIcon.js";
import { Calendar, LinkIcon, MapPin } from "../icons.js";
import { clock, eventLabel } from "../../utils/support.js";
import { cn } from "@/lib/utils";

// `when` replaces the time when a list mixes several days.
export default function AgendaItem({ item, when, to, full = false, children }) {
  const Icon = eventIcon[item.type] || Calendar, deadline = item.type === "DEADLINE";
  const title = deadline ? `${item.company?.companyName || "Drive"} closes` : item.title;
  const place = [!deadline && item.company?.companyName, deadline && item.applied && "You applied", item.venue].filter(Boolean).join(" · ");
  return <li className="flex items-start gap-3 py-1.5">
    <span aria-hidden="true" className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", deadline ? "bg-muted" : "bg-brand text-brand-foreground")}><Icon weight="fill" className="h-4 w-4" /></span>
    <div className="min-w-0 flex-1">
      <p className="flex items-baseline justify-between gap-3 text-[14px] leading-5"><span className={cn("min-w-0", full ? "break-words" : "truncate")}><span className="sr-only">{eventLabel(item.type)}: </span>{to ? <Link to={to} className="rounded underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{title}</Link> : title}</span><time dateTime={item.startsAt} className="shrink-0 text-[12px] text-muted-foreground">{when || `${clock(item.startsAt)}${item.endsAt && full ? ` – ${clock(item.endsAt)}` : ""}`}</time></p>
      {(place || full) && <p className={cn("text-[12px] leading-5 text-muted-foreground", !full && "truncate")}>{full && item.venue && <MapPin weight="fill" aria-hidden="true" className="mr-1 inline h-3 w-3 align-[-1px]" />}{place || eventLabel(item.type)}{full && item.applicantsOnly && " · Applicants only"}</p>}
      {full && item.details && <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-5">{item.details}</p>}
      {full && item.link && <a href={item.link} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1.5 text-[13px] underline underline-offset-4"><LinkIcon weight="bold" className="h-3.5 w-3.5" />Open link</a>}
      {children}
    </div>
  </li>;
}
