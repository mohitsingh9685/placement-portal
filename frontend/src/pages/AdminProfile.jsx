import { useState } from "react";
import Navbar from "../components/Navbar";
import AccessMark from "../components/AccessMark.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { Check } from "../components/icons.js";
import { outlineButton, page, panel } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import usePagedQuery from "../hooks/usePagedQuery.js";
import { groupByDay } from "../utils/overview.js";
import { roleLabel } from "../utils/permissions.js";
import { formatPortalDate } from "../utils/studentExperience.js";

const heading = "text-[14px] leading-5 text-muted-foreground";
const time = value => new Date(value).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

export default function AdminProfile() {
  const profile = usePagedQuery("/auth/profile"), activity = usePagedQuery("/auth/activity"), [now] = useState(() => Date.now());
  const days = groupByDay(activity.data?.activities || [], now);
  const refresh = () => { profile.refresh(); activity.refresh(); };
  const user = profile.data?.user, fullAccess = user?.role === "super_admin" && user.isActive !== false;
  const permissions = [
    ...(profile.data?.allowedPermissions || []),
    ...(fullAccess ? [{ key: "admin-accounts", label: "Manage admins and permissions" }, { key: "placement-policy", label: "Manage placement rules" }] : []),
  ];
  const details = user ? [["Email", user.email || "—"], ["Role", roleLabel(user.role)], ["Access", <AccessMark key="access" disabled={user.isActive === false} className="text-[14px] leading-5" />],
    ...(user.createdAt ? [["Added on", formatPortalDate(user.createdAt)]] : []), ...(user.lastLogin ? [["Last sign-in", formatPortalDate(user.lastLogin)]] : [])] : [];

  return <div className="app-shell"><Navbar />
    <main className={page}>
      <PageHeader title={user?.name || "Your account"} kicker="Admin profile"><button type="button" onClick={refresh} disabled={profile.loading || activity.loading} className={outlineButton}>Refresh</button></PageHeader>
      {profile.loading ? <div role="status" className="grid gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,38%)]"><span className="sr-only">Loading profile…</span><Skeleton className="h-80 rounded-xl" /><Skeleton className="h-80 rounded-xl" /></div>
        : profile.error ? <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{profile.error} <button type="button" onClick={refresh} className="ml-2 underline">Try again</button></p>
          : user && <div className="fill-cols grid items-start gap-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,38%)]">
            <div className="grid min-w-0 gap-1.5 lg:grid-rows-[auto_minmax(0,1fr)]">
              <section aria-label="Account details" className={panel}><h2 className={heading}>Account</h2><dl className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">{details.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[12px] leading-5 text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-[14px] leading-5">{value}</dd></div>)}</dl></section>
              <section aria-labelledby="profile-permissions" className={panel}>
                <div className="flex items-baseline justify-between gap-3"><h2 id="profile-permissions" className={heading}>What you can do</h2><span className="text-[14px]">{fullAccess ? "Full access" : `${permissions.length} allowed`}</span></div>
                {permissions.length ? <ul className="mt-4 grid gap-x-10 border-t border-border sm:grid-cols-2">{permissions.map(permission => <li key={permission.key} className="flex items-center gap-3 border-b border-border py-2 text-[14px] leading-5"><span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-brand text-brand-foreground"><Check weight="bold" className="h-3 w-3" /></span>{permission.label}</li>)}</ul>
                  : <p className="mt-4 text-[14px] leading-6">{user.isActive === false ? "Portal access is disabled." : "You can see your profile and company listings."}</p>}
              </section>
            </div>
            <section aria-labelledby="profile-activity" className={panel}><h2 id="profile-activity" className={heading}>Recent activity</h2>
              {activity.loading ? <div role="status" className="mt-3 space-y-4"><span className="sr-only">Loading activity…</span>{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-5" />)}</div>
                : activity.error ? <p role="alert" className="mt-4 text-[14px] text-destructive">Could not load activity. <button type="button" onClick={activity.refresh} className="ml-2 underline">Try again</button></p>
                  : days.length ? days.map(day => <div key={day.day} className="mt-3 first-of-type:mt-5"><h3 className="text-[12px] leading-5 text-muted-foreground">{day.day}</h3><ol className="mt-1 divide-y divide-border">{day.items.map(item => <li key={item.id} className="flex items-start justify-between gap-5 py-2 text-[14px] leading-5"><span className="min-w-0 break-words">{item.description}</span><time dateTime={item.createdAt} title={formatPortalDate(item.createdAt)} className="shrink-0 text-[13px] text-muted-foreground">{time(item.createdAt)}</time></li>)}</ol></div>)
                    : <p className="mt-4 text-[14px] text-muted-foreground">Changes you make in the portal are listed here.</p>}
            </section>
          </div>}
    </main>
  </div>;
}
