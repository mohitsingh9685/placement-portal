import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../api/axios.js";
import useAuth from "../auth/useAuth.js";
import useBatch from "../batch/useBatch.js";
import AgendaItem from "../components/calendar/AgendaItem.jsx";
import { EventForm, NoticeForm } from "../components/calendar/UpdateForms.jsx";
import Navbar from "../components/Navbar.jsx";
import Notice from "../components/Notice.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { ChevronLeft, ChevronRight, LinkIcon, Pencil, Pin, Plus, Trash } from "../components/icons.js";
import { iconButton, outlineButton, page as pageLayout, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import usePagedQuery from "../hooks/usePagedQuery.js";
import { cn } from "@/lib/utils";
import { plural, timeAgo } from "../utils/overview.js";
import { hasPermission, isStaffRole } from "../utils/permissions.js";
import { addDays, audienceLabel, calendarRange, clock, dayKey, daySpan, formatDay, itemsByDay, monthSpan, relativeDay, weekStart } from "../utils/support.js";

const WEEKS = 5, small = cn(iconButton, "h-7 w-7");
const chipText = item => item.type === "DEADLINE" ? `${item.company?.companyName || "Drive"} closes` : item.title;

function Weeks({ days, today, day, byDay, onPick }) {
  return <div className="fill-stack">
    <div aria-hidden="true" className="grid shrink-0 grid-cols-7 border-b border-border">{days.slice(0, 7).map(key => <span key={key} className="px-2 py-1.5 text-[12px] leading-4 text-muted-foreground">{formatDay(key, { weekday: "short" })}</span>)}</div>
    <div className="grid flex-1 grid-cols-7 gap-px bg-border lg:min-h-0" style={{ gridTemplateRows: `repeat(${days.length / 7}, minmax(0, 1fr))` }}>{days.map((key, index) => {
      const items = byDay[key] || [], on = key === day, past = key < today;
      return <button key={key} type="button" aria-pressed={on} aria-label={`${formatDay(key, { weekday: "long", day: "numeric", month: "long" })}, ${items.length ? plural(items.length, "item") : "nothing scheduled"}`} onClick={() => onPick(key)} className={cn("flex min-h-[58px] min-w-0 flex-col items-stretch gap-0.5 overflow-hidden p-1.5 text-left transition-colors focus-visible:relative focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:min-h-0", on ? "bg-muted" : "bg-card hover:bg-muted/60")}>
        <span className={cn("flex h-6 min-w-6 shrink-0 items-center justify-center self-start whitespace-nowrap rounded-md px-1 text-[13px] max-sm:tracking-tight", key === today ? "bg-primary text-primary-foreground" : past ? "text-muted-foreground" : "")}>{index === 0 || key.endsWith("-01") ? formatDay(key, { day: "numeric", month: "short" }) : Number(key.slice(8))}</span>
        {items.slice(0, items.length > 2 ? 1 : 2).map(item => <span key={item.id} aria-hidden="true" className={cn("hidden shrink-0 truncate rounded px-1.5 text-[11px] leading-[18px] sm:block", item.type === "DEADLINE" ? "border border-border" : "bg-brand text-brand-foreground", past && "opacity-60")}>{chipText(item)}</span>)}
        {items.length > 2 && <span aria-hidden="true" className="hidden px-1.5 text-[11px] leading-4 text-muted-foreground sm:block">{items.length - 1} more</span>}
        {items.length > 0 && <span aria-hidden="true" className="flex gap-0.5 px-1 sm:hidden">{items.slice(0, 3).map(item => <span key={item.id} className={cn("h-1.5 w-1.5 rounded-full", item.type === "DEADLINE" ? "bg-foreground" : "bg-brand ring-1 ring-foreground/20")} />)}</span>}
      </button>;
    })}</div>
  </div>;
}

export default function PlacementCalendar() {
  const { user } = useAuth(), { batch } = useBatch(), staff = isStaffRole(user.role), canEdit = hasPermission(user, "updates.manage"), base = staff ? "/admin" : "/student";
  const [params, setParams] = useSearchParams(), [now] = useState(() => Date.now()), today = dayKey(now);
  const day = /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(params.get("day") || "") ? params.get("day") : today, [start, setStart] = useState(() => weekStart(day));
  const days = daySpan(start, WEEKS * 7), calendar = usePagedQuery(`${base}/calendar`, { ...calendarRange(days[0], days.length), ...(batch ? { passingYear: batch } : {}) }), notices = usePagedQuery(`${base}/notices`, { limit: 20, ...(batch ? { passingYear: batch } : {}) });
  const [form, setForm] = useState(null), [done, setDone] = useState(""), [failed, setFailed] = useState("");
  const items = calendar.data?.items || [], byDay = itemsByDay(items), agenda = byDay[day] || [], next = items.filter(item => new Date(item.startsAt) > now && dayKey(item.startsAt) > day).slice(0, 4);
  const pick = key => { setParams(key === today ? {} : { day: key }, { replace: true }); if (!days.includes(key)) setStart(weekStart(key)); };
  const saved = (message, query) => { setForm(null); setDone(message); query.refresh(); };
  async function remove(path, question, message, query) {
    if (!window.confirm(question)) return;
    setFailed("");
    try { await API.delete(path); saved(message, query); } catch (error) { setFailed(error.response?.data?.message || "That could not be deleted. Try again."); }
  }
  const linkFor = item => item.source !== "DRIVE" ? null : staff ? "/admin/companies" : `/student/company/${item.company?._id}`;
  const upcoming = items.filter(item => new Date(item.startsAt) > now).length;

  return <div className="app-shell"><Navbar />
    <main className={pageLayout}>
      <PageHeader title={monthSpan(days)} kicker={calendar.data ? upcoming ? `${plural(upcoming, "date")} coming up` : "Nothing coming up in these weeks" : ""}>
        <div className="flex items-center gap-0.5"><button type="button" aria-label="Earlier weeks" onClick={() => setStart(addDays(start, -WEEKS * 7))} className={iconButton}><ChevronLeft weight="bold" className="h-4 w-4" /></button><button type="button" onClick={() => { pick(today); setStart(weekStart(today)); }} className={outlineButton}>Today</button><button type="button" aria-label="Later weeks" onClick={() => setStart(addDays(start, WEEKS * 7))} className={iconButton}><ChevronRight weight="bold" className="h-4 w-4" /></button></div>
        {canEdit && <><button type="button" onClick={() => setForm({ kind: "notice" })} className={secondaryButton}>Post notice</button><button type="button" onClick={() => setForm({ kind: "event" })} className={cn(primaryButton, "bg-brand text-brand-foreground")}><Plus weight="bold" className="h-4 w-4" />Add event</button></>}
      </PageHeader>
      {done && <Notice onDismiss={() => setDone("")}>{done}</Notice>}
      {(calendar.error || failed) && <p role="alert" className="mb-1.5 shrink-0 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{failed || calendar.error} <button type="button" onClick={() => { setFailed(""); calendar.refresh(); }} className="underline">Try again</button></p>}
      <div className="fill-cols grid grid-cols-1 gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,29%)]">
        <section aria-label="Calendar" aria-busy={calendar.loading} className="fill-stack overflow-hidden rounded-xl bg-card"><Weeks days={days} today={today} day={day} byDay={byDay} onPick={pick} /></section>
        <div className="fill-stack gap-1.5 max-lg:grid max-lg:grid-cols-1">
          <section aria-label="Selected day" className="fill rounded-xl bg-card p-4">
            <h2 className="text-[16px] leading-5 tracking-[-0.01em]">{relativeDay(day, today)}{["Today", "Tomorrow"].includes(relativeDay(day, today)) && <span className="ml-2 text-[13px] text-muted-foreground">{formatDay(day, { weekday: "long", day: "numeric", month: "long" })}</span>}</h2>
            {calendar.loading ? <Skeleton className="mt-3 h-16" /> : agenda.length ? <ul className="mt-1.5 divide-y divide-border">{agenda.map(item => <AgendaItem key={item.id} item={item} full to={linkFor(item)}>
              {staff && item.source === "EVENT" && <div className="mt-0.5 flex items-center justify-between gap-2 text-[12px] leading-5 text-muted-foreground"><span className="min-w-0 truncate">{item.applicantsOnly ? "" : audienceLabel(item.audience)}</span>{canEdit && <span className="flex shrink-0 text-foreground"><button type="button" aria-label={`Edit ${item.title}`} onClick={() => setForm({ kind: "event", record: item })} className={small}><Pencil weight="fill" className="h-3.5 w-3.5" /></button><button type="button" aria-label={`Delete ${item.title}`} onClick={() => remove(`/admin/events/${item.id}`, `Delete “${item.title}”? ${new Date(item.startsAt) > now ? "Students will be told it is cancelled." : ""}`, "Event deleted.", calendar)} className={small}><Trash weight="fill" className="h-3.5 w-3.5" /></button></span>}</div>}
            </AgendaItem>)}</ul> : <p className="mt-1.5 text-[13px] leading-5 text-muted-foreground">Nothing scheduled.{canEdit && <> <button type="button" onClick={() => setForm({ kind: "event" })} className="text-foreground underline underline-offset-4">Add an event</button></>}</p>}
            {next.length > 0 && <><h3 className="mt-3 text-[12px] leading-5 text-muted-foreground">Next</h3><ul>{next.map(item => <AgendaItem key={item.id} item={item} to={linkFor(item)} when={`${relativeDay(dayKey(item.startsAt), today)}, ${clock(item.startsAt)}`} />)}</ul></>}
          </section>
          <section aria-label="Notices" className="fill rounded-xl bg-card p-4">
            <h2 className="text-[16px] leading-5 tracking-[-0.01em]">Notices</h2>
            {notices.loading ? <Skeleton className="mt-3 h-16" /> : notices.error ? <p role="alert" className="mt-2 text-[13px] text-destructive">{notices.error} <button type="button" onClick={notices.refresh} className="underline">Try again</button></p>
              : notices.data.notices.length ? <ul className="mt-1.5 divide-y divide-border">{notices.data.notices.map(notice => { const ended = notice.expiresAt && new Date(notice.expiresAt) <= now; return <li key={notice._id} className={cn("py-2", ended && "opacity-55")}>
                <p className="flex items-baseline justify-between gap-3 text-[14px] leading-5"><span className="min-w-0 break-words">{notice.pinned && <Pin weight="fill" aria-label="Pinned" className="mr-1.5 inline h-3.5 w-3.5 align-[-2px]" />}{notice.title}</span><time dateTime={notice.createdAt} className="shrink-0 text-[12px] text-muted-foreground">{ended ? "Ended" : timeAgo(notice.createdAt, now)}</time></p>
                <p className="whitespace-pre-wrap break-words text-[13px] leading-5 text-muted-foreground">{notice.body}</p>
                {notice.link && <a href={notice.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[13px] underline underline-offset-4"><LinkIcon weight="bold" className="h-3.5 w-3.5" />Open link</a>}
                {staff && <div className="flex items-center justify-between gap-2 text-[12px] leading-5 text-muted-foreground"><span className="min-w-0 truncate">{audienceLabel(notice.audience)}</span>{canEdit && <span className="flex shrink-0 text-foreground"><button type="button" aria-label={`Edit ${notice.title}`} onClick={() => setForm({ kind: "notice", record: notice })} className={small}><Pencil weight="fill" className="h-3.5 w-3.5" /></button><button type="button" aria-label={`Delete ${notice.title}`} onClick={() => remove(`/admin/notices/${notice._id}`, `Delete “${notice.title}”? Students will no longer see it.`, "Notice deleted.", notices)} className={small}><Trash weight="fill" className="h-3.5 w-3.5" /></button></span>}</div>}
              </li>; })}</ul> : <p className="mt-1.5 text-[13px] leading-5 text-muted-foreground">{staff ? "No notices posted yet." : "Nothing posted for you yet."}</p>}
          </section>
        </div>
      </div>
    </main>
    {form?.kind === "event" && <EventForm event={form.record} day={day < today ? today : day} onClose={() => setForm(null)} onSaved={() => saved(form.record ? "Event updated." : "Event added.", calendar)} />}
    {form?.kind === "notice" && <NoticeForm notice={form.record} onClose={() => setForm(null)} onSaved={() => saved(form.record ? "Notice updated." : "Notice posted.", notices)} />}
  </div>;
}
