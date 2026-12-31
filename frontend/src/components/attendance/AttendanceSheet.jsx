import { useEffect, useRef, useState } from "react";
import API from "../../api/axios.js";
import usePagedQuery from "../../hooks/usePagedQuery.js";
import FilterSelect from "../FilterSelect.jsx";
import Notice from "../Notice.jsx";
import Pagination from "../Pagination.jsx";
import SaveBar from "../SaveBar.jsx";
import MarkChip from "./MarkChip.jsx";
import { ChevronDown, Download, Search, Upload } from "../icons.js";
import { focusRing, primaryButton, secondaryButton } from "../styles.js";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "../ui/dropdown-menu.jsx";
import { Skeleton } from "../ui/skeleton.jsx";
import { cn } from "@/lib/utils";
import { applyChanges, cellId, currentMark, draftChanges, draftMany, draftMark, keyMark, markLabel, MARKS, nextMark, roundCounts, sheetRows } from "../../utils/attendance.js";
import { plural } from "../../utils/overview.js";
import { applicationStatus } from "../../utils/studentExperience.js";

const PAGE = 100;
// Unsaved marks survive a change of tab, role or page, until they are saved or discarded.
const storageKey = id => `attendance:${id}`;
function storedDrafts(id) { try { return JSON.parse(sessionStorage.getItem(storageKey(id))) || {}; } catch { return {}; } }
async function failureText(error, fallback) {
  const data = error.response?.data;
  if (data instanceof Blob) { try { return JSON.parse(await data.text()).message || fallback; } catch { return fallback; } }
  return data?.message || fallback;
}

function Cell({ row, round, mark, changed, onMark, onMove }) {
  if (!row.open.includes(round.key)) return row.marks[round.key]
    ? <span title="No longer in this round"><MarkChip mark={mark} className="opacity-50" /></span> : <span title={row.status === "WITHDRAWN" ? "Withdrew" : "Not shortlisted"} className="px-2 text-muted-foreground"><span aria-hidden="true">–</span><span className="sr-only">{row.status === "WITHDRAWN" ? "Withdrew" : "Not shortlisted"}</span></span>;
  function keyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key], next = keyMark(event.key);
    if (step) { event.preventDefault(); onMove(event.currentTarget, ...step); }
    else if (next !== undefined) { event.preventDefault(); onMark(next); }
  }
  const saved = row.marks[round.key];
  return <button type="button" data-cell onClick={() => onMark(nextMark(mark))} onKeyDown={keyDown} aria-label={`${row.name}, ${round.name}: ${markLabel(mark)}${changed ? ", not saved" : ""}`}
    title={!changed && saved ? `${markLabel(mark)} by ${saved.byName}, ${new Date(saved.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : undefined}
    className={cn("relative rounded-md", focusRing)}><MarkChip mark={mark} blank className="w-[104px] transition-opacity hover:opacity-75" />{changed && <span aria-hidden="true" className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-card bg-foreground" />}</button>;
}

function RoundHeader({ round, counts, onAll }) {
  const marked = counts.expected - counts[""];
  return <DropdownMenu><DropdownMenuTrigger disabled={!counts.expected} className={cn("-ml-2 flex items-center gap-1.5 rounded-md px-2 py-1 text-left hover:bg-muted disabled:pointer-events-none", focusRing)}>
    <span className="min-w-0"><span className="block max-w-[150px] truncate text-[13px] leading-5 text-foreground">{round.name}</span><span className="block text-[12px] leading-4">{counts.expected ? `${marked} of ${counts.expected} marked` : "No one yet"}{counts.ABSENT ? `, ${counts.ABSENT} absent` : ""}</span></span>{counts.expected > 0 && <ChevronDown weight="bold" aria-hidden="true" className="h-3 w-3 shrink-0" />}
    <span className="sr-only">Mark everyone</span></DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="w-60">
      <DropdownMenuItem disabled={!counts[""]} onSelect={() => onAll("PRESENT", true)}>Mark the rest present</DropdownMenuItem>
      <DropdownMenuItem disabled={!counts[""]} onSelect={() => onAll("ABSENT", true)}>Mark the rest absent</DropdownMenuItem>
      <DropdownMenuSeparator /><DropdownMenuItem onSelect={() => onAll("PRESENT")}>Everyone present</DropdownMenuItem><DropdownMenuItem onSelect={() => onAll("EXCUSED")}>Everyone excused</DropdownMenuItem>
      <DropdownMenuItem disabled={!marked} onSelect={() => onAll("")}>Clear this round</DropdownMenuItem>
    </DropdownMenuContent></DropdownMenu>;
}

export default function AttendanceSheet({ company, roleId, batch = "" }) {
  const scope = { ...(roleId ? { roleId } : {}), ...(batch ? { passingYear: batch } : {}) };
  const path = `/participation/companies/${company._id}`, query = usePagedQuery(path, scope), sheet = query.data || query.last;
  const [drafts, setDrafts] = useState(() => storedDrafts(company._id)), [filters, setFilters] = useState({ search: "", show: "" }), [page, setPage] = useState(1);
  const [busy, setBusy] = useState(""), [error, setError] = useState(""), [notice, setNotice] = useState(""), [problems, setProblems] = useState(null), file = useRef(null);
  useEffect(() => { try { if (Object.keys(drafts).length) sessionStorage.setItem(storageKey(company._id), JSON.stringify(drafts)); else sessionStorage.removeItem(storageKey(company._id)); } catch { /* Marks still work without storage. */ } }, [drafts, company._id]);
  const rows = sheet?.rows || [], rounds = sheet?.rounds || [], pending = draftChanges(drafts, rows, rounds);
  const found = sheetRows(rows, rounds, drafts, filters), pages = Math.max(1, Math.ceil(found.length / PAGE)), current = Math.min(page, pages), shown = found.slice((current - 1) * PAGE, current * PAGE);
  const filter = patch => { setFilters(old => ({ ...old, ...patch })); setPage(1); };
  async function run(name, work, fallback) {
    if (busy) return;
    setBusy(name); setError(""); setNotice(""); setProblems(null);
    try { await work(); } catch (failure) { setError(await failureText(failure, fallback)); } finally { setBusy(""); }
  }
  const save = () => run("save", async () => {
    const { data } = await API.put(path, { changes: pending.changes }, { timeout: 60000 });
    const done = new Set(pending.changes.flatMap(change => change.applications.map(id => `${id}|${change.round}`)));
    setDrafts(old => Object.fromEntries(Object.entries(old).filter(([id]) => !done.has(id)))); setNotice(`${plural(data.saved, "mark")} saved.`); query.refresh();
  }, "The marks could not be saved. Try again.");
  const discard = () => setDrafts(old => { const mine = new Set(rows.flatMap(row => rounds.map(round => cellId(row, round.key)))); return Object.fromEntries(Object.entries(old).filter(([id]) => !mine.has(id))); });
  const download = () => run("download", async () => {
    const { data } = await API.post(`${path}/export`, scope, { responseType: "blob", timeout: 60000 });
    const url = URL.createObjectURL(data), link = document.createElement("a"); link.href = url; link.download = `${company.companyName} attendance.xlsx`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "The sheet could not be downloaded. Try again.");
  const upload = chosen => run("upload", async () => {
    const body = new FormData(); body.append("file", chosen);
    const { data } = await API.post(`${path}/import`, body, { params: scope, headers: { "Content-Type": undefined }, timeout: 60000 });
    setDrafts(old => applyChanges(old, rows, data.changes)); if (data.problemCount) setProblems(data);
    setNotice(data.count ? `${plural(data.count, "mark")} filled in from your file. Check them, then save.` : "Nothing in that file is different from this sheet.");
  }, "That file could not be read.");
  // Arrow keys move between cells like a spreadsheet, skipping rounds a student isn't in.
  function move(from, down, across) {
    const cell = from.closest("td"), column = cell.cellIndex; let line = cell.parentElement, target = null;
    if (across) { let next = cell; while (!target && (next = across > 0 ? next.nextElementSibling : next.previousElementSibling)) target = next.querySelector("[data-cell]"); }
    else while (!target && (line = down > 0 ? line.nextElementSibling : line.previousElementSibling)) target = line.cells[column]?.querySelector("[data-cell]");
    target?.focus();
  }

  if (!sheet) return query.error ? <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{query.error} <button type="button" onClick={query.refresh} className="underline">Try again</button></p>
    : <div role="status" className="grid gap-1.5 rounded-xl bg-card p-4"><span className="sr-only">Loading attendance…</span>{Array.from({ length: 7 }, (_, index) => <Skeleton key={index} className="h-9" />)}</div>;
  const head = "sticky top-0 z-10 bg-card px-3 py-2 text-left align-bottom text-[12px] font-normal text-muted-foreground shadow-[inset_0_-1px_0_hsl(var(--border))]", first = "sticky left-0 bg-card pl-4";
  return <div className="fill-stack">
    <div className="mb-1.5 flex shrink-0 flex-wrap items-center gap-1.5 rounded-xl bg-card p-1.5">
      <label className="flex min-w-0 flex-1 basis-56 items-center gap-2.5 rounded-lg px-2.5 focus-within:ring-2 focus-within:ring-ring"><Search weight="bold" aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="sr-only">Search students</span><input type="search" maxLength={100} value={filters.search} onChange={event => filter({ search: event.target.value })} placeholder="Name, email or roll number" className="h-10 w-full min-w-0 bg-transparent text-[14px] outline-none" /></label>
      <p className="hidden px-2 text-[12px] text-muted-foreground xl:block">Click a cell, or press <kbd className="font-sans text-foreground">P</kbd>, <kbd className="font-sans text-foreground">A</kbd> or <kbd className="font-sans text-foreground">E</kbd></p>
      <FilterSelect label="Show" value={filters.show} onChange={show => filter({ show })} options={[["", "Everyone"], ["UNMARKED", "Not marked yet"], ...Object.entries(MARKS).map(([key, { label }]) => [key, label])]} />
      <button type="button" disabled={Boolean(busy) || !rows.length} onClick={download} className={cn(secondaryButton, "h-10 max-sm:flex-1")}><Download weight="bold" className="h-4 w-4" />{busy === "download" ? "Preparing…" : "Download"}</button>
      <button type="button" disabled={Boolean(busy) || !rows.length} onClick={() => file.current.click()} className={cn(secondaryButton, "h-10 max-sm:flex-1")}><Upload weight="bold" className="h-4 w-4" />{busy === "upload" ? "Reading…" : "Upload"}</button>
      <input ref={file} type="file" accept=".xlsx,.csv" aria-label="Upload a filled attendance sheet" className="hidden" onChange={event => { const [chosen] = event.target.files; event.target.value = ""; if (chosen) upload(chosen); }} />
    </div>
    {(error || query.error) && <p role="alert" className="mb-1.5 shrink-0 rounded-xl bg-destructive/10 px-4 py-2.5 text-[14px] text-destructive">{error || query.error} <button type="button" onClick={() => { setError(""); query.refresh(); }} className="underline">Refresh</button></p>}
    {notice && <Notice onDismiss={() => setNotice("")}>{notice}</Notice>}
    {problems && <details className="mb-1.5 shrink-0 rounded-xl bg-card px-4 py-2.5 text-[13px] leading-5"><summary className="disclosure cursor-pointer">{plural(problems.problemCount, "row")} in the file {problems.problemCount === 1 ? "was" : "were"} skipped</summary><ul className="mt-2 max-h-40 overflow-y-auto text-muted-foreground">{problems.problems.map((item, index) => <li key={index}>Row {item.row}: {item.message}</li>)}{problems.problemCount > problems.problems.length && <li>and {problems.problemCount - problems.problems.length} more</li>}</ul></details>}
    <div className="fill relative overflow-x-auto rounded-xl bg-card" aria-busy={query.loading}>
      {shown.length ? <table className="w-full border-separate border-spacing-0 text-[14px] leading-5">
        <caption className="sr-only">Attendance at {company.companyName}</caption>
        <thead><tr><th scope="col" className={cn(head, first, "z-20 min-w-[180px] lg:min-w-[240px]")}>{plural(found.length, "student")}</th><th scope="col" className={cn(head, "min-w-[110px]")}>Applied</th>
          {rounds.map(round => <th key={round.key} scope="col" className={cn(head, "min-w-[136px]")}><RoundHeader round={round} counts={roundCounts(found, round.key, drafts)} onAll={(mark, onlyEmpty) => setDrafts(old => draftMany(old, found, round.key, mark, onlyEmpty))} /></th>)}
          <th scope="col" className={cn(head, "min-w-[96px] pr-4 text-right")} title={`Companies missed since their last block. ${sheet.rules.suggestAt} can lead to a block.`}>Misses so far</th></tr></thead>
        <tbody>{shown.map(row => <tr key={row._id} className="group [&>*]:border-b [&>*]:border-border">
          <th scope="row" className={cn(first, "z-[5] max-w-[260px] py-1.5 pr-3 text-left font-normal group-hover:bg-muted")}><span title={row.email} className="block truncate">{row.name}</span><span className="block truncate text-[12px] leading-4 text-muted-foreground">{[row.rollNumber || row.email, row.branch].filter(Boolean).join(" · ")}</span></th>
          <td className="px-3 py-1.5 group-hover:bg-muted/60"><span className="block">{new Date(row.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span><span className="block text-[12px] leading-4 text-muted-foreground">{applicationStatus(row.status)}</span></td>
          {rounds.map(round => <td key={round.key} className="px-3 py-1.5 group-hover:bg-muted/60"><Cell row={row} round={round} mark={currentMark(row, round.key, drafts)} changed={cellId(row, round.key) in drafts} onMove={move} onMark={mark => setDrafts(old => draftMark(old, row, round.key, mark))} /></td>)}
          <td className={cn("px-3 py-1.5 pr-4 text-right tabular-nums group-hover:bg-muted/60", !row.misses && "text-muted-foreground", row.misses >= sheet.rules.warnAt && "font-medium text-destructive")}>{row.misses}</td></tr>)}</tbody>
      </table> : <div className="px-6 py-12 text-center"><h2 className="text-[18px] font-normal tracking-[-0.02em]">{rows.length ? "No students match" : "No applicants yet"}</h2><p className="mt-2 text-[14px] text-muted-foreground">{rows.length ? "Try another name or filter." : "Students appear here when they apply."}</p>{rows.length > 0 && <button type="button" onClick={() => filter({ search: "", show: "" })} className={cn(secondaryButton, "mt-6")}>Show everyone</button>}</div>}
    </div>
    {pages > 1 && <Pagination data={{ total: found.length, pages, limit: PAGE }} page={current} onPage={setPage} label="students" />}
    {pending.count > 0 && <SaveBar message={`${plural(pending.count, "unsaved mark")}${pending.absent ? `. ${plural(pending.absent, "student")} will be told they were absent.` : ""}`}><button type="button" disabled={Boolean(busy)} onClick={discard} className={secondaryButton}>Discard</button><button type="button" disabled={Boolean(busy)} onClick={save} className={primaryButton}>{busy === "save" ? "Saving…" : "Save attendance"}</button></SaveBar>}
  </div>;
}
