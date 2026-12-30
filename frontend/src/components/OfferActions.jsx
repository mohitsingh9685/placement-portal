import { useState } from "react";
import API from "../api/axios.js";
import { field, primaryButton, secondaryButton } from "./styles.js";
import { cn } from "@/lib/utils";

const label = "block text-[13px] leading-5";
const outcomes = { ISSUE: "Offer issued", ACCEPT: "Acceptance recorded", DECLINE: "Decline recorded", REVOKE: "Offer revoked", JOIN: "Joining recorded" };
export default function OfferActions({ application, onUpdated, onBusyChange }) {
  const [action, setAction] = useState(""), [reason, setReason] = useState(""), [details, setDetails] = useState(""), [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const offer = application.offer?.status;
  const actions = offer === "ISSUED" ? [["ACCEPT", "Record acceptance"], ["DECLINE", "Record decline"], ["REVOKE", "Revoke offer"]] : offer === "ACCEPTED" ? [["JOIN", "Record joining"], ["REVOKE", "Revoke offer"]] : offer === "JOINED" ? [["REVOKE", "Revoke offer"]] : application.status === "SELECTED" ? [["ISSUE", "Issue offer"]] : [];
  async function submit(event) {
    event.preventDefault(); setBusy(true); onBusyChange?.(true); setError("");
    try { await API.post(`/recruitment/applications/${application._id}/offer`, { action, revision: application.recruitmentRevision || 0, reason, compensationDetails: details, reference }, { timeout: 60000 }); setAction(""); setReason(""); await onUpdated(outcomes[action]); }
    catch (err) { setError(err.response?.data?.message || "Unable to update the offer. Refresh before trying again."); }
    finally { setBusy(false); onBusyChange?.(false); }
  }
  if (!actions.length) return null;
  const chosen = actions.find(([key]) => key === action)?.[1];
  return <section><h3 className="text-[14px] leading-5 text-muted-foreground">{offer ? "Update the offer" : "Offer"}</h3>
    <div className="mt-3 flex flex-wrap gap-1.5">{actions.map(([key, name]) => <button key={key} type="button" aria-pressed={action === key} disabled={busy} className={cn(action === key ? primaryButton : secondaryButton, key === "REVOKE" && action !== key && "text-destructive")} onClick={() => { setAction(key); setError(""); }}>{name}</button>)}</div>
    {action && <form onSubmit={submit} className="mt-4"><fieldset disabled={busy} className="space-y-4">
      {action === "ISSUE" && <><label className={label}>Offer compensation details<textarea required maxLength={2000} rows={3} className={cn(field, "mt-1.5")} value={details} onChange={e => setDetails(e.target.value)} placeholder="e.g. 6 LPA fixed + joining bonus" /></label><label className={label}>Offer reference (optional)<input className={cn(field, "mt-1.5")} maxLength={500} value={reference} onChange={e => setReference(e.target.value)} placeholder="Recruiter reference or offer date" /></label></>}
      <label className={label}>Note to student<textarea required minLength={3} maxLength={1000} rows={3} className={cn(field, "mt-1.5")} value={reason} onChange={e => setReason(e.target.value)} placeholder="Record the recruiter's or student's confirmation." /></label>
      <p className="text-[13px] leading-5 text-muted-foreground">Record this after receiving confirmation. It appears in the student's timeline.</p>
      {error && <p role="alert" className="text-[14px] text-destructive">{error}</p>}
      <div className="flex gap-1.5"><button className={primaryButton}>{busy ? "Saving…" : `Confirm: ${chosen?.toLowerCase()}`}</button><button type="button" className={secondaryButton} onClick={() => setAction("")}>Cancel</button></div>
    </fieldset></form>}
  </section>;
}
