import { validEmail } from "../utils/formValidation.js";
import { useEffect, useRef, useState } from "react";
import API from "../api/axios.js";
import AccessMark from "../components/AccessMark.jsx";
import CheckRow from "../components/CheckRow.jsx";
import DetailDrawer from "../components/DetailDrawer.jsx";
import FilterBar from "../components/FilterBar.jsx";
import Navbar from "../components/Navbar.jsx";
import Notice from "../components/Notice.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import PlacementPolicyEditor from "../components/PlacementPolicyEditor.jsx";
import { ArrowUpRight, Check, Pencil, Plus } from "../components/icons.js";
import { field, page as pageLayout, primaryButton, secondaryButton } from "../components/styles.js";
import { Skeleton } from "../components/ui/skeleton.jsx";
import useAuth from "../auth/useAuth.js";
import useFitRows from "../hooks/useFitRows.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import { cn } from "@/lib/utils";
import { initials, plural } from "../utils/overview.js";
import { canManageAdminAccount, roleLabel } from "../utils/permissions.js";

const emptyForm = () => ({ name: "", email: "", role: "admin", permissions: [] });
const heading = "text-[14px] leading-5 text-muted-foreground";
const drawerBody = "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-1 sm:px-8";

function PermissionDetails({ admin, permissions, onClose }) {
  const full = admin.role === "super_admin", allowed = item => full || admin.permissions?.includes(item.key);
  return <DetailDrawer labelledBy="admin-permissions-title" onClose={onClose} closeLabel="Close permissions" kicker={<AccessMark disabled={admin.isActive === false} className="text-[13px]" />} title={admin.name} detail={`${roleLabel(admin.role)} · ${admin.email}`}>
    <div className={drawerBody}>
      <p className="text-[16px] font-light leading-7">{full ? "Full access, including admin accounts and college placement rules." : admin.permissions?.length ? `Can use ${plural(permissions.filter(allowed).length, "area")} of the portal.` : "Can see their profile and company listings only."}</p>
      <ul aria-label="Permissions" className="mt-6 divide-y divide-border border-t border-border">{[...permissions].sort((a, b) => Number(allowed(b)) - Number(allowed(a))).map(item => <li key={item.key} className={cn("flex gap-4 py-4", !allowed(item) && "text-muted-foreground")}><span aria-hidden="true" className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px]", allowed(item) ? "bg-brand text-brand-foreground" : "bg-muted")}>{allowed(item) && <Check weight="bold" className="h-3 w-3" />}</span><div className="min-w-0 text-[15px] leading-6"><span className="sr-only">{allowed(item) ? "Allowed: " : "Not allowed: "}</span>{item.label}{item.description && <p className="text-[13px] leading-5 text-muted-foreground">{item.description}</p>}</div></li>)}</ul>
    </div>
  </DetailDrawer>;
}

function AdminRow({ admin, self, manageable, total, busy, onView, onEdit, onAccess }) {
  const disabled = admin.isActive === false, full = admin.role === "super_admin", granted = full ? total : admin.permissions?.length || 0;
  return <li className="group relative grid grid-cols-2 items-center gap-x-6 gap-y-3.5 px-4 py-3 transition-colors hover:bg-muted/60 lg:py-1.5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_84px_196px]">
    <div className="col-span-2 flex min-w-0 items-center gap-4 xl:col-span-1"><span aria-hidden="true" className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[14px]", full ? "bg-primary text-primary-foreground" : "bg-muted")}>{initials(admin.name)}</span>
      <div className="min-w-0"><h3 className="truncate text-[14px] font-normal leading-5"><button type="button" aria-label={`View permissions for ${admin.email}`} aria-haspopup="dialog" onClick={onView} title={admin.name} className="max-w-full truncate text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring">{admin.name}{self ? " (you)" : ""}</button></h3><p title={admin.email} className="truncate text-[13px] leading-5 text-muted-foreground">{admin.email}</p></div></div>
    <div className="min-w-0"><p className="truncate text-[14px] leading-5">{full ? "Super Admin" : granted ? `${granted} of ${total || granted} permissions` : "Listings only"}</p><span aria-hidden="true" className="mt-2 flex h-[10px] max-w-[190px] items-end gap-[3px]">{Array.from({ length: total }, (_, index) => <span key={index} className={cn("flex-1", index < granted ? "h-full bg-foreground" : "h-1/2 bg-tick")} />)}</span></div>
    <AccessMark disabled={disabled} className="justify-self-end xl:justify-self-start" />
    <div className={cn("relative col-span-2 flex justify-end gap-1.5 xl:col-span-1", manageable ? "z-10" : "pointer-events-none max-xl:hidden")}>{manageable ? <><button type="button" aria-label={`Edit permissions for ${admin.email}`} disabled={busy} className={cn(secondaryButton, "px-3 py-2 text-[13px]")} onClick={onEdit}><Pencil weight="fill" className="h-3.5 w-3.5" />Edit</button><button type="button" aria-label={`${disabled ? "Restore" : "Remove"} access for ${admin.email}`} disabled={busy} className={cn(secondaryButton, "whitespace-nowrap px-3 py-2 text-[13px]", !disabled && "text-destructive")} onClick={onAccess}>{disabled ? "Restore" : "Remove"}</button></> : <span className="flex h-9 items-center gap-2 text-[13px] text-muted-foreground">Protected<ArrowUpRight weight="bold" aria-hidden="true" className="h-3.5 w-3.5" /></span>}</div>
  </li>;
}

export default function AdminAccounts() {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState([]), [result, setResult] = useState(null);
  const [search, setSearch] = useState(""), [page, setPage] = useState(1), [revision, setRevision] = useState(0);
  const [form, setForm] = useState(emptyForm), [editing, setEditing] = useState(null), [selected, setSelected] = useState(null), [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const nameRef = useRef(null), pageSize = useFitRows(53, 190, 8);
  const term = useDebouncedValue(search, 200), queryKey = JSON.stringify([term, page, revision, pageSize]);
  const loading = result?.key !== queryKey || search !== term;
  const data = !loading ? result?.data : null, listError = !loading ? result?.error : "";
  useEffect(() => {
    const controller = new AbortController();
    API.get("/admin/accounts", { params: { search: term, page, limit: pageSize }, signal: controller.signal })
      .then(response => {
        if (!controller.signal.aborted) { setResult({ key: queryKey, data: response.data }); setCatalog(response.data.permissions); }
      }).catch(failure => {
        if (!controller.signal.aborted) setResult({ key: queryKey, error: failure.response?.data?.message || "Unable to load admins." });
      });
    return () => controller.abort();
  }, [term, page, revision, queryKey, pageSize]);
  function togglePermission(key, checked) {
    const permissions = new Set(form.permissions);
    if (checked) {
      permissions.add(key);
      for (const required of catalog.find(permission => permission.key === key)?.requires || []) permissions.add(required);
    } else {
      permissions.delete(key);
      for (const permission of catalog) if (permission.requires?.includes(key)) permissions.delete(permission.key);
    }
    change({ permissions: [...permissions] });
  }
  function edit(admin) {
    if (busy || !canManageAdminAccount(user, admin)) return;
    setEditing(admin); setForm({ name: admin.name, email: admin.email, role: admin.role, permissions: admin.permissions || [] });
    setError(""); setNotice(""); setFormOpen(true);
  }
  function add() { setEditing(null); setForm(emptyForm()); setError(""); setNotice(""); setFormOpen(true); }
  function change(patch) { setForm(current => ({ ...current, ...patch })); setError(""); }
  function closeForm() { setFormOpen(false); setEditing(null); setForm(emptyForm()); setError(""); }
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    if (!form.name.trim()) { setError("Full name is required."); nameRef.current?.focus(); return; }
    if (!editing && !validEmail(form.email)) { setError("Enter a valid email address, for example name@example.com."); return; }
    if (editing && !canManageAdminAccount(user, editing)) { setError("Super Admin accounts are protected."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const body = { name: form.name, role: form.role, permissions: form.role === "super_admin" ? [] : form.permissions };
      await (editing
        ? API.patch(`/admin/accounts/${editing._id}`, { ...body, revision: editing.revision || 0 })
        : API.post("/admin/accounts", { ...body, email: form.email }));
      setNotice(editing ? "Admin updated." : "Admin added.");
      closeForm(); setRevision(value => value + 1);
    } catch (failure) { setError(failure.response?.data?.message || "Unable to save admin."); }
    finally { setBusy(false); }
  }
  async function setAccess(admin) {
    if (busy || !canManageAdminAccount(user, admin)) return;
    const active = admin.isActive === false;
    if (!active && !window.confirm(`Remove portal access for ${admin.email}? Their existing sessions will end. Their past work remains saved.`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await API.patch(`/admin/accounts/${admin._id}`, { revision: admin.revision || 0, isActive: active });
      setNotice(active ? "Admin access restored." : "Admin access removed and sessions revoked.");
      setRevision(value => value + 1);
    } catch (failure) { setError(failure.response?.data?.message || "Unable to change admin access."); }
    finally { setBusy(false); }
  }
  return <div className="app-shell"><Navbar />
    <main className={pageLayout}>
      <PageHeader title="Admins" kicker={data ? `${plural(data.total, "account")}${term ? " found" : ""}` : ""}><button type="button" onClick={add} className={cn(primaryButton, "bg-brand text-brand-foreground max-sm:w-full")}><Plus weight="bold" className="h-4 w-4" />Add admin</button></PageHeader>
      {error && !formOpen && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{error}</p>}
      {notice && <Notice onDismiss={() => setNotice("")}>{notice}</Notice>}
      <div className={cn("fill-cols grid items-start gap-1.5", user.role === "super_admin" && "lg:grid-cols-[minmax(0,1fr)_minmax(320px,31%)]")}>
        <section aria-label="Administrator accounts" className="fill-stack min-w-0">
          <FilterBar label="Admin filters" search={search} maxLength={200} onSearch={value => { setSearch(value); setPage(1); }} placeholder="Name or email" className="mb-1.5" />
          {listError && <p role="alert" className="mb-1.5 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{listError} <button type="button" onClick={() => setRevision(value => value + 1)} className="ml-2 underline">Try again</button></p>}
          <div aria-busy={loading} className="fill rounded-xl bg-card">{loading ? <div role="status" className="grid gap-1.5"><span className="sr-only">Loading admins…</span>{Array.from({ length: 4 }, (_, index) => <div key={index} className="flex items-center gap-4 px-4 py-2.5"><Skeleton className="h-9 w-9 rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-52" /></div></div>)}</div>
            : data?.admins.length > 0 ? <ul className="divide-y divide-border">{data.admins.map(admin => <AdminRow key={admin._id} admin={admin} self={String(admin._id) === String(user._id)} manageable={canManageAdminAccount(user, admin)} total={catalog.length} busy={busy} onView={() => setSelected(admin)} onEdit={() => edit(admin)} onAccess={() => setAccess(admin)} />)}</ul>
              : !listError && <p className="rounded-xl bg-card px-6 py-10 text-center text-[14px] text-muted-foreground">No admins match your search.</p>}</div>
          {(data?.pages || 1) > 1 && <Pagination data={data} page={page} onPage={setPage} loading={loading || Boolean(listError)} label="admins" />}
        </section>
        {user.role === "super_admin" && <PlacementPolicyEditor />}
      </div>
    </main>
    {formOpen && <DetailDrawer labelledBy="admin-form-title" busy={busy} onClose={closeForm} closeLabel="Close admin form" kicker={editing ? editing.email : "New account"} title={editing ? "Edit admin" : "Add an admin"}>
      <form id="admin-account-form" noValidate onSubmit={save} className={drawerBody}><fieldset disabled={busy} className="space-y-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-[13px] leading-5">Full name<input ref={nameRef} className={cn(field, "mt-1.5")} required maxLength={200} autoComplete="off" value={form.name} onChange={event => change({ name: event.target.value })} /></label>
          <label className="block text-[13px] leading-5">Google account email<input className={cn(field, "mt-1.5")} type="email" required maxLength={254} autoComplete="off" value={form.email} disabled={Boolean(editing)} onChange={event => change({ email: event.target.value })} /></label>
        </div>
        <fieldset><legend className="text-[13px] leading-5">Role</legend><div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">{[["admin", "Admin", "Only what you allow below."], ["super_admin", "Super Admin", "Everything, including other admins."]].map(([key, name, hint]) => <label key={key} className={cn("cursor-pointer rounded-lg p-4 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card", form.role === key ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-border")}><input type="radio" name="admin-role" value={key} checked={form.role === key} onChange={() => change({ role: key })} className="sr-only" /><span className="block text-[15px] leading-5">{name}</span><span className={cn("mt-1 block text-[13px] leading-5", form.role === key ? "opacity-75" : "text-muted-foreground")}>{hint}</span></label>)}</div></fieldset>
        {form.role === "super_admin" ? <p className="rounded-lg bg-warning/10 p-4 text-[14px] leading-5">Super Admin accounts can’t be edited or removed here afterwards.</p> : <fieldset className="border-t border-border pt-6">
          <legend className="sr-only">Permissions</legend><div className="flex items-baseline justify-between gap-3"><h3 className={heading}>Permissions</h3><span aria-live="polite" className="text-[13px]">{form.permissions.length} of {catalog.length}</span></div>
          <div className="mt-2 divide-y divide-border">{catalog.map(permission => <CheckRow key={permission.key} className="py-3.5" label={permission.label} hint={permission.description} checked={form.permissions.includes(permission.key)} onChange={checked => togglePermission(permission.key, checked)} />)}</div>
          {!catalog.length && <p className="mt-3 text-[14px] text-muted-foreground">{listError ? "Permissions unavailable. Retry loading accounts." : "Loading permissions…"}</p>}
        </fieldset>}
      </fieldset></form>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 sm:px-8"><p role={error ? "alert" : undefined} className={cn("min-w-0 flex-1 basis-52 text-[13px] leading-5", error ? "text-destructive" : "text-muted-foreground")}>{error || (form.role === "admin" && !form.permissions.length ? "Without permissions they see their profile and company listings." : "")}</p><div className="flex gap-1.5"><button type="button" disabled={busy} onClick={closeForm} className={secondaryButton}>Cancel</button><button form="admin-account-form" className={primaryButton} disabled={busy || !catalog.length}>{busy ? "Saving…" : editing ? "Save changes" : "Add admin"}</button></div></footer>
    </DetailDrawer>}
    {selected && <PermissionDetails admin={selected} permissions={catalog} onClose={() => setSelected(null)} />}
  </div>;
}
