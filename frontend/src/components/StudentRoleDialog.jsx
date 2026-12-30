import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ApplicationSnapshot from "./ApplicationSnapshot.jsx";
import DriveDocuments from "./DriveDocuments.jsx";
import { academicDescription } from "../utils/academics.js";
import { formatCompensation } from "../utils/compensation.js";
import { educationRequirement, educationRequirementLabel } from "../utils/education.js";
import { formatPortalDate } from "../utils/studentExperience.js";
import DetailDrawer, { DetailPanel, DetailTabs } from "./DetailDrawer.jsx";
import { CheckCircle, WarningCircle } from "./icons.js";
import { primaryButton, secondaryButton } from "./styles.js";

const tabs = [{ key: "role", label: "Role" }, { key: "eligibility", label: "Eligibility" }, { key: "rounds", label: "Rounds & documents" }];
const heading = "text-[14px] leading-5 text-muted-foreground";
const Facts = ({ items }) => <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">{items.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[12px] leading-5 text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-[15px] leading-6">{value}</dd></div>)}</dl>;

function RoleRequirements({ role, report, guest }) {
  const criteria = role.eligibility || {};
  const fields = [
    ["Entry qualification", educationRequirementLabel(criteria)], ["Minimum CGPA", criteria.minCgpa ?? 0],
    ["10th marks", criteria.minTenthPercentage == null ? "No minimum" : `${criteria.minTenthPercentage}%`],
    ...(educationRequirement(criteria) !== "DIPLOMA_ONLY" ? [["12th marks", criteria.minTwelfthPercentage == null ? "No minimum" : `${criteria.minTwelfthPercentage}%`]] : []),
    ...(["TWELFTH_OR_DIPLOMA", "DIPLOMA_ONLY"].includes(educationRequirement(criteria)) ? [["Diploma marks", criteria.minDiplomaPercentage == null ? "No minimum" : `${criteria.minDiplomaPercentage}%`]] : []),
    ["Active backlogs", criteria.allowActiveBacklogs !== false && Number(criteria.maxActiveBacklogs) > 0 ? `Up to ${criteria.maxActiveBacklogs}` : "None allowed"],
    ["Total backlogs", criteria.maxTotalBacklogs == null ? "No limit" : `Up to ${criteria.maxTotalBacklogs}`],
    ["Courses & branches", academicDescription(criteria)], ["Graduating years", criteria.passingYears?.join(", ") || "Any year"],
    ["Resume", role.resumeRequired ? "Required" : "Optional"],
  ];
  const met = report?.checks.filter(check => check.passed).length;
  return <div className="space-y-9">
    {!guest && report && <section><h3 className={heading}>Your eligibility</h3><p className="mt-2 text-[24px] leading-tight tracking-[-0.02em]">{met === report.checks.length ? "You meet every requirement" : `You meet ${met} of ${report.checks.length} requirements`}</p>
      <ul className="mt-5 divide-y divide-border">{[...report.checks].sort((a, b) => Number(a.passed) - Number(b.passed)).map(check => <li key={check.label} className="flex gap-3 py-3 text-[14px] leading-5">{check.passed ? <CheckCircle weight="fill" aria-hidden="true" className="h-5 w-5 shrink-0 text-success" /> : <WarningCircle weight="fill" aria-hidden="true" className="h-5 w-5 shrink-0 text-warning" />}<div className="min-w-0"><span className="sr-only">{check.passed ? "Met: " : "Not met: "}</span>{check.label}{!check.passed && <p className="mt-0.5 text-[13px] text-muted-foreground">{check.message}</p>}</div></li>)}</ul></section>}
    <section><h3 className={heading}>What this role asks for</h3><div className="mt-4"><Facts items={fields} /></div></section>
  </div>;
}

export default function StudentRoleDialog({ company, role, report, eligibility, application, applicationTitle, preview, guest, busy, error, reviewing, confirmed, onConfirm, onReview, onApply, onBack, onClose }) {
  const bodyRef = useRef(null), id = useId();
  const [tab, setTab] = useState("role");
  const stages = role.stages?.length ? role.stages : company.drive.stages || [];
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [tab, reviewing]);

  return <DetailDrawer labelledBy={`${id}-title`} busy={busy} onClose={onClose} closeLabel="Close role details" kicker={company.companyName} title={reviewing ? "Check your details" : role.title} detail={reviewing ? `Applying for ${role.title}` : [role.jobType, role.location].filter(Boolean).join(" · ")}>
    {!reviewing && <DetailTabs id={id} label="Role information" tabs={tabs} tab={tab} disabled={busy} onChange={setTab} />}
    <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-3 sm:px-8">
      {reviewing ? <section aria-label="Review application" className="space-y-5"><ApplicationSnapshot snapshot={preview.profile} /><p className="text-[13px] leading-5 text-muted-foreground">This is what the recruiter will see. Changing your profile later won’t change this application.</p></section> : <>
        <DetailPanel id={id} name="role" tab={tab} className="space-y-9">
          <section><h3 className={heading}>Compensation</h3><p className="mt-2 whitespace-pre-wrap break-words text-[24px] leading-[1.3] tracking-[-0.02em]">{formatCompensation(role)}</p></section>
          <section><h3 className={heading}>About the role</h3><p className="mt-3 whitespace-pre-wrap break-words text-[16px] font-light leading-7">{role.description || "No description provided."}</p></section>
          <Facts items={[["Job domain", role.domain], ["Experience", role.experience], ["Positions", role.positions], ["Apply by", company.registrationDeadline && formatPortalDate(company.registrationDeadline)]].filter(([, value]) => value != null && value !== "")} />
        </DetailPanel>
        <DetailPanel id={id} name="eligibility" tab={tab}><RoleRequirements role={role} report={report} guest={guest} /></DetailPanel>
        <DetailPanel id={id} name="rounds" tab={tab} className="space-y-9">
          <section><h3 className={heading}>Recruitment rounds</h3>{stages.length ? <ol className="mt-4">{stages.map((stage, index) => <li key={stage.key} className="flex items-center gap-4 py-2 text-[15px]"><span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-[12px]">{index + 1}</span><span className="min-w-0 break-words">{stage.name}</span></li>)}</ol> : <p className="mt-3 text-[14px]">Rounds haven’t been announced yet.</p>}</section>
          <DriveDocuments companyId={company._id} documents={role.attachments} guest={guest} title="Role documents" />
          {company.drive.attachments?.length > 0 && <DriveDocuments companyId={company._id} documents={company.drive.attachments} guest={guest} title="Company documents" />}
        </DetailPanel>
      </>}
    </div>

    <footer className="shrink-0 space-y-4 border-t border-border px-5 py-5 sm:px-8">
      {error && <p role="alert" className="text-[14px] text-destructive">{error}</p>}
      {application ? <div role="status" className="flex flex-wrap items-center justify-between gap-3 text-[14px]"><p className="flex items-center gap-2.5"><CheckCircle weight="fill" className="h-5 w-5 text-success" />{guest ? "Demo application saved" : "Applied"} for {applicationTitle}</p><Link to="/applications" className={secondaryButton}>Track application</Link></div> : reviewing ? <>
        <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-5"><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => onConfirm(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />I’ve checked my details and want to apply for this role.</label>
        <div className="flex flex-wrap items-center justify-between gap-3"><Link to="/profile" aria-disabled={busy} onClick={event => { if (busy) event.preventDefault(); }} className="text-[13px] underline-offset-4 hover:underline">Edit profile first</Link><div className="flex gap-1.5"><button type="button" disabled={busy} onClick={onBack} className={secondaryButton}>Back</button><button type="button" disabled={busy || !confirmed} onClick={onApply} className={primaryButton}>{busy ? "Applying…" : "Apply"}</button></div></div>
      </> : <div className="flex flex-wrap items-center justify-between gap-4"><p className="min-w-0 flex-1 text-[14px] leading-5">{eligibility.eligible ? "You can apply for this role" : eligibility.reason}</p><button type="button" disabled={busy || !eligibility.eligible} onClick={onReview} className={primaryButton}>{busy ? "Checking…" : guest ? "Try a demo application" : "Review and apply"}</button></div>}
    </footer>
  </DetailDrawer>;
}
