import assert from "node:assert/strict";
import { before, after, test } from "node:test";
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
for (const key of Object.keys(process.env)) if (/^(MONGO_URI|MIGRATION_MONGO_URI|REDIS_URL|AWS_|CLOUDINARY_|BREVO_|EMAIL_)/.test(key)) delete process.env[key];
const { createApp } = await import("../../app.js");
const { seedLegacyFixture } = await import("../helpers/legacyFixture.js");
const { applyStage2 } = await import("../../migrations/stage2.js");
const { setupStage4 } = await import("../../migrations/stage4.js");
const { setupStage5 } = await import("../../migrations/stage5.js");
const { createSession } = await import("../../services/authService.js");
const { driveSchema } = await import("../../validators/driveValidator.js");
const { createPublishing, changePublishingStatus } = await import("../../services/publishingService.js");
const models = {};
for (const name of ["Admin", "Student", "Application", "ApprovedStudent", "Drive", "JobRole", "Notice", "PlacedStudent", "PlacementEvent", "StudentQuery"]) models[name] = (await import(`../../models/${name}.js`)).default;
const { Admin, Student, Application, ApprovedStudent, Drive, Notice, PlacedStudent, PlacementEvent, StudentQuery } = models;
const dbName = `placement_batch_test_${randomUUID().replaceAll("-", "")}`;
let db, fixture, server, base, adminCookie, studentCookie, junior, ids;
const cookieFor = async account => { const tokens = await createSession(account); return `accessToken=${tokens.accessToken}; refreshToken=${tokens.refreshToken}`; };
before(async () => {
  await mongoose.connect(uri, { dbName, autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 }); db = mongoose.connection.db;
  server = createApp({ rateLimit: false }).listen(0, "127.0.0.1"); await once(server, "listening"); base = `http://127.0.0.1:${server.address().port}`;
  await db.dropDatabase(); fixture = await seedLegacyFixture(db); await applyStage2(mongoose.connection); await setupStage4(mongoose.connection, { apply: true }); await setupStage5(mongoose.connection, { apply: true });
  await Admin.updateOne({ _id: fixture.adminId }, { $set: { permissions: ["students.view", "students.manage", "companies.manage", "applications.view", "applications.export", "reports.view", "queries.manage", "attendance.manage", "updates.manage"] } });
  await Student.updateOne({ _id: fixture.studentId }, { $set: { profilePicture: { url: "https://photos.example.invalid/profile", publicId: "" } } });
  adminCookie = await cookieFor(await Admin.findById(fixture.adminId)); studentCookie = await cookieFor(await Student.findById(fixture.studentId));
  // The fixture's student graduates in 2027; this one graduates in 2028.
  await Student.updateOne({ _id: fixture.studentId }, { $set: { passingYear: 2027, course: "B.Tech" } });
  junior = await Student.create({ ...fixture.student, _id: new mongoose.Types.ObjectId(), name: "Junior Example", email: "junior@example.invalid", enrollmentNo: "J1", course: "B.Tech", passingYear: 2028, resume: undefined });
  await ApprovedStudent.create([{ email: junior.email, passingYear: 2026 }, { email: "unsigned@example.invalid", passingYear: 2028 }, { email: "yearless@example.invalid" }]);
  await Application.deleteMany({}); ids = {};
  const role = { title: "Engineer", description: "Sample role", location: "Delhi", domain: "TECH", jobType: "Full-time", resumeRequired: false, compensation: { mode: "TEXT", description: "6 LPA", amount: null, currency: "INR", kind: "UNSPECIFIED", period: "UNSPECIFIED" } };
  const stages = [{ key: "applied", name: "Applied", kind: "APPLICATION" }, { key: "interview", name: "Interview", kind: "INTERVIEW" }];
  for (const [name, passingYears] of [["Senior Only", [2027]], ["Junior Only", [2028]], ["Everyone", []], ["Closed", []]]) {
    const id = await createPublishing(driveSchema.parse({ companyName: name, title: "Drive", description: "Sample drive", registrationDeadline: new Date(Date.now() + 86400000).toISOString(), stages, roles: [{ ...role, eligibility: { allCourses: true, allowedBranches: [], minCgpa: 6, maxActiveBacklogs: 0, passingYears } }] }), fixture.adminId);
    await changePublishingStatus(id, { status: "PUBLISHED", revision: 0 }, fixture.adminId);
    const drive = await Drive.findOne({ company: id }), chosen = await models.JobRole.findOne({ drive: drive._id });
    ids[name] = { company: String(id), drive: drive._id, role: chosen._id };
  }
  const apply = (student, name) => Application.create({ student: student._id, company: ids[name].company, drive: ids[name].drive, role: ids[name].role, status: "APPLIED", currentStageKey: "applied", workflowVersion: 5, appliedAt: new Date(), snapshot: { name: student.name, email: student.email, passingYear: student.passingYear, branch: student.branch, cgpa: 8 } });
  const senior = await Student.findById(fixture.studentId);
  ids.senior = await apply(senior, "Senior Only"); ids.seniorOpen = await apply(senior, "Everyone"); await apply(senior, "Closed"); ids.juniorOpen = await apply(junior, "Everyone");
  await Drive.updateOne({ _id: ids.Closed.drive }, { $set: { status: "CLOSED" } });
});
after(async () => {
  server?.closeAllConnections(); if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.name === dbName && dbName.startsWith("placement_batch_test_")) await db.dropDatabase();
  await mongoose.disconnect();
});
async function get(path, cookie = adminCookie) { const response = await fetch(`${base}/api${path}`, { headers: { Cookie: cookie } }); return { status: response.status, body: await response.json() }; }
const send = (path, body, method = "POST") => fetch(`${base}/api${path}`, { method, headers: { Origin: process.env.CLIENT_URL, Cookie: adminCookie, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const names = async year => (await get(`/company?limit=50&sort=a-z&passingYear=${year}`)).body.companies.filter(company => Object.keys(ids).includes(company.companyName)).map(company => [company.companyName, company.applicationCount]);

test("the switch lists each batch with its students, the current batches, and who has none", async () => {
  const { status, body } = await get("/admin/batches"); assert.equal(status, 200);
  const count = year => body.batches.find(item => item.year === year)?.students;
  assert.equal(count(2028), 2); assert.ok(!body.batches.some(item => item.year === 2026)); // a profile's year wins over the list's
  assert.equal(body.unset, 1);
  assert.deepEqual(body.batches.map(item => item.year), body.batches.map(item => item.year).sort((a, b) => b - a));
  const { listBatches } = await import("../../services/batchService.js");
  assert.equal((await listBatches(new Date("2026-06-30T12:00:00Z"))).current, 2026); assert.equal((await listBatches(new Date("2026-07-01T12:00:00Z"))).current, 2027);
  assert.equal((await get("/admin/batches", studentCookie)).status, 403);
});

test("companies and their application counts follow the batch", async () => {
  assert.deepEqual(await names(""), [["Closed", 1], ["Everyone", 2], ["Junior Only", 0], ["Senior Only", 1]]);
  assert.deepEqual(await names(2027), [["Closed", 1], ["Everyone", 1], ["Senior Only", 1]]);
  assert.deepEqual(await names(2028), [["Everyone", 1], ["Junior Only", 0]]);
  assert.deepEqual(await names("none"), [["Everyone", 0]]);
  assert.equal((await get("/company?passingYear=twenty")).status, 400);
  assert.equal((await get("/company?passingYear=2028", studentCookie)).body.companies.some(company => company.companyName === "Senior Only"), true); // never narrows what a student sees
});

test("applicants, attendance and exports show one batch", async () => {
  assert.equal((await get("/application/admin/all?passingYear=2027")).body.totalApplications, 3); assert.equal((await get("/application/admin/all?passingYear=2028")).body.totalApplications, 1);
  const path = `/application/admin/company/${ids.Everyone.company}?passingYear=2028`, list = await get(path);
  assert.deepEqual(list.body.applications.map(app => String(app._id)), [String(ids.juniorOpen._id)]);
  assert.equal((await get(`${path}&applicationId=${ids.seniorOpen._id}`)).body.applications.length, 1); // a direct link still opens
  assert.deepEqual((await get(`/participation/companies/${ids.Everyone.company}?passingYear=2028`)).body.rows.map(row => row.name), ["Junior Example"]);
  assert.equal((await get(`/participation/companies/${ids.Everyone.company}`)).body.rows.length, 2);
  for (const target of ["participation", "recruitment"]) {
    const file = await (await send(`/${target}/companies/${ids.Everyone.company}/export`, { passingYear: "2028", format: "csv", ...(target === "recruitment" ? { columns: ["email"] } : {}) })).text();
    assert.ok(file.includes("junior@example.invalid")); assert.ok(!file.includes(fixture.student.email), target);
  }
});

test("students, status and reports show one batch, including people who have not signed in", async () => {
  const roster = async year => (await get(`/admin/roster?limit=100&passingYear=${year}`)).body.entries.map(entry => entry.email);
  assert.deepEqual(await roster(2028), ["junior@example.invalid", "unsigned@example.invalid"]); assert.deepEqual(await roster(2026), []);
  assert.ok((await roster("none")).includes("yearless@example.invalid")); assert.equal((await get("/admin/roster?passingYear=soon")).status, 400);
  assert.deepEqual((await get("/participation/students?passingYear=2028")).body.entries.map(entry => entry.name), ["Junior Example"]);
  const report = (await get("/reports/overview?passingYear=2028")).body; assert.equal(report.students, 1); assert.equal(report.applications, 1);
  assert.deepEqual((await get("/reports/groups?group=company&passingYear=2028")).body.groups.map(group => group.companyName), ["Everyone"]);
});

test("queries, notices, events and deadlines show one batch", async () => {
  const ask = student => ({ student: student._id, studentName: student.name, studentEmail: student.email, category: "OTHER", subject: `From ${student.name}`, message: "Please help with this", status: "OPEN" });
  await StudentQuery.create([ask(junior), ask(await Student.findById(fixture.studentId))]);
  const queries = (await get("/admin/queries?passingYear=2028")).body; assert.equal(queries.total, 1); assert.equal(queries.counts.OPEN, 1); assert.equal(queries.unassigned, 1); assert.equal(queries.queries[0].studentName, "Junior Example");
  const by = { createdBy: fixture.adminId, authorName: "Team" };
  await Notice.create([{ title: "For all", body: "Hello", ...by }, { title: "Seniors", body: "Hello", audience: { years: [2027] }, ...by }, { title: "Juniors", body: "Hello", audience: { years: [2028] }, ...by }]);
  const notices = async year => (await get(`/admin/notices?passingYear=${year}`)).body.notices.map(notice => notice.title).sort();
  assert.deepEqual(await notices(2028), ["For all", "Juniors"]); assert.deepEqual(await notices("none"), ["For all"]); assert.equal((await notices("")).length, 3);
  const event = (title, more) => ({ title, type: "TEST", startsAt: new Date(Date.now() + 3600000), ...by, ...more });
  await PlacementEvent.create([event("Open day"), event("Senior test", { audience: { years: [2027] } }), event("Senior applicants", { applicantsOnly: true, company: ids["Senior Only"].company })]);
  const calendar = async year => (await get(`/admin/calendar?passingYear=${year}`)).body.items.map(item => item.source === "DRIVE" ? item.company.companyName : item.title).filter(name => !name.startsWith("Example")).sort();
  assert.deepEqual(await calendar(2028), ["Everyone", "Junior Only", "Open day"]); assert.deepEqual(await calendar(2027), ["Everyone", "Open day", "Senior Only", "Senior applicants", "Senior test"]);
});

test("placed students have their own batch or follow their profile, and students still see everyone", async () => {
  const add = body => { const form = new FormData(); for (const [key, value] of Object.entries({ branch: "CSE", company: "Northwind", package: "12 LPA", ...body })) form.set(key, value); return fetch(`${base}/api/placed`, { method: "POST", headers: { Origin: process.env.CLIENT_URL, Cookie: adminCookie }, body: form }); };
  assert.equal((await add({ name: "Past", passingYear: "2025" })).status, 201); assert.equal((await add({ name: "Unknown", passingYear: "" })).status, 201); assert.equal((await add({ name: "Bad", passingYear: "soon" })).status, 400);
  await PlacedStudent.create({ name: "Linked", branch: "CSE", company: "Northwind", package: "9 LPA", student: junior._id, addedBy: fixture.adminId });
  const list = async (year, cookie) => (await get(`/placed?passingYear=${year}`, cookie)).body.entries.map(entry => [entry.name, entry.passingYear]);
  assert.deepEqual(await list(2025), [["Past", 2025]]); assert.deepEqual(await list(2028), [["Linked", 2028]]); assert.deepEqual(await list("none"), [["Unknown", null]]);
  assert.equal((await list(2025, studentCookie)).length, 3);
});

test("imported students join the chosen batch unless their row names another", async () => {
  const preview = await (await send("/admin/roster/imports", { csv: "email,passingYear\nfirst@example.invalid,\nsecond@example.invalid,2029", passingYear: 2028 })).json();
  assert.equal((await send(`/admin/roster/imports/${preview.id}/commit`, {})).status, 200);
  assert.equal((await ApprovedStudent.findOne({ email: "first@example.invalid" })).passingYear, 2028); assert.equal((await ApprovedStudent.findOne({ email: "second@example.invalid" })).passingYear, 2029);
});
