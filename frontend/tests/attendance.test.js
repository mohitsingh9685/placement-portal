import assert from "node:assert/strict";
import { test } from "node:test";
import { applyChanges, blockLength, blockOutcome, draftChanges, draftMany, draftMark, keyMark, nextMark, roundCounts, sheetRows, standingText } from "../src/utils/attendance.js";

const row = (id, marks = {}, open = ["ppt", "test"]) => ({ _id: id, name: `Student ${id}`, email: `${id}@example.invalid`, rollNumber: `R${id}`, open, marks: Object.fromEntries(Object.entries(marks).map(([round, mark]) => [round, { mark }])) });
const rounds = [{ key: "ppt", name: "PPT" }, { key: "test", name: "Test" }];
const rows = [row("a", { ppt: "PRESENT" }), row("b"), row("c", {}, ["ppt"])];

test("a cell cycles through the marks, and keys set one directly", () => {
  assert.deepEqual(["", "PRESENT", "ABSENT", "EXCUSED"].map(nextMark), ["PRESENT", "ABSENT", "EXCUSED", ""]);
  assert.deepEqual(["p", "A", "e", "Delete", "x"].map(keyMark), ["PRESENT", "ABSENT", "EXCUSED", "", undefined]);
});
test("a mark put back to what was saved is no longer a change", () => {
  const changed = draftMark({}, rows[0], "ppt", "ABSENT"); assert.deepEqual(changed, { "a|ppt": "ABSENT" });
  assert.deepEqual(draftMark(changed, rows[0], "ppt", "PRESENT"), {}); assert.deepEqual(draftMark({}, rows[2], "test", "ABSENT"), {}, "not shortlisted for this round");
});
test("marking the rest keeps existing marks, and changes are grouped for saving", () => {
  let drafts = draftMark({}, rows[1], "ppt", "ABSENT"); drafts = draftMany(drafts, rows, "ppt", "PRESENT", true);
  assert.deepEqual(drafts, { "b|ppt": "ABSENT", "c|ppt": "PRESENT" });
  assert.deepEqual(draftChanges({ ...drafts, "gone|ppt": "ABSENT" }, rows, rounds), { count: 2, absent: 1, changes: [{ round: "ppt", mark: "ABSENT", applications: ["b"] }, { round: "ppt", mark: "PRESENT", applications: ["c"] }] });
  assert.deepEqual(roundCounts(rows, "test", {}), { PRESENT: 0, ABSENT: 0, EXCUSED: 0, "": 2, expected: 2 });
  assert.deepEqual(sheetRows(rows, rounds, drafts, { show: "ABSENT" }).map(item => item._id), ["b"]); assert.deepEqual(sheetRows(rows, rounds, drafts, { search: "rc" }).map(item => item._id), ["c"]);
});
test("an uploaded sheet fills the same unsaved marks", () => {
  assert.deepEqual(applyChanges({}, rows, [{ round: "test", mark: "ABSENT", applications: ["a", "c", "unknown"] }]), { "a|test": "ABSENT" });
});
test("blocks and standing read in plain words", () => {
  assert.equal(blockLength({ kind: "DRIVES", drives: 5, left: 3 }), "For 3 more drives"); assert.equal(blockLength({ kind: "DRIVES", drives: 1 }), "1 drive"); assert.equal(blockLength({ kind: "MANUAL" }), "Until unblocked");
  assert.equal(blockOutcome({ active: true }), "Active"); assert.equal(blockOutcome({}), "Finished");
  const rules = { warnAt: 2, suggestAt: 3 };
  assert.equal(standingText({ status: "WARNING", misses: 2, rules }), "1 more miss can lead to a block."); assert.match(standingText({ status: "SUGGESTED", misses: 3, rules }), /can block you/);
});
