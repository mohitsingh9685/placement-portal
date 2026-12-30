import { useState } from "react";
import { Link } from "react-router-dom";
import useAuth from "../auth/useAuth.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import OverviewLayout, { PanelRow } from "../components/overview/OverviewLayout.jsx";
import Panel, { PanelEmpty, PanelError } from "../components/overview/Panel.jsx";
import StageTrack from "../components/StageTrack.jsx";
import noticeIcon from "../components/noticeIcon.js";
import DriveTiles from "../components/overview/DriveTiles.jsx";
import { BigNumber, Gauge, SegmentBar, Stat, TickColumns } from "../components/overview/Charts.jsx";
import { Bell, Bookmark, Briefcase, CheckCircle, Clock, FileText, GraduationCap, PaperPlane, Pencil, Stack, TrendUp, UserCircle, WarningCircle } from "../components/icons.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import { getGuestApplications } from "../utils/guestSession.js";
import { applicationProgress } from "../utils/applicationProgress.js";
import { applicationStatus } from "../utils/studentExperience.js";
import { byDeadline, plural, studentInsights, studentOverview, timeAgo } from "../utils/overview.js";

const chip = "inline-flex items-center gap-2 rounded-lg bg-muted px-3.5 py-2.5 text-[13px] transition-colors hover:bg-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";
const Waiting = () => <div role="status" className="mt-6 space-y-3"><span className="sr-only">Loading…</span><Skeleton className="h-8 w-1/2" /><Skeleton className="h-16 w-full" /></div>;

function ApplicationTrack({ application }) {
  const progress = applicationProgress(application);
  return <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2">
    <div className="min-w-0"><p className="truncate text-[14px] leading-5">{application.company?.companyName || "Company"}</p><p className="truncate text-[12px] leading-5 text-muted-foreground">{application.snapshot?.roleTitle || application.role?.title || application.company?.role || "Role"}</p></div>
    <p className="max-w-[150px] truncate text-right text-[13px]">{progress.ended ? applicationStatus(application.status) : progress.name}</p>
    <div className="col-span-2"><StageTrack application={application} /></div>
  </li>;
}

export default function StudentOverview() {
  const { user } = useAuth(), guest = Boolean(user?.isGuest);
  const [now] = useState(() => Date.now()), [guestApplications] = useState(() => guest ? getGuestApplications() : []);
  const drives = usePagedQuery(guest ? "/company/guest" : "/company", { sort: "latest", limit: 50 });
  const mine = usePagedQuery(guest ? null : "/application/my", { sort: "latest", limit: 50 });
  const notices = usePagedQuery(guest ? null : "/student/notifications", { limit: 5 }, 60000);

  const companies = drives.data?.companies || [], applications = guest ? guestApplications : mine.data?.applications || [];
  const overview = studentOverview({ user, companies, applications, now,
    counts: guest ? { APPLIED: guestApplications.length } : mine.data?.counts, total: guest ? guestApplications.length : mine.data?.totalApplications });
  const { open, eligible, applied, checklist, ready, standing } = overview;
  const ended = overview.total - overview.inProgress - overview.selected;
  const loaded = !drives.loading && (guest || !mine.loading);
  const failed = drives.error || mine.error;
  const tiles = (open.length ? [...open].sort(byDeadline) : companies).slice(0, 3);
  const readiness = Math.round(ready / checklist.length * 100);

  const side = <Panel icon={Bell} title={guest ? "Your demo" : "Updates"} to={guest ? undefined : "/notifications"} linkLabel="Open all notifications" className="xl:min-h-[520px]">
    {guest ? <div className="my-auto py-8 text-[15px] leading-7"><p>You’re exploring as a guest with a sample CSE profile.</p><p className="mt-3 text-muted-foreground">Applications you make stay in this browser tab. Sign in with your college email to apply for real.</p></div>
      : notices.error ? <PanelError query={notices} /> : notices.loading ? <Waiting />
        : notices.data?.items.length ? <ul className="mt-6 space-y-6">{notices.data.items.map(item => {
          const Icon = noticeIcon[item.kind] || Bell;
          return <li key={item._id} className="grid grid-cols-[40px_minmax(0,1fr)_auto] gap-x-4">
            <span aria-hidden="true" className={`flex h-10 w-10 items-center justify-center rounded-lg ${item.read ? "bg-muted" : "bg-brand text-brand-foreground"}`}><Icon weight="fill" className="h-4 w-4" /></span>
            <div className="min-w-0"><p className="text-[14px] leading-5">{!item.read && <span className="sr-only">Unread: </span>}{item.title}</p><p className="mt-1 line-clamp-2 text-[13px] leading-5 text-muted-foreground">{item.message}</p></div>
            <time dateTime={item.createdAt} className="text-[12px] leading-5 text-muted-foreground">{timeAgo(item.createdAt, now)}</time>
          </li>;
        })}</ul> : <PanelEmpty>No updates yet. New drives, results and deadline reminders will show up here.</PanelEmpty>}
    <div className="mt-auto flex flex-wrap gap-1.5 pt-8">
      <Link to="/drives" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-[13px] text-primary-foreground transition-opacity hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Briefcase weight="fill" className="h-4 w-4" />Browse drives</Link>
      {!guest && <><Link to="/drives?saved=1" className={chip}><Bookmark weight="fill" className="h-4 w-4" />Saved</Link><Link to="/profile" className={chip}><FileText weight="fill" className="h-4 w-4" />Profile & resume</Link></>}
    </div>
  </Panel>;

  return <OverviewLayout kicker={guest ? "Guest demo" : `Welcome back, ${user?.name?.split(" ")[0] || "student"}`} insights={loaded && !failed ? studentInsights({ user, overview, applications, now }) : null} side={side}
    controls={!guest && [user?.course, user?.branch, user?.passingYear && `Class of ${user.passingYear}`].filter(Boolean).map(label => <span key={label} className="rounded-lg border border-border bg-background px-4 py-2.5 text-[13px]">{label}</span>)}>
    <PanelRow>
      <Panel icon={Briefcase} title="Open drives" to="/drives">{drives.error ? <PanelError query={drives} /> : drives.loading ? <Waiting /> : <>
        <BigNumber value={open.length} className="mt-7" />
        <div className="mt-5 flex justify-between gap-3"><Stat value={eligible.length} label="Eligible" tone="brand" /><Stat value={applied.length} label="Applied" tone="ink" align="right" /></div>
        <div className="mt-auto pt-3"><SegmentBar label="Open drives" total={open.length} rest="Not eligible" segments={[{ label: "Eligible", value: eligible.length, tone: "brand" }, { label: "Applied", value: applied.length, tone: "ink" }]} /></div>
      </>}</Panel>
      {guest ? <Panel icon={UserCircle} title="Sample profile">
        <dl className="my-auto divide-y divide-border pt-3 text-[14px]">{[["Branch", user.branch], ["CGPA", user.cgpa], ["Active backlogs", user.activeBacklogs]].map(([label, value]) => <div key={label} className="flex justify-between gap-4 py-3"><dt className="text-muted-foreground">{label}</dt><dd>{value}</dd></div>)}</dl>
      </Panel> : <Panel icon={UserCircle} title="Profile readiness" to="/profile" className="overflow-hidden pb-3">
        <div className="mt-4 flex justify-between gap-3"><Stat value={ready} label="Done" /><Stat value={checklist.length - ready} label="Missing" align="right" /></div>
        <div className="mx-auto mt-auto w-full max-w-[262px]"><Gauge steps={checklist} label={`${ready} of ${checklist.length} profile sections complete`}><BigNumber value={readiness} suffix="%" /></Gauge></div>
      </Panel>}
      <Panel icon={PaperPlane} title="Applications" to="/applications" className="sm:col-span-2 md:col-span-1">{mine.error ? <PanelError query={mine} /> : mine.loading ? <Waiting /> : <>
        <BigNumber value={overview.total} className="mt-7" />
        <div className="mt-5 flex justify-between gap-3"><Stat value={overview.inProgress} label="In progress" tone="brand" /><Stat value={overview.selected} label="Selected" tone="ink" align="right" /></div>
        <div className="mt-auto pt-3"><SegmentBar label="Applications" total={overview.total} rest={ended ? "Closed" : "None yet"} segments={[{ label: "In progress", value: overview.inProgress, tone: "brand" }, { label: "Selected", value: overview.selected, tone: "ink" }]} /></div>
      </>}</Panel>
    </PanelRow>
    <PanelRow wide>
      <Panel icon={GraduationCap} title="Where your CGPA stands" className="min-h-[290px]">{drives.error ? <PanelError query={drives} /> : drives.loading ? <Waiting /> : !standing.known ? <PanelEmpty>Add your CGPA in <Link to="/profile" className="text-foreground underline underline-offset-4">your profile</Link> to see which cutoffs you clear.</PanelEmpty> : !standing.roles.length ? <PanelEmpty>No listed role has a CGPA cutoff yet.</PanelEmpty> : <>
        <div className="mt-5 grid grid-cols-3 gap-2"><Stat value={standing.cleared} label="Cutoffs cleared" tone="ink" /><div className="text-center"><p className="text-[12px] leading-5 text-muted-foreground">Your CGPA</p><BigNumber value={Number(user.cgpa)} decimals={Number.isInteger(Number(user.cgpa)) ? 0 : String(user.cgpa).split(".")[1].length} /></div><Stat value={standing.roles.length - standing.cleared} label="Above you" align="right" /></div>
        <div className="mt-auto pt-6"><TickColumns showLabels={false} max={10} height={104} marker={standing.cleared < standing.roles.length ? standing.cleared : undefined} label="CGPA cutoff for each listed role, lowest first" items={standing.roles.map((role, index) => ({ id: role.id, value: role.cutoff, tone: index < standing.cleared ? "ink" : "soft", tip: `${role.company}, ${role.role}: ${role.cutoff} CGPA` }))} />
          <div className="mt-2.5 flex justify-between text-[12px] text-muted-foreground"><span>Lowest cutoff {standing.roles[0].cutoff}</span><span>Highest {standing.roles.at(-1).cutoff}</span></div></div>
      </>}</Panel>
      <Panel icon={Stack} title="Application progress" to="/applications" className="min-h-[290px]">{mine.error ? <PanelError query={mine} /> : mine.loading ? <Waiting /> : applications.length ? <ul className="mt-6 flex flex-1 flex-col gap-5">{applications.slice(0, 3).map(application => <ApplicationTrack key={application._id} application={application} />)}</ul>
        : <PanelEmpty>You haven’t applied anywhere yet. <Link to="/drives" className="text-foreground underline underline-offset-4">Browse drives</Link> to find one that fits.</PanelEmpty>}</Panel>
    </PanelRow>
    {!drives.loading && !drives.error && tiles.length > 0 && <DriveTiles companies={tiles} open={open.length > 0} to={company => `/student/company/${company._id}`} icon={open.length ? Clock : TrendUp} now={now} />}
    {failed && !drives.error && <p role="status" className="flex items-center gap-2 px-1 py-2 text-[13px] text-muted-foreground"><WarningCircle weight="fill" className="h-4 w-4" />{plural(1, "section")} could not be loaded.</p>}
  </OverviewLayout>;
}
