import { useState } from "react";
import API from "../api/axios.js";
import ApplicationSnapshot from "./ApplicationSnapshot.jsx";
import RequestEligibilityWarning from "./RequestEligibilityWarning.jsx";
import { field, panel, primaryButton, secondaryButton } from "./styles.js";
import { cn } from "@/lib/utils";
import { initials } from "../utils/overview.js";
import { snapshotChanges } from "../utils/snapshot.js";
import { formatPortalDate } from "../utils/studentExperience.js";

const statusNames = { PENDING: "Awaiting review", APPROVED: "Approved", REJECTED: "Declined" };
function Request({ application, request, canManage, canViewResumes, onUpdated }) {
  const [response, setResponse] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const responseHintId = `request-response-hint-${request._id}`, current = application.effectiveSnapshot || application.snapshot || {};
  const name = current.name || application.snapshot?.name || "Student", correction = request.kind === "CORRECTION", pending = request.status === "PENDING";
  const changes = correction && request.proposedSnapshot ? snapshotChanges(pending ? current : application.snapshot, request.proposedSnapshot) : [];
  async function decide(decision) {
    if (response.trim().length < 3) { setError("Write at least 3 characters in your response, for example: Done."); return; }
    setBusy(true); setError("");
    try { await API.put(`/application/admin/${application._id}/requests/${request._id}`, { decision, response: response.trim() }); await onUpdated(); }
    catch (err) { setError(err.response?.data?.message || "The request could not be updated. Refresh before trying again."); }
    finally { setBusy(false); }
  }
  return <li className={cn(panel, "grid gap-x-12 gap-y-7", pending && canManage && "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]")}>
    <div className="min-w-0">
      <div className="flex items-start gap-4"><span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-[14px]">{initials(name)}</span>
        <div className="min-w-0 flex-1"><h3 className="break-words text-[17px] leading-6">{name}</h3><p className="break-words text-[13px] leading-5 text-muted-foreground">{application.snapshot?.roleTitle || application.role?.title} · {formatPortalDate(request.requestedAt)}</p></div>
        <span className={cn("shrink-0 rounded-lg px-2.5 py-1 text-[13px] leading-5", pending ? "bg-primary text-primary-foreground" : "bg-muted")}>{statusNames[request.status] || request.status}</span></div>
      <h4 className="mt-6 text-[13px] leading-5 text-muted-foreground">{correction ? "Wants to correct their details" : "Wants to withdraw"}</h4><p className="mt-1 max-w-[70ch] whitespace-pre-wrap break-words text-[18px] font-light leading-7">{request.reason}</p>
      {correction && request.proposedSnapshot && <>
        {changes.length > 0 ? <table className="mt-6 w-full table-fixed text-left text-[14px] leading-5 [&_th]:pl-0"><caption className="sr-only">Requested changes</caption><thead className="text-[12px] text-muted-foreground"><tr><th scope="col" className="w-[30%] pb-2 font-normal">Detail</th><th scope="col" className="pb-2 pr-3 font-normal">{pending ? "Now" : "Submitted"}</th><th scope="col" className="pb-2 font-normal">Requested</th></tr></thead>
          <tbody>{changes.map(([label, before, after]) => <tr key={label} className="border-t border-border align-top"><th scope="row" className="break-words py-2.5 pr-3 font-normal text-muted-foreground">{label}</th><td className="break-words py-2.5 pr-3">{before}</td><td className="break-words py-2.5"><span className="rounded bg-brand/40 px-1.5 py-0.5 dark:bg-brand dark:text-brand-foreground">{after}</span></td></tr>)}</tbody></table> : <p className="mt-6 text-[14px] text-muted-foreground">No differences found. You can still compare everything below.</p>}
        <details className="mt-5 border-t border-border pt-4"><summary className="disclosure cursor-pointer rounded text-[14px] leading-5">Compare all submitted and requested details</summary><div className="mt-5 grid gap-x-10 gap-y-8 xl:grid-cols-2"><div className="min-w-0"><h4 className="mb-4 text-[14px]">Currently accepted</h4><ApplicationSnapshot snapshot={current} studentId={application.student?._id} canViewResume={canViewResumes} /></div><div className="min-w-0"><h4 className="mb-4 text-[14px]">Requested correction</h4><ApplicationSnapshot snapshot={request.proposedSnapshot} studentId={application.student?._id} canViewResume={canViewResumes} /></div></div></details>
      </>}
      <RequestEligibilityWarning warnings={request.eligibilityWarnings} />
      {request.response && <p className="mt-5 border-t border-border pt-4 text-[14px] leading-6"><span className="block text-[12px] leading-5 text-muted-foreground">Response to student</span>{request.response}</p>}
    </div>
    {pending && canManage && <div className="space-y-4">
      <label className="block text-[13px] leading-5">Response to student<textarea aria-label={`Response to ${application.snapshot?.name}`} aria-describedby={responseHintId} value={response} onChange={e => { setResponse(e.target.value); setError(""); }} placeholder={correction ? "e.g. Corrected details approved." : "e.g. Withdrawal recorded."} required minLength={3} maxLength={1000} rows={4} disabled={busy} className={cn(field, "mt-1.5")} /></label>
      <p id={responseHintId} className="text-[13px] leading-5 text-muted-foreground">Use 3–1,000 characters. The student sees this. {correction ? "Approving uses the requested details for review and keeps the original submission." : "Approving withdraws this application and keeps its history."}</p>
      {error && <p role="alert" className="text-[14px] text-destructive">{error}</p>}
      <div className="flex gap-1.5"><button type="button" disabled={busy} onClick={() => decide("APPROVED")} className={primaryButton}>Approve request</button><button type="button" disabled={busy} onClick={() => decide("REJECTED")} className={cn(secondaryButton, "text-destructive")}>Decline</button></div>
    </div>}
  </li>;
}
export default function AdminApplicationRequests({ applications, canManage, canViewResumes, onUpdated }) {
  const requests = applications.flatMap(application => (application.requests || []).map(request => ({ application, request }))).sort((a, b) => Number(b.request.status === "PENDING") - Number(a.request.status === "PENDING") || new Date(b.request.requestedAt) - new Date(a.request.requestedAt));
  if (!requests.length) return null;
  return <ul className="grid gap-1.5">{requests.map(({ application, request }) => <Request key={request._id} application={application} request={request} canManage={canManage} canViewResumes={canViewResumes} onUpdated={onUpdated} />)}</ul>;
}
