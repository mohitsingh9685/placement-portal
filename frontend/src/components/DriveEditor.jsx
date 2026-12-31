import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import API from "../api/axios";
import Navbar from "./Navbar";
import DriveDocuments from "./DriveDocuments";
import Field from "./DriveEditorField";
import DriveRoleEditor from "./DriveRoleEditor";
import BackLink from "./BackLink.jsx";
import CheckRow from "./CheckRow.jsx";
import DeadlineTicks from "./DeadlineTicks.jsx";
import DriveStatus from "./DriveStatus.jsx";
import SaveBar from "./SaveBar.jsx";
import { ArrowUpRight, Clock, Plus } from "./icons.js";
import { focusRing, outlineButton, page, panel, primaryButton, secondaryButton } from "./styles.js";
import { Skeleton } from "./ui/skeleton.jsx";
import { cn } from "@/lib/utils";
import useBatch from "../batch/useBatch.js";
import { yearOf } from "../utils/batch.js";
import useAcademicPrograms from "../hooks/useAcademicPrograms.js";
import { newRole, emptyDrive, deadlineInputIssue, fromIndiaInput, editorFromGraph, drivePayload, splitDeadlineInput, joinDeadlineInput } from "../utils/driveEditor";
import { formatCompensation } from "../utils/compensation.js";
import { plural, timeUntil } from "../utils/overview.js";
import { driveEditorIssue, roleEditorIssue } from "../utils/driveEditorValidation.js";
import { queueDriveDocuments, retainPendingRoleDocuments, saveDriveWithDocuments, uploadDriveDocument } from "../utils/driveDocumentUploads.js";

const heading = "text-[14px] leading-5 text-muted-foreground";
export default function DriveEditor({ id }) {
  const { programs, error: programsError, retry } = useAcademicPrograms();
  const { batch } = useBatch(), navigate = useNavigate(), location = useLocation(), main = useRef(null), actionRunning = useRef(false);
  const [graph, setGraph] = useState(null), [form, setForm] = useState(() => ({ ...emptyDrive(), roles: [] })), [loading, setLoading] = useState(Boolean(id));
  const [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [error, setError] = useState("");
  const [selectedRole, setSelectedRole] = useState(() => Number.isInteger(location.state?.roleIndex) ? Math.max(0, location.state.roleIndex) : 0);
  const [roleOpen, setRoleOpen] = useState(Number.isInteger(location.state?.roleIndex));
  const [roleTab, setRoleTab] = useState("details"), [now] = useState(() => Date.now());
  const [issue, setIssue] = useState(null);
  const [pendingDocuments, setPendingDocuments] = useState([]);
  const pendingCount = pendingDocuments.length + form.roles.reduce((count, role) => count + (role.pendingDocuments?.length || 0), 0);
  const unsaved = dirty || pendingCount > 0;
  const deadline = splitDeadlineInput(form.registrationDeadline);
  const activeRole = Math.max(0, Math.min(selectedRole, form.roles.length - 1));
  const activeCount = form.roles.filter(role => role.isActive !== false).length;
  const accept = data => { setGraph(data); setForm(current => editorFromGraph({ ...data, roles: retainPendingRoleDocuments(data.roles, current.roles) })); setDirty(false); };
  useEffect(() => { if (!id) return; let active = true;
    API.get(`/company/${id}`).then(({ data }) => { if (active) { setGraph(data); setForm(editorFromGraph(data)); setDirty(false); } }).catch(err => { if (active) setError(err.response?.data?.message || "Unable to load drive"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  useEffect(() => {
    if (!pendingCount) return;
    const warnBeforeLeaving = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [pendingCount]);
  const change = values => { setForm(current => ({ ...current, ...values })); setDirty(true); setMessage(""); setIssue(null); setError(""); };
  const roleChange = values => change({ roles: form.roles.map((role, i) => i === activeRole ? { ...role, ...values } : role) });
  function openRole(index) { setSelectedRole(index); setRoleOpen(true); setRoleTab("details"); setIssue(null); setError(""); }
  function selectRole(index) { setSelectedRole(index); setIssue(null); setError(""); }
  // The first role starts with the batch on screen; later ones follow the first.
  function addRole() { change({ roles: [...form.roles, newRole(form.roles.length ? form.roles[0].eligibility.years : yearOf(batch))] }); openRole(form.roles.length); }
  function removeRole() {
    const role = form.roles[activeRole];
    if (graph?.drive.status === "PUBLISHED" && activeCount === 1 && role.isActive !== false) { setError("Keep at least one active role, or close applications before removing it."); return; }
    if (role._id) roleChange({ isActive: false, pendingDocuments: [] });
    else { change({ roles: form.roles.filter((_, i) => i !== activeRole) }); setSelectedRole(Math.max(0, activeRole - 1)); if (form.roles.length === 1) setRoleOpen(false); }
  }
  function revealIssue(next) {
    flushSync(() => {
      setIssue(next);
      if (next.scope === "role") { setSelectedRole(next.roleIndex); setRoleTab(next.tab); setRoleOpen(true); }
    });
    if (next.scope !== "role") main.current?.querySelector(`[data-editor-field="${next.field}"]`)?.focus();
  }
  function doneRole() {
    const next = roleEditorIssue(form.roles[activeRole], programs);
    if (next) revealIssue({ ...next, scope: "role", roleIndex: activeRole });
    else { setRoleOpen(false); setIssue(null); setError(""); }
  }
  async function run(action) { if (actionRunning.current) return; actionRunning.current = true; setBusy(true); setError(""); setMessage(""); try { await action(); } catch (err) { setError(err.response?.data?.message || err.message || "Could not save changes"); } finally { actionRunning.current = false; setBusy(false); } }
  async function save(e) {
    e.preventDefault(); if (!programs.length) return;
    const next = driveEditorIssue(form, programs);
    if (next) { revealIssue(next); return; }
    setIssue(null);
    await run(async () => {
      const payload = !graph || dirty ? drivePayload(form, graph?.drive.revision, programs) : null;
      const data = await saveDriveWithDocuments({ api: API, graph, payload, files: pendingDocuments, roles: form.roles, onSaved: accept,
        onUploaded: (file, roleId) => roleId
          ? setForm(current => ({ ...current, roles: current.roles.map(role => role._id === roleId ? { ...role, pendingDocuments: role.pendingDocuments.filter(pending => pending !== file) } : role) }))
          : setPendingDocuments(current => current.filter(pending => pending !== file)),
      });
      setMessage(pendingCount ? "Drive and documents saved." : "Drive saved.");
      if (!id) navigate(`/admin/edit-company/${data._id}`, { replace: true });
    });
  }
  async function status(value) { await run(async () => { const { data } = await API.post(`/company/${graph._id}/drive/status`, { revision: graph.drive.revision, status: value }); accept(data); setMessage(value === "PUBLISHED" ? "Drive published." : "Applications closed."); }); }
  function updatePendingDocuments(roleIndex, update) {
    if (roleIndex === null) setPendingDocuments(update);
    else setForm(current => ({ ...current, roles: current.roles.map((role, index) => index === roleIndex ? { ...role, pendingDocuments: update(role.pendingDocuments || []) } : role) }));
  }
  function selectDocuments(files, roleIndex, target) {
    try {
      const current = roleIndex === null ? pendingDocuments : form.roles[roleIndex].pendingDocuments || [];
      const queued = queueDriveDocuments(current, files, target?.attachments?.length || 0);
      updatePendingDocuments(roleIndex, () => queued); setError(""); setMessage("");
    }
    catch (err) { setError(err.message); }
  }
  function attachments(roleIndex = null) {
    const role = roleIndex === null ? null : form.roles[roleIndex], roleId = role?._id;
    const target = role ? graph?.roles.find(saved => saved._id === roleId) : graph?.drive;
    return <DriveDocuments key={role ? `role:${roleIndex}` : "shared"} disabledMessage={role?.isActive === false ? "Restore this role to add documents." : "Updating documents…"} companyId={graph?._id} documents={target?.attachments} history={target?.retiredAttachments} manage disabled={busy || role?.isActive === false} savedActionsDisabled={unsaved}
      pendingFiles={role ? role.pendingDocuments || [] : pendingDocuments} onRemovePending={file => updatePendingDocuments(roleIndex, current => current.filter(pending => pending !== file))}
      title={role ? "Documents for this role" : "Shared documents"}
      onUpload={(files, replaceId) => !replaceId ? selectDocuments(files, roleIndex, target) : run(async () => {
        let latest = graph;
        for (const file of files) {
          latest = await uploadDriveDocument(API, latest, file, { roleId, replaceId }); accept(latest);
        }
        setMessage(`${files.length} document(s) saved.`);
      })}
      onRemove={documentId => run(async () => { const query = new URLSearchParams({ revision: graph.drive.revision, ...(roleId ? { roleId } : {}) }); const { data } = await API.delete(`/company/${graph._id}/drive/documents/${documentId}?${query}`); accept(data); setMessage("Document removed from the current listing."); })} />;
  }
  const closes = !deadlineInputIssue(form.registrationDeadline) && fromIndiaInput(form.registrationDeadline), isOpen = closes && new Date(closes) > now;
  const canEdit = !id || graph, published = graph?.drive.status === "PUBLISHED";
  const invalid = name => issue?.scope === "drive" && issue.field === name;
  const barMessage = issue?.scope === "drive" ? issue.message : error && !roleOpen ? error : unsaved ? "Unsaved changes" : message || (graph ? "All changes saved" : "Nothing is visible to students until you publish");
  const reloadSaved = () => graph && !id ? window.location.assign(`/admin/edit-company/${graph._id}`) : window.location.reload();
  if (loading) return <div className="app-shell"><Navbar /><main className={page} role="status"><span className="sr-only">Loading drive…</span><Skeleton className="mt-4 h-10 w-72 max-w-full" /><div className="mt-4 grid gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]"><Skeleton className="h-96 rounded-xl" /><Skeleton className="h-72 rounded-xl" /></div></main></div>;
  return <div className="app-shell"><Navbar />
    <main ref={main} className={page}>
      <BackLink to="/admin/companies" onClick={event => { if (unsaved && !window.confirm("Leave without saving? Your changes will be lost.")) event.preventDefault(); }}>All companies</BackLink>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-2.5 pt-1">
        <div className="flex min-w-0 max-w-full flex-row-reverse flex-wrap-reverse items-baseline justify-end gap-x-3"><p className="flex flex-wrap items-center gap-3 text-[13px] leading-5">{graph ? <><DriveStatus company={graph} now={now} className="text-[13px]" />Edit drive</> : "New drive"}</p><h1 className={cn("break-words text-[22px] font-normal leading-8 tracking-[-0.025em]", !form.companyName && "text-tick")}>{form.companyName || (id && !graph ? "Drive" : "Company name")}</h1></div>
        {graph && <div className="flex flex-wrap gap-1.5"><Link to={`/admin/company/${graph._id}/applications${graph.roles.length === 1 ? `?roleId=${graph.roles[0]._id}` : ""}`} className={outlineButton}>Applicants</Link><button type="button" className={cn(published ? outlineButton : primaryButton, !published && "bg-brand text-brand-foreground")} disabled={busy || unsaved} title={unsaved ? "Save changes first" : undefined} onClick={() => status(published ? "CLOSED" : "PUBLISHED")}>{published ? "Close applications" : graph.drive.status === "CLOSED" ? "Reopen drive" : "Publish drive"}</button></div>}
      </header>
      {programsError && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{programsError} <button type="button" className="underline" onClick={retry}>Retry</button></p>}
      {!canEdit ? <div role="alert" className={cn(panel, "py-16 text-center")}><h2 className="text-[18px] font-normal tracking-[-0.02em]">This drive couldn’t be loaded</h2><p className="mt-2 text-[14px] text-muted-foreground">{error}</p><button type="button" onClick={reloadSaved} className={cn(primaryButton, "mt-4")}>Try again</button></div> : <>
        <form id="drive-editor-form" noValidate onSubmit={save} className="fill-stack">
          <fieldset disabled={busy} className="fill-cols grid min-w-0 items-start gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]">
            <div className="grid min-w-0 gap-1.5">
              <section aria-labelledby="drive-company-heading" className={cn(panel, "space-y-3")}>
                <h2 id="drive-company-heading" className={heading}>Company and drive</h2>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Company name" field="companyName" maxLength={200} invalid={invalid("companyName")} value={form.companyName} onChange={companyName => change({ companyName })} placeholder="Enter company name" />
                  <Field label="Drive title" field="title" maxLength={200} invalid={invalid("title")} value={form.title} onChange={title => change({ title })} placeholder="Graduate hiring 2027" />
                </div>
                <Field label="Description" field="description" multiline rows={7} invalid={invalid("description")} value={form.description} onChange={description => change({ description })} controlClassName="leading-6" placeholder="About the company, the opportunity, and key information for students…" />
              </section>
              <section aria-labelledby="drive-roles-heading" className={cn(panel, invalid("roles") && "ring-2 ring-inset ring-destructive")}>
                <div className="flex items-center justify-between gap-3"><h2 id="drive-roles-heading" className={heading}>Roles<span className="ml-2 text-foreground">{activeCount}{form.roles.length > activeCount ? `, ${form.roles.length - activeCount} removed` : ""}</span></h2><button type="button" data-editor-field="roles" className={cn(secondaryButton, "-my-1")} disabled={busy || form.roles.length >= 25} onClick={addRole}><Plus weight="bold" className="h-4 w-4" />Add role</button></div>
                {form.roles.length > 0 ? <ul className="mt-4 divide-y divide-border border-t border-border">{form.roles.map((role, index) => { const documents = (graph?.roles.find(saved => saved._id === role._id)?.attachments?.length || 0) + (role.pendingDocuments?.length || 0), removed = role.isActive === false; return <li key={role._id || index}><button type="button" aria-label={`Edit role ${index + 1}: ${role.title || "New role"}`} aria-haspopup="dialog" disabled={busy} onClick={() => openRole(index)} className={cn("group grid w-full grid-cols-[minmax(0,1fr)_40px] items-center gap-x-6 gap-y-2 rounded py-3 text-left sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_40px]", focusRing, removed && "text-muted-foreground")}>
                  <span className="min-w-0"><span className="block truncate text-[20px] leading-7 tracking-[-0.015em]" title={role.title}>{role.title || "New role"}</span><span className="block truncate text-[13px] leading-5 text-muted-foreground">{removed ? "Removed from new applications" : [role.jobType, role.location || "Location not set"].filter(Boolean).join(" · ")}</span></span>
                  <span className="min-w-0 text-[14px] leading-5 max-sm:col-start-1 max-sm:row-start-2"><span className="block truncate">{formatCompensation(role)}</span><span className="block truncate text-[13px] text-muted-foreground">{[plural(role.stages.length, "round"), documents > 0 && plural(documents, "document"), role.eligibility.minCgpa && `CGPA ${role.eligibility.minCgpa}`].filter(Boolean).join(" · ")}</span></span>
                  <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"><ArrowUpRight weight="bold" className="h-4 w-4 text-foreground" /></span>
                </button></li>; })}</ul> : <p className="mt-4 border-t border-border py-12 text-center text-[14px] text-muted-foreground">Add a role to set job details, eligibility and recruitment rounds.</p>}
              </section>
            </div>
            <aside aria-label="Deadline and documents" className="grid min-w-0 gap-1.5">
              <section aria-labelledby="drive-deadline-heading" className={panel}>
                <h2 id="drive-deadline-heading" className={cn(heading, "flex items-center gap-2")}><Clock weight="fill" aria-hidden="true" className="h-4 w-4 text-foreground" />Applications close</h2>
                <p aria-live="polite" className="mt-3 text-[24px] font-normal leading-none tracking-[-0.03em]">{closes ? isOpen ? timeUntil(closes, now) : "Deadline passed" : "No deadline"}</p>
                {isOpen && <DeadlineTicks deadline={closes} now={now} className="mt-3 h-5 justify-between" />}
                <div className="mt-4 grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-3">
                  <Field label="Date" field="registrationDeadlineDate" type="date" value={deadline.date} onChange={date => change({ registrationDeadline: joinDeadlineInput(date, deadline.time) })} invalid={invalid("registrationDeadlineDate")} />
                  <Field label="Time (24-hour)" field="registrationDeadlineTime" type="text" maxLength={5} autoComplete="off" placeholder="HH:MM" value={deadline.time} onChange={time => change({ registrationDeadline: joinDeadlineInput(deadline.date, time) })} invalid={invalid("registrationDeadlineTime")} />
                </div>
                <p className="mt-2 text-[13px] leading-5 text-muted-foreground">India time</p>
              </section>
              <section aria-label="Drive options" className={panel}><CheckRow label="Dream opportunity" hint="Placed students may still apply when the college rules allow dream drives." checked={form.dreamOpportunity} onChange={dreamOpportunity => change({ dreamOpportunity })} /></section>
              <div className={panel}>{attachments()}</div>
            </aside>
          </fieldset>
        </form>
        <SaveBar message={barMessage} error={issue?.scope === "drive" || (error && !roleOpen)}>{error && !roleOpen && <button type="button" className={secondaryButton} disabled={busy} onClick={reloadSaved}>Reload saved version</button>}<button type="submit" form="drive-editor-form" className={primaryButton} disabled={busy || !programs.length}>{busy ? "Saving…" : graph ? "Save changes" : "Save draft"}</button></SaveBar>
      </>}
    </main>
    {roleOpen && form.roles[activeRole] && <DriveRoleEditor roles={form.roles} selectedRole={activeRole} companyName={form.companyName} onSelect={selectRole} onAdd={addRole} onRemove={removeRole} onRestore={() => roleChange({ isActive: true })} onChange={roleChange} onClose={() => { setRoleOpen(false); setIssue(null); }} onDone={doneRole} busy={busy} dirty={unsaved} programs={programs} tab={roleTab} setTab={tab => { setRoleTab(tab); setIssue(null); }} issue={issue?.scope === "role" ? issue : null} error={error} documents={attachments(activeRole)} />}
  </div>;
}
