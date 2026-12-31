import { useState } from "react";
import { Link } from "react-router-dom";
import useAuth from "../auth/useAuth.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import ChartCard, { NumberCard } from "../components/overview/ChartCard.jsx";
import { AreaChart, BarChart, Donut, HalfGauge, Legend } from "../components/overview/Graphs.jsx";
import OverviewLayout, { ChartRow, NumberRow } from "../components/overview/OverviewLayout.jsx";
import PlacedStrip from "../components/placed/PlacedStrip.jsx";
import FitList from "../components/FitList.jsx";
import noticeIcon from "../components/noticeIcon.js";
import { ArrowUpRight, Bell, Bookmark, Briefcase, ChartBar, CheckCircle, GraduationCap, PaperPlane, TrendUp, UserCircle } from "../components/icons.js";
import { focusRing, outlineButton, primaryButton } from "../components/styles.js";
import { cn } from "@/lib/utils";
import { getGuestApplications } from "../utils/guestSession.js";
import { driveFit, greeting, studentNextStep, studentOverview, timeAgo } from "../utils/overview.js";
import { calendarRange, dayKey, updateText } from "../utils/support.js";

const FIT = [["You qualify", "green"], ["CGPA", "amber"], ["Backlogs", "coral"], ["Course or year", "violet"], ["Other", "mute"]];
const TONES = { DRIVE_PUBLISHED: "amber", RESULT: "green", APPLICATION: "violet", REQUEST: "violet", QUERY: "coral", DEADLINE: "coral", EVENT: "pink", NOTICE: "pink", ATTENDANCE: "coral" };

export default function StudentOverview() {
  const { user } = useAuth(), guest = Boolean(user?.isGuest);
  const [now] = useState(() => Date.now()), [guestApplications] = useState(() => guest ? getGuestApplications() : []);
  const drives = usePagedQuery(guest ? "/company/guest" : "/company", { sort: "latest", limit: 50 });
  const mine = usePagedQuery(guest ? null : "/application/my", { sort: "latest", limit: 50 });
  const inbox = usePagedQuery(guest ? null : "/student/notifications", { limit: 8 }, 60000);
  const calendar = usePagedQuery(guest ? null : "/student/calendar", calendarRange(dayKey(now), 30)), queries = usePagedQuery(guest ? null : "/student/queries", { limit: 5 }, 60000);

  const companies = drives.data?.companies || [], applications = guest ? guestApplications : mine.data?.applications || [];
  const overview = studentOverview({ user, companies, applications, now, counts: guest ? { APPLIED: guestApplications.length } : mine.data?.counts, total: guest ? guestApplications.length : mine.data?.totalApplications });
  const { standing, checklist, ready, total } = overview, cgpa = Number(user?.cgpa), fit = driveFit(user, companies), checked = Object.values(fit).reduce((sum, count) => sum + count, 0);
  const semesters = (user?.semesterCgpa || []).filter(item => Number(item.cgpa) > 0).sort((a, b) => a.sem - b.sem), marks = semesters.map(item => Number(item.cgpa));
  // One bar for each company, at its lowest cutoff. A long list keeps those nearest the student's own CGPA.
  const lowest = Object.values(standing.roles.reduce((all, role) => ({ ...all, [role.company]: all[role.company]?.cutoff <= role.cutoff ? all[role.company] : role }), {}));
  const cutoffs = lowest.sort((a, b) => Math.abs(a.cutoff - cgpa) - Math.abs(b.cutoff - cgpa)).slice(0, 8).sort((a, b) => a.cutoff - b.cutoff);
  const step = !drives.loading && !mine.loading && !calendar.loading && !queries.loading && !drives.error && !mine.error && studentNextStep({ user, overview, applications, events: calendar.data?.items, queries: queries.data?.queries, now });
  const updateLink = item => item.kind === "ATTENDANCE" ? "/status" : item.query ? `/queries?open=${item.query}` : item.notice || item.event ? "/calendar" : item.application ? `/applications#application-${item.application}` : item.company ? `/student/company/${item.company}` : "/notifications";

  return <OverviewLayout title={`${greeting(now)}, ${guest ? "guest" : user?.name?.split(" ")[0] || "there"}`}
    actions={<>{!guest && <Link to="/drives?saved=1" className={outlineButton}><Bookmark weight="fill" className="h-4 w-4" />Saved</Link>}<Link to="/drives" className={primaryButton}><Briefcase weight="fill" className="h-4 w-4" />Browse drives</Link></>}>
    <NumberRow>
      <NumberCard icon={GraduationCap} tone="violet" value={standing.known ? cgpa : "–"} label="CGPA" to="/profile" />
      <NumberCard icon={PaperPlane} tone="amber" value={mine.loading ? "–" : total || 0} label="Applications" to="/applications" />
      <NumberCard icon={Briefcase} tone="coral" value={drives.data ? overview.open.length : "–"} label="Open drives" to="/drives" />
      <NumberCard icon={UserCircle} tone="green" value={Math.round(ready / checklist.length * 100)} suffix="%" label="Profile complete" to="/profile" />
    </NumberRow>
    {!guest && <PlacedStrip />}
    <ChartRow className="lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
      <ChartCard icon={TrendUp} tone="violet" title={semesters.length > 1 ? "CGPA by semester" : "CGPA"} to="/profile">{semesters.length > 1
        ? <AreaChart tone="violet" label="CGPA in each semester" min={Math.max(0, Math.floor(Math.min(...marks) - 1))} max={Math.min(10, Math.ceil(Math.max(...marks) + 0.3))} points={semesters.map(item => ({ id: item.sem, label: `Sem ${item.sem}`, value: Number(item.cgpa), tip: `Semester ${item.sem}: ${item.cgpa}` }))} />
        : <HalfGauge value={standing.known ? cgpa : null} max={10} tone="violet" caption="out of 10" />}</ChartCard>
      <ChartCard icon={ChartBar} tone="green" title="Drive cutoffs" note={standing.known && <Legend items={[["You clear", "green"], ["Above you", "coral"]]} />} query={drives}>{cutoffs.length ? <BarChart label="Lowest CGPA cutoff at each company" max={10} line={standing.known ? { value: cgpa, label: `You ${cgpa}` } : undefined}
        items={cutoffs.map(role => ({ id: role.id, label: role.company, tip: `${role.company}, ${role.role}: ${role.cutoff}`, parts: [{ label: "Cutoff", value: role.cutoff, tone: !standing.known ? "amber" : role.cutoff <= cgpa ? "green" : "coral" }] }))} /> : <p className="m-auto text-[14px] text-muted-foreground">No cutoffs yet</p>}</ChartCard>
    </ChartRow>
    <ChartRow className="lg:grid-cols-3">
      <ChartCard icon={PaperPlane} tone="amber" title="Applications" to="/applications" query={mine}><Donut value={total || 0} caption="total" parts={[{ label: "In progress", value: overview.inProgress, tone: "amber" }, { label: "Selected", value: overview.selected, tone: "green" }, { label: "Closed", value: Math.max(0, (total || 0) - overview.inProgress - overview.selected), tone: "coral" }]} /></ChartCard>
      <ChartCard icon={CheckCircle} tone="green" title="Drive match" to="/drives" query={drives}><Donut value={checked ? `${Math.round(fit["You qualify"] / checked * 100)}%` : "0"} caption={checked ? `of ${checked}` : "drives"} parts={FIT.map(([label, tone]) => ({ label: label === "Other" && !user?.profileCompleted ? "Profile unfinished" : label, tone, value: fit[label] })).filter(part => part.tone !== "mute" || part.value)} /></ChartCard>
      <ChartCard icon={Bell} tone="coral" title="Updates" note={inbox.data?.unreadCount ? `${inbox.data.unreadCount} new` : ""} to={guest ? undefined : "/notifications"} query={inbox} className="md:col-span-2 lg:col-span-1">
        {step && <Link to={step.to} aria-label={`${step.label}: ${step.title}. ${step.action}`} className={cn("tone-green tone-tint mt-3 flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-[15px] leading-6", focusRing)}><span className="min-w-0 truncate font-medium text-foreground">{step.title}</span><ArrowUpRight weight="bold" aria-hidden="true" className="ml-auto h-3.5 w-3.5 shrink-0" /></Link>}
        {inbox.data?.items.length > 0 && <FitList className="mt-1.5">{inbox.data.items.map(item => { const Icon = noticeIcon[item.kind] || Bell, text = updateText(item); return <li key={item._id}><Link to={updateLink(item)} title={text.body} className={cn("-mx-1 flex items-center gap-3 rounded-lg px-1 py-1 text-[14px] leading-5 hover:bg-muted", focusRing)}><span aria-hidden="true" className={`tone-${TONES[item.kind] || "violet"} tone-tint flex h-7 w-7 shrink-0 items-center justify-center rounded-lg`}><Icon weight="fill" className="h-3.5 w-3.5" /></span><span className={cn("min-w-0 truncate", !item.read && "font-medium")}>{!item.read && <span className="sr-only">Unread: </span>}{text.short}</span><time dateTime={item.createdAt} className="ml-auto shrink-0 text-[12px] text-muted-foreground">{timeAgo(item.createdAt, now)}</time></Link></li>; })}</FitList>}
        {guest && <p className="mt-3 text-[14px] leading-6 text-muted-foreground">This is a sample profile. Sign in to apply for real.</p>}
      </ChartCard>
    </ChartRow>
  </OverviewLayout>;
}
