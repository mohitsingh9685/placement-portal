import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import API from "../api/axios";
import Navbar from "../components/Navbar";
import BackLink from "../components/BackLink.jsx";
import DriveStatus from "../components/DriveStatus.jsx";
import { DeadlinePanel, RoundList } from "../components/DriveSummary.jsx";
import DriveDocuments from "../components/DriveDocuments.jsx";
import { SegmentBar, Stat } from "../components/overview/Charts.jsx";
import { ArrowUpRight, Pencil } from "../components/icons.js";
import { outlineButton, page, panel, primaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useAuth from "../auth/useAuth.js";
import useBatch from "../batch/useBatch.js";
import usePagedQuery from "../hooks/usePagedQuery.js";
import { hasPermission } from "../utils/permissions.js";
import { academicDescription } from "../utils/academics.js";
import { formatCompensation } from "../utils/compensation.js";
import { adminCompanyDestination } from "../utils/adminCompanyNavigation.js";
import { IN_PROGRESS, plural, SELECTED, sumCounts } from "../utils/overview.js";
import { cn } from "@/lib/utils";

const heading = "text-[14px] leading-5 text-muted-foreground";
export default function AdminCompanyRoles() {
  const { id } = useParams();
  return <CompanyRoles key={id} id={id} />;
}

function RolePanel({ role, companyId, stages, expanded }) {
  const inactive = role.isActive === false;
  return <article className="group relative rounded-xl bg-card p-4">
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0"><h3 className="break-words text-[16px] font-normal leading-5 tracking-[-0.02em]"><Link to={`/admin/company/${companyId}/applications?roleId=${role._id}`} aria-label={`View applicants for ${role.title}`} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring">{role.title}</Link></h3><p className="mt-2 break-words text-[14px] leading-5 text-muted-foreground">{[inactive ? "Inactive role" : role.jobType, role.location].filter(Boolean).join(" · ") || "Role"}</p></div>
      <span className="flex shrink-0 items-center gap-2 pt-1 text-[13px] leading-5">Applicants<ArrowUpRight weight="bold" aria-hidden="true" className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
    </div>
    <dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-5 max-sm:[&>:last-child]:col-span-2 sm:grid-cols-[minmax(0,1.4fr)_120px_minmax(0,1.6fr)]">
      {[["Compensation", formatCompensation(role)], ["Minimum CGPA", role.eligibility?.minCgpa ?? "Any"], ["Courses & branches", academicDescription(role.eligibility)]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[12px] leading-5 text-muted-foreground">{label}</dt><dd className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-6">{value}</dd></div>)}
    </dl>
    <details open={expanded} className="relative z-10 mt-3 border-t border-border pt-3 text-[14px]"><summary className="disclosure cursor-pointer rounded leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{role.description ? "Description and rounds" : "Recruitment rounds"}</summary>
      <div className="grid gap-x-10 gap-y-3 pt-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {role.description && <p className="max-w-[70ch] whitespace-pre-wrap break-words leading-6">{role.description}</p>}
        {stages.length ? <RoundList stages={stages} /> : <p className="text-muted-foreground">No rounds specified.</p>}
      </div>
    </details>
  </article>;
}

function CompanyRoles({ id }) {
  const { user } = useAuth(), { batch } = useBatch(), [now] = useState(() => Date.now());
  const [company, setCompany] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const applications = usePagedQuery(`/application/admin/company/${id}`, { limit: 1, passingYear: batch });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const { data } = await API.get(`/company/${id}`, { signal: controller.signal });
        setCompany(data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.response?.data?.message || "Unable to load this company's roles. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [id, attempt]);

  const roles = company?.roles || [];
  const destination = company && adminCompanyDestination(company, user);
  if (!loading && !error && roles.length === 1 && destination) return <Navigate to={destination.to} replace />;
  const counts = applications.data?.counts, total = applications.data?.totalApplications ?? 0;
  const active = sumCounts(counts, IN_PROGRESS), selected = sumCounts(counts, SELECTED);

  return <div className="app-shell"><Navbar />
    <main className={page}>
      <BackLink to="/admin/companies">All companies</BackLink>
      {loading ? <div role="status" className="pt-4"><span className="sr-only">Loading roles…</span><Skeleton className="h-12 w-72 max-w-full" /><div className="mt-4 grid gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]"><Skeleton className="h-72 rounded-xl" /><Skeleton className="h-72 rounded-xl" /></div></div>
        : error ? <div role="alert" className={cn(panel, "mt-3 py-12 text-center")}><p className="text-[16px]">{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)} className={cn(primaryButton, "mt-5")}>Try again</button></div>
          : <>
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-2.5 pt-1">
              <div className="flex min-w-0 max-w-full flex-row-reverse flex-wrap-reverse items-baseline justify-end gap-x-3"><p className="flex flex-wrap items-center gap-3 text-[13px] leading-5"><DriveStatus company={company} now={now} />{[company.drive?.title, plural(roles.length, "role")].filter(Boolean).join(" · ")}</p><h1 className="break-words text-[22px] font-normal leading-8 tracking-[-0.025em]">{company.companyName}</h1></div>
              <div className="flex flex-wrap gap-1.5"><Link to={`/admin/company/${id}/applications`} className={outlineButton}>All applicants</Link>{hasPermission(user, "companies.manage") && <Link to={`/admin/edit-company/${id}`} className={primaryButton}><Pencil weight="fill" className="h-4 w-4" />Edit drive</Link>}</div>
            </header>
            <div className="fill-cols grid items-start gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]">
              <section aria-label="Company roles" className="grid min-w-0 gap-1.5"><h2 className="sr-only">Roles</h2>
                {roles.length ? roles.map(role => <RolePanel key={role._id} expanded={roles.length < 3} role={role} companyId={id} stages={role.stages?.length ? role.stages : company.drive?.stages || []} />) : <p className={cn(panel, "py-12 text-center text-[14px] text-muted-foreground")}>No roles have been added to this drive yet.</p>}
              </section>
              <aside aria-label="Drive summary" className="grid min-w-0 gap-1.5 lg:grid-rows-[minmax(0,1fr)_auto]">
                <DeadlinePanel company={company} now={now} />
                <section aria-labelledby="drive-applications" className={panel}><h2 id="drive-applications" className={heading}>Applications</h2>
                  {applications.error ? <p role="alert" className="mt-4 text-[14px]">{applications.error} <button type="button" onClick={applications.refresh} className="underline">Try again</button></p> : applications.loading ? <Skeleton className="mt-4 h-24" /> : <>
                    <p className="mb-3 mt-2 text-[24px] font-normal leading-none tracking-[-0.03em]">{total.toLocaleString("en-IN")}</p>
                    <SegmentBar total={total} label="Applications" rest="Rejected or withdrawn" segments={[{ label: "Selected", value: selected, tone: "brand" }, { label: "In progress", value: active, tone: "ink" }]} />
                    <div className="mt-4 grid grid-cols-3 gap-3"><Stat value={selected} label="Selected" tone="brand" /><Stat value={active} label="In progress" tone="ink" /><Stat value={total - active - selected} label="Ended" tone="soft" /></div>
                  </>}
                </section>
                {company.drive?.attachments?.length > 0 && <div className={panel}><DriveDocuments companyId={id} documents={company.drive.attachments} title="Company documents" /></div>}
              </aside>
            </div>
          </>}
    </main>
  </div>;
}
