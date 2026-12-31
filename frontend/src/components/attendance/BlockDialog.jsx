import { useId, useState } from "react";
import API from "../../api/axios.js";
import ChoiceChips from "../ChoiceChips.jsx";
import StudentDetailDialog from "../StudentDetailDialog.jsx";
import { X } from "../icons.js";
import { field, iconButton, primaryButton, secondaryButton } from "../styles.js";
import { cn } from "@/lib/utils";
import { dayKey } from "../../utils/support.js";
import { plural } from "../../utils/overview.js";

// Blocks or unblocks one or many students. `students` are { _id, name }.
export default function BlockDialog({ students, unblock = false, drives: usual = 5, onClose, onDone }) {
  const id = useId(), [form, setForm] = useState({ kind: "DRIVES", drives: String(usual), until: "", reason: "" }), [today] = useState(() => dayKey(Date.now())), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const change = patch => { setForm(old => ({ ...old, ...patch })); setError(""); }, who = students.length === 1 ? students[0].name : plural(students.length, "student");
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    if (form.reason.trim().length < 3) return setError("Write a reason. The student will see it.");
    if (!unblock && form.kind === "DRIVES" && !(Number(form.drives) >= 1)) return setError("Enter how many drives.");
    if (!unblock && form.kind === "UNTIL" && !form.until) return setError("Choose the last day of the block.");
    setBusy(true); setError("");
    const body = { students: students.map(student => student._id), reason: form.reason, ...(unblock ? {} : { kind: form.kind, ...(form.kind === "DRIVES" ? { drives: Number(form.drives) } : form.kind === "UNTIL" ? { until: form.until } : {}) }) };
    try {
      const { data } = await API.post(`/participation/${unblock ? "unblocks" : "blocks"}`, body), count = unblock ? data.unblocked : data.blocked;
      onDone(`${students.length === 1 ? who : plural(count, "student")} ${unblock ? "unblocked" : "blocked"}.${data.skipped ? ` ${data.skipped} ${unblock ? "not blocked" : "already blocked"}, so left as is.` : ""}`);
    } catch (failure) { setError(failure.response?.data?.message || "That didn’t work. Try again."); setBusy(false); }
  }
  return <StudentDetailDialog labelledBy={id} busy={busy} onClose={onClose} className="!w-[min(480px,calc(100vw-2rem))]">
    <form onSubmit={save} noValidate className="overflow-y-auto p-5">
      <header className="flex items-start justify-between gap-3"><h2 id={id} className="min-w-0 break-words pt-1.5 text-[20px] leading-7 tracking-[-0.02em]">{unblock ? "Unblock" : "Block"} {who}</h2><button type="button" aria-label="Close" disabled={busy} onClick={onClose} className={cn(iconButton, "bg-muted")}><X weight="bold" className="h-4 w-4" /></button></header>
      <p className="mt-1 text-[14px] leading-5 text-muted-foreground">{unblock ? "They can apply again straight away." : "They can still sign in, but can’t apply. Companies they already applied to are not affected."}</p>
      <fieldset disabled={busy} className="mt-4 space-y-4">
        {!unblock && <><ChoiceChips legend="For how long?" name="block-kind" options={[["DRIVES", "Next drives"], ["UNTIL", "Until a date"], ["MANUAL", "Until I unblock"]]} value={form.kind} onChange={kind => change({ kind })} />
          {form.kind === "DRIVES" && <label className="block text-[13px] leading-5">Number of drives<input type="number" min={1} max={100} inputMode="numeric" value={form.drives} onChange={event => change({ drives: event.target.value })} className={cn(field, "mt-1.5 !w-28")} /><span className="mt-1.5 block text-muted-foreground">Only drives they could have applied to are counted.</span></label>}
          {form.kind === "UNTIL" && <label className="block text-[13px] leading-5">Last day<input type="date" min={today} value={form.until} onChange={event => change({ until: event.target.value })} className={cn(field, "mt-1.5 !w-48")} /></label>}</>}
        <label className="block text-[13px] leading-5">Reason<textarea rows={3} maxLength={500} autoFocus value={form.reason} onChange={event => change({ reason: event.target.value })} placeholder={unblock ? "Gave a medical certificate" : "Missed the test at three companies"} className={cn(field, "mt-1.5 resize-none leading-6")} /></label>
      </fieldset>
      {error && <p role="alert" className="mt-3 text-[13px] leading-5 text-destructive">{error}</p>}
      <footer className="mt-5 flex justify-end gap-1.5"><button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>Cancel</button><button disabled={busy} className={primaryButton}>{busy ? "Saving…" : unblock ? "Unblock" : "Block"}</button></footer>
    </form>
  </StudentDetailDialog>;
}
