import { useId } from "react";
import DetailDrawer from "../DetailDrawer.jsx";
import usePagedQuery from "../../hooks/usePagedQuery.js";
import { Lock } from "../icons.js";
import { primaryButton, secondaryButton } from "../styles.js";
import { Skeleton } from "../ui/skeleton.jsx";
import BlockHistory from "./BlockHistory.jsx";
import CompanyAttendance from "./CompanyAttendance.jsx";
import StatusMark from "./StatusMark.jsx";
import { branchLabel } from "../../utils/academics.js";
import { blockLength } from "../../utils/attendance.js";

const heading = "px-5 pb-1 text-[14px] leading-5 text-muted-foreground sm:px-6";
export default function StudentStatusDrawer({ entry, onClose, onBlock }) {
  const id = useId(), query = usePagedQuery(`/participation/students/${entry._id}`), data = query.data, status = data?.status || entry.status;
  return <DetailDrawer wide labelledBy={id} onClose={onClose} closeLabel="Close student status" kicker={[entry.enrollmentNo, entry.course, entry.branch && branchLabel(entry.branch), entry.passingYear && `Class of ${entry.passingYear}`].filter(Boolean).join(" · ")} title={entry.name || entry.email} detail={entry.email}>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
      {query.error ? <p role="alert" className="px-6 py-4 text-[14px] text-destructive">{query.error} <button type="button" onClick={query.refresh} className="underline">Try again</button></p>
        : !data ? <div role="status" className="space-y-3 px-6 py-4"><span className="sr-only">Loading status…</span><Skeleton className="h-16" /><Skeleton className="h-40" /></div> : <>
          <dl className="grid grid-cols-4 gap-x-4 border-b border-border px-5 pb-5 pt-1 sm:px-6">{[["Applied", data.applied], ["Attended", data.attended], ["Missed", data.missed], ["Misses so far", `${data.misses} of ${data.rules.suggestAt}`]].map(([label, value]) => <div key={label} className="flex min-w-0 flex-col-reverse justify-end"><dt className="text-[13px] leading-5 text-muted-foreground">{label}</dt><dd className="text-[24px] leading-8 tracking-[-0.02em]">{value}</dd></div>)}</dl>
          {data.block && <div className="mx-5 mt-5 rounded-lg bg-muted p-4 text-[14px] leading-5 sm:mx-6"><p className="flex items-center gap-2 font-medium"><Lock weight="fill" className="h-4 w-4" />{blockLength(data.block)}</p><p className="mt-1 break-words">{data.block.reason}</p></div>}
          <h3 className={`${heading} pt-5`}>Companies</h3>
          {data.companies.length ? <CompanyAttendance companies={data.companies} className="sm:px-2" /> : <p className="px-5 py-3 text-[14px] sm:px-6">They haven’t applied anywhere yet.</p>}
          {data.blocks.length > 0 && <><h3 className={`${heading} pt-5`}>Blocks</h3><BlockHistory blocks={data.blocks} className="sm:px-2" /></>}
        </>}
    </div>
    <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-5 py-3 sm:px-6"><StatusMark status={status} /><button type="button" disabled={!data} onClick={() => onBlock(status === "BLOCKED")} className={status === "BLOCKED" ? secondaryButton : primaryButton}>{status === "BLOCKED" ? "Unblock" : "Block"}</button></footer>
  </DetailDrawer>;
}
