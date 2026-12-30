import { useId, useState } from "react";
import DetailDrawer, { DetailPanel, DetailTabs } from "./DetailDrawer.jsx";
import ApplicationSnapshot from "./ApplicationSnapshot.jsx";
import OfferActions from "./OfferActions.jsx";
import StageTrack from "./StageTrack.jsx";
import { hasPermission } from "../utils/permissions.js";
import { applicationProgress } from "../utils/applicationProgress.js";
import { applicationStatus, formatPortalDate } from "../utils/studentExperience.js";

const heading = "text-[14px] leading-5 text-muted-foreground";
const tabs = [{ key: "progress", label: "Progress" }, { key: "details", label: "Submitted details" }, { key: "history", label: "History" }];

export default function AdminApplicantDialog({ application: app, user, onClose, onUpdated }) {
  const id = useId(), [busy, setBusy] = useState(false), [tab, setTab] = useState("progress");
  const snapshot = app.effectiveSnapshot || app.snapshot || {}, progress = applicationProgress(app);
  const canResumes = hasPermission(user, "resumes.view");
  const corrected = app.requests?.some(request => request.kind === "CORRECTION" && request.status === "APPROVED"), pending = app.requests?.find(request => request.status === "PENDING");
  const round = app.currentStageName || progress.name;
  return <DetailDrawer labelledBy={`${id}-title`} busy={busy} onClose={onClose} closeLabel="Close application details" kicker={`Applied ${formatPortalDate(app.appliedAt)}`} title={snapshot.name || "Student"} detail={[app.snapshot?.roleTitle || app.role?.title, snapshot.email].filter(Boolean).join(" · ")}>
    <DetailTabs id={id} label="Application information" tabs={tabs} tab={tab} disabled={busy} onChange={setTab} />
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-3 sm:px-8">
      <DetailPanel id={id} name="progress" tab={tab} className="space-y-9">
        <section><h3 className={heading}>Current round</h3><p className="mt-2 break-words text-[28px] leading-tight tracking-[-0.025em]">{round}</p><p className="mt-1 text-[13px] leading-5 text-muted-foreground">{[progress.position, round !== applicationStatus(app.status) && applicationStatus(app.status)].filter(Boolean).join(" · ")}</p>{progress.stages.length > 0 && <div className="mt-4"><StageTrack application={app} showNames /></div>}</section>
        {pending && <p role="status" className="rounded-xl bg-warning/10 p-4 text-[14px] leading-5">This student asked for a {pending.kind === "CORRECTION" ? "correction" : "withdrawal"}. Review it under Requests.</p>}
        {app.offer?.status && <section className="rounded-xl bg-brand p-5 text-brand-foreground"><h3 className="text-[14px] leading-5">Offer {app.offer.status.toLowerCase()}</h3><p className="mt-2 whitespace-pre-wrap break-words text-[18px] leading-7">{app.offer.compensationDetails}</p>{app.offer.reference && <p className="mt-2 break-words text-[13px]">{app.offer.reference}</p>}</section>}
        {hasPermission(user, "offers.manage") && <OfferActions application={app} onUpdated={onUpdated} onBusyChange={setBusy} />}
        <section><h3 className={heading}>At a glance</h3><dl className="mt-4 grid grid-cols-3 gap-x-6">{[["CGPA", snapshot.cgpa ?? "—"], ["Branch", snapshot.branch || "—"], ["Active backlogs", snapshot.activeBacklogs ?? "—"]].map(([label, value]) => <div key={label} className="min-w-0"><dd className="break-words text-[24px] leading-tight tracking-[-0.02em]">{value}</dd><dt className="mt-1 text-[12px] leading-5 text-muted-foreground">{label}</dt></div>)}</dl></section>
      </DetailPanel>
      <DetailPanel id={id} name="details" tab={tab} className="space-y-4">
        <ApplicationSnapshot snapshot={snapshot} canViewResume={canResumes} studentId={app.student?._id} />
        {corrected && <details className="border-t border-border pt-4"><summary className="disclosure cursor-pointer rounded text-[14px] leading-5">Original submission</summary><div className="mt-3"><ApplicationSnapshot snapshot={app.snapshot} canViewResume={canResumes} studentId={app.student?._id} /></div></details>}
      </DetailPanel>
      <DetailPanel id={id} name="history" tab={tab}>
        {app.history?.length ? <ol>{[...app.history].reverse().map(event => <li key={event._id || `${event.at}-${event.title}`} className="relative pb-7 pl-7 last:pb-0"><span aria-hidden="true" className="absolute bottom-0 left-[4px] top-[7px] w-px bg-border" /><span aria-hidden="true" className="absolute left-0 top-[6px] h-[9px] w-[9px] rounded-[3px] bg-foreground" /><p className="text-[15px] leading-5">{event.title}</p>{event.message && <p className="mt-1.5 whitespace-pre-wrap break-words text-[14px] leading-6 text-muted-foreground">{event.message}</p>}<time dateTime={event.at} className="mt-1.5 block text-[12px] text-muted-foreground">{formatPortalDate(event.at)}</time></li>)}</ol> : <p className="text-[14px] text-muted-foreground">No earlier history recorded.</p>}
      </DetailPanel>
    </div>
  </DetailDrawer>;
}
