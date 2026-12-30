import { phonePattern } from "../utils/formValidation.js";
import { CourseBranchFields } from "./AcademicFields.jsx";
import useAcademicPrograms from "../hooks/useAcademicPrograms.js";
import { branchLabel, selectableBranches } from "../utils/academics.js";
import { supportsDiplomaEntry } from "../utils/education.js";
import { field, iconButton, panel } from "./styles.js";
import { ArrowUpRight, Plus, Trash } from "./icons.js";

const input = `${field} mt-1.5`;
const heading = "text-[14px] font-normal leading-5 text-muted-foreground";
const add = "inline-flex items-center gap-1.5 rounded text-[13px] underline-offset-4 hover:underline disabled:opacity-50";

export function ProfileField({ label, value, onChange, disabled, displayOnly = false, ...props }) {
  if (displayOnly) return <div className="min-w-0"><p className="text-[12px] leading-5 text-muted-foreground">{label}</p><p className="mt-0.5 break-words text-[14px] leading-5">{value !== "" && value != null ? props.type === "url" && /^https?:\/\//.test(value) ? <a href={value} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">{value.replace(/^https?:\/\/(www\.)?/, "")}<ArrowUpRight weight="bold" aria-hidden="true" className="ml-1.5 inline h-3 w-3" /></a> : value : <span className="text-muted-foreground">Not added</span>}</p></div>;
  return <label className="block min-w-0 text-[13px] leading-5">{label}<input className={input} value={value ?? ""} onChange={event => onChange(event.target.value)} disabled={disabled} {...props} /></label>;
}

export default function StudentProfileDetails({ form, onChange, disabled, editing = false }) {
  const { programs } = useAcademicPrograms();
  const diploma = form.entryQualification === "DIPLOMA";
  const diplomaBranches = programs.find(program => program.course === "B.Tech")?.branches || [];
  const selectedDiplomaBranch = selectableBranches([form.diplomaBranch], programs, "B.Tech")[0] || "";
  const row = (key, label, props = {}) => <ProfileField key={key} label={label} value={form[key]} disabled={disabled} displayOnly={!editing} onChange={value => onChange({ [key]: value })} {...props} />;
  const updateRow = (key, index, patch) => onChange({ [key]: form[key].map((row, position) => position === index ? { ...row, ...patch } : row) });
  const semesters = form.semesterCgpa || [];

  return <>
    <section className={panel} aria-labelledby="profile-academics-heading">
      <h2 id="profile-academics-heading" className={heading}>Academic details</h2>
      <div className={`mt-3 grid gap-x-6 gap-y-3 ${editing ? "min-[420px]:grid-cols-2 xl:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5"}`}>
        {row("enrollmentNo", "Enrollment number", { maxLength: 200, required: true })}
        {row("collegeName", "College", { maxLength: 200, required: true })}
        {editing ? <CourseBranchFields course={form.course} branch={form.branch} disabled={disabled} className={input} required onChange={onChange} /> : <>{row("course", "Course")}<ProfileField label="Branch / specialization" value={branchLabel(form.branch)} displayOnly /></>}
        {row("semester", "Current semester", { type: "number", min: 1, max: 12, step: 1, required: true })}
        {row("passingYear", "Graduating year", { type: "number", min: 2000, max: 2100, step: 1, required: true })}
        {editing && row("cgpa", "CGPA", { type: "number", min: 0.01, max: 9.99, step: "0.01", required: true })}
        {row("activeBacklogs", "Active backlogs", { type: "number", min: 0, max: 100, step: 1, required: true })}
        {row("totalBacklogs", "Total backlogs", { type: "number", min: 0, max: 100, step: 1, required: true })}
        {row("counselorGroup", "Counselor group", { maxLength: 200 })}
      </div>

      {editing && <div className="mt-4 border-t border-border pt-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><h3 className={heading}>Semester results</h3><button type="button" className={add} disabled={disabled || semesters.length >= 12} onClick={() => onChange({ semesterCgpa: [...semesters, { sem: "", cgpa: "" }] })}><Plus weight="bold" aria-hidden="true" className="h-3 w-3" />Add semester</button></div>
        {semesters.length ? <div className="mt-4 grid gap-x-6 gap-y-4 xl:grid-cols-2">{semesters.map((item, index) => <div key={index} className="flex min-w-0 items-end gap-2">
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
            <ProfileField label="Semester" type="number" min="1" max={form.semester || 12} step="1" required value={item.sem} disabled={disabled} onChange={value => updateRow("semesterCgpa", index, { sem: value })} />
            <ProfileField label="CGPA" type="number" min="0.01" max="9.99" step="0.01" required value={item.cgpa} disabled={disabled} onChange={value => updateRow("semesterCgpa", index, { cgpa: value })} />
          </div>
          <button type="button" disabled={disabled} className={iconButton} aria-label={`Remove semester ${item.sem || index + 1}`} onClick={() => onChange({ semesterCgpa: semesters.filter((_, position) => position !== index) })}><Trash className="h-4 w-4" /></button>
        </div>)}</div> : <p className="mt-3 text-[14px] text-muted-foreground">Add each semester to show recruiters how your marks have moved.</p>}
      </div>}
    </section>

    <section className={panel} aria-labelledby="profile-school-heading">
        <h2 id="profile-school-heading" className={heading}>Before your degree</h2>
        <div className={`mt-3 grid gap-x-6 gap-y-3 ${editing ? "min-[420px]:grid-cols-2 xl:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5"}`}>
          {editing ? <label className="block text-[13px] leading-5">Qualification before degree<select className={input} value={form.entryQualification || "TWELFTH"} disabled={disabled} onChange={event => onChange({ entryQualification: event.target.value })}>
            <option value="TWELFTH">12th / Higher secondary</option>
            <option value="DIPLOMA" disabled={!supportsDiplomaEntry(form.course)}>Diploma (lateral entry to B.Tech)</option>
          </select></label> : <ProfileField label="Qualification before degree" value={diploma ? "Diploma (lateral entry)" : "12th / Higher secondary"} displayOnly />}
            {row("tenthPercentage", "10th marks (%)", { type: "number", min: 0, max: 100, step: "0.01" })}
            {diploma ? <>
              {row("diplomaPercentage", "Diploma marks (%)", { type: "number", min: 0, max: 100, step: "0.01", required: true })}
              {row("diplomaCollege", "Diploma institute", { maxLength: 200 })}
              {editing ? <label className="block text-[13px] leading-5">Diploma branch<select className={input} value={selectedDiplomaBranch} disabled={disabled || !programs.length} onChange={event => onChange({ diplomaBranch: event.target.value })}>
                <option value="">Choose branch</option>{diplomaBranches.map(branch => <option key={branch} value={branch}>{branchLabel(branch)}</option>)}
              </select></label> : <ProfileField label="Diploma branch" value={branchLabel(form.diplomaBranch)} displayOnly />}
              {row("diplomaPassingYear", "Diploma passing year", { type: "number", min: 1980, max: 2100, step: 1, required: true })}
            </> : <>
              {row("twelfthPercentage", "12th marks (%)", { type: "number", min: 0, max: 100, step: "0.01" })}
              {row("twelfthStream", "12th stream", { maxLength: 200 })}
            </>}
        </div>
      </section>
  </>;
}

export function ProfilePortfolio({ form, onChange, disabled, editing = false }) {
  const links = form.portfolioLinks || [];
  const updateLink = (index, patch) => onChange({ portfolioLinks: links.map((link, position) => position === index ? { ...link, ...patch } : link) });
  return <section className={panel} aria-labelledby="profile-portfolio-heading">
    <div className="flex items-center justify-between gap-3">
      <h2 id="profile-portfolio-heading" className={heading}>Links</h2>
      {editing && <button type="button" className={add} disabled={disabled || links.length >= 10} onClick={() => onChange({ portfolioLinks: [...links, { label: "", url: "" }] })}><Plus weight="bold" aria-hidden="true" className="h-3 w-3" />Add link</button>}
    </div>
    <div className="mt-4 space-y-4">
      <ProfileField label="GitHub" type="url" maxLength={2000} value={form.githubUrl} disabled={disabled} displayOnly={!editing} onChange={value => onChange({ githubUrl: value })} />
      <ProfileField label="LinkedIn" type="url" maxLength={2000} value={form.linkedinUrl} disabled={disabled} displayOnly={!editing} onChange={value => onChange({ linkedinUrl: value })} />
      {links.map((link, index) => editing ? <div key={index} className="space-y-3 border-t border-border pt-4">
        <ProfileField label="Link name" value={link.label} maxLength={60} required placeholder="e.g. Website, LeetCode" disabled={disabled} onChange={value => updateLink(index, { label: value })} />
        <ProfileField label="Link URL" type="url" maxLength={2000} value={link.url} required placeholder="https://" disabled={disabled} onChange={value => updateLink(index, { url: value })} />
        <button type="button" disabled={disabled} className="rounded text-[13px] text-destructive underline-offset-4 hover:underline disabled:opacity-50" aria-label={`Remove link ${link.label || index + 1}`} onClick={() => onChange({ portfolioLinks: links.filter((_, position) => position !== index) })}>Remove link</button>
      </div> : <ProfileField key={index} label={link.label} type="url" maxLength={2000} value={link.url} displayOnly />)}
    </div>
  </section>;
}

export function ProfileProjects({ form, onChange, disabled, editing = false }) {
  const projects = form.projects || [];
  const updateProject = (index, patch) => onChange({ projects: projects.map((row, position) => position === index ? { ...row, ...patch } : row) });
  return <section className={panel} aria-labelledby="profile-projects-heading">
    <div className="flex items-center justify-between gap-3">
      <h2 id="profile-projects-heading" className={heading}>Projects</h2>
      {editing && <button type="button" className={add} disabled={disabled || projects.length >= 20} onClick={() => onChange({ projects: [...projects, { title: "", description: "", projectUrl: "" }] })}><Plus weight="bold" aria-hidden="true" className="h-3 w-3" />Add project</button>}
    </div>
    {!projects.length && <p className="mt-3 text-[14px] text-muted-foreground">No projects yet. One or two good ones help you stand out.</p>}
    <ul className={editing ? "mt-3 grid gap-x-6 gap-y-4 xl:grid-cols-2" : "mt-2 divide-y divide-border"}>
      {projects.map((row, index) => <li key={index} className={editing ? "min-w-0 space-y-4" : "grid min-w-0 gap-x-8 gap-y-2 py-2.5 last:pb-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"}>
        {editing ? <>
          <ProfileField label="Project title" value={row.title} maxLength={200} required disabled={disabled} onChange={value => updateProject(index, { title: value })} />
          <ProfileField label="Project URL" type="url" maxLength={2000} value={row.projectUrl} disabled={disabled} onChange={value => updateProject(index, { projectUrl: value })} />
          <label className="block text-[13px] leading-5">Description<textarea rows={2} maxLength={3000} className={input} value={row.description || ""} disabled={disabled} onChange={event => updateProject(index, { description: event.target.value })} /></label>
          <button type="button" disabled={disabled} className="rounded text-[13px] text-destructive underline-offset-4 hover:underline disabled:opacity-50" aria-label={`Remove project ${row.title || index + 1}`} onClick={() => onChange({ projects: projects.filter((_, position) => position !== index) })}>Remove project</button>
        </> : <>
          <div className="min-w-0"><h3 className="break-words text-[14px] font-normal leading-5">{row.title || "Untitled project"}</h3>{row.projectUrl && <p className="mt-0.5 break-words text-[13px] leading-5 text-muted-foreground">{/^https?:\/\//.test(row.projectUrl) ? <a href={row.projectUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-foreground hover:underline">{row.projectUrl.replace(/^https?:\/\/(www\.)?/, "")}<ArrowUpRight weight="bold" aria-hidden="true" className="ml-1.5 inline h-3 w-3" /></a> : row.projectUrl}</p>}</div>
          {row.description && <p className="whitespace-pre-wrap break-words text-[14px] leading-6 text-muted-foreground">{row.description}</p>}
        </>}
      </li>)}
    </ul>
  </section>;
}

export function ProfileIdentityFields({ form, onChange, disabled = false }) {
  return <div className="space-y-4">
    <ProfileField label="Full name" value={form.name} required maxLength={200} autoComplete="name" disabled={disabled} onChange={name => onChange({ name })} />
    <ProfileField label="Contact number" value={form.contactNo} type="tel" inputMode="numeric" pattern={phonePattern} maxLength={10} minLength={10} title="Enter exactly 10 digits" required autoComplete="tel-national" disabled={disabled} onChange={contactNo => onChange({ contactNo })} />
    <ProfileField label="WhatsApp number (optional)" value={form.whatsappNo} type="tel" inputMode="numeric" pattern={phonePattern} maxLength={10} minLength={10} title="Enter exactly 10 digits, or leave empty" disabled={disabled} onChange={whatsappNo => onChange({ whatsappNo })} />
  </div>;
}
