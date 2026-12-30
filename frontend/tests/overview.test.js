import test from "node:test";
import assert from "node:assert/strict";
import { adminInsights, cgpaStanding, groupByDay, isDriveOpen, percent, studentInsights, studentOverview, timeAgo, timeUntil } from "../src/utils/overview.js";

const now = Date.parse("2026-12-30T10:00:00Z");
const at = hours => new Date(now + hours * 3600000).toISOString();
const drive = (id, hours, extra = {}) => ({ _id: id, companyName: `Company ${id}`, registrationDeadline: at(hours), drive: { status: "PUBLISHED" }, roles: [], ...extra });
const text = card => card.parts.map(([part]) => part).join("");

test("only published drives before their deadline count as open", () => {
  assert.equal(isDriveOpen(drive("a", 1), now), true);
  assert.equal(isDriveOpen(drive("a", -1), now), false);
  assert.equal(isDriveOpen(drive("a", 1, { drive: { status: "CLOSED" } }), now), false);
  assert.equal(isDriveOpen({ drive: { status: "PUBLISHED" } }, now), true);
});
test("relative times stay readable at each scale", () => {
  assert.equal(timeUntil(at(0.5), now), "in under an hour");
  assert.equal(timeUntil(at(1), now), "in 1 hour");
  assert.equal(timeUntil(at(47), now), "in 47 hours");
  assert.equal(timeUntil(at(72), now), "in 3 days");
  assert.equal(timeUntil(at(-1), now), "Closed");
  assert.equal(timeUntil(null, now), "No deadline");
  assert.equal(timeAgo(at(-3), now), "3h");
});
test("percentages never divide by zero", () => { assert.equal(percent(1, 0), 0); assert.equal(percent(1, 3), 33.3); });
test("student overview separates eligible, applied and other open drives", () => {
  const companies = [drive("late", 90, { eligible: true }), drive("soon", 5, { eligible: true }), drive("done", 5, { applied: true }), drive("no", 5, { eligible: false }), drive("closed", -5, { eligible: false })];
  const result = studentOverview({ user: {}, companies, counts: { APPLIED: 2, INTERVIEW: 1, PLACED: 1, REJECTED: 4 }, total: 8, now });
  assert.deepEqual([result.open.length, result.applied.length, result.eligible.map(c => c._id)], [4, 1, ["soon", "late"]]);
  assert.deepEqual([result.inProgress, result.selected, result.total], [3, 1, 8]);
  assert.match(text(studentInsights({ user: {}, overview: result, now })[0]), /^2 open drives match your profile\. The first closes in 5 hours$/);
});
test("CGPA standing ignores inactive roles and roles without a cutoff", () => {
  const roles = [{ _id: 1, eligibility: { minCgpa: 8 } }, { _id: 2, eligibility: { minCgpa: 6 } }, { _id: 3, eligibility: {} }, { _id: 4, isActive: false, eligibility: { minCgpa: 5 } }];
  const standing = cgpaStanding([drive("a", 1, { roles })], 7);
  assert.deepEqual(standing.roles.map(role => role.cutoff), [6, 8]);
  assert.equal(standing.cleared, 1);
  assert.deepEqual([cgpaStanding([drive("a", 1, { roles })], undefined).known, cgpaStanding([], 7).roles.length], [false, 0]);
});
test("insights always give the page something true to say", () => {
  const overview = studentOverview({ user: { isGuest: true }, now });
  assert.equal(studentInsights({ user: { isGuest: true }, overview, now })[0].id, "quiet");
  assert.equal(adminInsights({ companies: [], now })[0].id, "quiet");
  assert.deepEqual(adminInsights({ report: { students: 10, placed: 1 }, applications: { requestCount: 1 }, companies: [drive("x", 2, { applicationCount: 1 }), drive("d", 2, { drive: { status: "DRAFT" } })], now }).map(card => card.id), ["requests", "closing", "placed"]);
});
test("notifications group by Indian calendar day and keep their order", () => {
  const items = [at(-1), at(-3), at(-20), at(-60)].map((createdAt, id) => ({ id, createdAt }));
  assert.deepEqual(groupByDay(items, now).map(group => [group.day, group.items.length]), [["Today", 2], ["Yesterday", 1], ["28 December 2026", 1]]);
  assert.deepEqual(groupByDay([], now), []);
});
