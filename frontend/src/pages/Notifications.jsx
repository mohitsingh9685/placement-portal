import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import EmailAlerts from "../components/EmailAlerts.jsx";
import Pagination from "../components/Pagination.jsx";
import PageHeader from "../components/PageHeader.jsx";
import FilterSelect from "../components/FilterSelect.jsx";
import noticeIcon from "../components/noticeIcon.js";
import { ArrowUpRight, Bell, Check } from "../components/icons.js";
import { iconButton, page, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import { groupByDay } from "../utils/overview.js";
import { cn } from "@/lib/utils";
import useNotifications from "../notifications/useNotifications.js";
import { formatPortalDate } from "../utils/studentExperience.js";
import { updateText } from "../utils/support.js";

const categories = [
  { key: "ALL", label: "All" }, { key: "APPLICATION", label: "Applications" }, { key: "DRIVE_PUBLISHED", label: "New drives" },
  { key: "RESULT", label: "Results" }, { key: "ATTENDANCE", label: "Attendance" }, { key: "REQUEST", label: "Requests" }, { key: "DEADLINE", label: "Reminders" },
  { key: "NOTICE", label: "Notices" }, { key: "EVENT", label: "Events" }, { key: "QUERY", label: "Queries" },
];

function NotificationItem({ item, busy, onRead }) {
  const Icon = noticeIcon[item.kind] || Bell, text = updateText(item);
  const destination = item.kind === "ATTENDANCE" ? "/status" : item.query ? `/queries?open=${item.query}` : item.notice || item.event ? "/calendar" : item.application ? `/applications#application-${item.application}` : item.company ? `/student/company/${item.company}` : null;
  return <li className="group relative grid grid-cols-[36px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 py-2 transition-colors hover:bg-muted/60 sm:grid-cols-[36px_minmax(0,1fr)_auto] lg:py-1">
    <span aria-hidden="true" className={cn("flex h-9 w-9 items-center justify-center rounded-lg", item.read ? "bg-muted" : "bg-brand text-brand-foreground")}><Icon weight="fill" className="h-4 w-4" /></span>
    <div className="min-w-0 lg:grid lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:items-baseline lg:gap-6"><h3 className="break-words text-[14px] font-normal leading-5">{!item.read && <span className="sr-only">Unread: </span>}{destination ? <Link to={destination} onClick={() => { if (!item.read) onRead(item._id); }} className="outline-none after:absolute after:inset-0 focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring">{text.title}</Link> : text.title}</h3><p title={item.message} className="whitespace-pre-wrap break-words text-[13px] leading-5 text-muted-foreground lg:truncate lg:whitespace-nowrap">{text.body}</p></div>
    <div className="col-start-2 flex items-center gap-1 max-sm:-mb-2 sm:col-start-3"><time dateTime={item.createdAt} title={formatPortalDate(item.createdAt)} className="mr-2 text-[13px] text-muted-foreground max-sm:mr-auto">{new Date(item.createdAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })}</time>
      {!item.read && <button type="button" disabled={busy} title="Mark as read" aria-label={`Mark “${item.title}” as read`} onClick={() => onRead(item._id)} className={cn(iconButton, "relative z-10")}><Check weight="bold" className="h-4 w-4" /></button>}
      {destination && <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"><ArrowUpRight weight="bold" className="h-4 w-4" /></span>}</div>
  </li>;
}

export default function Notifications() {
  const inbox = useNotifications();
  const [actionError, setActionError] = useState(""), [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const filtered = inbox.kind !== "ALL" || inbox.read !== "ALL";

  async function mark(id) {
    if (busy) return;
    setBusy(true); setActionError("");
    try { if (id) await inbox.markRead(id); else await inbox.markAllRead(); }
    catch { setActionError("Could not mark notifications as read. Try again."); }
    finally { setBusy(false); }
  }

  function categoryCount(key) {
    const count = key === "ALL" ? { total: inbox.totalCount, unread: inbox.unreadCount } : inbox.counts?.[key] || { total: 0, unread: 0 };
    return inbox.read === "UNREAD" ? count.unread : inbox.read === "READ" ? count.total - count.unread : count.total;
  }

  return <div className="app-shell"><Navbar />
    <main className={page}>
      <PageHeader title="Notifications" kicker={inbox.loading && !inbox.totalCount ? "" : inbox.unreadCount ? `${inbox.unreadCount.toLocaleString("en-IN")} unread` : "You’re all caught up"}>
        <FilterSelect label="Read status" value={inbox.read === "ALL" ? "" : inbox.read} options={[["", "Read and unread"], ["UNREAD", "Unread"], ["READ", "Read"]]} onChange={value => inbox.setRead(value || "ALL")} />
        <EmailAlerts />
        <button type="button" disabled={busy || inbox.loading || Boolean(inbox.error) || !inbox.unreadCount} onClick={() => mark()} className={primaryButton}><Check weight="bold" className="h-4 w-4" />{busy ? "Updating…" : "Mark all as read"}</button>
      </PageHeader>
      <nav aria-label="Notification categories" className="-mx-3 flex shrink-0 gap-0.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">{categories.map(item => <button type="button" key={item.key} aria-pressed={inbox.kind === item.key} onClick={() => inbox.setKind(item.key)} className={cn("flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] leading-5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", inbox.kind === item.key ? "bg-primary text-primary-foreground" : "hover:bg-card")}>{item.label}<span className={cn("text-[12px]", inbox.kind !== item.key && "text-muted-foreground")}>{categoryCount(item.key)}</span></button>)}</nav>
      {(inbox.error || actionError) && <div role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{actionError || inbox.error}<button type="button" onClick={() => { setActionError(""); inbox.refresh(); }} className="ml-3 underline">Try again</button></div>}
      <section aria-label="Notifications" className="fill rounded-xl bg-card" aria-live="polite" aria-busy={inbox.loading}>
        {inbox.loading ? <div role="status" className="mt-2 grid gap-1.5"><span className="sr-only">Loading notifications…</span>{Array.from({ length: 5 }, (_, index) => <div key={index} className="flex items-center gap-4 px-4 py-2.5"><Skeleton className="h-10 w-10 rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-72 max-w-full" /></div></div>)}</div>
          : inbox.error ? null : !inbox.items.length ? <div className="px-6 py-12 text-center"><h2 className="text-[18px] font-normal tracking-[-0.02em]">{inbox.read === "UNREAD" ? "You’re all caught up" : "Nothing here yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{filtered ? "Try another category or read status." : "New drives, results and reminders will appear here."}</p>{filtered && <button type="button" onClick={inbox.resetFilters} className={cn(secondaryButton, "mt-6")}>Show all</button>}</div>
            : groupByDay(inbox.items, now).map(group => <div key={group.day}><h2 className="px-4 pt-2 text-[12px] leading-5 text-muted-foreground">{group.day}</h2><ul className="divide-y divide-border">{group.items.map(item => <NotificationItem key={item._id} item={item} busy={busy} onRead={mark} />)}</ul></div>)}
      </section>
      {!inbox.error && !inbox.loading && (inbox.pages || 1) > 1 && <Pagination data={inbox} page={inbox.page} onPage={inbox.setPage} loading={inbox.loading} label="notifications" />}
    </main>
  </div>;
}
