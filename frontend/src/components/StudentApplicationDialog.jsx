import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import API from "../api/axios.js";
import DetailDrawer, { DetailPanel, DetailTabs } from "./DetailDrawer.jsx";
import StageTrack from "./StageTrack.jsx";
import { field, primaryButton, secondaryButton } from "./styles.js";
import ApplicationSnapshot from "./ApplicationSnapshot.jsx";
import DriveDocuments from "./DriveDocuments.jsx";
import RequestEligibilityWarning from "./RequestEligibilityWarning.jsx";
import { formatCompensation } from "../utils/compensation.js";
import { applicationProgress } from "../utils/applicationProgress.js";
import { applicationStatus, formatPortalDate } from "../utils/studentExperience.js";

const heading = "text-[14px] leading-5 text-muted-foreground";
const sentence = value => value ? value[0] + value.slice(1).toLowerCase().replaceAll("_", " ") : "";
const tabs = [{ key: "progress", label: "Progress" }, { key: "details", label: "Your details" }, { key: "documents", label: "Documents" }, { key: "requests", label: "Requests" }];

export default function StudentApplicationDialog({ application: app, guest, initialTab = "progress", onChange, onClose }) {
  const [tab, setTab] = useState(initialTab);
  const [kind, setKind] = useState("WITHDRAWAL"), [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const bodyRef = useRef(null), reasonRef = useRef(null), focusReason = useRef(false);
  const id = useId(), formId = `${id}-request`;
  const visibleTabs = guest ? tabs.filter(item => item.key !== "requests") : tabs;
  const progress = applicationProgress(app);
  const pending = app.requests?.find(request => request.status === "PENDING");
  const active = !["WITHDRAWN", "REJECTED"].includes(app.status);
  const companyId = app.company?._id || app.company;
  const effective = app.effectiveSnapshot || app.snapshot || {};
  const corrected = app.requests?.some(request => request.kind === "CORRECTION" && request.status === "APPROVED");
  const roleTitle = app.snapshot?.roleTitle || app.role?.title || app.company?.role || "Role";

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    if (focusReason.current) { reasonRef.current?.focus({ preventScroll: true }); focusReason.current = false; }
  }, [tab]);
  useEffect(() => { if (initialTab === "requests") reasonRef.current?.focus({ preventScroll: true }); }, [initialTab]);

  async function submitRequest(event) {
    event.preventDefault();
    if (busy || pending || !active) return;
    if (reason.trim().length < 5) { setError("Enter at least 5 characters for your reason."); reasonRef.current?.focus(); return; }
    setBusy(true); setError("");
    try {
      const { data } = await API.post(`/application/${app._id}/requests`, { kind, reason });
      onChange({ ...data.application, company: app.company, role: app.role });
      setReason("");
    } catch (err) { setError(err.response?.data?.message || "Could not send your request. Try again."); }
    finally { setBusy(false); }
  }
  function openWithdrawal() { setKind("WITHDRAWAL"); setError(""); focusReason.current = true; setTab("requests"); }

  return <DetailDrawer labelledBy={`${id}-title`} busy={busy} onClose={onClose} closeLabel="Close application details" kicker={`Applied ${formatPortalDate(app.appliedAt)}`} title={app.company?.companyName || "Company"} detail={roleTitle}>
    <DetailTabs id={id} label="Application information" tabs={visibleTabs.map(item => item.key === "requests" && pending ? { ...item, alert: "Pending request" } : item)} tab={tab} disabled={busy} onChange={setTab} />
    <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-3 sm:px-8">
      <DetailPanel id={id} name="progress" tab={tab} className="space-y-9">
        <section><h3 className={heading}>{progress.label}</h3><p className="mt-2 break-words text-[28px] leading-tight tracking-[-0.025em]">{progress.name}</p><p className="mt-1 text-[13px] leading-5 text-muted-foreground">{[progress.position, progress.name !== applicationStatus(app.status) && applicationStatus(app.status)].filter(Boolean).join(" · ")}</p>{progress.stages.length > 0 && <div className="mt-4"><StageTrack application={app} showNames /></div>}</section>
        {app.offer?.status && <section className="rounded-xl bg-brand p-5 text-brand-foreground"><h3 className="text-[14px] leading-5">Offer {app.offer.status.toLowerCase()}</h3><p className="mt-2 whitespace-pre-wrap break-words text-[18px] leading-7">{app.offer.compensationDetails}</p>{app.offer.reference && <p className="mt-2 break-words text-[13px]">{app.offer.reference}</p>}</section>}
        <section><h3 className={heading}>Compensation</h3><p className="mt-2 whitespace-pre-wrap break-words text-[14px] leading-5">{formatCompensation(app.snapshot?.compensation ? app.snapshot : app.company)}</p></section>
        <section><h3 className={heading}>Timeline</h3><ol className="mt-4">
          {app.history?.length ? [...app.history].reverse().map((event, index, all) => <li key={event._id || `${event.at}-${event.title}`} className="relative pb-6 pl-7 last:pb-0">{index < all.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[4.5px] top-5 w-px bg-border" />}<span aria-hidden="true" className={`absolute left-0 top-[6px] h-2.5 w-2.5 rounded-full ${index ? "bg-tick" : "bg-brand ring-1 ring-foreground/20"}`} /><div className="flex flex-wrap items-baseline justify-between gap-x-4"><p className="text-[15px] leading-6">{event.title}</p><time className="text-[12px] text-muted-foreground">{formatPortalDate(event.at)}</time></div>{event.message && <p className="mt-1 whitespace-pre-wrap break-words text-[14px] leading-5 text-muted-foreground">{event.message}</p>}</li>) : <li className="text-[14px] leading-6"><p>{applicationStatus(app.status)}</p><p className="text-[13px] text-muted-foreground">Earlier history isn’t available.</p></li>}
        </ol></section>
      </DetailPanel>
      <DetailPanel id={id} name="details" tab={tab} className="space-y-3">
        <h3 className={heading}>{corrected ? "Approved corrected details" : "What you submitted"}</h3><ApplicationSnapshot snapshot={effective} canViewResume={!guest} />
        {corrected && <details className="border-t border-border pt-3"><summary className="disclosure cursor-pointer text-[14px]">Original submission</summary><div className="mt-4"><ApplicationSnapshot snapshot={app.snapshot} canViewResume={!guest} /></div></details>}
      </DetailPanel>
      <DetailPanel id={id} name="documents" tab={tab}><DriveDocuments companyId={companyId} documents={app.snapshot?.documents} guest={guest} title="Documents when you applied" /></DetailPanel>
      {!guest && <DetailPanel id={id} name="requests" tab={tab} className="space-y-9">
        {pending ? <p role="status" className="rounded-xl bg-muted p-5 text-[14px] leading-5">Your {pending.kind === "WITHDRAWAL" ? "withdrawal" : "correction"} request is waiting for the placement team.</p> : !active ? <p className="text-[14px] text-muted-foreground">This application is no longer active, so nothing can be changed.</p> : <form id={formId} onSubmit={submitRequest} className="space-y-3">
          <fieldset disabled={busy}><legend className={heading}>What do you need?</legend><div className="mt-3 grid gap-1.5 sm:grid-cols-2">{[["WITHDRAWAL", "Withdraw", "The placement team must approve. You can’t apply again afterwards."], ["CORRECTION", "Correct my details", "Update your profile or resume first, then send it for review."]].map(([value, label, help]) => <label key={value} className="cursor-pointer rounded-xl border border-border p-4 has-[:checked]:border-foreground has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"><input type="radio" name={`${id}-kind`} value={value} checked={kind === value} onChange={() => { setKind(value); setError(""); }} className="sr-only" /><span className="block text-[15px] leading-6">{label}</span><span className="mt-1 block text-[13px] leading-5 text-muted-foreground">{help}</span></label>)}</div></fieldset>
          {kind === "CORRECTION" && <Link to="/profile" aria-disabled={busy} onClick={event => { if (busy) event.preventDefault(); }} className="inline-block text-[14px] underline underline-offset-4">Update your profile or resume</Link>}
          <label className={`block ${heading}`}>Reason<textarea ref={reasonRef} disabled={busy} value={reason} onChange={event => { setReason(event.target.value); setError(""); }} required minLength={5} maxLength={1000} rows={4} placeholder="Tell the placement team why" className={`${field} mt-2 resize-none`} /></label>
        </form>}
        {app.requests?.length > 0 && <section><h3 className={heading}>Request history</h3><ul className="mt-3 divide-y divide-border">{[...app.requests].reverse().map(request => <li key={request._id} className="py-2.5 text-[14px] leading-5"><div className="flex flex-wrap items-center justify-between gap-2"><p>{request.kind === "CORRECTION" ? "Correction" : "Withdrawal"} · {sentence(request.status)}</p><time className="text-[12px] text-muted-foreground">{formatPortalDate(request.requestedAt)}</time></div><p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">{request.reason}</p>{request.response && <p className="mt-2 whitespace-pre-wrap break-words">Placement team: {request.response}</p>}<RequestEligibilityWarning warnings={request.eligibilityWarnings} />{request.proposedSnapshot && <details className="mt-3"><summary className="disclosure cursor-pointer text-[13px]">Details sent for review</summary><div className="mt-4"><ApplicationSnapshot snapshot={request.proposedSnapshot} /></div></details>}</li>)}</ul></section>}
      </DetailPanel>}
    </div>
    <footer className="shrink-0 space-y-3 border-t border-border px-5 py-3 sm:px-8">
      {tab === "requests" && error && <p role="alert" className="text-[14px] text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">{companyId ? <Link to={`/student/company/${companyId}`} aria-disabled={busy} onClick={event => { if (busy) event.preventDefault(); }} className={secondaryButton}>View drive</Link> : <span />}
        {!guest && active && (pending ? <span className="text-[13px] text-muted-foreground">Request pending</span> : tab === "requests" ? <button type="submit" form={formId} disabled={busy} className={primaryButton}>{busy ? "Sending…" : kind === "WITHDRAWAL" ? "Request withdrawal" : "Request correction"}</button> : <button type="button" onClick={openWithdrawal} className="rounded-lg px-3 py-2.5 text-[14px] leading-5 text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">Withdraw application</button>)}
      </div>
    </footer>
  </DetailDrawer>;
}
