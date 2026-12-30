import test from "node:test";
import assert from "node:assert/strict";
import { snapshotChanges } from "../src/utils/snapshot.js";

const base = { name: "Asha", cgpa: 7.1, contactNo: "9876543210", entryQualification: "TWELFTH", projects: [{ title: "Portal", description: "Old text", projectUrl: "https://example.com/a" }], portfolioLinks: [{ label: "Site", url: "https://example.com" }], resume: { versionId: "v1", fileName: "resume.pdf" } };

test("identical submissions have no changes", () => assert.deepEqual(snapshotChanges(base, structuredClone(base)), []));
test("changed details show the old and new value", () => {
  assert.deepEqual(snapshotChanges(base, { ...base, cgpa: 7.4, contactNo: null }), [["Phone", "9876543210", "Not provided"], ["CGPA", "7.1", "7.4"]]);
});
test("edits inside projects and links are not missed", () => {
  const next = { ...base, projects: [{ ...base.projects[0], description: "New text" }], portfolioLinks: [{ label: "Site", url: "https://example.org" }] };
  assert.deepEqual(snapshotChanges(base, next).map(([label]) => label), ["Project 1", "Portfolio links"]);
});
test("a new resume with the same file name is a change", () => {
  assert.deepEqual(snapshotChanges(base, { ...base, resume: { versionId: "v2", fileName: "resume.pdf" } }), [["Resume", "resume.pdf", "resume.pdf (new file)"]]);
});
test("removed projects and missing submissions are handled", () => {
  assert.deepEqual(snapshotChanges(base, { ...base, projects: [] }), [["Project 1", "Portal · Old text · https://example.com/a", "Not provided"]]);
  assert.deepEqual(snapshotChanges(undefined, undefined), []);
});
