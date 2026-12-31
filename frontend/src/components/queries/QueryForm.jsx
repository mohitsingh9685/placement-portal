import { useState } from "react";
import API from "../../api/axios.js";
import ChoiceChips from "../ChoiceChips.jsx";
import usePagedQuery from "../../hooks/usePagedQuery.js";
import { field, primaryButton, secondaryButton } from "../styles.js";
import { cn } from "@/lib/utils";
import { queryCategories } from "../../utils/support.js";

export default function QueryForm({ query, companyId = "", about = "", onSaved, onCancel }) {
  const [form, setForm] = useState({ category: query?.category || about || (companyId ? "DRIVE" : ""), subject: query?.subject || "", message: query?.message || "", company: query?.company?._id || companyId });
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const companies = usePagedQuery("/company", { sort: "a-z", limit: 50 });
  const options = companies.data?.companies || [], change = patch => { setForm(old => ({ ...old, ...patch })); setError(""); };
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    if (!form.category) return setError("Choose what this is about.");
    if (form.subject.trim().length < 5) return setError("Write a subject of at least 5 characters.");
    if (form.message.trim().length < 10) return setError("Describe the problem in at least 10 characters.");
    setBusy(true); setError("");
    const body = { ...form, company: form.company || null };
    try { const { data } = await (query ? API.put(`/student/queries/${query._id}`, { ...body, revision: query.revision }) : API.post("/student/queries", body)); onSaved(data); }
    catch (failure) { setError(failure.response?.data?.message || "Your query could not be saved. Try again."); setBusy(false); }
  }
  return <form onSubmit={save} noValidate aria-labelledby="query-form-title" className="fill-stack p-4">
    <h2 id="query-form-title" className="text-[18px] leading-6 tracking-[-0.02em]">{query ? "Edit your query" : "Ask the placement team"}</h2>
    <fieldset disabled={busy} className="fill-stack mt-3 min-w-0 gap-3 max-lg:space-y-3">
      <ChoiceChips legend="What is it about?" name="query-category" options={queryCategories} value={form.category} onChange={category => change({ category })} />
      <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <label className="block text-[13px] leading-5">Subject<input className={cn(field, "mt-1.5")} value={form.subject} maxLength={120} autoComplete="off" onChange={event => change({ subject: event.target.value })} placeholder="My 12th marks are wrong on my application" /></label>
        <label className="block text-[13px] leading-5">Company <span className="text-muted-foreground">optional</span><select className={cn(field, "mt-1.5")} value={form.company} onChange={event => change({ company: event.target.value })}><option value="">None</option>{query?.company && !options.some(item => item._id === query.company._id) && <option value={query.company._id}>{query.company.companyName}</option>}{options.map(item => <option key={item._id} value={item._id}>{item.companyName}</option>)}</select></label>
      </div>
      <label className="fill-stack text-[13px] leading-5"><span>Message</span><textarea className={cn(field, "mt-1.5 min-h-[120px] resize-none leading-[21px] max-lg:h-48 lg:flex-1")} value={form.message} maxLength={3000} onChange={event => change({ message: event.target.value })} placeholder="Say what happened and what you need. Mention dates or roll numbers if they help." /></label>
    </fieldset>
    <footer className="mt-3 flex flex-wrap items-center justify-between gap-2"><p role={error ? "alert" : undefined} className={cn("min-w-0 flex-1 basis-52 text-[13px] leading-5", error ? "text-destructive" : "text-muted-foreground")}>{error || "You can edit this until someone replies."}</p>
      <div className="flex gap-1.5">{onCancel && <button type="button" disabled={busy} onClick={onCancel} className={secondaryButton}>Cancel</button>}<button disabled={busy} className={primaryButton}>{busy ? "Saving…" : query ? "Save changes" : "Send query"}</button></div></footer>
  </form>;
}
