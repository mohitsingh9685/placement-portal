import useAcademicPrograms from "../hooks/useAcademicPrograms.js";
import { academicKey, branchLabel } from "../utils/academics.js";
import { field } from "./styles.js";
import { supportsDiplomaEntry } from "../utils/education.js";
function OptionsError({ error, retry }) {
  return error ? <p role="alert" className="text-sm text-warning">{error} <button type="button" className="underline" onClick={retry}>Retry</button></p> : null;
}
export function CourseBranchFields({ course, branch, onChange, disabled, className = field, required = false }) {
  const { programs, error, retry } = useAcademicPrograms();
  const selected = programs.find(p => academicKey(p.course) === academicKey(course));
  const branches = selected?.branches || [];
  const selectedBranch = branches.find(b => academicKey(b) === academicKey(branch));
  return <>
    <label className="block text-[13px] leading-5">Course<select className={className} value={selected?.course || course || ""} disabled={disabled || !programs.length} required={required}
      onChange={e => onChange({ course: e.target.value, branch: "", ...(!supportsDiplomaEntry(e.target.value) ? { entryQualification: "TWELFTH" } : {}) })}>
      <option value="">{programs.length ? "Choose course" : "Loading courses…"}</option>
      {course && !selected && <option value={course}>{course} (choose a listed course)</option>}
      {programs.map(p => <option key={p.course} value={p.course}>{p.course}</option>)}
    </select><OptionsError error={error} retry={retry} /></label>
    <label className="block text-[13px] leading-5">Branch / specialization<select className={className} value={selectedBranch || ""} disabled={disabled || !selected} required={required}
      onChange={e => onChange({ branch: e.target.value })}>
      <option value="">{selected ? "Choose branch / specialization" : "Choose a course first"}</option>
      {branches.map(b => <option key={b} value={b}>{branchLabel(b)}</option>)}
    </select></label>
  </>;
}
