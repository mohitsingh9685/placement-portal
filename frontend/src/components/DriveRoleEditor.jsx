import { useEffect, useRef, useState } from "react";
import CheckRow from "./CheckRow.jsx";
import DetailDrawer, { DetailPanel, DetailTabs } from "./DetailDrawer.jsx";
import Field from "./DriveEditorField";
import { ChevronDown, ChevronRight, ChevronUp, Plus, X } from "./icons.js";
import { field, focusRing, iconButton, primaryButton, secondaryButton } from "./styles.js";
import { cn } from "@/lib/utils";
import { branchLabel, selectedPrograms, selectCourses, selectCourseBranches, selectableBranches } from "../utils/academics.js";
import { moveRound, newStage } from "../utils/driveEditor.js";

const tabs = [["details", "Role details"], ["eligibility", "Eligibility"], ["courses", "Courses & branches"], ["rounds", "Rounds"], ["documents", "Documents"]].map(([key, label]) => ({ key, label }));
const heading = "text-[14px] leading-5 text-muted-foreground";

function Courses({ value, onChange, programs }) {
  const selections = selectedPrograms(value, programs);
  const [selected, setSelected] = useState(selections[0]?.course || programs[0]?.course);
  const current = selections.find(p => p.course === selected) || selections[0];
  const branches = programs.find(p => p.course === current?.course)?.branches || [];
  const unavailable = selections.filter(p => !programs.some(item => item.course === p.course));
  function toggle(course, checked) {
    onChange(selectCourses(value, checked ? [...selections.map(p => p.course), course] : selections.map(p => p.course).filter(c => c !== course), programs));
    if (checked) setSelected(course);
  }
  return <div className="space-y-4 outline-none" data-editor-field="courses" tabIndex={-1}>
    <CheckRow label="All courses and branches" hint="Anyone in the college can apply, whatever they study." checked={value.allCourses} onChange={allCourses => onChange({ ...value, allCourses, programs: [], branches: "" })} />
    {unavailable.length > 0 && <p className="rounded-lg bg-warning/10 p-4 text-[14px] leading-5">No longer offered: {unavailable.map(p => p.course).join(", ")}. <button type="button" className="underline underline-offset-4" onClick={() => onChange(selectCourses(value, selections.map(p => p.course), programs))}>Remove unavailable courses</button></p>}
    <div className="grid gap-x-10 gap-y-4 border-t border-border pt-4 sm:grid-cols-[230px_minmax(0,1fr)]">
      <div><h3 className={heading}>Courses</h3><ul className="mt-3 space-y-0.5">{programs.map(program => { const included = selections.find(p => p.course === program.course), shown = current?.course === program.course; return <li key={program.course} className={cn("flex items-center gap-3 rounded-lg px-3", shown && "bg-muted")}>
        <input aria-label={`Include ${program.course}`} type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={Boolean(included)} onChange={e => toggle(program.course, e.target.checked)} />
        <button type="button" aria-pressed={shown} className={cn("flex min-w-0 flex-1 items-center justify-between gap-2 rounded py-2.5 text-left text-[14px] leading-5", focusRing)} onClick={() => { if (!included) toggle(program.course, true); setSelected(program.course); }}><span className="min-w-0 break-words">{program.course}</span><span className="flex shrink-0 items-center gap-2 text-[12px] text-muted-foreground">{included && (included.allBranches ? "All" : included.branches.length)}<ChevronRight weight="bold" aria-hidden="true" className="h-3 w-3" /></span></button>
      </li>; })}</ul></div>
      <section aria-label="Branches" className="min-w-0">
        {current ? <><div className="flex flex-wrap items-center justify-between gap-3"><h3 className={heading}>{current.course} branches</h3><CheckRow label="All branches" className="items-center" checked={current.allBranches} onChange={all => onChange(selectCourseBranches(value, current.course, [], all, programs))} /></div>
          <div className="mt-4 flex flex-wrap gap-1.5">{branches.map(branch => { const on = current.allBranches || current.branches.includes(branch); return <label key={branch} className={cn("cursor-pointer select-none rounded-lg px-4 py-2.5 text-[14px] leading-5 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card", on ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-border")}><input type="checkbox" className="sr-only" checked={on} onChange={e => { const previous = current.allBranches ? branches : current.branches; onChange(selectCourseBranches(value, current.course, e.target.checked ? [...previous, branch] : previous.filter(b => b !== branch), false, programs)); }} />{branchLabel(branch)}</label>; })}</div>
        </> : <p className="text-[14px] text-muted-foreground">Choose a course to set its branches.</p>}
      </section>
    </div>
    {!value.allCourses && !selections.length && value.branches && <p className="text-[13px] leading-5 text-muted-foreground">Current eligibility: {selectableBranches(value.branches.split(","), programs).map(branchLabel).join(", ")} (any course). Selecting a course replaces this.</p>}
  </div>;
}

function Rounds({ role, onChange, issue }) {
  const value = role.stages, locked = role.lockedStageCount || 0, offer = value.findIndex(stage => stage.kind === "OFFER");
  const update = (index, values) => onChange({ stages: value.map((stage, i) => i === index ? { ...stage, ...values } : stage) });
  function add() {
    const next = [...value], index = offer < 0 ? next.length : offer;
    next.splice(index, 0, newStage()); onChange({ stages: next });
  }
  return <section aria-label="Recruitment rounds">
    <div className="flex items-center justify-between gap-3"><h3 className={heading}>Recruitment rounds<span className="ml-2 text-foreground">{value.length} of 20</span></h3><button type="button" className={cn(secondaryButton, "-my-1")} onClick={add} disabled={value.length >= 20 || (offer >= 0 && offer < locked)}><Plus weight="bold" className="h-4 w-4" />Add round</button></div>
    {locked > 0 && <p className="mt-4 rounded-lg bg-warning/10 p-4 text-[14px] leading-5">Rounds that already have applicants can’t be changed.</p>}
    <ol className="mt-4">{value.map((stage, index) => <li key={stage.key} className="relative flex items-start gap-4 pb-3">{index < value.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[19px] top-11 w-px bg-border" />}
      <span aria-hidden="true" className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[13px]", stage.kind === "OFFER" ? "bg-brand text-brand-foreground" : index === 0 ? "bg-primary text-primary-foreground" : "bg-muted")}>{index + 1}</span>
      <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[minmax(0,1fr)_150px_auto]">
        <input aria-label={`Round ${index + 1} name`} data-editor-field={`round-${index}`} aria-invalid={issue?.field === `round-${index}` || undefined} className={cn(field, issue?.field === `round-${index}` && "border-destructive")} value={stage.name} placeholder="e.g. Technical interview" maxLength={200} disabled={index < Math.max(1, locked)} onChange={e => update(index, { name: e.target.value })} />
        {index === 0 ? <p className="self-center text-[13px] text-muted-foreground sm:col-span-2 sm:pl-3">Everyone starts here</p> : <>
          <select aria-label={`Round ${index + 1} type`} data-editor-field={`round-type-${index}`} className={cn(field, issue?.field === `round-type-${index}` && "border-destructive")} value={stage.kind} disabled={index < locked} onChange={e => update(index, { kind: e.target.value })}><option value="ASSESSMENT">Assessment</option><option value="INTERVIEW">Interview</option><option value="OFFER">Offer</option></select>
          <div className="flex">{[-1, 1].map(direction => { const Icon = direction < 0 ? ChevronUp : ChevronDown; return <button key={direction} type="button" className={cn(iconButton, "w-9")} aria-label={`Move round ${index + 1} ${direction < 0 ? "up" : "down"}`} disabled={moveRound(value, index, direction, locked) === value} onClick={() => onChange({ stages: moveRound(value, index, direction, locked) })}><Icon weight="bold" className="h-3.5 w-3.5" /></button>; })}
            <button type="button" aria-label={`Remove round ${index + 1}`} className={cn(iconButton, "w-9 text-destructive")} disabled={index < locked} onClick={() => onChange({ stages: value.filter((_, i) => i !== index) })}><X weight="bold" className="h-3.5 w-3.5" /></button></div>
        </>}
      </div>
    </li>)}</ol>
    <p className="text-[13px] leading-5 text-muted-foreground">An offer round, if you add one, is always last.</p>
  </section>;
}

export default function DriveRoleEditor({ roles, selectedRole, companyName, onSelect, onAdd, onRemove, onRestore, onChange, onClose, onDone, busy, dirty, programs, tab, setTab, issue, error, documents }) {
  const role = roles[selectedRole], removed = role.isActive === false;
  const [confirmRemove, setConfirmRemove] = useState(false);
  const body = useRef(null);
  const eligibility = (name, value) => onChange({ eligibility: { ...role.eligibility, [name]: value } });
  const invalid = name => issue?.field === name;
  useEffect(() => { if (issue?.field) body.current?.querySelector(`[data-editor-field="${issue.field}"]`)?.focus(); }, [issue]);
  function select(index) { setConfirmRemove(false); onSelect(index); }
  function switchTab(next) { setConfirmRemove(false); setTab(next); body.current?.scrollTo({ top: 0 }); }
  return <DetailDrawer wide labelledBy="role-editor-title" busy={busy} onClose={onClose} closeLabel="Close role editor" kicker={companyName || "New drive"} title={role.title || "New role"}
    actions={<button type="button" aria-label="Add another role" title="Add another role" className={cn(iconButton, "bg-muted")} disabled={busy || roles.length >= 25} onClick={() => { setConfirmRemove(false); onAdd(); }}><Plus weight="bold" className="h-4 w-4" /></button>}>
    {roles.length > 1 && <div className="shrink-0 px-5 pb-4 sm:px-8"><select aria-label="Switch role" disabled={busy} className={cn(field, "sm:w-80")} value={selectedRole} onChange={e => select(Number(e.target.value))}>{roles.map((item, index) => <option key={item._id || index} value={index}>{index + 1}. {item.title || "New role"}{item.isActive === false ? " (removed)" : ""}</option>)}</select></div>}
    <DetailTabs id="role-editor" label="Role sections" tabs={issue ? tabs.map(item => item.key === issue.tab ? { ...item, alert: "Needs attention" } : item) : tabs} tab={tab} disabled={busy} onChange={switchTab} />
    <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-3 sm:px-8">
      {(issue || error) && <p role="alert" className="mb-6 rounded-lg bg-destructive/10 p-4 text-[14px] leading-5 text-destructive">{issue?.message || error}</p>}
      {removed && <p className="mb-6 rounded-lg bg-warning/10 p-4 text-[14px] leading-5">Removed from new applications. Restore this role to reopen it.</p>}
      {role.finalizedStages?.includes("applied") && <p className="mb-6 rounded-lg bg-warning/10 p-4 text-[14px] leading-5">The application round is finalized. Undo its published result to accept more applications.</p>}
      <fieldset disabled={busy} className="min-w-0">
        <DetailPanel id="role-editor" name="details" tab={tab} className="space-y-3">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Role title" field="title" maxLength={200} invalid={invalid("title")} value={role.title} onChange={title => onChange({ title })} placeholder="e.g. Software Engineer" />
            <Field label="Location" field="location" maxLength={200} invalid={invalid("location")} value={role.location} onChange={location => onChange({ location })} placeholder="Bengaluru / Remote" />
          </div>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            <Field label="Job type" value={role.jobType} onChange={jobType => onChange({ jobType })} options={[["", "Choose type"], ...["Full-time", "Internship", "Internship + PPO"].map(v => [v, v])]} />
            <Field label="Domain" value={role.domain} onChange={domain => onChange({ domain })} options={[["TECH", "Tech"], ["SALES", "Sales"], ["FINANCE", "Finance"], ["OPERATIONS", "Operations"], ["OTHER", "Other"]]} />
            <Field label="Experience (optional)" field="experience" maxLength={200} invalid={invalid("experience")} value={role.experience} onChange={experience => onChange({ experience })} placeholder="Freshers" />
            <Field label="Positions (optional)" field="positions" type="number" min="1" max="100000" invalid={invalid("positions")} value={role.positions} onChange={positions => onChange({ positions })} placeholder="e.g. 10" />
          </div>
          <Field label="Compensation" field="compensation" multiline rows={2} maxLength={1000} invalid={invalid("compensation")} value={role.compensation.description} onChange={description => onChange({ compensation: { ...role.compensation, description } })} placeholder="e.g. ₹6 LPA + performance bonus" />
          <Field label="Role description" field="description" multiline rows={9} invalid={invalid("description")} controlClassName="leading-6" value={role.description} onChange={description => onChange({ description })} placeholder="Responsibilities and requirements" />
        </DetailPanel>
        <DetailPanel id="role-editor" name="eligibility" tab={tab} className="space-y-8">
          <div><div className="grid grid-cols-2 gap-5 sm:grid-cols-3">{[["minCgpa", "Minimum CGPA", 9.99, "0.01"], ["minTenthPercentage", "10th cutoff %", 100, "0.01"], ["minTwelfthPercentage", "12th cutoff %", 100, "0.01"], ["minDiplomaPercentage", "Diploma cutoff %", 100, "0.01"], ["maxTotalBacklogs", "Total backlog limit", 100, "1"]].map(([key, label, max, step]) => <Field key={key} label={label} field={key} type="number" min={key === "minCgpa" ? "0.01" : "0"} max={max} step={step} invalid={invalid(key)} value={role.eligibility[key]} onChange={v => eligibility(key, v)} placeholder="No limit" />)}
            <Field label="Graduating years" field="years" invalid={invalid("years")} value={role.eligibility.years} onChange={v => eligibility("years", v)} placeholder="Any, or 2027, 2028" /></div>
            <p className="mt-3 text-[13px] leading-5 text-muted-foreground">Leave a field empty for no limit. Marks cutoffs apply to the student’s own entry qualification.</p></div>
          <Field label="Entry qualification" field="educationRequirement" className="sm:max-w-md" value={role.eligibility.educationRequirement} onChange={v => eligibility("educationRequirement", v)} options={[["TWELFTH_OR_DIPLOMA", "12th or diploma (lateral entry)"], ["TWELFTH_ONLY", "12th only"], ["DIPLOMA_ONLY", "Diploma only"], ["UNSPECIFIED", "Diploma eligibility not specified"]]} />
          <div className="space-y-3 border-t border-border pt-4">
            <CheckRow label="Resume required" hint="Students need an uploaded resume before they can apply." checked={role.resumeRequired} onChange={resumeRequired => onChange({ resumeRequired })} />
            <CheckRow label="Allow active backlogs" hint="Set how many subjects a student may still have to clear." checked={role.eligibility.allowActiveBacklogs} onChange={value => eligibility("allowActiveBacklogs", value)} />
            {role.eligibility.allowActiveBacklogs && <Field label="Active backlog limit" field="maxActiveBacklogs" type="number" min="0" max="100" className="ml-7 w-48" invalid={invalid("maxActiveBacklogs")} value={role.eligibility.maxActiveBacklogs} onChange={v => eligibility("maxActiveBacklogs", v)} />}
          </div>
        </DetailPanel>
        <DetailPanel id="role-editor" name="courses" tab={tab}><Courses key={selectedRole} value={role.eligibility} onChange={next => onChange({ eligibility: next })} programs={programs} /></DetailPanel>
        <DetailPanel id="role-editor" name="rounds" tab={tab}><Rounds role={role} onChange={onChange} issue={issue} /></DetailPanel>
        <DetailPanel id="role-editor" name="documents" tab={tab}>{documents}</DetailPanel>
      </fieldset>
    </div>
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-2.5 sm:px-8">
      {confirmRemove ? <div className="flex flex-wrap items-center gap-1.5"><span className="mr-2 text-[14px]">{role._id ? "Remove from new applications? History is kept." : "Delete this unsaved role?"}</span><button type="button" className={cn(secondaryButton, "text-destructive")} onClick={() => { onRemove(); setConfirmRemove(false); }}>Remove</button><button type="button" className={secondaryButton} onClick={() => setConfirmRemove(false)}>Keep</button></div>
        : <button type="button" className={cn("rounded text-[14px] underline-offset-4 hover:underline disabled:opacity-40", focusRing, !removed && "text-destructive")} disabled={busy} onClick={removed ? onRestore : () => setConfirmRemove(true)}>{removed ? "Restore role" : "Remove role"}</button>}
      <div className="ml-auto flex items-center gap-4"><span className="text-[13px] text-muted-foreground max-sm:hidden">{dirty ? "Save the drive to keep these changes" : "Changes saved"}</span><button type="button" className={primaryButton} disabled={busy} onClick={onDone}>Done</button></div>
    </footer>
  </DetailDrawer>;
}
