import { Link } from "react-router-dom";
import BlockHistory from "../components/attendance/BlockHistory.jsx";
import CompanyAttendance from "../components/attendance/CompanyAttendance.jsx";
import StatusMark from "../components/attendance/StatusMark.jsx";
import Navbar from "../components/Navbar.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { HalfGauge } from "../components/overview/Graphs.jsx";
import { Chat, Lock } from "../components/icons.js";
import { outlineButton, page, primaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import usePagedQuery from "../hooks/usePagedQuery.js";
import { cn } from "@/lib/utils";
import { blockLength, standingText, STATUSES } from "../utils/attendance.js";

export default function MyStatus() {
  const query = usePagedQuery("/student/status", {}, 60000), data = query.data || query.last;
  return <div className="app-shell"><Navbar />
    <main className={page}>
      <PageHeader title="My status"><Link to="/queries?new=1&about=attendance" className={outlineButton}><Chat weight="fill" className="h-4 w-4" />Something wrong?</Link></PageHeader>
      {query.error && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{query.error} <button type="button" onClick={query.refresh} className="underline">Try again</button></p>}
      {!data ? !query.error && <div role="status" className="grid gap-1.5 lg:grid-cols-[340px_minmax(0,1fr)]"><span className="sr-only">Loading your status…</span><Skeleton className="h-96 rounded-xl" /><Skeleton className="h-96 rounded-xl" /></div>
        : <div className="fill-cols grid items-start gap-3 lg:grid-cols-[340px_minmax(0,1fr)]">
          <section aria-label="Where you stand" className="flex min-w-0 flex-col rounded-xl bg-card p-5">
            <StatusMark status={data.status} className="self-start" />
            {data.block ? <div className="my-auto py-6"><span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Lock weight="fill" className="h-7 w-7" /></span>
              <h2 className="mt-5 text-[24px] leading-8 tracking-[-0.025em]">You can’t apply for now</h2><p className="mt-1 text-[15px] leading-6">{blockLength(data.block)}</p>
              <p className="mt-4 break-words rounded-lg bg-muted px-4 py-3 text-[14px] leading-6">{data.block.reason}</p></div>
              : <div className="my-auto py-4"><HalfGauge value={Math.min(data.misses, data.rules.suggestAt)} max={data.rules.suggestAt} tone={STATUSES[data.status].tone} caption={`of ${data.rules.suggestAt} misses`} /><p className="mt-4 text-center text-[15px] leading-6">{standingText(data)}</p></div>}
            <dl className="grid grid-cols-3 gap-3 border-t border-border pt-4">{[["Applied", data.applied, "amber"], ["Attended", data.attended, "green"], ["Missed", data.missed, "coral"]].map(([label, value, tone]) => <div key={label} className="flex flex-col-reverse"><dt className="flex items-center gap-1.5 text-[13px] leading-5 text-muted-foreground"><span aria-hidden="true" className={`tone-${tone} tone-fill h-2 w-2 shrink-0 rounded-[2px]`} />{label}</dt><dd className="text-[24px] leading-8 tracking-[-0.02em]">{value}</dd></div>)}</dl>
          </section>
          <section aria-labelledby="attendance-title" className="flex min-w-0 flex-col rounded-xl bg-card">
            <h2 id="attendance-title" className="px-4 pt-4 text-[16px] font-medium leading-6">Attendance</h2>
            {data.companies.length ? <CompanyAttendance companies={data.companies} className="mt-1" /> : <div className="m-auto px-6 py-12 text-center"><p className="text-[16px] leading-6">You haven’t applied anywhere yet</p><Link to="/drives" className={cn(primaryButton, "mt-4")}>Browse drives</Link></div>}
            {data.blocks.length > 0 && <><h2 className="border-t border-border px-4 pt-4 text-[16px] font-medium leading-6">Blocks</h2><BlockHistory blocks={data.blocks} className="mt-1" /></>}
          </section>
        </div>}
    </main>
  </div>;
}
