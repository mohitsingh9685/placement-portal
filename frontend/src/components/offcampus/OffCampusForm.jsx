import { useState } from "react";
import API from "../../api/axios.js";
import useBatch from "../../batch/useBatch.js";
import AudienceFields from "../calendar/AudienceFields.jsx";
import FormDrawer from "../FormDrawer.jsx";
import { field } from "../styles.js";
import { cn } from "@/lib/utils";
import { toIndiaInput } from "../../utils/driveEditor.js";
import { fullLink } from "../../utils/offCampus.js";
import { audienceFor, audienceOf } from "../../utils/support.js";

const label = "block min-w-0 text-[13px] leading-5", input = cn(field, "mt-1.5"), optional = <span className="text-muted-foreground">optional</span>;

export default function OffCampusForm({ entry, onClose, onSaved }) {
  const { batch } = useBatch(), [form, setForm] = useState(() => ({ company: entry?.company || "", link: entry?.link || "", role: entry?.role || "", package: entry?.package || "", details: entry?.details || "", lastDate: toIndiaInput(entry?.lastDate).slice(0, 10), audience: entry ? audienceOf(entry) : audienceFor(batch) }));
  const set = key => change => setForm(old => ({ ...old, [key]: change?.target ? change.target.value : change }));
  return <FormDrawer id="off-campus-form" kicker={entry ? "Edit off-campus company" : "Off-campus company"} title={form.company || "New company"} note="Students apply on the company’s own site." submit={entry ? "Save changes" : "Add company"} onClose={onClose} onSaved={() => onSaved(`${form.company.trim()} ${entry ? "updated" : "added"}.`)}
    body={() => ({ ...form, link: fullLink(form.link), ...(entry ? { revision: entry.revision } : {}) })} save={data => entry ? API.put(`/off-campus/${entry._id}`, data) : API.post("/off-campus", data)}>
    <label className={label}>Company<input className={input} value={form.company} maxLength={100} autoComplete="off" onChange={set("company")} /></label>
    <label className={label}>Link<input type="url" className={input} value={form.link} maxLength={2000} autoComplete="off" onChange={set("link")} placeholder="Website, LinkedIn or apply link" /></label>
    <div className="grid gap-3 sm:grid-cols-3"><label className={label}>Role {optional}<input className={input} value={form.role} maxLength={100} autoComplete="off" onChange={set("role")} /></label><label className={label}>Package {optional}<input className={input} value={form.package} maxLength={40} autoComplete="off" onChange={set("package")} placeholder="12 LPA" /></label><label className={label}>Last date {optional}<input type="date" className={input} value={form.lastDate} onChange={set("lastDate")} /></label></div>
    <AudienceFields value={form.audience} onChange={set("audience")} />
    <label className={label}>Details {optional}<textarea rows={4} className={cn(input, "leading-[21px]")} value={form.details} maxLength={1000} onChange={set("details")} /></label>
  </FormDrawer>;
}
