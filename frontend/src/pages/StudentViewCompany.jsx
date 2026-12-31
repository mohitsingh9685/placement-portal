import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import DriveDocuments from "../components/DriveDocuments";
import API from "../api/axios";
import useAuth from "../auth/useAuth";
import { formatCompensation } from "../utils/compensation";
import { checkRoleEligibility } from "../utils/eligibility";
import { isGuestUser, getGuestApplications, addGuestApplication } from "../utils/guestSession";
import useSavedOpportunities from "../hooks/useSavedOpportunities.js";
import useNotifications from "../notifications/useNotifications.js";
import StudentRoleDialog from "../components/StudentRoleDialog.jsx";
import { DeadlinePanel, RoundList } from "../components/DriveSummary.jsx";
import BackLink from "../components/BackLink.jsx";
import { ArrowUpRight, Bookmark, CheckCircle } from "../components/icons.js";
import { focusRing, outlineButton, page, panel } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import { profileChecklist } from "../utils/studentExperience.js";
import { isDriveOpen, plural } from "../utils/overview.js";
import { cn } from "@/lib/utils";
// Once they've applied, "one role per drive" fails by design and a block no longer matters here, so neither is shown as a requirement they missed.
const withoutAppliedRule = (report, application) => report && application ? { ...report, checks: report.checks.filter(check => !["One role per drive", "Not blocked"].includes(check.label)) } : report;
export default function StudentViewCompany() {
  const { id } = useParams();
  return <StudentDrive key={id} id={id} />;
}
function StudentDrive({ id }) {
  const { user } = useAuth(), guest = isGuestUser(user);
  const savedDrives = useSavedOpportunities(), inbox = useNotifications();
  const [now] = useState(() => Date.now());
  const saved = savedDrives.saved.find(item => item.company === id);
  const [company, setCompany] = useState(null), [application, setApplication] = useState(null), [chosen, setChosen] = useState("");
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [preview, setPreview] = useState(null), [reviewing, setReviewing] = useState(false), [confirmed, setConfirmed] = useState(false), [attempt, setAttempt] = useState(0);
  useEffect(() => { let active = true;
    const request = guest ? API.get(`/company/guest/${id}`).then(({ data }) => ({ data: { company: data, application: getGuestApplications().find(app => app.company?._id === id) } })) : API.get(`/application/preview/${id}`);
    request.then(({ data }) => {
      if (!active) return; const graph = data.company;
      setCompany(graph); setPreview(data); setApplication(data.application || null); setError("");
    }).catch(err => { if (active) setError(err.response?.data?.message || "Unable to load drive"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, guest, attempt]);
  const role = company?.roles?.find(item => item._id === chosen);
  const roleReport = preview?.roles?.find(report => report.roleId === chosen);
  const eligibility = role ? guest ? checkRoleEligibility(user, { ...role, resumeRequired: false }, { ...company.drive, registrationDeadline: company.registrationDeadline }) : { eligible: roleReport?.eligible, reason: roleReport?.checks.find(check => !check.passed)?.message || "" } : { eligible: false, reason: "Choose a role" };
  async function review() {
    if (busy || loading) return;
    if (guest) return apply();
    setBusy(true); setError(""); setConfirmed(false); setReviewing(false);
    try {
      const result = await API.get(`/application/preview/${id}`);
      setCompany(result.data.company); setPreview(result.data); setApplication(result.data.application);
      const report = result.data.roles.find(item => item.roleId === chosen);
      if (!report?.eligible) { setReviewing(false); setError(report?.checks.find(check => !check.passed)?.message || "This role is no longer available."); }
      else setReviewing(true);
    } catch (err) { setError(err.response?.data?.message || "Unable to review this application. Try again."); }
    finally { setBusy(false); }
  }
  async function apply() {
    if (busy || loading || !role || !eligibility.eligible || application || (!guest && (!reviewing || !confirmed))) return;
    setBusy(true); setError("");
    try {
      if (guest) { const apps = addGuestApplication({ ...company, role: role.title }); setApplication(apps.find(app => app.company?._id === id)); }
      else { const { data } = await API.post("/application/apply", { roleId: role._id, profileVersion: preview.profileVersion, driveRevision: preview.driveRevision }); setApplication(data.application); inbox.refresh(); }
      setReviewing(false);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to apply. Please try again.");
      setReviewing(false);
      if (err.response?.status === 409) { try { const { data } = await API.get(`/application/preview/${id}`); setPreview(data); setCompany(data.company); setApplication(data.application); } catch { /* Keep the original error visible and let the student retry. */ } }
    } finally { setBusy(false); }
  }
  const applicationTitle = application?.snapshot?.roleTitle || application?.role?.title || application?.company?.role || role?.title || "Your selected role";
  function openRole(roleId) { if (busy || loading) return; setChosen(roleId); setReviewing(false); setConfirmed(false); setError(""); }
  function closeRole() { if (busy) return; setChosen(""); setReviewing(false); setConfirmed(false); setError(""); }
  function refreshDetails() { setReviewing(false); setConfirmed(false); setLoading(true); setAttempt(value => value + 1); savedDrives.reload(); }

  const open = company && isDriveOpen(company, now), stages = company ? company.roles.find(item => item.stages?.length)?.stages || company.drive.stages || [] : [];
  const checklist = profileChecklist(preview?.profile || user || {}), missing = checklist.filter(item => !item.complete);

  return <div className="app-shell"><Navbar />
    <main className={page}>
      <BackLink to="/drives">All drives</BackLink>
      {((error && !role) || savedDrives.error) && <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{error || savedDrives.error}<button type="button" disabled={busy || loading} className="ml-3 underline disabled:opacity-40" onClick={refreshDetails}>Refresh details</button></p>}
      {loading ? <div role="status" className="pt-4"><span className="sr-only">Loading drive…</span><Skeleton className="h-12 w-72 max-w-full" /><div className="mt-4 grid gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]"><Skeleton className="h-72 rounded-xl" /><Skeleton className="h-72 rounded-xl" /></div></div> : company && <>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-2.5 pt-1">
          <div className="flex min-w-0 max-w-full flex-row-reverse flex-wrap-reverse items-baseline justify-end gap-x-3"><p className="text-[13px] leading-5">{[company.drive.title, plural(company.roles.length, "role")].filter(Boolean).join(" · ")}</p><h1 className="break-words text-[22px] font-normal leading-8 tracking-[-0.025em]">{company.companyName}</h1></div>
          {!guest && <div className="flex flex-wrap items-center gap-4">
            {saved && <label className="flex cursor-pointer items-center gap-2.5 text-[13px]"><input type="checkbox" checked={saved.remind} disabled={savedDrives.busy} onChange={event => savedDrives.save(id, true, event.target.checked)} className="h-4 w-4 accent-primary" />Remind me before it closes</label>}
            <button type="button" disabled={savedDrives.busy || savedDrives.loading} aria-pressed={Boolean(saved)} onClick={() => savedDrives.save(id, !saved)} className={outlineButton}><Bookmark weight={saved ? "fill" : "regular"} className="h-4 w-4" />{saved ? "Saved" : "Save"}</button>
          </div>}
        </header>

        <div className="fill-cols grid items-start gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]">
          <div className="grid min-w-0 gap-1.5">
            <section aria-labelledby="student-roles-heading" className="grid gap-1.5">
              <h2 id="student-roles-heading" className="sr-only">Roles</h2>
              {application && <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-primary p-5 text-primary-foreground"><p className="flex items-center gap-3 text-[15px]"><CheckCircle weight="fill" className="h-5 w-5 text-brand dark:text-primary-foreground" />{guest ? "Demo application saved" : "You applied"} for {applicationTitle}</p><Link to="/applications" className="inline-flex items-center gap-2 text-[14px] underline-offset-4 hover:underline">Track application<ArrowUpRight weight="bold" className="h-3.5 w-3.5" /></Link></div>}
              {company.roles.map(item => {
                const report = withoutAppliedRule(preview?.roles?.find(value => value.roleId === item._id), application);
                const result = guest ? checkRoleEligibility(user, { ...item, resumeRequired: false }, { ...company.drive, registrationDeadline: company.registrationDeadline }) : { eligible: report?.eligible, reason: report?.checks.find(check => !check.passed)?.message };
                const appliedToRole = application && String(application.role?._id || application.role) === item._id, met = report?.checks.filter(check => check.passed).length;
                return <button key={item._id} type="button" aria-haspopup="dialog" aria-label={`View ${item.title}`} disabled={busy || loading} onClick={() => openRole(item._id)} className={cn("group grid w-full gap-x-8 gap-y-3 rounded-xl bg-card p-4 text-left transition-opacity disabled:opacity-60 md:grid-cols-[minmax(0,1fr)_minmax(0,300px)] max-md:gap-y-5", focusRing)}>
                  <span className="min-w-0"><span className="block break-words text-[16px] leading-5 tracking-[-0.02em]">{item.title}</span><span className="mt-2 block break-words text-[14px] leading-5 text-muted-foreground">{[item.jobType, item.location].filter(Boolean).join(" · ")}</span>
                    <span className="mt-3 line-clamp-2 whitespace-pre-wrap break-words text-[14px] leading-5">{formatCompensation(item)}</span></span>
                  <span className="flex min-w-0 flex-col justify-between gap-3">
                    <span className="flex items-start justify-between gap-3"><span className={cn("rounded-lg px-2.5 py-1 text-[13px] leading-5", appliedToRole ? "bg-primary text-primary-foreground" : result.eligible ? "bg-brand text-brand-foreground" : "border border-border")}>{appliedToRole ? "Applied" : result.eligible ? "Eligible" : !open ? "Closed" : application && met === report?.checks.length ? "One role per drive" : "Not eligible"}</span><ArrowUpRight weight="bold" aria-hidden="true" className="mt-1.5 h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
                    {report ? <span className="block"><span aria-hidden="true" className="flex h-[22px] items-end gap-[3px]">{[...report.checks].sort((a, b) => Number(b.passed) - Number(a.passed)).map(check => <span key={check.label} className={cn("flex-1", check.passed ? "h-full bg-foreground" : "ticks h-3 text-tick")} />)}</span><span className="mt-2.5 block text-[13px] leading-5 text-muted-foreground">{met === report.checks.length ? "You meet every requirement" : `${(result.reason || "").replace(/^Not eligible:\s*/, "")} · ${met} of ${report.checks.length} met`}</span></span>
                      : !result.eligible && result.reason && <span className="block text-[13px] leading-5 text-muted-foreground">{result.reason}</span>}
                  </span>
                </button>;
              })}
              {!company.roles.length && <p className={cn(panel, "text-[14px] text-muted-foreground")}>No roles available.</p>}
            </section>
            <section aria-labelledby="about-heading" className={panel}>
              <h2 id="about-heading" className="text-[14px] leading-5 text-muted-foreground">About {company.companyName}</h2>
              <p className="mt-4 max-w-[70ch] whitespace-pre-wrap break-words text-[14px] leading-6">{company.description || "No company description provided."}</p>
            </section>
          </div>

          <aside aria-label="Drive summary" className="grid min-w-0 gap-1.5">
            <DeadlinePanel company={company} now={now} />
            {stages.length > 0 && <section aria-labelledby="rounds-heading" className={panel}><h2 id="rounds-heading" className="text-[14px] leading-5 text-muted-foreground">Recruitment rounds</h2>
              <RoundList stages={stages} className="mt-4" /></section>}
            {!guest && <section aria-labelledby="ready-heading" className={panel}>
              <div className="flex items-center justify-between gap-3"><h2 id="ready-heading" className="text-[14px] leading-5 text-muted-foreground">Your profile</h2><Link to="/profile" className={cn("rounded text-[13px] underline-offset-4 hover:underline", focusRing)}>{missing.length ? "Complete it" : "Review"}</Link></div>
              <p className="mt-3 text-[14px] leading-6">{missing.length ? `Still missing: ${missing.map(item => item.label.toLowerCase()).join("; ")}` : "Everything recruiters ask for is filled in."}</p>
            </section>}
            {company.drive.attachments?.length > 0 && <div className={panel}><DriveDocuments companyId={id} documents={company.drive.attachments} guest={guest} title="Company documents" /></div>}
          </aside>
        </div>
      </>}
    </main>
    {role && !loading && <StudentRoleDialog key={role._id} company={company} role={role} report={withoutAppliedRule(roleReport, application)} eligibility={eligibility} application={application} applicationTitle={applicationTitle} preview={preview} guest={guest} busy={busy} error={error} reviewing={reviewing} confirmed={confirmed} onConfirm={setConfirmed} onReview={review} onApply={apply} onBack={() => { setReviewing(false); setConfirmed(false); }} onClose={closeRole} />}
  </div>;
}
