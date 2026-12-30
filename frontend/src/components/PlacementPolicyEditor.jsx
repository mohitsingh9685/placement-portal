import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import API from "../api/axios.js";
import { Check } from "./icons.js";
import { panel, primaryButton, secondaryButton } from "./styles.js";
import { Skeleton } from "./ui/skeleton.jsx";
import { cn } from "@/lib/utils";

const applicationHints = {
  ALLOW: "Placed students can apply to any eligible drive.",
  DREAM_ONLY: "Placed students can apply only to drives marked as dream opportunities.",
  BLOCK: "Placed students cannot submit new applications. Existing applications stay available.",
};

export default function PlacementPolicyEditor() {
  const [policy, setPolicy] = useState(null), [draft, setDraft] = useState(null);
  const [error, setError] = useState(""), [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0), [loadedAttempt, setLoadedAttempt] = useState(-1), [conflict, setConflict] = useState(false);
  const loading = attempt !== loadedAttempt;
  const milestoneChanged = Boolean(policy && draft && policy.placedOn !== draft.placedOn);
  const dirty = Boolean(policy && draft && (milestoneChanged || policy.furtherApplications !== draft.furtherApplications));
  useEffect(() => {
    const controller = new AbortController();
    API.get("/recruitment/policy", { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) { setPolicy(data); setDraft(data); setLoadedAttempt(attempt); setConflict(false); setError(""); }
    }).catch(() => {
      if (!controller.signal.aborted) { setError("Could not load placement rules."); setLoadedAttempt(attempt); }
    });
    return () => controller.abort();
  }, [attempt]);
  const anchor = useRef(null), { hash } = useLocation();
  useEffect(() => { if (!loading && hash === "#placement-rules") anchor.current?.scrollIntoView({ block: "nearest" }); }, [loading, hash]);
  function reload() { setError(""); setMessage(""); setAttempt(value => value + 1); }
  function change(key, value) { setDraft({ ...draft, [key]: value }); setMessage(""); if (!conflict) setError(""); }
  async function save(event) {
    event.preventDefault();
    if (busy || loading || conflict || !dirty) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const { data } = await API.put("/recruitment/policy", { revision: policy.revision, placedOn: draft.placedOn, furtherApplications: draft.furtherApplications }, { timeout: 60000 });
      setPolicy(data); setDraft(data); setMessage("Placement rules saved.");
    } catch (err) {
      setError(err.response?.data?.message || "Could not save placement rules.");
      setConflict(err.response?.status === 409);
    } finally { setBusy(false); }
  }
  const choices = { placedOn: [["ACCEPTED", "Offer accepted"], ["JOINED", "Joined the company"]], furtherApplications: [["ALLOW", "Any eligible drive"], ["DREAM_ONLY", "Dream drives only"], ["BLOCK", "No new applications"]] };
  const group = (key, title) => <fieldset className="min-w-0"><legend className="text-[13px] leading-5">{title}</legend><div className="mt-1.5 grid gap-1.5">{choices[key].map(([value, name]) => { const on = draft[key] === value; return <label key={value} className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-lg px-4 py-3 text-[14px] leading-5 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card", on ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-border")}><input type="radio" name={key} value={value} checked={on} onChange={() => change(key, value)} className="sr-only" />{name}{on && <Check weight="bold" aria-hidden="true" className="h-4 w-4 shrink-0" />}</label>; })}</div></fieldset>;
  return <section id="placement-rules" ref={anchor} aria-labelledby="placement-rules-title" className={cn(panel, "scroll-mt-6")}>
    <header className="flex items-baseline justify-between gap-3"><h2 id="placement-rules-title" className="text-[14px] leading-5 text-muted-foreground">College placement rules</h2>{dirty && <span className="text-[13px] text-warning">Unsaved</span>}</header>
    {error && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-4 text-[14px] leading-5 text-destructive">{error}{(!policy || conflict) && <button type="button" disabled={loading || busy} onClick={reload} className="ml-2 underline">Reload rules</button>}</p>}
    {loading ? <div role="status" className="mt-5 space-y-2"><span className="sr-only">Loading placement rules…</span><Skeleton className="h-11" /><Skeleton className="h-11" /><Skeleton className="h-11" /></div> : draft && <form onSubmit={save}>
      <fieldset disabled={busy || conflict} className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
        {group("placedOn", "A student counts as placed after")}
        <div>{group("furtherApplications", "Once placed, they can apply to")}<p aria-live="polite" className="mt-2.5 text-[13px] leading-5 text-muted-foreground">{applicationHints[draft.furtherApplications]}</p></div>
      </fieldset>
      {milestoneChanged && <p className="mt-4 rounded-lg bg-warning/10 p-4 text-[13px] leading-5">Saving recalculates placement status for existing accepted and joined offers.</p>}
      {(dirty || message) && <footer className="mt-5 flex flex-wrap items-center gap-1.5">{dirty && <><button disabled={busy || conflict} className={primaryButton}>{busy ? "Saving…" : "Save rules"}</button><button type="button" disabled={busy} onClick={() => { setDraft(policy); setMessage(""); if (!conflict) setError(""); }} className={secondaryButton}>Cancel</button></>}{message && <p role="status" className="text-[14px] text-success">{message}</p>}</footer>}
    </form>}
  </section>;
}
