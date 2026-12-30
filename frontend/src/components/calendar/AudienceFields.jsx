import ChoiceChips from "../ChoiceChips.jsx";
import useAcademicPrograms from "../../hooks/useAcademicPrograms.js";
import { branchLabel } from "../../utils/academics.js";

export default function AudienceFields({ value, onChange }) {
  const { programs } = useAcademicPrograms(), year = new Date().getFullYear();
  const branches = [...new Set(programs.filter(program => !value.courses.length || value.courses.includes(program.course)).flatMap(program => program.branches))];
  const years = [...new Set([...Array.from({ length: 5 }, (_, index) => year + index), ...value.years])].sort();
  return <div className="space-y-3">
    <ChoiceChips multiple legend="Courses" hint={value.courses.length ? "" : "all"} name="audience-course" options={programs.map(program => [program.course, program.course])} value={value.courses} onChange={courses => onChange({ ...value, courses, branches: value.branches.filter(branch => !courses.length || programs.some(program => courses.includes(program.course) && program.branches.includes(branch))) })} />
    <ChoiceChips multiple legend="Branches" hint={value.branches.length ? "" : "all"} name="audience-branch" options={branches.map(branch => [branch, branchLabel(branch)])} value={value.branches} onChange={next => onChange({ ...value, branches: next })} />
    <ChoiceChips multiple legend="Graduating years" hint={value.years.length ? "" : "all"} name="audience-year" options={years.map(item => [item, item])} value={value.years} onChange={next => onChange({ ...value, years: next })} />
  </div>;
}
