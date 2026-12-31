// Attendance marks, misses and blocks. The server decides every count and status shown here.
export const MARKS = {
  PRESENT: { label: "Present", tone: "green", key: "P" },
  ABSENT: { label: "Absent", tone: "coral", key: "A" },
  EXCUSED: { label: "Excused", tone: "violet", key: "E" },
};
export const markLabel = mark => MARKS[mark]?.label || "Not marked";
const order = ["", "PRESENT", "ABSENT", "EXCUSED"];
export const nextMark = mark => order[(order.indexOf(mark || "") + 1) % order.length];
export const keyMark = key => ["Delete", "Backspace"].includes(key) ? "" : Object.keys(MARKS).find(mark => MARKS[mark].key === key.toUpperCase());

// Unsaved marks are kept as { "applicationId|round": mark }, apart from what the server has.
export const cellId = (row, round) => `${row._id}|${round}`;
export const savedMark = (row, round) => row.marks[round]?.mark || "";
export const currentMark = (row, round, drafts) => drafts[cellId(row, round)] ?? savedMark(row, round);
// Sets a cell, and forgets the draft when it matches what is saved. Rounds a student never reached stay empty.
export function draftMany(drafts, rows, round, mark, onlyEmpty = false) {
  const next = { ...drafts };
  for (const row of rows) {
    if (!row.open.includes(round) || (onlyEmpty && currentMark(row, round, next))) continue;
    if (mark === savedMark(row, round)) delete next[cellId(row, round)]; else next[cellId(row, round)] = mark;
  }
  return next;
}
export const draftMark = (drafts, row, round, mark) => draftMany(drafts, [row], round, mark);
// Drafts for the rows on this sheet, as the groups the server saves.
export function draftChanges(drafts, rows, rounds) {
  const groups = {}, absent = new Set(); let count = 0;
  for (const row of rows) for (const { key } of rounds) {
    const mark = drafts[cellId(row, key)];
    if (mark === undefined || mark === savedMark(row, key) || !row.open.includes(key)) continue;
    (groups[`${key}|${mark}`] ||= { round: key, mark, applications: [] }).applications.push(row._id); count++;
    if (mark === "ABSENT") absent.add(row._id);
  }
  return { changes: Object.values(groups), count, absent: absent.size };
}
export function applyChanges(drafts, rows, changes) {
  const byId = new Map(rows.map(row => [row._id, row]));
  return changes.reduce((all, { round, mark, applications }) => draftMany(all, applications.map(id => byId.get(id)).filter(Boolean), round, mark), drafts);
}
export function roundCounts(rows, round, drafts) {
  const counts = { PRESENT: 0, ABSENT: 0, EXCUSED: 0, "": 0, expected: 0 };
  for (const row of rows) if (row.open.includes(round) || savedMark(row, round)) { counts.expected++; counts[currentMark(row, round, drafts)]++; }
  return counts;
}
export function sheetRows(rows, rounds, drafts, { search = "", show = "" }) {
  const term = search.trim().toLowerCase();
  return rows.filter(row => (!term || [row.name, row.email, row.rollNumber].some(value => value.toLowerCase().includes(term)))
    && (!show || rounds.some(({ key }) => row.open.includes(key) && currentMark(row, key, drafts) === (show === "UNMARKED" ? "" : show))));
}

export const STATUSES = { SUGGESTED: { label: "Block suggested", short: "To review", tone: "coral" }, BLOCKED: { label: "Blocked", tone: "" }, WARNING: { label: "Warning", tone: "amber" }, CLEAR: { label: "Clear", tone: "green" } };
export const shortDate = value => new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
export function blockLength(block) {
  if (block.kind === "MANUAL") return "Until unblocked";
  if (block.kind === "UNTIL") return `Until ${shortDate(block.until)}`;
  if (block.left == null) return `${block.drives} ${block.drives === 1 ? "drive" : "drives"}`;
  return `For ${block.left} more ${block.left === 1 ? "drive" : "drives"}`;
}
// How a finished block came to an end.
export const blockOutcome = block => block.active ? "Active" : block.liftedAt ? `Unblocked ${shortDate(block.liftedAt)}` : "Finished";
export function standingText({ status, misses, rules }) {
  const left = rules.suggestAt - misses;
  if (status === "CLEAR" && !misses) return "No misses. Keep it up.";
  if (left > 0) return `${left} more ${left === 1 ? "miss" : "misses"} can lead to a block.`;
  return "The placement team can block you from new drives.";
}
