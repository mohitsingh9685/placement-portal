import { useState } from "react";
import API from "../api/axios";
import { pendingDocumentKey } from "../utils/driveDocumentUploads.js";
import { openDocument } from "../utils/openDocument.js";
import { ArrowUpRight, FileText, Upload } from "./icons.js";
import { focusRing } from "./styles.js";
import { cn } from "@/lib/utils";

const accepted = ".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp";
export default function DriveDocuments({ companyId, documents = [], history = [], pendingFiles = [], onRemovePending, guest = false, manage = false, disabled = false, savedActionsDisabled = false, onUpload, onRemove, title = "Documents", disabledMessage = "Updating documents…" }) {
  const [error, setError] = useState("");
  const actionsDisabled = disabled || savedActionsDisabled;
  async function view(document) {
    setError("");
    try {
      await openDocument(async () => (await API.get(`/company/${guest ? "guest/" : ""}${companyId}/drive/documents/${document.id}`)).data.signedUrl);
    } catch (err) { setError(err.response?.data?.message || err.message || "Unable to open document"); }
  }
  if (!manage) return <section>
    <h3 className="text-[14px] leading-5 text-muted-foreground">{title}</h3>
    {error && <p role="alert" className="mt-3 text-[13px] text-destructive">{error}</p>}
    {documents.length ? <ul className="mt-3 divide-y divide-border">{documents.map(doc => <li key={doc.id}><button type="button" onClick={() => view(doc)} className="group flex w-full items-center gap-3 rounded-lg py-3 text-left text-[14px] leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"><FileText weight="fill" aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 break-words">{doc.fileName}</span><ArrowUpRight weight="bold" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></button></li>)}</ul> : <p className="mt-3 text-[14px]">No documents attached.</p>}
  </section>;
  const link = "rounded text-[13px] leading-5 underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:no-underline disabled:opacity-40";
  const pick = event => { const files = [...event.target.files]; event.target.value = ""; return files; };
  const total = documents.length + pendingFiles.length;
  return <section className="min-w-0">
    <div className="flex items-baseline justify-between gap-3"><h3 className="text-[14px] leading-5 text-muted-foreground">{title}</h3>{total > 0 && <span className="text-[13px]">{total}</span>}</div>
    {error && <p role="alert" className="mt-3 text-[13px] text-destructive">{error}</p>}
    {total > 0 && <ul className="mt-3 divide-y divide-border">
      {documents.map(doc => <li key={doc.id} className="py-3"><button type="button" title={doc.fileName} onClick={() => view(doc)} className={cn("flex w-full min-w-0 items-center gap-3 text-left text-[14px] leading-5", focusRing, "rounded")}><FileText weight="fill" aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{doc.fileName}</span><ArrowUpRight weight="bold" aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /></button>
        <div className="mt-1.5 flex gap-4 pl-7 text-[13px]"><label className={cn("rounded leading-5 underline-offset-4 focus-within:outline focus-within:outline-2 focus-within:outline-ring", actionsDisabled ? "opacity-40" : "cursor-pointer hover:underline")}>Replace<input aria-label={`Replace ${doc.fileName}`} type="file" disabled={actionsDisabled} className="sr-only" accept={accepted} onChange={event => { const files = pick(event); if (files.length) onUpload(files, doc.id); }} /></label><button type="button" disabled={actionsDisabled} className={cn(link, "text-destructive")} onClick={() => onRemove(doc.id)}>Remove</button></div></li>)}
      {pendingFiles.map(file => <li key={`pending:${pendingDocumentKey(file)}`} className="flex items-center gap-3 py-3 text-[14px] leading-5"><FileText aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1"><span title={file.name} className="block truncate">{file.name}</span><span className="block text-[12px] text-warning">Uploads when you save</span></span><button type="button" disabled={disabled} className={cn(link, "text-destructive")} onClick={() => onRemovePending(file)}>Remove</button></li>)}
    </ul>}
    <label className={cn("mt-4 flex flex-col items-center gap-2 rounded-lg border border-dashed border-input px-4 py-6 text-center text-[14px] leading-5 focus-within:ring-2 focus-within:ring-ring", disabled ? "opacity-50" : "cursor-pointer hover:bg-muted")}><Upload weight="bold" aria-hidden="true" className="h-4 w-4" />Add documents or images<span className="text-[12px] text-muted-foreground">PDF, DOC, DOCX or images, 10 MB each, 20 at most</span><input type="file" multiple disabled={disabled} accept={accepted} className="sr-only" onChange={event => { const files = pick(event); if (files.length) onUpload(files); }} /></label>
    {disabled && <p className="mt-2 text-[13px] text-warning">{disabledMessage}</p>}
    {!disabled && savedActionsDisabled && documents.length > 0 && <p className="mt-2 text-[13px] text-muted-foreground">Save your changes to replace or remove saved documents.</p>}
    {history.length > 0 && <details className="mt-4 border-t border-border pt-4"><summary className="disclosure cursor-pointer rounded text-[13px] leading-5">Previous documents ({history.length})</summary><ul className="mt-2">{history.map(doc => <li key={doc.id}><button type="button" title={doc.fileName} className={cn(link, "max-w-full truncate py-1.5 text-left")} onClick={() => view(doc)}>{doc.fileName}</button></li>)}</ul><p className="mt-1 text-[13px] leading-5 text-muted-foreground">Earlier applicants keep access to these versions.</p></details>}
  </section>;
}
