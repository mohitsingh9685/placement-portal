import { useState } from "react";
import API from "../../api/axios.js";
import useBatch from "../../batch/useBatch.js";
import AudienceFields from "./AudienceFields.jsx";
import CheckRow from "../CheckRow.jsx";
import ChoiceChips from "../ChoiceChips.jsx";
import DetailDrawer from "../DetailDrawer.jsx";
import usePagedQuery from "../../hooks/usePagedQuery.js";
import { field, primaryButton, secondaryButton } from "../styles.js";
import { cn } from "@/lib/utils";
import { fromIndiaInput, toIndiaInput } from "../../utils/driveEditor.js";
import { yearOf } from "../../utils/batch.js";
import { eventTypes, everyone } from "../../utils/support.js";

const label = "block min-w-0 text-[13px] leading-5", input = cn(field, "mt-1.5");
const audienceOf = record => ({ courses: record?.audience?.courses || [], branches: record?.audience?.branches || [], years: record?.audience?.years || [] });
// Something new starts out for the batch on screen; the admin can still change it.
const startFor = batch => ({ ...everyone, years: yearOf(batch) ? [Number(batch)] : [] });
const at = value => value ? fromIndiaInput(value) : null;

function Drawer({ id, title, kicker, save, body, onClose, onSaved, submit, children }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function send(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try { await save(body()); onSaved(); }
    catch (failure) { setError(failure.response?.data?.message || (failure instanceof RangeError ? failure.message : "This could not be saved. Try again.")); setBusy(false); }
  }
  return <DetailDrawer labelledBy={`${id}-title`} busy={busy} onClose={onClose} closeLabel="Close" kicker={kicker} title={title}>
    <form id={id} noValidate onSubmit={send} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6"><fieldset disabled={busy} className="space-y-4">{children}</fieldset></form>
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 sm:px-6"><p role={error ? "alert" : undefined} className={cn("min-w-0 flex-1 basis-52 text-[13px] leading-5", error ? "text-destructive" : "text-muted-foreground")}>{error || "Students it applies to are notified."}</p><div className="flex gap-1.5"><button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>Cancel</button><button form={id} disabled={busy} className={primaryButton}>{busy ? "Saving…" : submit}</button></div></footer>
  </DetailDrawer>;
}

export function EventForm({ event, day, onClose, onSaved }) {
  const { batch } = useBatch(), [form, setForm] = useState(() => ({ title: event?.title || "", type: event?.type || "TEST", startsAt: event ? toIndiaInput(event.startsAt) : `${day}T10:00`, endsAt: toIndiaInput(event?.endsAt), venue: event?.venue || "", link: event?.link || "", details: event?.details || "", company: event?.company?._id || "", applicantsOnly: Boolean(event?.applicantsOnly), audience: event ? audienceOf(event) : startFor(batch) }));
  const companies = usePagedQuery("/company", { sort: "a-z", limit: 50 }), options = companies.data?.companies || [];
  const set = key => change => setForm(old => ({ ...old, [key]: change?.target ? change.target.value : change }));
  const limited = Boolean(form.company && form.applicantsOnly);
  return <Drawer id="event-form" kicker={event ? "Edit event" : "New event"} title={form.title || "Untitled event"} submit={event ? "Save changes" : "Add event"} onClose={onClose} onSaved={onSaved}
    body={() => ({ ...form, startsAt: at(form.startsAt), endsAt: at(form.endsAt), company: form.company || null, applicantsOnly: limited, audience: limited ? everyone : form.audience, ...(event ? { revision: event.revision } : {}) })}
    save={data => event ? API.put(`/admin/events/${event.id}`, data) : API.post("/admin/events", data)}>
    <ChoiceChips legend="Kind" name="event-type" options={eventTypes} value={form.type} onChange={set("type")} />
    <label className={label}>Title<input className={input} value={form.title} maxLength={140} autoComplete="off" onChange={set("title")} placeholder="Aptitude test, round 1" /></label>
    <div className="grid gap-3 sm:grid-cols-2"><label className={label}>Starts <span className="text-muted-foreground">India time</span><input type="datetime-local" className={input} value={form.startsAt} onChange={set("startsAt")} /></label><label className={label}>Ends <span className="text-muted-foreground">optional</span><input type="datetime-local" className={input} value={form.endsAt} onChange={set("endsAt")} /></label></div>
    <div className="grid gap-3 sm:grid-cols-2"><label className={label}>Place <span className="text-muted-foreground">optional</span><input className={input} value={form.venue} maxLength={200} onChange={set("venue")} placeholder="Block C, Lab 3" /></label><label className={label}>Link <span className="text-muted-foreground">optional</span><input type="url" className={input} value={form.link} onChange={set("link")} placeholder="https://" /></label></div>
    <label className={label}>Details <span className="text-muted-foreground">optional</span><textarea rows={3} className={cn(input, "leading-[21px]")} value={form.details} maxLength={3000} onChange={set("details")} placeholder="What to bring, when to arrive" /></label>
    <label className={label}>Company <span className="text-muted-foreground">optional</span><select className={input} value={form.company} onChange={set("company")}><option value="">None</option>{event?.company && !options.some(item => item._id === event.company._id) && <option value={event.company._id}>{event.company.companyName}</option>}{options.map(item => <option key={item._id} value={item._id}>{item.companyName}</option>)}</select></label>
    {form.company && <CheckRow label="Only its applicants" hint="Students who applied and are still in the process." checked={form.applicantsOnly} onChange={set("applicantsOnly")} />}
    {!limited && <AudienceFields value={form.audience} onChange={set("audience")} />}
  </Drawer>;
}

export function NoticeForm({ notice, onClose, onSaved }) {
  const { batch } = useBatch(), [form, setForm] = useState(() => ({ title: notice?.title || "", body: notice?.body || "", link: notice?.link || "", pinned: Boolean(notice?.pinned), expiresAt: toIndiaInput(notice?.expiresAt), audience: notice ? audienceOf(notice) : startFor(batch) }));
  const set = key => change => setForm(old => ({ ...old, [key]: change?.target ? change.target.value : change }));
  return <Drawer id="notice-form" kicker={notice ? "Edit notice" : "New notice"} title={form.title || "Untitled notice"} submit={notice ? "Save changes" : "Post notice"} onClose={onClose} onSaved={onSaved}
    body={() => ({ ...form, expiresAt: at(form.expiresAt), ...(notice ? { revision: notice.revision } : {}) })} save={data => notice ? API.put(`/admin/notices/${notice._id}`, data) : API.post("/admin/notices", data)}>
    <label className={label}>Title<input className={input} value={form.title} maxLength={140} autoComplete="off" onChange={set("title")} placeholder="Bring your college ID to every drive" /></label>
    <label className={label}>Message<textarea rows={6} className={cn(input, "leading-[21px]")} value={form.body} maxLength={5000} onChange={set("body")} /></label>
    <div className="grid gap-3 sm:grid-cols-2"><label className={label}>Link <span className="text-muted-foreground">optional</span><input type="url" className={input} value={form.link} onChange={set("link")} placeholder="https://" /></label><label className={label}>Remove after <span className="text-muted-foreground">optional, India time</span><input type="datetime-local" className={input} value={form.expiresAt} onChange={set("expiresAt")} /></label></div>
    <CheckRow label="Pin to the top" checked={form.pinned} onChange={set("pinned")} />
    <AudienceFields value={form.audience} onChange={set("audience")} />
  </Drawer>;
}
