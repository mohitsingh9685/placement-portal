import { useId, useState } from "react";
import API from "../../api/axios.js";
import StudentDetailDialog from "../StudentDetailDialog.jsx";
import { X } from "../icons.js";
import { field, iconButton, primaryButton, secondaryButton } from "../styles.js";
import { cn } from "@/lib/utils";

const rows = [["warnAt", "Show a warning after", "misses"], ["suggestAt", "Suggest a block after", "misses"], ["drives", "A block usually lasts", "drives"]];
export default function RulesDialog({ rules, canEdit, onClose, onSaved }) {
  const id = useId(), [form, setForm] = useState(() => Object.fromEntries(rows.map(([key]) => [key, String(rules[key])]))), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const changed = rows.some(([key]) => Number(form[key]) !== rules[key]);
  async function save(event) {
    event.preventDefault();
    if (busy || !canEdit || !changed) return;
    setBusy(true); setError("");
    try { await API.put("/participation/rules", { revision: rules.revision, ...Object.fromEntries(rows.map(([key]) => [key, Number(form[key])])) }); onSaved("Rules saved."); }
    catch (failure) { setError(failure.response?.data?.message || "The rules could not be saved. Try again."); setBusy(false); }
  }
  return <StudentDetailDialog labelledBy={id} busy={busy} onClose={onClose} className="!w-[min(480px,calc(100vw-2rem))]">
    <form onSubmit={save} noValidate className="overflow-y-auto p-5">
      <header className="flex items-start justify-between gap-3"><h2 id={id} className="pt-1.5 text-[20px] leading-7 tracking-[-0.02em]">Attendance rules</h2><button type="button" autoFocus aria-label="Close" disabled={busy} onClick={onClose} className={cn(iconButton, "bg-muted")}><X weight="bold" className="h-4 w-4" /></button></header>
      <fieldset disabled={busy || !canEdit} className="mt-3 divide-y divide-border">{rows.map(([key, before, after]) => <label key={key} className="flex items-center gap-3 py-2.5 text-[14px] leading-5"><span className="min-w-0 flex-1">{before}</span><input type="number" min={1} max={key === "drives" ? 100 : 50} inputMode="numeric" value={form[key]} onChange={event => { setForm({ ...form, [key]: event.target.value }); setError(""); }} className={cn(field, "!w-20 text-center")} /><span className="w-14 text-muted-foreground">{after}</span></label>)}</fieldset>
      <p className="mt-3 text-[13px] leading-5 text-muted-foreground">Missing any round of a company is one miss. Excused rounds don’t count. The count starts again after a block. Nobody is ever blocked automatically.{!canEdit && " Only a Super Admin can change these."}</p>
      {error && <p role="alert" className="mt-3 text-[13px] leading-5 text-destructive">{error}</p>}
      {canEdit && <footer className="mt-5 flex justify-end gap-1.5"><button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>Cancel</button><button disabled={busy || !changed} className={primaryButton}>{busy ? "Saving…" : "Save rules"}</button></footer>}
    </form>
  </StudentDetailDialog>;
}
