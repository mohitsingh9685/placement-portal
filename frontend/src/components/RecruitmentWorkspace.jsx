import { useEffect, useRef, useState } from "react";
import API from "../api/axios.js";
import { batchLabel } from "../utils/batch.js";
import { hasPermission } from "../utils/permissions.js";
import { formatPortalDate } from "../utils/studentExperience.js";
import { plural } from "../utils/overview.js";
import { SegmentBar, Stat } from "./overview/Charts.jsx";
import { ArrowLeft, ArrowUpRight, CheckCircle, Upload } from "./icons.js";
import { field, focusRing, panel, primaryButton, secondaryButton } from "./styles.js";
import { cn } from "@/lib/utils";

const heading = "text-[14px] leading-5 text-muted-foreground";
const label = "block text-[13px] leading-5";
const inputClass = `${field} mt-1.5`;
const batchStates = { PUBLISHED: "Published", UNDONE: "Undone" };
const modes = [["PARTIAL", "Partial shortlist", "Everyone else stays pending in this round."], ["FINAL", "Final shortlist", "Everyone else in this round is rejected."]];
const columns = { name: "Name", email: "Email", enrollmentNo: "Roll number", course: "Course", branch: "Branch", passingYear: "Graduating year", cgpa: "CGPA", tenthPercentage: "10th %", twelfthPercentage: "12th %", diplomaPercentage: "Diploma %", activeBacklogs: "Active backlogs", totalBacklogs: "Total backlogs", contactNo: "Phone", company: "Company", role: "Role", round: "Round", status: "Status" };
async function errorMessage(error) {
  if (error.response?.data instanceof Blob) { try { return JSON.parse(await error.response.data.text()).message; } catch { /* Fall through to a readable download error. */ } }
  return error.response?.data?.message || "The action could not be completed. Refresh and try again.";
}
function PreviewList({ label, rows }) {
  if (!rows.length) return null;
  return <details className="border-t border-border pt-4"><summary className="disclosure cursor-pointer rounded text-[14px] leading-5">{label} ({rows.length})</summary><ul className="mt-3 max-h-72 divide-y divide-border overflow-auto text-[14px]">{rows.map(row => <li key={row.id} className="grid gap-x-6 py-2.5 leading-5 sm:grid-cols-3"><span className="break-words">{row.name}</span><span className="break-words text-muted-foreground">{row.email}</span><span className="text-muted-foreground">{row.rollNumber || "No roll number"}</span></li>)}</ul></details>;
}
export default function RecruitmentWorkspace({ company, role, user, batch = "", selectedEmails = [], section = "results", onChooseRole, onUpdated }) {
  const stages = role?.stages?.length ? role.stages : company.drive?.stages || [];
  const sourceStages = stages.filter(stage => stage.kind !== "OFFER");
  const [source, setSource] = useState(sourceStages[0]?.key || "applied"), [mode, setMode] = useState("PARTIAL");
  const [text, setText] = useState(""), [file, setFile] = useState(null), [reason, setReason] = useState("");
  const [empty, setEmpty] = useState(false), [confirmed, setConfirmed] = useState(false), [preview, setPreview] = useState(null);
  const [history, setHistory] = useState([]), [historyError, setHistoryError] = useState("");
  const [undoId, setUndoId] = useState(""), [undoReason, setUndoReason] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [format, setFormat] = useState("xlsx"), [exportStage, setExportStage] = useState("");
  const [chosen, setChosen] = useState(["name", "email", "enrollmentNo", "course", "branch", "passingYear", "cgpa", "role"]);
  const fileInput = useRef(null);
  function clearFile() { setFile(null); if (fileInput.current) fileInput.current.value = ""; }
  const canRounds = hasPermission(user, "rounds.manage");
  async function loadHistory() { const { data } = await API.get(`/recruitment/companies/${company._id}/results`); setHistory(data); setHistoryError(""); }
  useEffect(() => {
    if (!canRounds) return;
    let active = true;
    API.get(`/recruitment/companies/${company._id}/results`).then(({ data }) => { if (active) setHistory(data); }).catch(() => { if (active) setHistoryError("Could not load result history. Reload the page to retry."); });
    return () => { active = false; };
  }, [company._id, canRounds]);
  async function run(action) { setBusy(true); setError(""); setMessage(""); try { await action(); } catch (err) { setError(await errorMessage(err)); } finally { setBusy(false); } }
  function changed() { setPreview(null); setConfirmed(false); setError(""); }
  async function download() {
    await run(async () => {
      const { data } = await API.post(`/recruitment/companies/${company._id}/export`, { ...(role ? { roleId: role._id } : {}), ...(batch ? { passingYear: batch } : {}), ...(exportStage ? { stageKey: exportStage } : {}), format, columns: chosen }, { responseType: "blob", timeout: 60000 });
      const url = URL.createObjectURL(data), link = document.createElement("a"); link.href = url; link.download = `applicants-${role ? "role" : "drive"}.${format}`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Applicant file downloaded.");
    });
  }
  async function makePreview(event) {
    event.preventDefault(); changed();
    await run(async () => {
      const input = { roleId: role._id, sourceKey: source, mode, text: file ? "" : text, reason, confirmEmptyShortlist: empty };
      const body = new FormData(); body.append("input", JSON.stringify(input)); if (file) body.append("file", file);
      const { data } = await API.post(`/recruitment/companies/${company._id}/results/preview`, body, { headers: { "Content-Type": undefined }, timeout: 60000 });
      setPreview(data);
    });
  }
  async function publish() {
    await run(async () => {
      await API.post(`/recruitment/results/${preview._id}/publish`, {}, { timeout: 60000 });
      setPreview(null); setConfirmed(false); setText(""); clearFile();
      await onUpdated(); await loadHistory(); setMessage("Results published. Student timelines and notifications have been updated.");
    });
  }
  const batches = history.filter(batch => !role || String(batch.role) === String(role._id)), finalized = Boolean(role?.finalizedStages?.includes(source));
  const pasted = new Set(text.split(/[\s,;]+/).filter(value => value.includes("@")).map(value => value.toLowerCase())).size;
  return <div hidden={!["results", "export", "history"].includes(section)}>
    {error && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{error}</p>}
    {message && <p role="status" className="mb-1.5 flex items-center gap-3 rounded-xl bg-card p-5 text-[14px]"><CheckCircle weight="fill" aria-hidden="true" className="h-5 w-5 shrink-0 text-success" />{message}</p>}

    {canRounds && <section id="recruitment-results" aria-label="Recruiter results" hidden={section !== "results"}>
      {!role ? <div className={panel}><h2 className="text-[18px] font-normal tracking-[-0.02em]">Which role are these results for?</h2><p className="mt-2 text-[14px] text-muted-foreground">Results are published one role and one round at a time.</p>
        <ul className="mt-4 divide-y divide-border border-t border-border">{company.roles.map(row => <li key={row._id}><button type="button" onClick={() => onChooseRole(row._id)} className={cn("group flex w-full items-center justify-between gap-4 rounded py-2.5 text-left text-[16px]", focusRing)}><span className="min-w-0 break-words">{row.title}<span className="block text-[13px] leading-5 text-muted-foreground">{[row.isActive === false && "Inactive", row.jobType, row.location].filter(Boolean).join(" · ")}</span></span><ArrowUpRight weight="bold" aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></button></li>)}</ul></div> : <>
      <form hidden={Boolean(preview)} onSubmit={makePreview}><fieldset disabled={busy} className="grid items-stretch gap-1.5 lg:grid-cols-2">
        <div className={cn(panel, "flex flex-col gap-5")}>
          <div className="flex items-baseline justify-between gap-3"><h2 className={heading}>Who advanced</h2>{!file && pasted > 0 && <p aria-live="polite" className="text-[13px]">{plural(pasted, "email")}</p>}</div>
          {selectedEmails.length > 0 && (file || text !== selectedEmails.join("\n")) && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-brand p-4 text-[14px] text-brand-foreground"><span>{plural(selectedEmails.length, "applicant")} selected in the list</span><button type="button" className={cn("rounded underline underline-offset-4", focusRing)} onClick={() => { clearFile(); setText(selectedEmails.join("\n")); changed(); }}>Use {selectedEmails.length === 1 ? "this applicant" : "these applicants"}</button></div>}
          {file ? <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-lg bg-muted px-5 py-12 text-center"><p className="break-all text-[16px]">{file.name}</p><button type="button" className={cn(secondaryButton, "bg-card")} onClick={() => { clearFile(); changed(); }}>Use pasted emails instead</button></div>
            : <label className={cn(label, "flex flex-1 flex-col")}>Shortlisted email addresses<textarea className={cn(inputClass, "min-h-44 flex-1 resize-none leading-6")} value={text} maxLength={250000} rows={7} placeholder={"One email per line\nstudent@college.edu"} onChange={e => { setText(e.target.value); changed(); }} /></label>}
          <div><label className={cn(secondaryButton, "cursor-pointer focus-within:ring-2 focus-within:ring-ring", busy && "pointer-events-none opacity-40")}><Upload weight="bold" aria-hidden="true" className="h-4 w-4" />{file ? "Choose another file" : "Upload Excel or CSV"}<input ref={fileInput} type="file" aria-label="Recruiter result file" accept=".csv,.xlsx" className="sr-only" onChange={e => { setFile(e.target.files?.[0] || null); changed(); }} /></label><p className="mt-2.5 text-[13px] leading-5 text-muted-foreground">The file needs an Email column. Up to 5,000 rows and 2 MB.</p></div>
        </div>
        <div className={cn(panel, "flex flex-col gap-5")}>
          <h2 className={heading}>What it means</h2>
          {batch && String(role.eligibility?.passingYears) !== batch && <p className="rounded-lg bg-warning/10 px-4 py-3 text-[14px] leading-5">Results cover this role’s applicants from every batch, not only {batchLabel(batch)}.</p>}
          <label className={label}>Source round<select className={inputClass} value={source} onChange={e => { setSource(e.target.value); changed(); }}>{sourceStages.map(stage => <option key={stage.key} value={stage.key}>{stage.name}{role.finalizedStages?.includes(stage.key) ? " · Finalized" : ""}</option>)}</select></label>
          <fieldset><legend className={label}>Result type</legend><div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">{modes.map(([key, name, hint]) => <label key={key} className={cn("cursor-pointer rounded-lg p-4 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card", mode === key ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-border")}><input type="radio" name="result-mode" value={key} checked={mode === key} onChange={() => { setMode(key); changed(); }} className="sr-only" /><span className="block text-[15px] leading-5">{name}</span><span className={cn("mt-1 block text-[13px] leading-5", mode === key ? "opacity-75" : "text-muted-foreground")}>{hint}</span></label>)}</div></fieldset>
          {mode === "FINAL" && <label className="flex items-start gap-3 text-[14px] leading-5"><input type="checkbox" checked={empty} onChange={e => { setEmpty(e.target.checked); changed(); }} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />Allow an empty shortlist, if the recruiter rejected everyone left in this round.</label>}
          <label className={label}>Message to students<textarea required minLength={3} maxLength={1000} rows={3} placeholder="e.g. Shortlisted for the next interview round." className={inputClass} value={reason} onChange={e => { setReason(e.target.value); changed(); }} /></label>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"><p className="text-[13px] leading-5 text-muted-foreground">{finalized ? "This round is finalized. Undo its result to change it." : "Nothing is sent until you publish."}</p><button className={primaryButton} disabled={finalized}>{busy ? "Working…" : "Preview results"}</button></div>
        </div>
      </fieldset></form>
      {preview && <div className={cn(panel, "space-y-4")}>
        <button type="button" disabled={busy} className={cn("inline-flex items-center gap-2 rounded text-[13px] leading-5 hover:underline", focusRing)} onClick={changed}><ArrowLeft weight="bold" className="h-3.5 w-3.5" />Edit shortlist</button>
        <div><p className={heading}>{role.title}</p><h2 className="mt-1 text-[28px] font-normal leading-tight tracking-[-0.025em] sm:text-[34px]">{preview.sourceName} to {preview.targetName}</h2></div>
        <div><SegmentBar total={preview.selectedCount + preview.rejectedCount + preview.report.pending} label="Result preview" rest="Stay pending" segments={[{ label: "Advance", value: preview.selectedCount, tone: "brand" }, { label: "Rejected", value: preview.rejectedCount, tone: "ink" }]} />
          <div className="mt-4 grid grid-cols-3 gap-3 sm:max-w-md"><Stat value={preview.selectedCount} label="Advance" tone="brand" /><Stat value={preview.rejectedCount} label="Rejected" tone="ink" /><Stat value={preview.report.pending} label="Stay pending" tone="soft" /></div></div>
        {preview.report.blockingMessage && <p role="alert" className="rounded-lg bg-warning/10 p-4 text-[14px] leading-5">{preview.report.blockingMessage}</p>}
        <div className="space-y-4">
          <PreviewList label="Students advancing" rows={preview.report.selected} /><PreviewList label="Students rejected" rows={preview.report.rejected} />
          {!!preview.report.diagnostics.length && <details open className="border-t border-border pt-4"><summary className="disclosure cursor-pointer rounded text-[14px] leading-5">Import issues ({preview.report.diagnostics.length})</summary><ul className="mt-3 max-h-72 divide-y divide-border overflow-auto text-[14px]">{preview.report.diagnostics.map((row, i) => <li key={i} className="grid gap-x-6 py-2.5 leading-5 sm:grid-cols-[64px_minmax(0,1fr)_minmax(0,1.6fr)]"><span className="text-muted-foreground">Row {row.row}</span><span className="break-words">{row.email}</span><span className="break-words text-muted-foreground">{row.status ? row.status[0] + row.status.slice(1).toLowerCase().replaceAll("_", " ") : ""} · {row.message}</span></li>)}</ul></details>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-3">
          {preview.canPublish ? <label className="flex max-w-xl items-start gap-3 text-[14px] leading-5"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" /><span>I reviewed the students advancing{preview.mode === "FINAL" ? " and all students being rejected in this role and round" : " in this role and round"}.<span className="block text-[13px] text-muted-foreground">Preview expires {formatPortalDate(preview.expiresAt)}. Changes since then need a new review.</span></span></label> : <p className="text-[14px] text-muted-foreground">These results can’t be published yet.</p>}
          <button type="button" className={primaryButton} disabled={busy || !preview.canPublish || !confirmed} onClick={publish}>{busy ? "Publishing…" : "Publish results"}</button>
        </div>
      </div>}
      </>}
    </section>}

    {hasPermission(user, "applications.export") && <section id="recruitment-export" aria-label="Export applicants" hidden={section !== "export"}>
      <fieldset disabled={busy} className="grid items-start gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]">
        <div className={panel}>
          <div className="flex items-baseline justify-between gap-3"><h2 className={heading}>Columns in the file</h2><p aria-live="polite" className="text-[13px]">{chosen.length} of {Object.keys(columns).length}</p></div>
          <div className="mt-3 flex flex-wrap gap-1.5">{Object.entries(columns).map(([key, name]) => { const on = chosen.includes(key); return <label key={key} className={cn("cursor-pointer select-none rounded-lg px-4 py-2.5 text-[14px] leading-5 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card", on ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-border")}><input type="checkbox" className="sr-only" checked={on} onChange={e => setChosen(e.target.checked ? [...chosen, key] : chosen.filter(k => k !== key))} />{name}</label>; })}</div>
        </div>
        <div className={cn(panel, "space-y-3")}>
          <h2 className={heading}>{role ? role.title : "All roles in this drive"}{batch && `, ${batchLabel(batch)}`}</h2>
          <label className={label}>File format<select className={inputClass} value={format} onChange={e => setFormat(e.target.value)}><option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV</option></select></label>
          {role && <label className={label}>Round<select className={inputClass} value={exportStage} onChange={e => setExportStage(e.target.value)}><option value="">All applicants and statuses</option>{sourceStages.map(stage => <option key={stage.key} value={stage.key}>Pending in {stage.name}</option>)}</select></label>}
          <p className="text-[13px] leading-5 text-muted-foreground">Uses submitted details with approved corrections.</p>
          <button type="button" className={cn(primaryButton, "w-full")} disabled={!chosen.length} onClick={download}>{busy ? "Preparing…" : "Download applicants"}</button>
        </div>
      </fieldset>
    </section>}

    {canRounds && <section id="recruitment-history" aria-label="Published result history" hidden={section !== "history"}>
      {historyError && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{historyError}</p>}
      {!historyError && !batches.length && <div className={cn(panel, "py-16 text-center")}><h2 className="text-[18px] font-normal tracking-[-0.02em]">No published results yet</h2><p className="mt-2 text-[14px] text-muted-foreground">Each round you publish is listed here{role ? " for this role" : ""}.</p></div>}
      {batches.length > 0 && <><ul className="grid gap-1.5">{batches.map(batch => <li key={batch._id} className={panel}>
        <div className="grid items-start gap-x-8 gap-y-3 md:grid-cols-[minmax(0,1.6fr)_90px_90px_minmax(150px,auto)]">
          <div className="min-w-0"><h3 className="break-words text-[14px] leading-5">{batch.sourceName} to {batch.targetName}</h3><p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">{batch.mode === "FINAL" ? "Final" : "Partial"} shortlist · {formatPortalDate(batch.publishedAt)}</p><p className="mt-3 max-w-[70ch] whitespace-pre-wrap break-words text-[14px] leading-6">{batch.reason}</p>{batch.undoReason && <p className="mt-2 text-[14px] leading-6 text-warning">Undone: {batch.undoReason}</p>}</div>
          <div className="max-md:flex max-md:gap-6 md:contents"><Stat value={batch.selectedCount} label="Advanced" tone="brand" /><Stat value={batch.rejectedCount} label="Rejected" tone="ink" /></div>
          <div className="md:text-right">{batch.state === "PUBLISHED" ? <button type="button" disabled={busy} className={secondaryButton} onClick={() => { setUndoId(batch._id); setUndoReason(""); }}>Undo this result</button> : <span className="text-[14px] text-muted-foreground">{batchStates[batch.state] || batch.state}</span>}</div>
        </div>
        {undoId === batch._id && <form className="mt-4 max-w-2xl space-y-4 border-t border-border pt-3" onSubmit={event => { event.preventDefault(); run(async () => { await API.post(`/recruitment/results/${batch._id}/undo`, { reason: undoReason }, { timeout: 60000 }); setUndoId(""); setPreview(null); await onUpdated(); await loadHistory(); setMessage("The batch was undone and students were notified."); }); }}><label className={label}>Reason for undo<textarea className={inputClass} required minLength={5} maxLength={1000} rows={2} value={undoReason} disabled={busy} onChange={e => setUndoReason(e.target.value)} /></label><p className="text-[13px] leading-5 text-muted-foreground">Affected students are notified.</p><div className="flex gap-1.5"><button className={primaryButton} disabled={busy}>Confirm undo</button><button type="button" className={secondaryButton} disabled={busy} onClick={() => setUndoId("")}>Cancel</button></div></form>}
      </li>)}</ul>
      <p className="mt-4 px-1 text-[13px] leading-5 text-muted-foreground">Shows the latest 100 results in this drive. A result can be undone only until its students have newer activity.</p></>}
    </section>}
  </div>;
}
