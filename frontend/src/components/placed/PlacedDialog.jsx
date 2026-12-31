import { useEffect, useId, useState } from "react";
import API from "../../api/axios.js";
import useBatch from "../../batch/useBatch.js";
import useAcademicPrograms from "../../hooks/useAcademicPrograms.js";
import useDebouncedValue from "../../hooks/useDebouncedValue.js";
import usePagedQuery from "../../hooks/usePagedQuery.js";
import StudentDetailDialog from "../StudentDetailDialog.jsx";
import { ChevronRight, Plus, Search, Upload, X } from "../icons.js";
import { field, focusRing, iconButton, primaryButton, secondaryButton } from "../styles.js";
import { Skeleton } from "../ui/skeleton.jsx";
import { cn } from "@/lib/utils";
import { branchLabel } from "../../utils/academics.js";
import { batchLabel, batchOptions, yearOf } from "../../utils/batch.js";
import { offerPackage } from "../../utils/placed.js";
import PlacedPhoto from "./PlacedPhoto.jsx";

const row = cn("flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-muted", focusRing);

// First choice when adding: someone with an accepted offer, or anyone else by hand.
function Chooser({ onPick }) {
  const { batch } = useBatch(), [text, setText] = useState(""), search = useDebouncedValue(text), list = usePagedQuery("/placed/suggestions", { search, limit: 20, passingYear: batch }), entries = list.data?.entries;
  return <div className="mt-4">
    <label className="flex items-center gap-2.5 rounded-lg bg-muted px-3 focus-within:ring-2 focus-within:ring-ring"><Search weight="bold" aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="sr-only">Search students with an accepted offer</span><input type="search" autoFocus maxLength={100} value={text} onChange={event => setText(event.target.value)} placeholder="Student with an accepted offer" className="h-10 w-full min-w-0 bg-transparent text-[14px] outline-none" /></label>
    <div className="-mx-2 mt-2 h-[240px] overflow-y-auto px-0.5" aria-busy={list.loading}>
      {list.error ? <p role="alert" className="px-2 py-3 text-[14px] text-destructive">{list.error}</p> : !entries ? <div role="status" className="grid gap-2 p-2"><span className="sr-only">Loading students…</span>{[0, 1, 2, 3].map(index => <Skeleton key={index} className="h-10" />)}</div>
        : entries.length ? <ul>{entries.map(person => <li key={person.application}><button type="button" onClick={() => onPick(person)} className={row}><PlacedPhoto name={person.name} src={person.photo} size={96} className="h-10 w-10 rounded-lg text-[14px]" /><span className="min-w-0 flex-1"><span className="block truncate text-[14px] leading-5">{person.name}</span><span className="block truncate text-[13px] leading-5 text-muted-foreground">{[person.company, person.branch && branchLabel(person.branch)].filter(Boolean).join(" · ")}</span></span><ChevronRight weight="bold" aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /></button></li>)}</ul>
          : <p className="px-2 py-3 text-[14px] leading-6 text-muted-foreground">{search ? "No match with an accepted offer." : "Nobody new has an accepted offer."}</p>}
    </div>
    <button type="button" onClick={() => onPick(null)} className={cn(secondaryButton, "mt-3 w-full")}><Plus weight="bold" className="h-4 w-4" />Type the details instead</button>
  </div>;
}

function Details({ entry, person, busy, setBusy, onClose, onDone }) {
  const id = useId(), { programs } = useAcademicPrograms(), start = entry || person, { batch } = useBatch(), batches = usePagedQuery("/admin/batches");
  const [form, setForm] = useState({ name: start?.name || "", branch: start?.branch ? branchLabel(start.branch) : "", company: start?.company || "", package: entry?.package || offerPackage(person?.compensation), passingYear: String(start ? start.passingYear ?? "" : yearOf(batch)) });
  const [photo, setPhoto] = useState(null), [removed, setRemoved] = useState(false), [error, setError] = useState("");
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  const own = photo || (entry?.ownPhoto && !removed), shown = photo?.url || (removed ? "" : start?.photo);
  const input = (key, label, max, extra) => <label className="block text-[13px] leading-5">{label}<input value={form[key]} maxLength={max} onChange={event => { setForm(old => ({ ...old, [key]: event.target.value })); setError(""); }} className={cn(field, "mt-1")} {...extra} /></label>;
  function choose(event) {
    const [file] = event.target.files; event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setError("Choose a JPG, PNG or WEBP photo.");
    if (file.size > 5 * 1024 * 1024) return setError("Choose a photo up to 5 MB.");
    setPhoto({ file, url: URL.createObjectURL(file) }); setError("");
  }
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const missing = [["name", "name"], ["branch", "branch"], ["company", "company"], ["package", "package"]].find(([key]) => !form[key].trim());
    if (missing) return setError(`Enter the ${missing[1]}.`);
    const body = new FormData();
    for (const [key, value] of Object.entries(form)) body.append(key, value.trim());
    if (entry) { body.append("revision", entry.revision); if (removed && !photo) body.append("removePhoto", "true"); }
    else if (person) body.append("application", person.application);
    if (photo) body.append("photo", photo.file);
    setBusy(true); setError("");
    try {
      await API[entry ? "put" : "post"](entry ? `/placed/${entry._id}` : "/placed", body, { headers: { "Content-Type": "multipart/form-data" } });
      onDone(`${form.name.trim()} ${entry ? "updated" : "added"}.`);
    } catch (failure) { setError(failure.response?.data?.message || "That didn’t save. Try again."); setBusy(false); }
  }
  return <form onSubmit={save} noValidate className="mt-4">
    <fieldset disabled={busy} className="flex gap-5 max-sm:flex-col">
      <div className="flex shrink-0 flex-col gap-1.5 max-sm:flex-row max-sm:items-end sm:w-[132px]">
        <PlacedPhoto name={form.name} src={shown} size={264} className="h-[132px] w-[132px] rounded-xl text-[32px]" />
        <div className="flex flex-col gap-1.5"><label className={cn(secondaryButton, "cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring")}><Upload weight="bold" className="h-4 w-4" />{shown ? "Change" : "Add photo"}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Photo" onChange={choose} className="sr-only" /></label>
          {own && <button type="button" onClick={() => { if (photo) setPhoto(null); else setRemoved(true); }} className={secondaryButton}>{photo ? "Undo" : "Remove"}</button>}</div>
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        {input("name", "Name", 100, { autoFocus: !person, autoComplete: "off" })}{input("company", "Company", 100, { autoComplete: "off" })}
        <div className="grid grid-cols-2 gap-3">{input("branch", "Branch", 60, { list: id, autoComplete: "off" })}{input("package", "Package", 40, { placeholder: "12 LPA", autoComplete: "off" })}</div>
        <label className="block text-[13px] leading-5">Batch<select value={form.passingYear} onChange={event => setForm(old => ({ ...old, passingYear: event.target.value }))} className={cn(field, "mt-1")}><option value="">Not set</option>{batchOptions(batches.data, form.passingYear).filter(([year]) => yearOf(year)).map(([year]) => <option key={year} value={year}>{batchLabel(year)}</option>)}</select></label>
        <datalist id={id}>{[...new Set(programs.flatMap(program => program.branches))].map(branch => <option key={branch} value={branchLabel(branch)} />)}</datalist>
      </div>
    </fieldset>
    {error && <p role="alert" className="mt-3 text-[13px] leading-5 text-destructive">{error}</p>}
    <footer className="mt-5 flex items-center justify-end gap-1.5"><span className="mr-auto text-[13px] leading-5 text-muted-foreground">All students will see this.</span><button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>Cancel</button><button disabled={busy} className={primaryButton}>{busy ? "Saving…" : entry ? "Save" : "Add"}</button></footer>
  </form>;
}

export default function PlacedDialog({ entry, canPick, onClose, onDone }) {
  const id = useId(), [person, setPerson] = useState(canPick && !entry ? undefined : null), [busy, setBusy] = useState(false);
  return <StudentDetailDialog labelledBy={id} busy={busy} onClose={onClose} className="!w-[min(520px,calc(100vw-2rem))]">
    <div className="overflow-y-auto p-5">
      <header className="flex items-start justify-between gap-3"><h2 id={id} className="min-w-0 break-words pt-1.5 text-[20px] leading-7 tracking-[-0.02em]">{entry ? `Edit ${entry.name}` : "Add a placed student"}</h2><button type="button" aria-label="Close" disabled={busy} onClick={onClose} className={cn(iconButton, "bg-muted")}><X weight="bold" className="h-4 w-4" /></button></header>
      {person === undefined ? <Chooser onPick={setPerson} /> : <Details entry={entry} person={person} busy={busy} setBusy={setBusy} onClose={onClose} onDone={onDone} />}
    </div>
  </StudentDetailDialog>;
}
