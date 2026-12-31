import test from "node:test";
import assert from "node:assert/strict";
import { batchLabel, batchOptions, cleanBatch, yearOf } from "../src/utils/batch.js";
import { newRole } from "../src/utils/driveEditor.js";

test("only a real batch is remembered", () => {
  assert.deepEqual(["2027", 2028, "none", "", null, undefined, "27", "all", "20277", "<b>"].map(cleanBatch), ["2027", "2028", "none", "", "", "", "", "", "", ""]);
});
test("batches are named by their start and end years", () => {
  assert.equal(batchLabel("2027"), "2023–2027"); assert.equal(batchLabel(""), "All batches"); assert.equal(batchLabel("none"), "No batch yet");
});
test("the switch lists every batch, keeps the chosen one, and offers students without a batch only when there are some", () => {
  const data = { batches: [{ year: 2028, students: 4 }, { year: 2027, students: 9 }], unset: 0 };
  assert.deepEqual(batchOptions(data, "").map(([id]) => id), ["", "2028", "2027"]);
  assert.deepEqual(batchOptions({ ...data, unset: 2 }, "2026"), [["", null], ["2028", 4], ["2027", 9], ["2026", 0], ["none", 2]]);
  assert.deepEqual(batchOptions(null, "2027"), [["", null], ["2027", 0]]);
});
test("new work starts in the chosen batch", () => {
  assert.equal(yearOf("none"), ""); assert.equal(newRole(yearOf("2028")).eligibility.years, "2028"); assert.equal(newRole().eligibility.years, "");
});
