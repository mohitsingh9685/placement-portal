import test from "node:test";
import assert from "node:assert/strict";
import { adminTasks, cgpaStanding, driveFit, greeting, groupByDay, isDriveOpen, percent, studentNextStep, studentOverview, timeAgo, timeUntil } from "../src/utils/overview.js";

const now = Date.parse("2026-12-30T10:00:00Z");
const at = hours => new Date(now + hours * 3600000).toISOString();
const drive = (id, hours, extra = {}) => ({ _id: id, companyName: `Company ${id}`, registrationDeadline: at(hours), drive: { status: "PUBLISHED" }, roles: [], ...extra });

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
});
test("CGPA standing ignores inactive roles and roles without a cutoff", () => {
  const roles = [{ _id: 1, eligibility: { minCgpa: 8 } }, { _id: 2, eligibility: { minCgpa: 6 } }, { _id: 3, eligibility: {} }, { _id: 4, isActive: false, eligibility: { minCgpa: 5 } }];
  const standing = cgpaStanding([drive("a", 1, { roles })], 7);
  assert.deepEqual(standing.roles.map(role => role.cutoff), [6, 8]);
  assert.equal(standing.cleared, 1);
  assert.deepEqual([cgpaStanding([drive("a", 1, { roles })], undefined).known, cgpaStanding([], 7).roles.length], [false, 0]);
});
const done = [{ label: "Resume", complete: true }], view = extra => ({ open: [], eligible: [], applied: [], checklist: done, ready: 1, inProgress: 0, selected: 0, ...extra });
const app = (status, extra = {}) => ({ _id: status, status, company: { companyName: "Acme" }, snapshot: { roleTitle: "Engineer", recruitmentStages: [{ key: "applied", name: "Applied" }] }, ...extra });
const step = input => studentNextStep({ user: {}, overview: view(), now, ...input });
test("the next step is the most urgent true thing", () => {
  const drives = view({ open: [drive("a", 30)], eligible: [drive("a", 30)] }), test = hours => ({ source: "EVENT", type: "TEST", title: "Aptitude test", startsAt: at(hours), venue: "Lab 3" });
  assert.equal(step({ overview: drives, applications: [app("OFFERED", { offer: { status: "ISSUED" } })], events: [test(5)] }).id, "offer");
  assert.equal(step({ overview: drives, events: [test(20)] }).id, "event");
  assert.equal(step({ overview: drives, events: [test(200)] }).id, "drive", "a far-off event waits behind an open drive");
  assert.equal(step({ overview: view({ checklist: [{ label: "Resume", complete: false }] }) }).title, "Add your resume");
  assert.equal(step({ overview: view({ checklist: [{ label: "CGPA and backlog details", complete: false }] }) }).title, "Add your CGPA and backlog details");
  assert.equal(step({ overview: drives, queries: [{ _id: "q", status: "ANSWERED", subject: "Marks" }] }).id, "query");
  assert.equal(step({ applications: [app("INTERVIEW")] }).id, "application");
  assert.match(step({ applications: [app("PLACED", { offer: { status: "JOINED" } })] }).title, /You’ve joined Acme/);
  assert.equal(step({}).id, "quiet");
  assert.equal(step({ events: [{ ...test(-2) }] }).id, "quiet", "a finished event is not a next step");
});
test("admin tasks count what needs a person, and leave out what this admin can't see", () => {
  const tasks = adminTasks({ queries: { counts: { OPEN: 2 } }, requestCount: 1, companies: [drive("a", 10), { ...drive("b", 90), drive: { status: "DRAFT" } }], report: { incompleteProfiles: 3 }, now });
  assert.deepEqual(tasks.map(task => [task.id, task.count]), [["queries", 2], ["requests", 1], ["soon", 1], ["drafts", 1], ["profiles", 3]]);
  assert.deepEqual(adminTasks({ requestCount: null, now }).map(task => task.id), ["soon", "drafts"]);
});
test("drive fit judges closed drives on criteria and names what ruled each one out", () => {
  const student = { profileCompleted: true, cgpa: 7.8, course: "B.Tech", branch: "CSE", passingYear: 2027, activeBacklogs: 1, totalBacklogs: 1, tenthPercentage: 80, twelfthPercentage: 80 };
  const past = eligibility => ({ registrationDeadline: at(-50), drive: { status: "CLOSED" }, roles: [{ _id: "r", resumeRequired: true, finalizedStages: ["applied"], eligibility: { minCgpa: 7, allowedBranches: ["CSE"], passingYears: [2027], maxActiveBacklogs: 1, ...eligibility } }] });
  assert.deepEqual(driveFit(student, [past({}), past({ minCgpa: 9 }), past({ maxActiveBacklogs: 0 }), past({ allowedBranches: ["ECE"] }), past({ passingYears: [2028] }), { roles: [] }]), { "You qualify": 1, CGPA: 1, Backlogs: 1, "Course or year": 2, Other: 0 });
});
test("greetings follow India time", () => { assert.equal(greeting(Date.parse("2026-12-30T03:00:00Z")), "Good morning"); assert.equal(greeting(Date.parse("2026-12-30T14:00:00Z")), "Good evening"); });
test("notifications group by Indian calendar day and keep their order", () => {
  const items = [at(-1), at(-3), at(-20), at(-60)].map((createdAt, id) => ({ id, createdAt }));
  assert.deepEqual(groupByDay(items, now).map(group => [group.day, group.items.length]), [["Today", 2], ["Yesterday", 1], ["28 December 2026", 1]]);
  assert.deepEqual(groupByDay([], now), []);
});
