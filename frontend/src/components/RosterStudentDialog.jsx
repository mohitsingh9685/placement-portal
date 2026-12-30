import { useId } from "react";
import AccessMark from "./AccessMark.jsx";
import DetailDrawer from "./DetailDrawer.jsx";
import { branchLabel } from "../utils/academics.js";

export default function RosterStudentDialog({ entry, onClose }) {
  const titleId = useId();
  const student = entry.student;
  const percentage = value => value == null ? "—" : `${value}%`;
  const fields = [
    ["Enrollment number", student.enrollmentNo || entry.enrollmentNo],
    ["Course", student.course], ["Branch", student.branch && branchLabel(student.branch)],
    ["Profile", student.profileCompleted ? "Complete" : "Incomplete"],
    ["Total backlogs", student.totalBacklogs],
    ["10th marks", percentage(student.tenthPercentage)],
    ...(student.entryQualification === "DIPLOMA" ? [
      ["Diploma marks", percentage(student.diplomaPercentage)], ["Diploma branch", student.diplomaBranch],
      ["Diploma college", student.diplomaCollege], ["Diploma passing year", student.diplomaPassingYear],
    ] : [["12th marks", percentage(student.twelfthPercentage)]]),
  ];
  return <DetailDrawer labelledBy={titleId} onClose={onClose} closeLabel="Close student details" kicker={<AccessMark disabled={entry.isActive === false} className="text-[13px]" />} title={student.name || entry.name || entry.email} detail={entry.email}>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-1 sm:px-8">
      <dl className="grid grid-cols-3 gap-x-6 border-b border-border pb-7">{[["CGPA", student.cgpa], ["Class of", student.passingYear], ["Active backlogs", student.activeBacklogs]].map(([label, value]) => <div key={label} className="min-w-0"><dd className="text-[28px] leading-tight tracking-[-0.025em]">{value ?? "—"}</dd><dt className="mt-1 text-[12px] leading-5 text-muted-foreground">{label}</dt></div>)}</dl>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 pt-7 sm:grid-cols-3">{fields.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[12px] leading-5 text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-[15px] leading-6">{value ?? "—"}</dd></div>)}</dl>
    </div>
  </DetailDrawer>;
}
