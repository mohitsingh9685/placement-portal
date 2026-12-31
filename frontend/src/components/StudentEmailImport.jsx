import { useState } from "react";
import API from "../api/axios.js";
import useBatch from "../batch/useBatch.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import DetailDrawer from "./DetailDrawer.jsx";
import Pagination from "./Pagination.jsx";
import { SegmentBar, Stat } from "./overview/Charts.jsx";
import { ArrowLeft, CheckCircle, Upload } from "./icons.js";
import { field, focusRing, primaryButton, secondaryButton } from "./styles.js";
import { cn } from "@/lib/utils";
import { batchLabel, batchOptions, yearOf } from "../utils/batch.js";
import { plural } from "../utils/overview.js";

const results = {
  READY: { label: "New", color: "bg-brand text-brand-foreground" },
  EXISTS: { label: "Already added", color: "bg-muted" },
  DUPLICATE: { label: "Duplicate", color: "bg-muted" },
  INVALID: { label: "Invalid", color: "bg-destructive/10 text-destructive" },
  ADMIN_CONFLICT: { label: "Staff account", color: "bg-destructive/10 text-destructive" },
};

// Shown in a side panel: paste or upload emails, check the result, then approve.
export default function StudentEmailImport({ onImported, onClose }) {
  const chosen = useBatch().batch, batches = usePagedQuery("/admin/batches"), [year, setYear] = useState(yearOf(chosen));
  const [csv, setCsv] = useState(""), [preview, setPreview] = useState(null), [tab, setTab] = useState("input");
  const [page, setPage] = useState(1), [fileName, setFileName] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const previewData = preview && { total: preview.rows.length, pages: Math.max(1, Math.ceil(preview.rows.length / 10)), limit: 10 };
  const blocked = preview && (preview.summary.INVALID > 0 || preview.summary.ADMIN_CONFLICT > 0);

  function changeCsv(text, name = "") { setCsv(text); setFileName(name); setPreview(null); setPage(1); setTab("input"); setNotice(""); setError(""); }
  async function readFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPreview(null); setNotice(""); setError("");
    if (file.size > 1024 * 1024) { setError("Choose a CSV smaller than 1 MB."); event.target.value = ""; return; }
    setBusy(true); event.target.value = "";
    try { changeCsv(await file.text(), file.name); }
    catch { setError("Unable to read this file. Paste the emails instead."); }
    finally { setBusy(false); }
  }
  async function createPreview() {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try { setPreview((await API.post("/admin/roster/imports", { csv, ...(year ? { passingYear: Number(year) } : {}) })).data); setPage(1); setTab("preview"); }
    catch (failure) { setError(failure.response?.data?.message || "Unable to preview import."); }
    finally { setBusy(false); }
  }
  async function commit() {
    if (busy || !preview || blocked || !preview.summary.READY) return;
    setBusy(true); setError("");
    try {
      const response = await API.post(`/admin/roster/imports/${preview.id}/commit`);
      setNotice(`${response.data.inserted} students approved for sign-in.`);
      setPreview(null); setCsv(""); setPage(1); setTab("input");
      setFileName("");
      onImported();
    } catch (failure) { setError(failure.response?.data?.message || "Import failed."); }
    finally { setBusy(false); }
  }

  const emails = csv.split(/\r?\n/).filter(line => line.includes("@")).length, step = tab === "preview" && preview ? "preview" : "input";
  const skipped = preview ? preview.summary.EXISTS + preview.summary.DUPLICATE : 0, problems = preview ? preview.summary.INVALID + preview.summary.ADMIN_CONFLICT : 0;
  return <DetailDrawer labelledBy="student-import-heading" busy={busy} onClose={onClose} closeLabel="Close add students" kicker={step === "input" ? "Step 1 of 2" : "Step 2 of 2"} title={step === "input" ? "Add students" : "Check the list"} detail={step === "input" ? "Only emails on this list can sign in as students." : "Nobody is added until you approve."}>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-1 sm:px-8">
      {error && <p role="alert" className="mb-5 rounded-lg bg-destructive/10 p-4 text-[14px] leading-5 text-destructive">{error}</p>}
      {notice && <p role="status" className="mb-5 flex items-center gap-3 rounded-lg bg-brand p-4 text-[14px] leading-5 text-brand-foreground"><CheckCircle weight="fill" aria-hidden="true" className="h-5 w-5 shrink-0" />{notice}</p>}
      {step === "input" ? <div className="space-y-3">
        <label className="block text-[13px] leading-5">Batch<select value={year} disabled={busy} onChange={event => { setYear(event.target.value); setPreview(null); }} className={cn(field, "mt-1.5")}><option value="">Not set</option>{batchOptions(batches.data, year).filter(([id]) => yearOf(id)).map(([id]) => <option key={id} value={id}>{batchLabel(id)}</option>)}</select></label>
        <label className={cn("flex flex-col items-center gap-2 rounded-lg border border-dashed border-input px-4 py-9 text-center text-[15px] leading-5 focus-within:ring-2 focus-within:ring-ring", busy ? "opacity-50" : "cursor-pointer hover:bg-muted")}><Upload weight="bold" aria-hidden="true" className="mb-1 h-5 w-5" />{fileName || "Upload a CSV"}<span className="text-[13px] text-muted-foreground">{fileName ? "Choose another file" : "Up to 1 MB"}</span><input type="file" accept=".csv,text/csv" disabled={busy} onChange={readFile} className="sr-only" /></label>
        <label className="block text-[13px] leading-5"><span className="flex justify-between gap-3">Or paste emails<span aria-live="polite" className="text-muted-foreground">{emails > 0 && plural(emails, "email")}</span></span><textarea rows={11} value={csv} disabled={busy} maxLength={1024 * 1024} onChange={event => changeCsv(event.target.value)} className={cn(field, "mt-1.5 leading-6")} placeholder={"student@college.edu\nanother@college.edu"} /></label>
        <details className="border-t border-border pt-4 text-[14px] leading-6"><summary className="disclosure cursor-pointer rounded leading-5">CSV format</summary><p className="mt-3 break-words">email, name, enrollmentNo, branch, passingYear</p><p className="mt-1 text-muted-foreground">Only the email is required. A passingYear in the file wins over the batch above.</p></details>
      </div> : <>
        <SegmentBar total={preview.rows.length} label="Import result" rest="Need fixing" segments={[{ label: "New", value: preview.summary.READY, tone: "brand" }, { label: "Skipped", value: skipped, tone: "ink" }]} />
        <div className="mt-4 grid grid-cols-3 gap-3"><Stat value={preview.summary.READY} label="New" tone="brand" /><Stat value={skipped} label="Skipped" tone="ink" /><Stat value={problems} label="Need fixing" tone="soft" /></div>
        <ul aria-label="Import preview rows" className="mt-4 divide-y divide-border border-t border-border">{preview.rows.slice((page - 1) * 10, page * 10).map(row => <li key={row.row} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-start gap-x-3 py-3 text-[14px] leading-5"><span className="text-muted-foreground">{row.row}</span><span className="min-w-0"><span className="block break-all">{row.record.email || "Missing email"}</span>{["INVALID", "ADMIN_CONFLICT"].includes(row.status) && row.message && <span className="block text-[13px] text-destructive">{row.message}</span>}</span><span title={row.message || undefined} className={cn("rounded-md px-2 py-0.5 text-[12px] leading-5", results[row.status]?.color)}>{results[row.status]?.label || row.status}</span></li>)}</ul>
        {previewData.pages > 1 && <Pagination compact data={previewData} page={page} onPage={setPage} loading={busy} label="rows" />}
      </>}
    </div>
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-2.5 sm:px-8">
      {step === "input" ? <>{preview ? <button type="button" disabled={busy} onClick={() => setTab("preview")} className={cn("rounded text-[14px] underline-offset-4 hover:underline", focusRing)}>Back to the check</button> : <span className="text-[13px] text-muted-foreground">Existing students are skipped</span>}<button type="button" className={primaryButton} disabled={busy || !csv.trim()} onClick={createPreview}>{busy ? "Checking…" : "Check the list"}</button></>
        : <><button type="button" className={secondaryButton} disabled={busy} onClick={() => setTab("input")}><ArrowLeft weight="bold" className="h-4 w-4" />Edit emails</button><div className="ml-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-2">{blocked && <p className="text-[13px] text-destructive">Fix the marked rows first.</p>}<button type="button" className={primaryButton} disabled={busy || !preview.summary.READY || blocked} onClick={commit}>{busy ? "Approving…" : `Approve ${plural(preview.summary.READY, "new student")}`}</button></div></>}
    </footer>
  </DetailDrawer>;
}
