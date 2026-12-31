import { useState } from "react";
import API from "../../api/axios.js";
import useBatch from "../../batch/useBatch.js";
import AudienceFields from "./AudienceFields.jsx";
import FormDrawer from "../FormDrawer.jsx";
import CheckRow from "../CheckRow.jsx";
import ChoiceChips from "../ChoiceChips.jsx";
import usePagedQuery from "../../hooks/usePagedQuery.js";
import { field } from "../styles.js";
import { cn } from "@/lib/utils";
import { fromIndiaInput, toIndiaInput } from "../../utils/driveEditor.js";
import { audienceFor, audienceOf, eventTypes, everyone } from "../../utils/support.js";

const label = "block min-w-0 text-[13px] leading-5", input = cn(field, "mt-1.5");
const at = value => value ? fromIndiaInput(value) : null;

export function EventForm({ event, day, onClose, onSaved }) {
  const { batch } = useBatch(), [form, setForm] = useState(() => ({ title: event?.title || "", type: event?.type || "TEST", startsAt: event ? toIndiaInput(event.startsAt) : `${day}T10:00`, endsAt: toIndiaInput(event?.endsAt), venue: event?.venue || "", link: event?.link || "", details: event?.details || "", company: event?.company?._id || "", applicantsOnly: Boolean(event?.applicantsOnly), audience: event ? audienceOf(event) : audienceFor(batch) }));
  const companies = usePagedQuery("/company", { sort: "a-z", limit: 50 }), options = companies.data?.companies || [];
  const set = key => change => setForm(old => ({ ...old, [key]: change?.target ? change.target.value : change }));
  const limited = Boolean(form.company && form.applicantsOnly);
  return <FormDrawer id="event-form" kicker={event ? "Edit event" : "New event"} title={form.title || "Untitled event"} submit={event ? "Save changes" : "Add event"} onClose={onClose} onSaved={onSaved}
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
  </FormDrawer>;
}

export function NoticeForm({ notice, onClose, onSaved }) {
  const { batch } = useBatch(), [form, setForm] = useState(() => ({ title: notice?.title || "", body: notice?.body || "", link: notice?.link || "", pinned: Boolean(notice?.pinned), expiresAt: toIndiaInput(notice?.expiresAt), audience: notice ? audienceOf(notice) : audienceFor(batch) }));
  const set = key => change => setForm(old => ({ ...old, [key]: change?.target ? change.target.value : change }));
  return <FormDrawer id="notice-form" kicker={notice ? "Edit notice" : "New notice"} title={form.title || "Untitled notice"} submit={notice ? "Save changes" : "Post notice"} onClose={onClose} onSaved={onSaved}
    body={() => ({ ...form, expiresAt: at(form.expiresAt), ...(notice ? { revision: notice.revision } : {}) })} save={data => notice ? API.put(`/admin/notices/${notice._id}`, data) : API.post("/admin/notices", data)}>
    <label className={label}>Title<input className={input} value={form.title} maxLength={140} autoComplete="off" onChange={set("title")} placeholder="Bring your college ID to every drive" /></label>
    <label className={label}>Message<textarea rows={6} className={cn(input, "leading-[21px]")} value={form.body} maxLength={5000} onChange={set("body")} /></label>
    <div className="grid gap-3 sm:grid-cols-2"><label className={label}>Link <span className="text-muted-foreground">optional</span><input type="url" className={input} value={form.link} onChange={set("link")} placeholder="https://" /></label><label className={label}>Remove after <span className="text-muted-foreground">optional, India time</span><input type="datetime-local" className={input} value={form.expiresAt} onChange={set("expiresAt")} /></label></div>
    <CheckRow label="Pin to the top" checked={form.pinned} onChange={set("pinned")} />
    <AudienceFields value={form.audience} onChange={set("audience")} />
  </FormDrawer>;
}
