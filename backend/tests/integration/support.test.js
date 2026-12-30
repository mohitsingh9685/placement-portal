import assert from "node:assert/strict";
import { before, after, beforeEach, test } from "node:test";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import mongoose from "mongoose";
const uri = process.env.TEST_MONGO_URI;
if (!uri || new URL(uri).protocol !== "mongodb:" || !["127.0.0.1", "localhost", "[::1]"].includes(new URL(uri).hostname) || new URL(uri).username || new URL(uri).password) throw new Error("Only disposable localhost MongoDB is allowed");
process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.GOOGLE_CLIENT_ID = "synthetic-client";
process.env.ACCESS_TOKEN_SECRET = "synthetic-access-secret-".repeat(4);
process.env.REFRESH_TOKEN_SECRET = "synthetic-refresh-secret-".repeat(4);
for (const key of Object.keys(process.env)) if (/^(MONGO_URI|MIGRATION_MONGO_URI|REDIS_URL|AWS_|CLOUDINARY_)/.test(key)) delete process.env[key];
const { createApp } = await import("../../app.js");
const { seedLegacyFixture } = await import("../helpers/legacyFixture.js");
const { applyStage2 } = await import("../../migrations/stage2.js");
const { setupStage4 } = await import("../../migrations/stage4.js");
const { setupStage7 } = await import("../../migrations/stage7.js");
const { createSession } = await import("../../services/authService.js");
const models = {};
for (const name of ["Admin", "Student", "ApprovedStudent", "Application", "Drive", "Company", "StudentQuery", "Notification", "AuditLog"]) models[name] = (await import(`../../models/${name}.js`)).default;
const { Admin, Student, ApprovedStudent, Application, Drive, Company, StudentQuery, Notification, AuditLog } = models;
const dbName = `placement_support_test_${randomUUID().replaceAll("-", "")}`;
let db, fixture, server, base, admin, adminCookie, studentCookie, secondAdmin, secondCookie;
before(async () => {
  await mongoose.connect(uri, { dbName, autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 }); db = mongoose.connection.db;
  server = createApp({ rateLimit: false }).listen(0, "127.0.0.1"); await once(server, "listening"); base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.closeAllConnections(); if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.name === dbName && dbName.startsWith("placement_support_test_")) await db.dropDatabase();
  await mongoose.disconnect();
});
beforeEach(async () => {
  await db.dropDatabase(); fixture = await seedLegacyFixture(db); await applyStage2(mongoose.connection); await setupStage4(mongoose.connection, { apply: true }); await setupStage7(mongoose.connection, { apply: true });
  await Admin.updateOne({ _id: fixture.adminId }, { $set: { permissions: ["queries.manage", "updates.manage"] } });
  await Student.updateOne({ _id: fixture.studentId }, { $set: { course: "B.Tech", branch: "CSE", passingYear: 2027 } });
  admin = await Admin.findById(fixture.adminId); secondAdmin = await Admin.create({ name: "Second Admin", email: "second@example.invalid", permissions: ["queries.manage"] });
  adminCookie = await cookieFor(admin); secondCookie = await cookieFor(secondAdmin); studentCookie = await cookieFor(await Student.findById(fixture.studentId));
});
async function cookieFor(account) { const tokens = await createSession(account); return `accessToken=${tokens.accessToken}; refreshToken=${tokens.refreshToken}`; }
async function request(path, { cookie = studentCookie, method = "GET", body } = {}) {
  const response = await fetch(base + path, { method, headers: { Origin: process.env.CLIENT_URL, Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, body: await response.json() };
}
async function otherStudent(values = {}) {
  const student = await Student.create({ name: "Other Student", email: "other@example.invalid", role: "student", profileCompleted: true, course: "MBA", branch: "FINANCE", passingYear: 2028, createdAt: new Date("2025-01-01"), ...values });
  await ApprovedStudent.create({ email: student.email, isActive: true });
  return { student, cookie: await cookieFor(student) };
}
const input = { category: "PROFILE", subject: "Roll number is wrong", message: "My roll number has one digit missing. Please fix it." };
const raise = async (body = input, cookie = studentCookie) => { const result = await request("/api/student/queries", { cookie, method: "POST", body }); assert.equal(result.status, 201, JSON.stringify(result.body)); return result.body; };
const respond = (query, action, message = "We have looked into this.", cookie = adminCookie) => request(`/api/admin/queries/${query._id}/responses`, { cookie, method: "POST", body: { revision: query.revision, action, message } });
const inbox = async (cookie = studentCookie) => (await request("/api/student/notifications", { cookie })).body.items;
const inDays = days => new Date(Date.now() + days * 86400000).toISOString();

test("a student can raise, edit and delete a query, and nobody else can see it", async () => {
  const query = await raise(); assert.equal(query.status, "OPEN"); assert.equal(query.editable, true);
  const edited = await request(`/api/student/queries/${query._id}`, { method: "PUT", body: { ...input, subject: "Roll number needs a fix", revision: 0 } });
  assert.equal(edited.status, 200); assert.equal(edited.body.subject, "Roll number needs a fix"); assert.equal(edited.body.revision, 1);
  assert.equal((await request(`/api/student/queries/${query._id}`, { method: "PUT", body: { ...input, revision: 0 } })).status, 409);
  const other = await otherStudent();
  assert.equal((await request(`/api/student/queries/${query._id}`, { cookie: other.cookie })).status, 404);
  assert.equal((await request(`/api/student/queries/${query._id}`, { cookie: other.cookie, method: "DELETE" })).status, 404);
  assert.equal((await request("/api/student/queries", { cookie: other.cookie })).body.total, 0);
  assert.equal((await request(`/api/student/queries/${query._id}`, { method: "DELETE" })).status, 200);
  assert.equal((await request("/api/student/queries")).body.total, 0);
  assert.equal((await request(`/api/admin/queries/${query._id}`, { cookie: adminCookie })).status, 404);
  assert.equal((await request("/api/admin/queries", { cookie: adminCookie })).body.counts.OPEN, 0);
});
test("invalid queries, unknown fields, draft companies and more than ten open queries are refused", async () => {
  for (const body of [{}, { ...input, subject: "No" }, { ...input, message: "short" }, { ...input, category: "ANYTHING" }, { ...input, status: "RESOLVED" }, { ...input, company: "507f1f77bcf86cd799439011" }]) {
    assert.equal((await request("/api/student/queries", { method: "POST", body })).status, 400, JSON.stringify(body));
  }
  for (let index = 0; index < 10; index++) await raise();
  assert.equal((await request("/api/student/queries", { method: "POST", body: input })).status, 409);
});
test("a reply locks editing, notifies the student once and gives the query an owner", async () => {
  const query = await raise(), replied = await respond(query, "REPLY", "Which digit is missing?");
  assert.equal(replied.status, 200, JSON.stringify(replied.body)); assert.equal(replied.body.status, "ANSWERED"); assert.equal(replied.body.assigneeName, admin.name);
  assert.equal((await request(`/api/student/queries/${query._id}`, { method: "PUT", body: { ...input, revision: replied.body.revision } })).status, 409);
  const alerts = (await inbox()).filter(item => item.kind === "QUERY"); assert.equal(alerts.length, 1); assert.equal(alerts[0].query, query._id); assert.match(alerts[0].message, /Which digit/);
  const follow = await request(`/api/student/queries/${query._id}/replies`, { method: "POST", body: { revision: replied.body.revision, message: "The last one, it should be 7." } });
  assert.equal(follow.status, 200); assert.equal(follow.body.status, "OPEN"); assert.equal(follow.body.editable, false); assert.deepEqual(follow.body.entries.map(entry => entry.from), ["TEAM", "STUDENT"]);
  const solved = await respond(follow.body, "RESOLVE", "Fixed. Please check your profile."); assert.equal(solved.body.status, "RESOLVED"); assert.ok(solved.body.closedAt);
  assert.equal((await respond(solved.body, "REPLY")).status, 409);
  const back = await request(`/api/student/queries/${query._id}/replies`, { method: "POST", body: { revision: solved.body.revision, message: "It still shows the old one." } }); assert.equal(back.body.status, "OPEN");
  assert.equal(await AuditLog.countDocuments({ action: /^QUERY_/ }), 2);
  await request(`/api/student/queries/${query._id}`, { method: "DELETE" }); assert.equal((await inbox()).filter(item => item.kind === "QUERY").length, 0);
});
test("a declined query needs a reason, stays closed to the student and can be reopened by staff", async () => {
  const query = await raise(); assert.equal((await respond(query, "REJECT", " ")).status, 400);
  const declined = await respond(query, "REJECT", "Please contact the exam cell for this."); assert.equal(declined.body.status, "REJECTED");
  assert.equal((await request(`/api/student/queries/${query._id}/replies`, { method: "POST", body: { revision: declined.body.revision, message: "Please check again" } })).status, 409);
  const reopened = await respond(declined.body, "REOPEN", "Closed by mistake."); assert.equal(reopened.body.status, "OPEN"); assert.equal(reopened.body.closedAt, undefined);
});
test("private notes and assignments never reach the student", async () => {
  const query = await raise(), noted = await respond(query, "NOTE", "Private: check with the exam cell"); assert.equal(noted.body.status, "OPEN");
  const assigned = await request(`/api/admin/queries/${query._id}/assignee`, { cookie: adminCookie, method: "PUT", body: { revision: noted.body.revision, assignee: String(secondAdmin._id), note: "Private handover" } });
  assert.equal(assigned.status, 200, JSON.stringify(assigned.body)); assert.equal(assigned.body.assigneeName, "Second Admin"); assert.equal(assigned.body.entries.length, 2);
  for (const path of [`/api/student/queries/${query._id}`, "/api/student/queries", "/api/student/notifications"]) assert.doesNotMatch(JSON.stringify((await request(path)).body), /Private|handover/i, path);
  assert.equal((await request(`/api/student/queries/${query._id}`)).body.editable, true, "a private note does not lock the student's edit");
  assert.equal((await request("/api/admin/queries?assignee=ME", { cookie: secondCookie })).body.total, 1); assert.equal((await request("/api/admin/queries?assignee=ME", { cookie: adminCookie })).body.total, 0);
  assert.equal((await request("/api/admin/queries", { cookie: secondCookie })).body.assignedToMe, 1);
});
test("queries can only be assigned to active admins who may answer them", async () => {
  const query = await raise(), assign = assignee => request(`/api/admin/queries/${query._id}/assignee`, { cookie: adminCookie, method: "PUT", body: { revision: 0, assignee } });
  const outsider = await Admin.create({ name: "No access", email: "none@example.invalid", permissions: [] }), disabled = await Admin.create({ name: "Left", email: "left@example.invalid", permissions: ["queries.manage"], isActive: false });
  for (const target of [outsider, disabled]) assert.equal((await assign(String(target._id))).status, 400);
  assert.equal((await assign(null)).status, 400);
  const handlers = (await request("/api/admin/query-handlers", { cookie: adminCookie })).body.admins.map(item => item.email); assert.ok(handlers.includes("second@example.invalid")); assert.ok(!handlers.includes("none@example.invalid") && !handlers.includes("left@example.invalid"));
});
test("two admins answering at once cannot both succeed", async () => {
  const query = await raise(), results = await Promise.all([respond(query, "RESOLVE", "First answer"), respond(query, "REJECT", "Second answer", secondCookie)]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
  const saved = await StudentQuery.findById(query._id); assert.equal(saved.entries.length, 1); assert.equal(await Notification.countDocuments({ query: query._id }), 1);
});
test("the admin list filters, searches literally and puts the longest wait first", async () => {
  const first = await raise(), second = await raise({ ...input, category: "TECHNICAL", subject: "Resume (v2) will not open" }); await respond(first, "REPLY");
  const list = async query => (await request(`/api/admin/queries?${query}`, { cookie: adminCookie })).body;
  assert.deepEqual((await list("status=OPEN")).queries.map(item => item._id), [second._id]); assert.equal((await list("category=TECHNICAL")).total, 1); assert.equal((await list(`search=${encodeURIComponent("(v2)")}`)).total, 1);
  assert.deepEqual((await list("")).counts, { OPEN: 1, ANSWERED: 1, RESOLVED: 0, REJECTED: 0 }); assert.equal((await list("assignee=NONE")).total, 1);
});
test("notices reach only their audience, stay current after edits and disappear with the notice", async () => {
  const other = await otherStudent(), post = body => request("/api/admin/notices", { cookie: adminCookie, method: "POST", body });
  const everyone = await post({ title: "Bring your college ID", body: "Required for every drive." }); assert.equal(everyone.status, 201, JSON.stringify(everyone.body));
  const cse = await post({ title: "CSE resume review", body: "Room 204 on Friday.", pinned: true, audience: { courses: ["B.Tech"], branches: ["CSE"], years: [2027] } }); assert.equal(cse.status, 201);
  assert.equal((await post({ title: "Bad audience", body: "Nobody", audience: { branches: ["ASTROLOGY"] } })).status, 400); assert.equal((await post({ title: "Bad link", body: "Nobody", link: "javascript:alert(1)" })).status, 400);
  const titles = async cookie => (await request("/api/student/notices", { cookie })).body.notices.map(item => item.title);
  assert.deepEqual(await titles(studentCookie), ["CSE resume review", "Bring your college ID"]); assert.deepEqual(await titles(other.cookie), ["Bring your college ID"]);
  assert.equal((await inbox()).filter(item => item.kind === "NOTICE").length, 2); assert.equal((await inbox(other.cookie)).filter(item => item.kind === "NOTICE").length, 1);
  assert.equal(JSON.stringify((await request("/api/student/notices")).body).includes("createdBy"), false);
  const edit = body => request(`/api/admin/notices/${cse.body._id}`, { cookie: adminCookie, method: "PUT", body });
  assert.equal((await edit({ title: "Resume review moved", body: "Room 101.", audience: { courses: ["MBA"] }, revision: 0 })).status, 200); assert.equal((await edit({ title: "Stale edit", body: "Room 101.", revision: 0 })).status, 409);
  assert.deepEqual(await titles(studentCookie), ["Bring your college ID"]); assert.ok((await inbox(other.cookie)).some(item => /moved/.test(item.message)));
  assert.equal((await request(`/api/admin/notices/${cse.body._id}`, { cookie: adminCookie, method: "DELETE" })).status, 200); assert.ok(!(await inbox(other.cookie)).some(item => /moved/.test(item.message)));
});
test("the calendar joins deadlines and events, and limits applicant events to active applicants", async () => {
  const other = await otherStudent(), application = await Application.findById(fixture.applicationId), company = String(application.company);
  await Application.updateOne({ _id: application._id }, { $set: { status: "APPLIED" } }); await Drive.updateOne({ company }, { $set: { status: "PUBLISHED", registrationDeadline: new Date(Date.now() + 5 * 86400000) } });
  const add = body => request("/api/admin/events", { cookie: adminCookie, method: "POST", body: { type: "TEST", startsAt: inDays(3), ...body } });
  assert.equal((await add({ title: "No company", applicantsOnly: true })).status, 400); assert.equal((await add({ title: "Ends early", endsAt: inDays(2) })).status, 400);
  const testDay = await add({ title: "Aptitude test", venue: "Lab 3", company, applicantsOnly: true }); assert.equal(testDay.status, 201, JSON.stringify(testDay.body));
  assert.equal((await add({ title: "Resume workshop", type: "TALK", startsAt: inDays(4), audience: { courses: ["MBA"] } })).status, 201);
  const titles = async cookie => (await request("/api/student/calendar", { cookie })).body.items.map(item => item.title);
  assert.deepEqual(await titles(studentCookie), ["Aptitude test", "Applications close"]); assert.deepEqual(await titles(other.cookie), ["Resume workshop", "Applications close"]);
  assert.deepEqual((await request("/api/admin/calendar", { cookie: adminCookie })).body.items.length, 3);
  assert.equal((await inbox()).filter(item => item.kind === "EVENT").length, 1);
  const moved = await request(`/api/admin/events/${testDay.body._id}`, { cookie: adminCookie, method: "PUT", body: { title: "Aptitude test", type: "TEST", startsAt: inDays(6), venue: "Lab 1", company, applicantsOnly: true, revision: 0 } }); assert.equal(moved.status, 200, JSON.stringify(moved.body));
  let alerts = (await inbox()).filter(item => item.kind === "EVENT"); assert.equal(alerts.length, 1); assert.equal(alerts[0].title, "Event updated"); assert.match(alerts[0].message, /Lab 1/);
  await request(`/api/admin/events/${testDay.body._id}`, { cookie: adminCookie, method: "DELETE" }); alerts = (await inbox()).filter(item => item.kind === "EVENT"); assert.deepEqual(alerts.map(item => item.title), ["Event cancelled"]);
  await Application.updateOne({ _id: application._id }, { $set: { status: "REJECTED" } }); await add({ title: "Interview", company, applicantsOnly: true }); assert.ok(!(await titles(studentCookie)).includes("Interview"));
  assert.equal((await request(`/api/student/calendar?from=${inDays(0)}&to=${inDays(200)}`)).status, 400);
});
test("setup is repeatable and only inspects by default", async () => {
  assert.equal((await setupStage7(mongoose.connection)).mode, "dry-run"); await raise(); await setupStage7(mongoose.connection, { apply: true }); assert.equal(await StudentQuery.countDocuments(), 1);
});
